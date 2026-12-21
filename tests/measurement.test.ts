import test from 'node:test'
import assert from 'node:assert/strict'
import { canMeasure, cleanEntry, cohortEvent, entryType, safeLocation, safeReferrer, vnDay } from '../src/measurement.ts'

const live = 'https://namngaymephai.com/'
test('GA4 production only, including home and map, excluding QA and previews', () => {
  for (const url of [live, live + 'app/']) {
    assert.ok(canMeasure(new URL(url), true, false, false))
    assert.ok(!canMeasure(new URL(url), false, false, false))
    assert.ok(!canMeasure(new URL(url), true, true, false))
    assert.ok(!canMeasure(new URL(url), true, false, true))
  }
  for (const url of ['https://localhost', 'http://127.0.0.1:5173', 'https://test.pages.dev', live.slice(0,-1) + '.example.com']) {
    assert.ok(!canMeasure(new URL(url), true, false, false))
  }
})

test('GA4 only retains campaign slugs, never free text, referrer paths or coordinates', () => {
  const ref = live + '?utm_source=zalo&utm_medium=social&utm_campaign=ev_map&utm_content=a@b.com&q=secret#map'
  assert.equal(safeLocation(new URL(ref)), live + '?utm_source=zalo&utm_medium=social&utm_campaign=ev_map')
  assert.equal(safeLocation(new URL(live+'app/?lat=1&lng=2&uid=abc'), ref), live+'app/?utm_source=zalo&utm_medium=social&utm_campaign=ev_map')
  assert.equal(safeLocation(new URL(live+'app/?utm_source=facebook'), ref), live+'app/?utm_source=facebook')
  assert.equal(safeLocation(new URL(live+'app/'), 'https://other.test/?utm_source=abc'), live+'app/')
  assert.equal(safeReferrer('https://other.test/users/secret?q=user'), 'https://other.test/')
  assert.equal(safeReferrer('invalid'), '')
  assert.equal(entryType(new URL(live+'app/?trip=1')), 'trip')
  assert.equal(entryType(new URL(live+'app/?mode=food')), 'food')
  assert.equal(entryType(new URL(live+'app/?mode=secret')), 'stations')
})

test('exact return days in Vietnam once per browser across home and app', () => {
  const values = new Map<string, string>()
  const storage = { getItem: (k: string) => values.get(k) ?? null, setItem: (k:string,v:string) => values.set(k,v) }
  const t = Date.parse('2026-12-21T16:59:59Z')
  assert.equal(vnDay(t + 1000), vnDay(t) + 1)
  assert.equal(cohortEvent(storage, t), 'cohort_start')
  assert.equal(cohortEvent(storage, t), null)
  for (let d = 1; d <= 31; d++) {
    const now = t + d * 86400000
    assert.equal(cohortEvent(storage, now), [1,7,30].includes(d) ? 'return_d'+d : null)
    assert.equal(cohortEvent(storage, now), null)
  }
})

test('automatic tag sees only campaign and navigation keys before startup', () => {
  assert.equal(cleanEntry(new URL(live+'app/?station=sev-5&email=test&lat=12&trip=1&q=test#1,2')),live+'app/?station=sev-5&trip=1')
  assert.equal(cleanEntry(new URL(live+'app/?mode=food&place=osm-node-123&nearme=1')),live+'app/?place=osm-node-123&mode=food&nearme=1')
  assert.equal(cleanEntry(new URL(live+'?utm_source=threads&analytics=on&q=secret#faq')),live+'?utm_source=threads#faq')
})
