import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mergeTramEv } from '../scripts/providers/tramev-curated.mjs'
import type { Station } from '../src/types.ts'

const source = { url: 'https://example.com', observedOn: '2026-12-25' }
const row = ['Trạm A', 10.5, 106.5, 'Tiền mặt', 'Long An', 'DC:2*120+AC:1*7']

test('Trạm EV không suy ra mạng từ tiền mặt, không cộng công suất và không đếm cổng thành trụ', () => {
  const [site] = mergeTramEv([], { ...source, rows: [row, row] })
  assert.equal(site.brand, 'Khác')
  assert.equal(site.maxPowerKw, 120)
  assert.equal(site.acPowerKw, 7)
  assert.equal(site.chargers, null)
  assert.equal(site.tramEvPorts, 'DC 2 × 120 kW · AC 1 × 7 kW')
  assert.equal(mergeTramEv([site], { ...source, rows: [row] }).length, 1)
})

test('Bổ sung đúng ID, không chuyển thông số sang trạm gần đó hoặc ghi đè cấu hình khác', () => {
  const data = { ...source, rows: [['Trạm A', 10.5, 106.5, 'SmartCharge', 'Long An', 'AC:2*7', 'old']] }
  const point = { name: 'Trạm A', lat: 10.5, lng: 106.5, brand: 'SmartCharge', id: 'old' }
  for (const extra of [{ id: 'other' }, { name: 'Trạm B' }, { maxPowerKw: 60 }, { vehicle: 'bike' }]) {
    const input = [{ ...point, ...extra }]
    assert.deepEqual(mergeTramEv(input, data), [{ ...point, ...extra }])
  }
  assert.deepEqual(mergeTramEv([], data), [])
  const [site] = mergeTramEv([point], data)
  assert.equal(site.id, 'old')
  assert.equal(site.maxPowerKw, 7)
  assert.equal(site.tramEvUrl, source.url)
})

test('Trạm EV giữ nguồn và quyền vào chưa xác minh, kể cả ChargeLink ngoài danh sách chính thức', () => {
  const { stations } = JSON.parse(readFileSync(new URL('../public/data/stations.json', import.meta.url), 'utf8')) as { stations: Station[] }
  const sites = stations.filter(s => s.id.startsWith('tev-'))
  assert.ok(sites.some(s => s.brand === 'ChargeLink'))
  assert.ok(sites.some(s => s.venueBrand === 'Ford' && s.province === 'Gia Lai'))
  assert.ok(sites.every(s => s.sourceLabel === 'Trạm EV' && s.type === 'Chưa rõ' &&
    s.status === 'Chưa rõ' && s.access && s.tramEvPorts && s.maxPowerKw && s.chargers === null))
  assert.ok(stations.some(s => s.tramEvUrl && s.tramEvPorts))
})
