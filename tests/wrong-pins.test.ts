import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Station } from '../src/types.ts'
import { stationDirectionsUrl } from '../src/utils/directions.ts'
import { chargeStops } from '../src/utils/battery.ts'

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const stations: Station[] = read('public/data/stations.json').stations
const pins: Record<string, string> = read('scripts/raw/dilab-wrong-pins.json')

test('Stations with a known wrong pin are flagged, and only while the pin is unchanged', () => {
  const flagged = stations.filter(s => s.pinSuspect)
  assert.ok(flagged.length > 250)
  for (const s of flagged) {
    assert.equal(pins[s.id], `${s.lat},${s.lng}`)
    assert.ok(s.accessNote)
  }
  for (const s of stations) if (pins[s.id] === `${s.lat},${s.lng}`) assert.equal(s.pinSuspect, true)
})

test('A suspect pin is never a planned stop, and directions use the address', () => {
  const point = { ...stations.find(s => s.pinSuspect)!, vehicle: 'car', type: 'Công cộng', status: 'Đang hoạt động', brand: 'EverCharge', availability: undefined } as Station
  const battery = { model: 'test', range: 300, start: 50, reserve: 15, target: 80 }
  assert.equal(chargeStops([{ point, km: 5, offset: 0 }], 10, battery, 'all', 3).length, 0)
  assert.match(stationDirectionsUrl(point), /search\/\?api=1&query=/)
  assert.match(stationDirectionsUrl({ ...point, pinSuspect: undefined }), /dir\/\?api=1&destination=/)
})
