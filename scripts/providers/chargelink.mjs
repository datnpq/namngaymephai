import { readRawJson } from '../lib/normalize.mjs'

// Chỉ lấy điểm công cộng đã mở theo danh sách của ChargeLink.
// Hai địa chỉ 15 và 2A Trương Văn Bang gần nhau nhưng là hai trạm riêng.
export function addChargeLink(rawDir, existing) {
  const { rows, observedOn } = readRawJson(rawDir, 'chargelink.json')
  const byId = new Map(existing.map(s => [s.id, s]))
  const sources = new Set()
  for (const { powerAndPorts, ...site } of rows) {
    const previous = byId.get(site.id)
    if ((previous && previous.brand !== 'ChargeLink') || sources.has(site.source) ||
        !site.source.startsWith('https://app.chargelink.vn/tram-sac/') || !powerAndPorts.length) {
      throw Error('Trùng hoặc sai nguồn ChargeLink: ' + site.id)
    }
    sources.add(site.source)
    const pillars = powerAndPorts.map(([power, count]) => {
      if (!(power > 0 && power <= 500 && Number.isInteger(count) && count > 0 && count < 20)) {
        throw Error('Sai thông số ChargeLink: ' + site.id)
      }
      return { name: null, vendor: null, model: null, current: 'DC', power, status: 'unknown',
        connectorType: 'CCS2', connectors: Array.from({ length: count }, (_, i) => ({ id: i + 1, status: 'unknown' })) }
    })
    byId.set(site.id, {
      ...site, brand: 'ChargeLink', owner: 'ChargeLink', country: 'VN', vehicle: 'car',
      type: 'Công cộng', status: 'Chưa rõ', current: 'DC', sourceLabel: 'ChargeLink', observedOn,
      maxPowerKw: Math.max(...pillars.map(p => p.power)), chargers: pillars.length, pillars
    })
  }
  return [...byId.values()]
}
