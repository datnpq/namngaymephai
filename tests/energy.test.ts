import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseAppLink } from '../src/native/links.ts'
import { looksValid } from '../src/native/freshData.ts'
import { entryType } from '../src/measurement.ts'
import type { Place } from '../src/types.ts'

for (const kind of ['fuel', 'swap'] as const) {
  test(kind + ' — dữ liệu độc lập, đúng tọa độ, không lặp mã và điểm', () => {
    const data = JSON.parse(readFileSync(new URL('../public/data/' + kind + '.json', import.meta.url), 'utf8'))
    assert.ok(looksValid(kind, data))
    const places: Place[] = data.places
    assert.equal(new Set(places.map(p => p.id)).size, places.length)
    assert.equal(new Set(places.map(p => [p.lat,p.lng].join(','))).size, places.length)
    for (const p of places) {
      assert.equal(p.kind, kind)
      assert.ok(p.name && p.lat > 8 && p.lat < 24 && p.lng > 102 && p.lng < 110)
      if (p.nearStationId) assert.ok(p.nearStationKm != null && p.nearStationKm <= 0.8)
      if (kind === 'swap') {
        assert.ok(p.brand === 'Selex' || p.brand === 'VinFast')
        assert.ok(p.tags?.includes(p.brand))
        if (p.brand === 'VinFast') assert.match(p.sourcePath ?? '', /^\/.*tu-doi-pin-vinfast/)
        assert.doesNotMatch(p.name + ' ' + p.address, /nội bộ|văn phòng/i)
      }
    }
    if (kind === 'swap') assert.equal(new Set(places.map(p => p.brand)).size, 2)
    if (kind === 'fuel') {
      assert.ok(places.some(p => p.tags?.includes('RON95')))
      assert.ok(places.some(p => !p.tags?.length))
    }
  })
  test(kind + ' — liên kết mở đúng lớp bản đồ', () => {
    const url = new URL('https://namngaymephai.com/app/?mode=' + kind)
    assert.equal(entryType(url), kind)
    url.searchParams.set('place', 'sample')
    const link = parseAppLink(url.href)
    assert.equal(link?.mode, kind)
    assert.equal(link?.place, 'sample')
    assert.equal(link?.station, null)
  })
}
