import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { formatKm, haversineKm } from '../src/utils/distance.ts'
import { directionsUrl } from '../src/utils/directions.ts'
import { availableCount, pillarLabel, pillarSummary } from '../src/utils/pillars.ts'
import { brandKey, toGeoJSON } from '../src/data/stations.ts'
import type { Pillar, Station, StationsData } from '../src/types.ts'

const makePillar = (overrides: Partial<Pillar> = {}): Pillar => ({
  name: 'Trụ 1',
  vendor: null,
  model: null,
  power: 120,
  current: 'DC',
  status: 'available',
  connectors: [],
  ...overrides
})

const makeStation = (overrides: Partial<Station> = {}): Station => ({
  id: 'test-1',
  brand: 'EverCharge',
  owner: 'EverCharge',
  name: 'Trạm Test',
  address: '123 Lê Hồng Phong',
  type: 'Công cộng',
  mapAddress: '123 Lê Hồng Phong',
  status: 'Đang hoạt động',
  lat: 10.76,
  lng: 106.68,
  chargers: 2,
  pillars: [],
  ...overrides
})

describe('distance utils', () => {
  it('computes 0 km for identical coordinates and accurate Saigon-Hanoi distance', () => {
    assert.equal(haversineKm({ lat: 10.76, lng: 106.68 }, { lat: 10.76, lng: 106.68 }), 0)
    const km = haversineKm({ lat: 10.7769, lng: 106.7009 }, { lat: 21.0285, lng: 105.8542 })
    assert.ok(km > 1130 && km < 1160, `Expected ~1145 km, got ${km}`)
  })

  it('formats meters and kilometers cleanly', () => {
    assert.equal(formatKm(0.45), '450 m')
    assert.equal(formatKm(2.34), '2.3 km')
    assert.equal(formatKm(14.6), '15 km')
  })
})

describe('pillar utils', () => {
  it('summarizes pillar power/current groups and counts availability', () => {
    const pillars = [
      makePillar({ current: 'DC', power: 120, status: 'available' }),
      makePillar({ current: 'DC', power: 120, status: 'unavailable' }),
      makePillar({ current: 'AC', power: 22, status: 'available' })
    ]
    assert.equal(pillarLabel(pillars[0]), 'DC 120 kW')
    assert.equal(pillarLabel(makePillar({ current: null, power: null })), 'Trụ sạc')
    assert.equal(availableCount(pillars), 2)
    assert.equal(pillarSummary(pillars), 'DC 120 kW ×2 · AC 22 kW')
  })
})

describe('directions & stations helpers', () => {
  it('builds Google Maps directions URL and brand keys', () => {
    const station = makeStation({ lat: 10.762622, lng: 106.660172 })
    assert.equal(
      directionsUrl(station),
      'https://www.google.com/maps/dir/?api=1&destination=10.762622%2C106.660172'
    )
    assert.equal(brandKey('EV-One'), 'evone')
    assert.equal(brandKey('SolarEV'), 'solarev')
  })

  it('offsets coincident coordinates in toGeoJSON so overlapping stations stay clickable', () => {
    const a = makeStation({ id: 'a', lat: 10.887278, lng: 106.699623 })
    const b = makeStation({ id: 'b', lat: 10.887278, lng: 106.699623 })
    const c = makeStation({ id: 'c', lat: 10.9, lng: 106.7 })
    const geo = toGeoJSON([a, b, c])
    const [fa, fb, fc] = geo.features
    assert.notDeepEqual(fa.geometry.coordinates, fb.geometry.coordinates)
    assert.deepEqual(fc.geometry.coordinates, [106.7, 10.9])
  })

  it('validates public/data/stations.json invariants', () => {
    const data = JSON.parse(
      readFileSync(new URL('../public/data/stations.json', import.meta.url), 'utf8')
    ) as StationsData
    assert.ok(data.stations.length > 0)
    const ids = new Set(data.stations.map((s) => s.id))
    assert.equal(ids.size, data.stations.length)
    for (const s of data.stations) {
      assert.ok(s.lat >= 8 && s.lat <= 24, `lat out of range for ${s.id}`)
      assert.ok(s.lng >= 102 && s.lng <= 110, `lng out of range for ${s.id}`)
      assert.ok(s.name.length > 0, `empty name for ${s.id}`)
    }
  })
})
