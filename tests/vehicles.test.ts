import { matchesNetwork, isVetcPartner } from '../src/utils/networks.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { VEHICLES, defaultScope, inScope, vehicleById, vehicleShares } from '../src/community/vehicles.ts'
import { cars } from '../src/utils/battery.ts'

test('vehicle ids are unique and trip models exist in the battery presets', () => {
  assert.equal(new Set(VEHICLES.map((v) => v.id)).size, VEHICLES.length)
  const names = new Set(cars.map(([name]) => name))
  for (const v of VEHICLES) if (v.tripModel) assert.ok(names.has(v.tripModel), v.tripModel)
})

test('vehicleById only accepts known ids', () => {
  assert.equal(vehicleById('wuling')?.brand, 'Wuling')
  assert.equal(vehicleById('<script>'), null)
  assert.equal(vehicleById(42), null)
})

test('non-VinFast owners default to stations outside VinFast', () => {
  assert.equal(defaultScope(null), 'all')
  assert.equal(defaultScope(vehicleById('vf8')), 'all')
  assert.equal(defaultScope(vehicleById('wuling')), 'others')
  assert.equal(defaultScope(vehicleById('datbike')), 'others')
})

test('inScope splits VinFast from third-party networks', () => {
  assert.ok(inScope('VinFast', 'vinfast'))
  assert.ok(!inScope('TMT-EGREEN', 'vinfast'))
  assert.ok(inScope('TMT-EGREEN', 'others'))
  assert.ok(!inScope('VinFast', 'others'))
  assert.ok(inScope('VinFast', 'all'))
})

test('vehicle stats stay hidden until enough members share', () => {
  assert.equal(vehicleShares({ wuling: 2, vf8: 2 }), null)
  const s = vehicleShares({ wuling: 3, vf8: 1, vf5: 1, bogus: 9 })
  assert.equal(s?.total, 5)
  assert.equal(s?.brands[0].brand, 'Wuling')
  assert.equal(s?.brands[0].share, 60)
  assert.equal(s?.nonVinFast, 60)
})

test('Mini EV và Bingo mặc định ngoài VinFast, giữ lựa chọn cả khi lên lịch trình', () => {
  for (const id of ['wuling-mini', 'wuling-bingo']) {
    const scope = defaultScope(vehicleById(id))
    assert.equal(scope, 'others')
    assert.equal(matchesNetwork('VinFast', scope), false)
    for (const brand of ['TMT-EGREEN', 'ESKY Charge', 'SolarEV', 'ChargeLink']) {
      assert.ok(matchesNetwork(brand, scope))
      assert.equal(matchesNetwork(brand, 'vetc'), isVetcPartner(brand))
    }
  }
})
