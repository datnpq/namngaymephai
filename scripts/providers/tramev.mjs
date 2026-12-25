import { inCountryBounds, normalizeFold, extractProvince } from '../lib/normalize.mjs'

const fold = value => normalizeFold(value).replace(/[^a-z0-9+]/g, '')
const brands = new Map([
  ['EV One','EV-One'],['Solar EV','SolarEV'],['EverCharge','EverCharge'],['EBoost Ôtô','EBOOST'],
  ['TMT Egreen','TMT-EGREEN'],['Futa EV','FUTA EV'],['Evia HCX','EVIA'],
  ['Esky Charge','ESKY Charge'],['ScPay','SCPAY'],['Etek Charge','ETEK Charge'],
  ['Tiền mặt','Khác'],['Other CPO','Khác'],['B Hub','Bit Charge']
].map(([a,b])=>[fold(a),b]))

export function parsePorts(raw) {
  const result = []
  if (!raw) return result
  const normalized = raw.toUpperCase().replace(/\s+/g,'').replaceAll('×','*').replaceAll('GB/T','GBT')
  for (const part of normalized.split(/(?=AC|DC|GBT)/)) {
    const m = /^(AC|DC|GBT):?(\d+\*\d+(?:\.\d+)?(?:\+\d+\*\d+(?:\.\d+)?)*)$/.exec(part)
    if (!m) return null
    for (const pair of m[2].split('+')) {
      const [count,kw] = pair.split('*').map(Number)
      if (!Number.isSafeInteger(count) || count<1 || !Number.isFinite(kw) || kw<=0) return null
      result.push({kind:m[1],count,kw})
    }
  }
  return result
}

function distance(a,b) {
  const r=Math.PI/180
  return 12742000*Math.asin(Math.sqrt(Math.sin((a.lat-b.lat)*r/2)**2+
    Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((a.lng-b.lng)*r/2)**2))
}

// Always rebuild from the original providers. Never use an already merged file as input.
export function integrateTramEV(base,snapshot) {
  if (!snapshot.stations?.length || snapshot.sample || snapshot.failed?.length ||
      snapshot.missing?.length || snapshot.reasons?.length || snapshot.stations.length!==snapshot.totalSaved)
    throw Error('Incomplete Trạm EV snapshot')
  if(base.some(s=>/^tev-[a-z]{2}-/.test(s.id))) throw Error('Expected original station list')
  const stations=base.map(s=>({...s})), groups=new Map(), grid=new Map()
  const report={input:snapshot.stations.length,added:[],enriched:[],review:[],matched:[],groups:[]}
  const cell=n=>Math.floor(n*500)
  for(const s of stations) {
    const key=cell(s.lat)+','+cell(s.lng)
    if(!grid.has(key)) grid.set(key,[])
    grid.get(key).push(s)
  }
  for(const t of snapshot.stations) {
    const lat=t.latitude,lng=t.longitude
    if(!Number.isFinite(lat)||!Number.isFinite(lng)||!t.name?.trim()) throw Error('Invalid Trạm EV row')
    const key=lat+','+lng
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(t)
  }
  const proposals=new Map()
  for(const [key,rows] of groups) {
    const t=rows[0], lat=t.latitude, lng=t.longitude
    const country=t.country
    const brandOf=x=>brands.get(fold(x.operator))||x.operator?.trim()||'Khác'
    const brand=brandOf(t)
    const parsed=rows.map(x=>parsePorts(x.ports))
    const specs=parsed.flat().filter(Boolean)
    const entry={key,country,brand,sourceRows:rows.map((x,i)=>({
      layer:x.layer??null,name:x.name,operator:x.operator,ports:x.ports,address:x.address,
      connectors:parsed[i],index:x.index
    }))}
    report.groups.push(entry)
    function review(reason){report.review.push({key,reason})}
    if(!['VN','KH','LA'].includes(country)||!inCountryBounds({country,lat,lng})||
       rows.some(x=>x.country!==country || x.verification==='mismatch')){review('country-or-coordinate');continue}
    if(rows.some(x=>brandOf(x)!==brand||x.name.trim()!==t.name.trim())){review('shared-coordinate');continue}
    if(parsed.includes(null)){review('ports-format');continue}
    const nearby=[]
    for(let x=cell(lat)-1;x<=cell(lat)+1;x++) for(let y=cell(lng)-1;y<=cell(lng)+1;y++)
      for(const s of grid.get(x+','+y)||[]) {
        const d=distance({lat,lng},s)
        if(d<=100) nearby.push({s,d})
      }
    entry.nearby=nearby.map(({s,d})=>({id:s.id,meters:Math.round(d*10)/10}))
    const restricted=/noi bo|noi khu|chi danh|danh rieng|private|residents only|staff only/.test(normalizeFold(t.name))
    const power=Math.max(0,...specs.map(p=>p.kw))||null
    const ac=Math.max(0,...specs.filter(p=>p.kind==='AC').map(p=>p.kw))
    const dc=specs.some(p=>p.kind==='DC')
    // GB/T alone does not establish AC vs DC. Port count is not a pillar count.
    const current=dc?'DC':ac && !specs.some(p=>p.kind==='GBT')?'AC':undefined
    if(brand==='Khác'){review('operator-unknown');continue}
    if(nearby.length) {
      const candidates=nearby.filter(({s,d})=>s.country===country && d<=25 && fold(s.brand)===fold(brand) && s.vehicle!=='bike')
      if(restricted || candidates.length!==1){review('nearby-or-restricted');continue}
      const s=candidates[0].s
      report.matched.push({key,id:s.id})
      if(power && !s.maxPowerKw && !s.pillars?.length && !s.powerLabel && (!s.current || s.current===current)){
        if(!proposals.has(s)) proposals.set(s,[])
        proposals.get(s).push({key,power})
      }
      continue
    }
    const id='tev-'+country.toLowerCase()+'-'+lat+'-'+lng
    const address=t.address?.trim()||''
    const province=country==='VN'?extractProvince(country,address):null
    stations.push({id,country,brand,owner:t.operator,name:t.name.trim(),address,province:province==='Thừa Thiên Huế'?'Huế':province,
      mapAddress:[t.name,address].filter(Boolean).join(', '),lat,lng,
      type:restricted?'Cá nhân':'Chưa rõ',status:'Chưa rõ',access:restricted?'internal':'unverified',
      accessNote:restricted?'Trạm có giới hạn sử dụng.':'Chưa xác minh quyền vào sạc.',
      current,maxPowerKw:power,acPowerKw:ac||undefined,hasAc:dc&&ac>0||undefined,
      chargers:null,pillars:[],source:snapshot.source,observedOn:snapshot.observedOn,sourceLabel:'Trạm EV · Google My Maps'})
    report.added.push({key,id})
  }
  for(const [s,list] of proposals){
    if(list.length!==1){for(const {key} of list) report.review.push({key,reason:'multiple-candidates'});continue}
    s.maxPowerKw=list[0].power
    report.enriched.push({...list[0],id:s.id})
  }
  if(new Set(stations.map(s=>s.id)).size!==stations.length) throw Error('Duplicate IDs')
  return {stations,report}
}
