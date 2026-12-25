import { integrateTramEV,parsePorts } from '../providers/tramev.mjs'
function check(ok,msg){if(!ok) throw Error(msg)}
const base=[{id:'existing',country:'VN',brand:'EV-One',lat:10.5,lng:106.2,pillars:[]}]
const one={country:'VN',name:'Sample A',operator:'EV One',latitude:10.5,longitude:106.2,ports:'DC:2*60+1*30 AC:1*7'}
const two={...one,latitude:11.2,ports:'GBT:1*22'}
const rows=[one,two,{...two,ports:'AC:1*7'}, {...two,operator:'Tiền mặt',latitude:11.3},
  {...two,latitude:11.4,ports:'bad'}, {...two,latitude:11.5,operator:'Other CPO'},
  {...two,latitude:12,name:'Điểm nội bộ',ports:'DC1*30'}]
const run=(stations,extra={})=>integrateTramEV(base,{totalSaved:stations.length,stations,...extra})
const {stations,report}=run(rows)
check(stations[0].id==='existing' && !base[0].maxPowerKw && stations[0].maxPowerKw===60,'preserve original IDs and data')
check(stations.length===3 && report.review.length===3,'review')
check(stations[1].chargers===null && stations[1].current===undefined,'no pillar/current inference')
check(stations[2].access==='internal','internal')
check(parsePorts(one.ports).length===3 && parsePorts('GBT:1*7')[0].kind==='GBT','parse')
check(run([...rows].reverse()).stations.some(s=>s.id===stations[1].id),'stable ID')
check(run([one,{...one,latitude:10.50001}]).report.enriched.length===0,'conflicting candidates')
let refused=false
try{run(rows,{sample:true})}catch{refused=true}
check(refused,'sample rejection')
console.log('Tram EV integration tests passed')
