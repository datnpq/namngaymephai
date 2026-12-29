// node --experimental-strip-types scripts/refresh-pilot.mjs
// Làm mới từ bản HOTOSM đã đóng gói khi không có tệp GeoJSON toàn quốc.
import { readFileSync, writeFileSync } from 'node:fs'
import { applyPilot } from './lib/pilot.mjs'
import { pilot } from '../src/community/pilot.ts'

const seen = new Set()
const outputs = ['cafes', 'food'].map(kind => {
  const url = new URL('../public/data/' + kind + '.json', import.meta.url)
  const data = JSON.parse(readFileSync(url, 'utf8'))
  for (const p of data.places) {
    if (!pilot.has(p.id)) continue
    if (seen.has(p.id)) throw Error('Duplicate pilot ID ' + p.id)
    seen.add(p.id)
    applyPilot(p)
  }
  return [url, JSON.stringify(data)]
})
if (seen.size !== pilot.size) throw Error('Missing pilot ID')
for (const [url, content] of outputs) writeFileSync(url, content)
