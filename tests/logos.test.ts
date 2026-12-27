import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { getBrandMeta, REGISTERED_BRANDS, VETC_LOGO } from '../src/utils/brands.ts'
import { CHARGING_APPS } from '../src/utils/chargingApps.ts'
import { SUBMISSION_BRANDS } from '../src/community/submissions.ts'

const bytes = (logo: string) => readFileSync(new URL('../public' + logo, import.meta.url))

describe('logo các hãng', () => {
  it('mọi ứng dụng sạc có logo thật, không phải chữ viết tắt', () => {
    for (const app of CHARGING_APPS) {
      const logo = getBrandMeta(app.brand).logo
      assert.notEqual(logo, getBrandMeta('Khác').logo, app.name)
      assert.ok(!bytes(logo).toString('latin1').includes('<text '), app.name)
    }
  })
  it('file logo tồn tại và đủ nhẹ cho app điện thoại', () => {
    for (const { name, logo } of REGISTERED_BRANDS) {
      const size = bytes(logo).length
      assert.ok(size > 0 && size < 80_000, `${name}: ${size} byte`)
    }
  })
  it('logo VETC có nền riêng nên thấy được trên nền trắng', () => {
    // PNG byte 25 là kiểu màu: 4 và 6 có kênh trong suốt.
    assert.ok(![4, 6].includes(bytes(VETC_LOGO)[25]))
    assert.ok(!bytes(VETC_LOGO).includes('tRNS'))
  })
  it('mạng ở Lào, Campuchia có logo nhưng không vào danh sách báo trạm mới', () => {
    assert.notEqual(getBrandMeta('Khmer EV').logo, getBrandMeta('Khác').logo)
    assert.ok(!SUBMISSION_BRANDS.some((b) => b.key === 'khmerev'))
  })
  it('mọi nút lọc nhanh mạng sạc đều có logo thật', () => {
    const source = readFileSync(new URL('../src/components/NetworkScope.tsx', import.meta.url), 'utf8')
    const names = [...source.match(/\{\[(.*)\]\.map\(name/)![1].matchAll(/'([^']+)'/g)].map((m) => m[1])
    assert.ok(names.length >= 4)
    for (const name of names) assert.notEqual(getBrandMeta(name).logo, getBrandMeta('Khác').logo, name)
    assert.match(source, /src=\{getBrandMeta\(name\)\.logo\}/)
  })
})
