import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  badgesFor,
  cleanNickname,
  defaultNickname,
  levelFor,
  reportsMatch,
  validateReport
} from '../src/community/rules.ts'

describe('community levels', () => {
  it('keeps existing ranks and extends the progression above Trùm sò', () => {
    assert.equal(levelFor(0).level.name, 'Lính mới')
    assert.equal(levelFor(49).level.name, 'Lính mới')
    assert.equal(levelFor(50).level.name, 'Dân phượt')
    assert.equal(levelFor(200).level.name, 'Thổ địa')
    const top = levelFor(900)
    assert.equal(top.level.name, 'Trùm sò')
    assert.equal(top.next?.min, 1000)
    assert.equal(top.progress, 0.8)
    assert.equal(levelFor(1000).level.name, 'Hoa tiêu')
    assert.equal(levelFor(2500).level.name, 'Thuyền trưởng')
    assert.equal(levelFor(5000).next, null)
    assert.equal(levelFor(5000).progress, 1)
  })

  it('computes progress toward the next level', () => {
    assert.equal(levelFor(125).progress, 0.5)
  })
})

describe('community badges', () => {
  it('caps progress and keeps the first camping milestone after removal', () => {
    const stats = { reportCount: 0, confirmedCount: 0, firstCount: 0, visits: 4, campBonus: true }
    const badges = badgesFor(stats)
    assert.deepEqual(badges.filter(b => b.earned).map(b => b.id), ['first-charge', 'dan-camping'])
    assert.equal(badges.find(b => b.id === 'road-trip')?.current, 4)
    assert.equal(badges.find(b => b.id === 'camp-scout')?.current, 0)
    const full = badgesFor({ reportCount: 50, confirmedCount: 12, firstCount: 3,
      visits: 20, camps: 11, approved: 5, hasVehicle: true })
    assert.equal(new Set(full.map(b => b.id)).size, 16)
    assert.ok(full.every(b => b.earned && b.current === b.goal))
  })
  it('awards Thợ săn trụ after 5 reports', () => {
    const before = badgesFor({ reportCount: 4, confirmedCount: 0, firstCount: 0 })
    const after = badgesFor({ reportCount: 5, confirmedCount: 0, firstCount: 0 })
    assert.equal(before.find((b) => b.id === 'tho-san-tru')?.earned, false)
    assert.equal(after.find((b) => b.id === 'tho-san-tru')?.name, 'Thợ săn trụ')
    assert.equal(after.find((b) => b.id === 'tho-san-tru')?.earned, true)
  })
})

describe('pillar report validation', () => {
  it('accepts a sane report and rounds kW', () => {
    assert.deepEqual(validateReport({ stationId: 'dl-14900', pillars: 4, maxKw: '60.04', current: 'DC' }), {
      stationId: 'dl-14900', pillars: 4, maxKw: 60, current: 'DC'
    })
  })

  it('rejects out-of-range or malformed input', () => {
    assert.equal(typeof validateReport({ stationId: 'dl-1', pillars: 0, maxKw: 60, current: 'DC' }), 'string')
    assert.equal(typeof validateReport({ stationId: 'dl-1', pillars: 2.5, maxKw: 60, current: 'DC' }), 'string')
    assert.equal(typeof validateReport({ stationId: 'dl-1', pillars: 2, maxKw: 900, current: 'DC' }), 'string')
    assert.equal(typeof validateReport({ stationId: 'dl-1', pillars: 2, maxKw: 60, current: 'XX' }), 'string')
    assert.equal(typeof validateReport({ stationId: '<script>', pillars: 2, maxKw: 60, current: 'AC' }), 'string')
    assert.equal(typeof validateReport(null), 'string')
  })
})

describe('report matching', () => {
  it('matches within 10% kW tolerance', () => {
    assert.equal(reportsMatch({ pillars: 2, maxKw: 60, current: 'DC' }, { pillars: 2, maxKw: 64, current: 'DC' }), true)
    assert.equal(reportsMatch({ pillars: 2, maxKw: 7, current: 'AC' }, { pillars: 2, maxKw: 8.8, current: 'AC' }), true)
  })

  it('does not match different pillar counts, currents or far-off power', () => {
    assert.equal(reportsMatch({ pillars: 2, maxKw: 60, current: 'DC' }, { pillars: 3, maxKw: 60, current: 'DC' }), false)
    assert.equal(reportsMatch({ pillars: 2, maxKw: 60, current: 'DC' }, { pillars: 2, maxKw: 60, current: 'AC' }), false)
    assert.equal(reportsMatch({ pillars: 2, maxKw: 30, current: 'DC' }, { pillars: 2, maxKw: 60, current: 'DC' }), false)
  })
})

describe('nicknames', () => {
  it('uses the Vietnamese given name and never an email', () => {
    assert.equal(defaultNickname('Ngô Phan Quốc Đạt'), 'Đạt')
    assert.equal(defaultNickname('someone@example.com'), 'Phượt thủ')
    assert.equal(defaultNickname(null), 'Phượt thủ')
    assert.equal(defaultNickname('An Nguyễn', 'apple.com'), 'An')
  })

  it('validates custom nicknames', () => {
    assert.equal(cleanNickname('  Đạt   EV  '), 'Đạt EV')
    assert.equal(cleanNickname('a'), null)
    assert.equal(cleanNickname('<b>hi</b>'), null)
  })
})
