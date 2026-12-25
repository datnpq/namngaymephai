// Build public/data/stations.json from provider adapters in scripts/providers/.
// Usage: node scripts/build-stations.mjs

import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inCountryBounds, readRawJson } from './lib/normalize.mjs'
import { loadEvPower } from './providers/evpower.mjs'
import { loadSolarEv } from './providers/solarev.mjs'
import { loadEverCharge, MERGED_DEPOTS } from './providers/evercharge.mjs'
import { loadEvOne } from './providers/evone.mjs'
import { addChargeLink } from './providers/chargelink.mjs'
import { addOfficialB } from './providers/official-b.mjs'
import { addOfficialA } from './providers/official-a.mjs'
import { addDirectory } from './providers/rv.mjs'
import { addTramEv } from './providers/tramev-curated.mjs'
import { addSurvey } from './providers/survey.mjs'
import { loadDiLab } from './providers/dilab.mjs'
import { loadOsmVietnam } from './providers/osm_vn.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const rawDir = join(here, 'raw')

const PRIMARY_PROVIDERS = [loadSolarEv, loadEverCharge, loadEvOne, loadEvPower]
const primaryStations = PRIMARY_PROVIDERS.flatMap((load) => load(rawDir))
const extraStations = existsSync(join(rawDir, 'dilab-charging.json'))
  ? loadDiLab(rawDir, primaryStations)
  : loadOsmVietnam(rawDir, primaryStations)

// Chỉ gộp bản ghi giống hệt nhau, giữ liên kết cũ cho các ID đã gộp.
const aliases = { ...MERGED_DEPOTS }
const seen = new Map()
const directory = addDirectory(rawDir, addSurvey(rawDir, [...primaryStations, ...extraStations]))
const existing = addOfficialA(rawDir, addOfficialB(rawDir, addChargeLink(rawDir, directory))).filter((station) => {
  if (station.province === 'Thừa Thiên Huế') station.province = 'Huế'
  const { id, ...fields } = station
  const fingerprint = JSON.stringify(fields)
  if (seen.has(fingerprint)) {
    aliases[id] = seen.get(fingerprint)
    return false
  }
  seen.set(fingerprint, id)
  return true
})

const stations = addTramEv(rawDir, existing)
const ids = new Set(stations.map((s) => s.id))
if (ids.size !== stations.length) throw new Error('duplicate station ids')
for (const [from, to] of Object.entries(MERGED_DEPOTS)) if (ids.has(from) || !ids.has(to)) throw new Error(`bad merge: ${from}`)
const invalid = stations.filter((s) => !inCountryBounds(s) || !s.name)
if (invalid.length) throw new Error(`invalid records: ${invalid.map((s) => s.id).join(', ')}`)

const output = {
  updatedAt: new Date().toISOString(),
  aliases,
  dilabFetchedAt: existsSync(join(rawDir, 'dilab-charging.json'))
    ? readRawJson(rawDir, 'dilab-charging.json').fetchedAt
    : undefined,
  stations
}

writeFileSync(join(here, '..', 'public', 'data', 'stations.json'), JSON.stringify(output))

const byBrand = Object.fromEntries(
  [...new Set(stations.map((s) => s.brand))]
    .sort((a, b) => {
      const ca = stations.filter((s) => s.brand === a).length
      const cb = stations.filter((s) => s.brand === b).length
      return cb - ca
    })
    .map((b) => [b, stations.filter((s) => s.brand === b).length])
)
console.log('stations:', stations.length, byBrand)
console.log('provinces:', new Set(stations.map((s) => s.province).filter(Boolean)).size)
console.log('chargers:', stations.reduce((a, s) => a + (s.chargers ?? 0), 0))
console.log('pillars:', stations.reduce((a, s) => a + (s.pillars?.length ?? 0), 0))
