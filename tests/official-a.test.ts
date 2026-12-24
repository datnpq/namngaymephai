import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addressKey, mergeOfficial } from '../scripts/providers/official-a.mjs'

// 0,001 độ vĩ khoảng 111 m.
const old = (id: string, extra = {}) => ({
  id, name: id, brand: 'Bit Charge', lat: 21, lng: 105.8, province: 'Hà Nội', address: 'Hà Nội',
  country: 'VN', vehicle: 'car', type: 'Chưa rõ', status: 'Chưa rõ', chargers: null, ...extra
})
const row = (id: string, extra = {}) => ({
  id, name: id, address: `${id} đường Mới, Hà Nội`, province: 'Hà Nội', lat: 21, lng: 105.8, ...extra
})
const source = (items: object[], extra = {}) => ({
  label: 'BITCHARGE', brand: 'Bit Charge', prefix: 'bitc', url: 'https://example.com/ban-do',
  observedOn: '2026-12-24', items, ...extra
})
const merge = (stations: object[], items: object[], extra = {}) => mergeOfficial(stations, [source(items, extra)])
const ids = (stations: { id: string }[]) => stations.map(s => s.id)

test('Cùng mạng trong 150 m là một trạm, chỉ điền chỗ trống', () => {
  const [s, ...rest] = merge([old('a')], [row('1', { lat: 21.001, conn: 'DC:2*60+AC:2*7' })])
  assert.equal(rest.length, 0)
  assert.deepEqual([s.id, s.name, s.lat], ['a', 'a', 21])
  assert.equal(s.address, '1 đường Mới, Hà Nội')
  assert.deepEqual([s.maxPowerKw, s.acPowerKw, s.current], [60, 7, 'DC'])
  assert.equal(s.specsUrl, 'https://example.com/ban-do')
})

test('Không ghi đè địa chỉ, công suất đã có và không sửa dữ liệu đầu vào', () => {
  const input = old('a', { address: '9 Phố Cũ, Hà Nội', maxPowerKw: 40 })
  const [s] = merge([input], [row('1', { conn: 'DC:2*60' })])
  assert.deepEqual([s.address, s.maxPowerKw, s.specsUrl, s.addressUrl], ['9 Phố Cũ, Hà Nội', 40, undefined, undefined])
  const blank = old('a')
  merge([blank], [row('1', { conn: 'DC:2*60' })])
  assert.equal(blank.address, 'Hà Nội')
})

test('Quá 150 m, khác địa chỉ thì là trạm mới với quyền vào chưa xác minh', () => {
  const result = merge([old('a')], [row('1', { lat: 21.0015 })])
  assert.deepEqual(ids(result), ['a', 'bitc-1'])
  assert.deepEqual([result[1].type, result[1].status, result[1].access, result[1].maxPowerKw],
    ['Chưa rõ', 'Chưa rõ', 'unverified', undefined])
})

test('Khác mạng ở cùng bãi xe là hai trạm', () => {
  assert.deepEqual(ids(merge([old('a', { brand: 'EverCharge' })], [row('1')])), ['a', 'bitc-1'])
})

test('Địa chỉ trùng thắng trạm gần hơn, kể cả khi ghim lệch hơn 150 m', () => {
  const stations = [
    old('toa-901', { address: 'Tòa 901, KĐT Starlake, Hà Nội' }),
    old('toa-903', { address: 'Tòa 903, KĐT Starlake, Hà Nội', lat: 21.006 })
  ]
  const result = merge(stations, [
    row('903', { address: 'Tòa 903, KĐT Starlake, TP. Hà Nội', conn: 'AC:2*22' }),
    row('901', { address: 'Tòa 901, KĐT Starlake, Hà Nội', lat: 21.0005, conn: 'AC:2*11' })
  ])
  assert.deepEqual(result.map((s: { maxPowerKw: number }) => s.maxPowerKw), [11, 22])
})

test('Địa chỉ giống nhau ở nơi khác hẳn không gộp', () => {
  const far = old('a', { address: '1 Trần Phú, Hà Nội', lat: 21.1 })
  assert.equal(merge([far], [row('1', { address: '1 Trần Phú, Hà Nội' })]).length, 2)
})

test('Địa chỉ chỉ có tên tỉnh hoặc phường không dùng để ghép', () => {
  assert.equal(addressKey('Hà Nội'), null)
  assert.equal(addressKey('Phường Tân Uyên, Quận 9'), null)
  assert.equal(addressKey('Số 01 Đường Trần Phú, P. 1, TP. Huế'), addressKey('1 Trần Phú, Phường 1, Huế'))
  assert.equal(merge([old('a', { lat: 21.01 })], [row('1', { address: 'Hà Nội' })]).length, 2)
})

test('Hai dòng cùng nguồn không gộp với nhau, trạm cũ chỉ ghép một lần', () => {
  const result = merge([old('a')], [row('xa', { lat: 21.001 }), row('gan', { lat: 21.0001 }), row('gan-2', { lat: 21.0001 })])
  assert.deepEqual(ids(result), ['a', 'bitc-xa', 'bitc-gan-2'])
  assert.equal(result[0].address, 'gan đường Mới, Hà Nội')
})

test('Trạm xe máy không ghép vào trạm ô tô', () => {
  assert.equal(merge([old('a')], [row('1', { vehicle: 'bike' })]).length, 2)
})

test('sameAs ghép đúng ID, đổi mạng chỉ khi đang là Khác, và báo lỗi khi ID mất', () => {
  const items = [row('1', { sameAs: 'a' })]
  assert.equal(merge([old('a', { brand: 'Khác', lat: 21.01 })], items)[0].brand, 'Bit Charge')
  assert.equal(merge([old('a', { brand: 'EVIA', lat: 21.01 })], items)[0].brand, 'EVIA')
  assert.throws(() => merge([old('b')], items), /sameAs a/)
})

test('Nguồn chỉ bổ sung không tạo trạm; tọa độ, công suất sai và ID trùng bị chặn', () => {
  assert.throws(() => merge([], [row('1')], { fillOnly: true }), /chỉ dùng để bổ sung/)
  assert.throws(() => merge([], [row('1', { lng: 20.8 })]), /tọa độ/)
  assert.throws(() => merge([], [row('1', { conn: 'DC:2*900' })]), /công suất/)
  assert.throws(() => merge([], [row('1'), row('1')]), /trùng ID/)
})
