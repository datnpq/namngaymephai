import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mergeOfficial } from '../scripts/providers/official-b.mjs'

const base = { id: 'old', brand: 'HM Charging', name: 'Trạm cũ', province: 'Hà Nội', address: 'Hà Nội', lat: 21, lng: 105.8, chargers: null }
const row = { id: 'new', brand: 'HM Charging', name: 'Trạm mới', province: 'Hà Nội', address: '10 Nguyễn Phong Sắc, Hà Nội', lat: 21, lng: 105.8, chargers: 2, maxPowerKw: 24 }
const merge = (existing: object[], ...items: object[]) =>
  mergeOfficial(existing, { label: 'Nguồn', url: 'https://example.com/', observedOn: '2026-12-24', items })
const ids = (stations: { id: string }[]) => stations.map(s => s.id)

test('Cùng hãng trong 150 m giữ mã cũ và chỉ điền trường trống', () => {
  const [station, ...rest] = merge([{ ...base, maxPowerKw: 60 }], { ...row, lat: 21.0012 })
  assert.equal(rest.length, 0)
  assert.deepEqual(
    [station.id, station.name, station.lat, station.maxPowerKw, station.chargers, station.address, station.addressUrl],
    ['old', 'Trạm cũ', 21, 60, 2, row.address, 'https://example.com/'])
  assert.deepEqual(ids(merge([base], { ...row, lat: 21.0015 })), ['old', 'new'])
})

test('Khác hãng cùng bãi xe là hai trạm', () => {
  assert.deepEqual(ids(merge([{ ...base, brand: 'VinFast' }], row)), ['old', 'new'])
})

test('Trùng địa chỉ có số nhà là một trạm, địa chỉ chỉ có tỉnh thì không', () => {
  const far = { ...row, lat: 21.01 }
  assert.deepEqual(ids(merge([{ ...base, address: '10 Nguyen Phong Sac - Hà Nội' }], far)), ['old'])
  assert.deepEqual(ids(merge([base], { ...far, address: 'Hà Nội' })), ['old', 'new'])
})

test('Hai trạm sát nhau trong cùng danh sách ghép một-một, gần nhất trước', () => {
  const result = merge([base], { ...row, id: 'b', lat: 21.0005, chargers: 9 }, { ...row, id: 'a', chargers: 1 })
  assert.deepEqual(ids(result), ['old', 'b'])
  assert.equal(result[0].chargers, 1)
})

test('Dòng không tọa độ không bao giờ tạo trạm mới', () => {
  const update = { id: 'old', brand: 'HM Charging', address: '1 Lê Duẩn' }
  assert.equal(merge([base], update)[0].address, '1 Lê Duẩn')
  assert.throws(() => merge([base], { ...update, id: 'missing' }), /đối chiếu/)
  assert.throws(() => merge([base], { ...update, brand: 'SCPAY' }), /đối chiếu/)
})
