// Build public/data/cafes.json from scripts/raw/cafes-osm.json and scripts/raw/cafes-curated.json
// Usage: node scripts/build-cafes.mjs

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractProvince, inCountryBounds, isTestRecord, normalizeFold } from './lib/normalize.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const osmPath = join(here, 'raw', 'cafes-osm.json')
const curatedPath = join(here, 'raw', 'cafes-curated.json')
const stationsPath = join(here, '..', 'public', 'data', 'stations.json')

const CHAIN_MATCHERS = [
  ['Highlands Coffee', /\bhighlands\b/],
  ['Phúc Long', /\bphuc long\b/],
  ['The Coffee House', /\bthe coffee house\b/],
  ['Cộng Cà Phê', /\bcong ca phe\b|\bcong caphe\b/],
  ['Katinat', /\bkatinat\b/],
  ['Starbucks', /\bstarbucks\b/],
  ['Trung Nguyên Legend', /\btrung nguyen\b/],
  ['Cheese Coffee', /\bcheese coffee\b/],
  ['Phê La', /\bphe la\b/],
  ['Passio', /\bpassio\b/],
  ['Guta Cafe', /\bguta\b/]
]

function detectChainBrand(name, rawBrand) {
  const hay = normalizeFold(`${name} ${rawBrand ?? ''}`)
  for (const [label, re] of CHAIN_MATCHERS) {
    if (re.test(hay)) return label
  }
  return rawBrand ? String(rawBrand).trim() : null
}

function buildAddress(tags) {
  if (tags['addr:full']) return String(tags['addr:full']).trim()
  const houseStreet = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ')
  return [
    houseStreet,
    tags['addr:subdistrict'] || tags['addr:quarter'] || tags['addr:ward'],
    tags['addr:district'],
    tags['addr:city'] || tags['addr:province']
  ]
    .filter(Boolean)
    .join(', ')
}

function haversineMeters(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371000
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

const stations = JSON.parse(readFileSync(stationsPath, 'utf8')).stations
const seenCoordName = new Set()
const cafes = []

// 1. Curated entries (coool.cafe style, verified manually)
if (existsSync(curatedPath)) {
  const curated = JSON.parse(readFileSync(curatedPath, 'utf8'))
  for (const c of curated.cafes || []) {
    if (!c.name || !c.lat || !c.lng || isTestRecord(c.name)) continue
    const record = {
      id: c.id,
      country: c.country || 'VN',
      name: c.name.trim(),
      brand: detectChainBrand(c.name, c.brand),
      address: c.address || '',
      province: c.province || extractProvince(c.country || 'VN', c.address, c.name),
      lat: Number(c.lat),
      lng: Number(c.lng),
      openHours: c.openHours || null,
      phone: c.phone || null,
      website: c.website || null,
      amenities: c.amenities || {},
      source: c.source || 'Curated'
    }
    if (inCountryBounds(record)) {
      seenCoordName.add(`${normalizeFold(record.name)}:${record.lat.toFixed(4)},${record.lng.toFixed(4)}`)
      cafes.push(record)
    }
  }
}

// 2. OpenStreetMap Overpass snapshot around charging stations
let fetchedAt = null
if (existsSync(osmPath)) {
  const rawCafes = JSON.parse(readFileSync(osmPath, 'utf8'))
  fetchedAt = rawCafes.fetchedAt || null
  for (const el of rawCafes.elements || []) {
    const tags = el.tags || {}
    const name = (tags['name:vi'] || tags.name || '').trim()
    if (!name || isTestRecord(name)) continue

    let nearestStation = null
    let minMeters = Infinity
    for (const s of stations) {
      const m = haversineMeters({ lat: el.lat, lng: el.lng }, s)
      if (m < minMeters) {
        minMeters = m
        nearestStation = s
      }
    }
    if (!nearestStation || minMeters > 650) continue

    const dedupKey = `${normalizeFold(name)}:${el.lat.toFixed(4)},${el.lng.toFixed(4)}`
    if (seenCoordName.has(dedupKey)) continue
    seenCoordName.add(dedupKey)

    const address = buildAddress(tags)
    const country = nearestStation.country || 'VN'
    const province =
      extractProvince(country, address, tags['addr:city'], tags['addr:province']) ??
      nearestStation.province ??
      null

    const internet = String(tags.internet_access ?? '').toLowerCase()
    const hasWifi = ['wlan', 'yes', 'free', 'customers'].includes(internet)
    const hasPower = Boolean(
      tags['socket:type_f'] ||
        tags['socket:schuko'] ||
        tags['socket'] === 'yes' ||
        tags['power_supply'] === 'yes'
    )

    const cafe = {
      id: `osm-${el.osmType[0]}${el.osmId}`,
      country,
      name,
      brand: detectChainBrand(name, tags.brand),
      address,
      province,
      lat: Number(el.lat.toFixed(6)),
      lng: Number(el.lng.toFixed(6)),
      openHours: tags.opening_hours || null,
      phone: tags['contact:phone'] || tags.phone || null,
      website: tags['contact:website'] || tags.website || tags['contact:facebook'] || null,
      amenities: {
        ...(hasWifi ? { wifi: true } : {}),
        ...(hasPower ? { powerOutlets: true } : {}),
        ...(tags.air_conditioning === 'yes' ? { aircon: true } : {}),
        ...(tags.outdoor_seating === 'yes' ? { outdoor: true } : {}),
        ...(tags.parking && tags.parking !== 'no' ? { carParking: true } : {})
      },
      source: 'OpenStreetMap'
    }

    if (inCountryBounds(cafe)) {
      cafes.push(cafe)
    }
  }
}

cafes.sort((a, b) => a.name.localeCompare(b.name, 'vi'))

const output = {
  updatedAt: fetchedAt || new Date().toISOString(),
  cafes
}

writeFileSync(join(here, '..', 'public', 'data', 'cafes.json'), JSON.stringify(output, null, 2))
console.log('cafes:', cafes.length, 'chains:', cafes.filter((c) => c.brand).length)
