// Enrich the copy Vite places in the distribution, keeping the provider baseline intact.
import { readFileSync,writeFileSync,renameSync } from 'node:fs'
import { join } from 'node:path'
import { integrateTramEV } from '../providers/tramev.mjs'

const dir=process.argv[2]
if (!['dist','dist-native'].includes(dir)) throw Error('Expected dist or dist-native')
const dest=join(dir,'data','stations.json')
const base=JSON.parse(readFileSync(dest,'utf8'))
const input=JSON.parse(readFileSync(new URL('../raw/tramev-release.json', import.meta.url),'utf8'))
const {stations,report}=integrateTramEV(base.stations,input)
if(report.review.length || report.added.length!==149 || report.enriched.length!==65)
  throw Error('Station baseline changed. Recheck release matches before publishing.')
const aliases = {...base.aliases}
for (const {key,id} of report.matched) {
  const [lat,lng] = key.split(',')
  aliases['tev-vn-'+lat+'-'+lng] = id
}
const output={...base,aliases,updatedAt:new Date().toISOString(),stations,
  tramev:{observedOn:input.observedOn,source:input.source,sourceLabel:input.sourceLabel,added:report.added.length,enriched:report.enriched.length}}
writeFileSync(dest+'.tmp',JSON.stringify(output))
renameSync(dest+'.tmp',dest)
console.log('Tram EV release:',output.tramev,'total',stations.length)
