import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mergeDirectory, powerSpecs } from '../scripts/providers/rv.mjs'
import type { Station } from '../src/types.ts'
import { matchesCharge } from '../src/utils/pillars.ts'

test('Đọc công suất lớn nhất, không cộng các cổng và không suy dòng từ GB/T', () => {
  assert.deepEqual(powerSpecs('DC:2*120+2*60+AC:2*11'), {
    current: 'DC', maxPowerKw: 120, acPowerKw: 11
  })
  assert.equal(powerSpecs('GBT:2*60').current, undefined)
  assert.equal(powerSpecs('AC:0*22'), null)
  assert.equal(powerSpecs('DC:1*900'), null)
})

test('Chỉ ghép đúng trạm và giữ thông số gốc nếu đã có', () => {
  const base = { name: 'Trạm A', province: 'Hà Nội', brand: 'VinFast', lat: 21, lng: 106 }
  const data = { rows: [['Trạm A', 21, 106, 'VinFast', 'DC:2*120', 'Hà Nội']] }
  const merge = (extra = {}) => mergeDirectory([{...base, id: 'a', ...extra}], data)[0]
  assert.equal(merge().maxPowerKw, 120)
  assert.equal(merge({maxPowerKw:60}).maxPowerKw, 60)
  assert.equal(merge({name:'Trạm B'}).maxPowerKw, undefined)
  assert.equal(merge({lat:21.01}).maxPowerKw, undefined)
  assert.equal(merge({brand:'EVIA'}).maxPowerKw, undefined)
})

test('Trạm đa dòng điện tìm được bằng cả AC và DC, điểm khảo sát không tự thành công cộng', () => {
  const stations: Station[] = JSON.parse(readFileSync(new URL('../public/data/stations.json', import.meta.url), 'utf8')).stations
  const mixed = stations.find(s => s.acPowerKw && s.current === 'DC')
  assert.ok(mixed)
  assert.ok(matchesCharge({...mixed, pillars: []}, 'ac'))
  assert.ok(matchesCharge({...mixed, pillars: []}, 'dc'))
  const sites = stations.filter(s => s.id.startsWith('rv-') && s.sourceLabel === 'Renewable Vietnam')
  assert.ok(sites.length > 0)
  assert.ok(sites.every(s => s.access && s.type !== 'Công cộng' && s.source && s.maxPowerKw))
  assert.ok(sites.some(s => s.venueBrand === 'Ford' && s.addressUrl))
})

test('ChargeLink giữ ID cũ, hai trạm Cát Lái và công suất riêng từng trụ', () => {
  const stations: Station[] = JSON.parse(readFileSync(new URL('../public/data/stations.json', import.meta.url), 'utf8')).stations
  const points = stations.filter(s => s.brand === 'ChargeLink' && !s.id.startsWith('tev-'))
  assert.ok(points.length >= 15)
  assert.ok(points.every(s => s.source?.startsWith('https://app.chargelink.vn/tram-sac/') && s.type === 'Công cộng'))
  assert.equal(points.find(s => s.id === 'rv-0a493166945e3d')?.name, '15 Trương Văn Bang')
  assert.ok(points.some(s => s.address.startsWith('2A Trương Văn Bang')))
  const rg = points.find(s => s.id === 'rv-d25675e0f6caae')
  assert.equal(rg?.maxPowerKw, 120)
  assert.deepEqual(rg?.pillars.map(p => p.power), [120, 60])
})
