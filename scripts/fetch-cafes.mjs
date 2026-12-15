// Fetch nearby cafés from OpenStreetMap Overpass API around stations in public/data/stations.json
// Saves raw Overpass elements to scripts/raw/cafes-osm.json
// Usage: node scripts/fetch-cafes.mjs

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const stationsData = JSON.parse(
  readFileSync(join(here, '..', 'public', 'data', 'stations.json'), 'utf8')
)

const RADIUS_METERS = 650
const BATCH_SIZE = 8
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter'
]

async function queryOverpass(query) {
  let lastErr = null
  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'namngaymephai-ev-map/1.0'
        },
        body: `data=${encodeURIComponent(query)}`
      })
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`)
      return await res.json()
    } catch (err) {
      console.warn('Overpass attempt failed:', err.message)
      lastErr = err
    }
  }
  throw lastErr
}

const byKey = new Map()
const stations = stationsData.stations

for (let i = 0; i < stations.length; i += BATCH_SIZE) {
  const batch = stations.slice(i, i + BATCH_SIZE)
  const clauses = batch
    .map(
      (s) =>
        `nwr["amenity"="cafe"](around:${RADIUS_METERS},${s.lat.toFixed(6)},${s.lng.toFixed(6)});`
    )
    .join('\n')
  const query = `[out:json][timeout:45];\n(\n${clauses}\n);\nout center tags;`
  console.log(`Querying batch ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(stations.length / BATCH_SIZE)} (${batch.length} stations)...`)
  const result = await queryOverpass(query)
  for (const el of result.elements || []) {
    const lat = el.lat ?? el.center?.lat
    const lng = el.lon ?? el.center?.lon
    if (!lat || !lng) continue
    byKey.set(`${el.type}-${el.id}`, {
      osmType: el.type,
      osmId: el.id,
      lat,
      lng,
      tags: el.tags || {}
    })
  }
  if (i + BATCH_SIZE < stations.length) {
    await new Promise((r) => setTimeout(r, 900))
  }
}

const output = {
  fetchedAt: new Date().toISOString(),
  radiusMeters: RADIUS_METERS,
  elements: [...byKey.values()]
}

writeFileSync(join(here, 'raw', 'cafes-osm.json'), JSON.stringify(output, null, 2))
console.log('Saved raw OSM cafes:', output.elements.length)
