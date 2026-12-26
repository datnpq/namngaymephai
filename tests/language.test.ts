import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveLanguage, setLanguage, tr, locale, placeName } from '../src/i18n/index.ts'
import { badgesFor, LEVELS } from '../src/community/rules.ts'
import { visitVehicles, payments, accessLabels } from '../src/community/visits.ts'
import { stationShareUrl, placeShareUrl } from '../src/utils/share.ts'

test('Explicit language takes precedence over preference, Vietnamese by default', () => {
  assert.equal(resolveLanguage(null, null), 'vi')
  assert.equal(resolveLanguage('en','vi'), 'en')
  assert.equal(resolveLanguage('vi','en'), 'vi')
  assert.equal(resolveLanguage('other','en'), 'en')
  assert.equal(resolveLanguage(null,'other'), 'vi')
})

test('Local Right translates charging, camping, filters, accessibility and route estimates', t => {
  t.after(() => setLanguage('vi'))
  setLanguage('en')
  assert.equal(locale, 'en-GB')
  assert.equal(tr('Nằm Ngay Mé Phải'), 'Local Right')
  assert.equal(tr('Mở bản đồ'), 'Open map')
  assert.equal(tr('Loại xe'), 'Vehicle')
  assert.equal(tr('Đóng bộ lọc'), 'Close filters')
  assert.equal(tr('Công cộng'), 'Public')
  assert.equal(tr('Đỗ xe qua đêm'), 'Overnight parking')
  assert.equal(tr('Đến bãi 55% → Sáng hôm sau 45%. Không tính sạc tại bãi.'),
    'At campsite 55% → Next morning 45%. Assumes no charging on site.')
  assert.equal(tr('Sạc đến 80% mỗi lần · Giữ lại 15%'), 'Charge to 80% per stop · Reserve 15%')
  assert.equal(tr('1 lần sạc · Còn 41% khi đến'), '1 charging stop · 41% on arrival')
  assert.equal(tr('313 km · ~5g 52p'),'313 km · ~5h 52m')
  assert.equal(tr('Đà Lạt'), 'Đà Lạt')
  assert.match(stationShareUrl('abc'), /station=abc&lang=en$/)
  assert.match(placeShareUrl({kind:'camping',id:'abc'}), /mode=camping&place=abc&lang=en$/)
  setLanguage('vi')
  assert.equal(tr('Nằm Ngay Mé Phải'), 'Nằm Ngay Mé Phải')
  assert.equal(tr('Tạm dừng'), 'Tạm dừng')
  assert.match(stationShareUrl('abc'), /station=abc$/)
})

test('English UI handles compound station labels and generated campsite names', t => {
  t.after(() => setLanguage('vi'))
  setLanguage('en')
  assert.equal(tr('Sạc ô tô · Mở 24/7 · chưa có số trụ, kW'),
    'Car charging · Open 24/7 · Charger count and power unknown')
  assert.equal(tr('1 trụ · AC 22 kW · cộng đồng báo'), '1 charger · AC 22 kW · community reported')
  assert.equal(tr('1 trụ: 1 DC 120 kW'), '1 charger: 1 DC 120 kW')
  assert.equal(tr('Sạc thường · tối đa 7,4 kW'), 'Standard charging · up to 7.4 kW')
  assert.equal(tr('1 trạm sạc'), '1 charger')
  assert.equal(tr('1 điểm dừng'), '1 stop')
  assert.equal(tr('1,001 stations'), '1,001 stations')
  assert.equal(tr('1 places to eat'), '1 place to eat')
  const site = {kind: 'camping', name:'Điểm Camping · Lâm Đồng', province:'Lâm Đồng'}
  assert.equal(placeName(site),'Campsite · Lâm Đồng')
  assert.equal(placeName({...site,name:'Điểm Hẹn'}),'Điểm Hẹn')
  setLanguage('vi')
  assert.equal(placeName(site),site.name)
})

test('English community labels cover vehicle choices, badges and leaderboard counts', t => {
  t.after(() => setLanguage('vi'))
  setLanguage('en')
  for (const badge of badgesFor({ reportCount: 0, confirmedCount: 0, firstCount: 0 })) {
    assert.notEqual(tr(badge.name), badge.name)
    assert.notEqual(tr(badge.description), badge.description)
  }
  for (const level of LEVELS) assert.notEqual(tr(level.name), level.name)
  const choices = [...visitVehicles.map(v => v.label), ...payments, ...Object.values(accessLabels)]
  for (const label of choices) assert.doesNotMatch(tr(label), /[ạ-ỹđĐà-ü]/u, label)
  assert.equal(tr('BYD dòng khác (chưa rõ mẫu)'), 'Other BYD (model unknown)')
  assert.equal(tr('Chưa xác nhận'), 'Awaiting confirmation')
  assert.deepEqual(['Chính chủ', 'Thợ săn trụ', 'Người mở đường', 'Mắt thần', 'Dân Camping'].map(s => tr(s)),
    ['My EV', 'Charger hunter', 'Pathfinder', 'Eagle eye', 'Camper'])
  assert.equal(tr('1 trạm mới'), '1 new station')
  assert.equal(tr('1 lần báo số trụ'), '1 charger report')
  assert.equal(tr('11 lần báo số trụ'), '11 charger reports')
  setLanguage('vi')
  for (const label of choices) assert.equal(tr(label), label)
})
