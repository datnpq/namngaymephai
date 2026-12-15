import { createHash } from 'node:crypto'
import { normalizeFold, readRawJson } from '../lib/normalize.mjs'

// Không suy ra số trụ từ số cổng, không cộng công suất giữa các cổng.
export function powerSpecs(conn) {
  let current
  const maxima = {}
  for (const part of conn.split('+')) {
    const m = /^(?:(AC|DC|GBT):)?[1-9]\d*\*(\d+)$/.exec(part)
    if (!m || !(m[1] || current) || +m[2] < 1 || +m[2] > 500) return null
    current = m[1] || current
    maxima[current] = Math.max(maxima[current] || 0, +m[2])
  }
  const maxPowerKw = Math.max(...Object.values(maxima))
  const kind = maxima.DC === maxPowerKw ? 'DC' : maxima.AC === maxPowerKw ? 'AC' : null
  return { maxPowerKw, ...(kind && { current: kind }),
    ...(maxima.DC && maxima.AC && { acPowerKw: maxima.AC }),
    ...(maxima.GBT && { powerLabel: 'GB/T · ' + maxPowerKw + ' kW' }) }
}

// Tỉnh trong danh mục khác vị trí thực tế. Đối chiếu Esky, bản đồ và trang điểm đặt.
const corrections = new Map([
  ['Chung cư Cantavil', 'TP. Hồ Chí Minh'],
  ['Co.opMart Duyên Hải, Vĩnh Long', 'Vĩnh Long'],
  ['Co.opMart Thanh Hà, Phan Rang', 'Khánh Hòa'],
  ['Lynk & Co Sài Gòn (Tân Cảng)', 'TP. Hồ Chí Minh'],
  ['EVP - Lộc Ký Cà Ná', 'Khánh Hòa'],
  ['MAISON CAMELLIA HOTEL', 'Tây Ninh'],
  ['Viện Khoa học Kỹ thuật Cần Thơ', 'Cần Thơ']
])

const fold = name => normalizeFold(name).replace(/[^a-z0-9]/g, '')
const distance = (a,b) => Math.hypot((a.lat-b.lat)*111200, (a.lng-b.lng)*111200*Math.cos(a.lat*Math.PI/180))
export function mergeDirectory(stations, directory) {
  const grid = new Map()
  const key = (s,x=0,y=0) => (Math.floor(s.lat*250)+x)+','+(Math.floor(s.lng*250)+y)
  function index(s) {
    const k = key(s)
    if (!grid.has(k)) grid.set(k,[])
    grid.get(k).push(s)
  }
  stations.forEach(index)
  const result = [...stations]
  const provinces = new Set(stations.map(s => s.province))
  const seen = new Set()
  for (const [name,lat,lng,brand,conn,rawProvince] of directory.rows) {
    const province = corrections.get(name) ?? rawProvince
    const specs = powerSpecs(conn)
    if (!specs) continue
    const point = {lat,lng}
    const nearby = []
    for (let x=-1;x<=1;x++) for (let y=-1;y<=1;y++) {
      for (const s of grid.get(key(point,x,y)) || []) {
        if (distance(s,point)<300) nearby.push(s)
      }
    }
    const matched = nearby.filter(s => s.brand === brand && distance(s,point) <= 20 &&
      fold(s.name) === fold(name) && !s.id.startsWith('rv-'))
    if (matched.length === 1) {
      const s = matched[0]
      if (s.pillars?.length || s.maxPowerKw || s.current || s.powerLabel || s.vehicle === 'bike') continue
      Object.assign(s, specs, { rvSpecs: true })
      continue
    }
    // Nếu chỉ trùng tọa độ, chưa đủ căn cứ gán công suất cho một điểm khác.
    if (brand === 'VinFast' || !provinces.has(province) || !fold(name)) continue
    const identity = brand+'|'+fold(name)+'|'+province
    if (seen.has(identity) || nearby.some(s => s.brand === brand || s.brand === 'Khác' ||
        fold(s.name) === fold(name) || distance(s,point)<15)) continue
    seen.add(identity)
    const venueBrand = /Omoda & Jaecoo|^O&J /i.test(name) ? 'Omoda & Jaecoo'
      : name.startsWith('Lynk & Co') ? 'Lynk & Co'
      : /\b(Ford|BYD|Volvo|Geely|Wuling|Dongfeng|Omoda|Jaecoo|Bestune|Audi)\b/i.exec(name)?.[1]
    const id = 'rv-'+createHash('sha256').update(identity).digest('hex').slice(0,14)
    const access = /nội khu/i.test(name) ? 'internal' : 'unverified'
    const station = { id, name, brand, lat, lng, province, address: province, country:'VN',
      vehicle:'car', type:'Chưa rõ', status:'Chưa rõ', chargers:null, owner:'Chưa rõ',
      ...(venueBrand && {venueBrand}), ...specs, source:directory.url, sourceLabel:'Renewable Vietnam',
      observedOn:directory.observedOn, access,
      accessNote: access === 'internal' ? 'Trạm nội khu. Có thể cần thẻ hoặc được phép vào.' :
        venueBrand ? undefined : 'Chưa xác minh quyền vào sạc. Liên hệ điểm đặt trước khi đến.' }
    result.push(station)
    index(station)
  }
  return result
}

export function addDirectory(rawDir, stations) {
  const result = mergeDirectory(stations, readRawJson(rawDir, 'rv.json'))
  const esky = readRawJson(rawDir, 'esky-specs.json')
  const ford = readRawJson(rawDir, 'ford-sites.json')
  for (const s of result) {
    if (s.brand === 'ETEK Charge' && ford.rows[s.name]) {
      s.address = ford.rows[s.name]
      s.addressUrl = ford.url
    }
    if (s.brand !== 'ESKY Charge') continue
    const site = esky.rows[s.name]
    if (!site || s.pillars?.length) continue
    s.address = site.address
    s.specsUrl = esky.url
    s.maxPowerKw = Math.max(...site.kw)
    s.pillars = site.kw.map(power => ({
      name: null, vendor: null, model: null, power, current: s.current ?? null,
      status: 'unknown', connectors: []
    }))
  }
  return result
}
