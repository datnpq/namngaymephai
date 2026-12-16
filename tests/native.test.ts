import assert from 'node:assert/strict'
import { test } from 'node:test'
import { appleMapsUrl, isExternalHref, parseAppLink } from '../src/native/links.ts'
import { isNewer, loadFreshData, looksValid, peekUpdatedAt, refreshData } from '../src/native/freshData.ts'
import { nativeApi } from '../src/native/bridge.ts'
import { directionsUrl, nearbyPlaceSearchUrl } from '../src/utils/directions.ts'
import { tripUrl } from '../src/utils/trip.ts'

test('parseAppLink đọc link trạm, quán và lịch trình như bản web', () => {
  assert.deepEqual(parseAppLink('https://namngaymephai.com/app/?station=sev-5'), {
    mode: 'stations', station: 'sev-5', place: null, trip: false, nearMe: false
  })
  assert.deepEqual(parseAppLink('https://www.namngaymephai.com/app/?mode=cafes&place=osm-node-1'), {
    mode: 'cafes', station: null, place: 'osm-node-1', trip: false, nearMe: false
  })
  assert.deepEqual(parseAppLink('https://namngaymephai.com/app?trip=1&nearme=1'), {
    mode: 'stations', station: null, place: null, trip: true, nearMe: true
  })
  // ?station= không áp dụng cho tab quán, giống bản web.
  assert.equal(parseAppLink('https://namngaymephai.com/app/?mode=food&station=sev-5')?.station, null)
})

test('parseAppLink bỏ qua link không thuộc app', () => {
  assert.equal(parseAppLink('https://namngaymephai.com/'), null)
  assert.equal(parseAppLink('https://namngaymephai.com/application'), null)
  assert.equal(parseAppLink('https://evil.example/app/?station=sev-5'), null)
  assert.equal(parseAppLink('http://namngaymephai.com/app/?station=sev-5'), null)
  assert.equal(parseAppLink('com.namngaymephai.app://callback'), null)
  assert.equal(parseAppLink('không phải link'), null)
})

test('isExternalHref: link ngoài, tel: và bản đồ rời WebView, link trong app thì ở lại', () => {
  assert.equal(isExternalHref(directionsUrl({ lat: 10.8, lng: 106.7 }), 'localhost'), true)
  assert.equal(isExternalHref('tel:19001234', 'localhost'), true)
  assert.equal(isExternalHref('mailto:a@b.c', 'localhost'), true)
  assert.equal(isExternalHref('https://namngaymephai.com/', 'localhost'), true)
  assert.equal(isExternalHref('https://localhost/?station=sev-5', 'localhost'), false)
  assert.equal(isExternalHref('capacitor://localhost/index.html', 'localhost'), false)
  assert.equal(isExternalHref('blob:https://localhost/abc', 'localhost'), false)
  assert.equal(isExternalHref('javascript:void(0)', 'localhost'), false)
})

test('appleMapsUrl đổi link chỉ đường và tìm quanh đây, giữ link Google khi có điểm dừng', () => {
  assert.equal(
    appleMapsUrl(directionsUrl({ lat: 10.8, lng: 106.7 })),
    'https://maps.apple.com/?daddr=10.8%2C106.7&dirflg=d'
  )
  const search = appleMapsUrl(nearbyPlaceSearchUrl({ lat: 10.8, lng: 106.7 }, 'quán ăn'))
  assert.ok(search)
  assert.equal(new URL(search).searchParams.get('q'), 'quán ăn')
  assert.equal(new URL(search).searchParams.get('sll'), '10.8,106.7')
  const a = { lat: 10.8, lng: 106.7 }
  const b = { lat: 11.9, lng: 108.4 }
  const direct = appleMapsUrl(tripUrl(a, b, []))
  assert.ok(direct)
  assert.equal(new URL(direct).searchParams.get('saddr'), '10.8,106.7')
  assert.equal(appleMapsUrl(tripUrl(a, b, [{ point: { lat: 11, lng: 107 } }] as Parameters<typeof tripUrl>[2])), null)
  assert.equal(appleMapsUrl('https://vetc.com.vn/'), null)
})

test('peekUpdatedAt đọc ngày cập nhật ở đầu file và từ chối trang HTML', () => {
  assert.equal(peekUpdatedAt('{"updatedAt":"2026-12-16T02:15:27.117Z","stations":[]}'), '2026-12-16T02:15:27.117Z')
  assert.equal(peekUpdatedAt('<!doctype html><html>'), null)
  assert.equal(peekUpdatedAt('{"updatedAt":"hôm qua"}'), null)
  assert.equal(isNewer('2026-12-16T02:15:27.117Z', '2026-12-13T16:48:19.738Z'), true)
  assert.equal(isNewer('2026-12-13T16:48:19.738Z', '2026-12-13T16:48:19.738Z'), false)
})

test('looksValid chặn dữ liệu rỗng hoặc sai dạng', () => {
  assert.equal(looksValid('stations', { stations: new Array(1500).fill({}) }), true)
  assert.equal(looksValid('stations', { stations: [] }), false)
  assert.equal(looksValid('cafes', { stations: new Array(1500).fill({}) }), false)
  assert.equal(looksValid('food', null), false)
})

test('ngoài app (web, Node) phần native không làm gì', async () => {
  assert.equal(await nativeApi(), null)
  assert.equal(await loadFreshData('stations'), null)
  await refreshData()
})
