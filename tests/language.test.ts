import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveLanguage, setLanguage, tr, locale } from '../src/i18n/index.ts'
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
