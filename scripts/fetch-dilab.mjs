// Fetch nationwide EV charging stations from DiLab Open API into scripts/raw/dilab-charging.json
// Usage: $env:DILAB_API_KEY='dlk_...'; node scripts/fetch-dilab.mjs

import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const apiKey = process.env.DILAB_API_KEY
if (!apiKey) {
  console.error('Missing DILAB_API_KEY environment variable')
  process.exit(1)
}

const here = dirname(fileURLToPath(import.meta.url))
const BASE = 'https://api.dilab.vn/v1/open'
const HEADERS = { Authorization: `Bearer ${apiKey}` }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function apiGet(path) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(`${BASE}${path}`, { headers: HEADERS })
    if (res.status === 429) {
      const waitSec = Number(res.headers.get('retry-after') || '5')
      console.warn(`Rate limited (429), sleeping ${waitSec}s...`)
      await sleep((waitSec + 1) * 1000)
      continue
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} on ${path}`)
    }
    const json = await res.json()
    if (!json.success) throw new Error(`API error: ${json.detail || json.message}`)
    return json.payload
  }
  throw new Error(`Failed after retries: ${path}`)
}

const byId = new Map()
let requests = 0
let attribution = 'Dữ liệu: VinFast, © OpenStreetMap contributors'

async function fetchBbox(minLng, minLat, maxLng, maxLat, depth = 0) {
  await sleep(140)
  requests++
  const bbox = [minLng, minLat, maxLng, maxLat].map((n) => n.toFixed(5)).join(',')
  const payload = await apiGet(`/stations?type=charging&bbox=${bbox}&limit=500`)
  if (payload.attribution) attribution = payload.attribution
  for (const item of payload.items || []) {
    byId.set(item.id, item)
  }
  if (payload.truncated && depth < 7 && maxLng - minLng > 0.004 && maxLat - minLat > 0.004) {
    const midLng = (minLng + maxLng) / 2
    const midLat = (minLat + maxLat) / 2
    await fetchBbox(minLng, minLat, midLng, midLat, depth + 1)
    await fetchBbox(midLng, minLat, maxLng, midLat, depth + 1)
    await fetchBbox(minLng, midLat, midLng, maxLat, depth + 1)
    await fetchBbox(midLng, midLat, maxLng, maxLat, depth + 1)
  } else if (payload.truncated) {
    console.warn('Still truncated at max depth:', bbox, 'items:', payload.items?.length, 'total:', payload.total)
  }
}

const filters = await apiGet('/stations/filters')
const expectedTotal = (filters.provinces || []).reduce((s, p) => s + (p.count || 0), 0)
console.log('Expected total across', filters.provinces?.length, 'provinces:', expectedTotal)

// 6x12 grid across Vietnam mainland + islands
const LNG_STEPS = 6
const LAT_STEPS = 12
const MIN_LNG = 102.0
const MAX_LNG = 109.9
const MIN_LAT = 8.1
const MAX_LAT = 23.45

for (let i = 0; i < LNG_STEPS; i++) {
  for (let j = 0; j < LAT_STEPS; j++) {
    const minLng = MIN_LNG + ((MAX_LNG - MIN_LNG) * i) / LNG_STEPS
    const maxLng = MIN_LNG + ((MAX_LNG - MIN_LNG) * (i + 1)) / LNG_STEPS
    const minLat = MIN_LAT + ((MAX_LAT - MIN_LAT) * j) / LAT_STEPS
    const maxLat = MIN_LAT + ((MAX_LAT - MIN_LAT) * (j + 1)) / LAT_STEPS
    await fetchBbox(minLng, minLat, maxLng, maxLat, 0)
  }
  console.log(`Column ${i + 1}/${LNG_STEPS} done — collected ${byId.size} stations (${requests} requests)`)
}

// Verify all provinces explicitly if any station was missed
for (const prov of filters.provinces || []) {
  await sleep(140)
  requests++
  const payload = await apiGet(`/stations?type=charging&province=${encodeURIComponent(prov.code)}&limit=500`)
  for (const item of payload.items || []) byId.set(item.id, item)
}

const items = [...byId.values()]
const brands = Object.fromEntries(
  [...new Set(items.map((x) => x.brand || 'Khác'))].map((b) => [
    b,
    items.filter((x) => (x.brand || 'Khác') === b).length
  ])
)

writeFileSync(
  join(here, 'raw', 'dilab-charging.json'),
  JSON.stringify(
    {
      fetchedAt: new Date().toISOString(),
      attribution,
      total: items.length,
      items
    },
    null,
    2
  )
)

console.log('Saved scripts/raw/dilab-charging.json:', items.length, 'requests:', requests, 'brands:', brands)
