import { normalizeFold, readRawJson } from '../lib/normalize.mjs'

export function loadEvPower(rawDir) {
  const { items, observedOn, source } = readRawJson(rawDir, 'evpower.json')
  return items.map(({ name, address, lat, lng, current, active }) => {
    if (!['AC', 'DC'].includes(current) || typeof active !== 'boolean') {
      throw new Error('Dữ liệu EV Power không hợp lệ: ' + name)
    }
    const province = address
      .split(',')
      .at(-1)
      .trim()
      .replace(/^Tỉnh |^TP\. (?!Hồ Chí Minh)/, '')
    return {
      id:
        'evp-' +
        normalizeFold(name)
          .replace(/^evp +/, '')
          .replace(/[^a-z0-9]+/g, '-'),
      country: 'VN',
      brand: 'EV Power',
      owner: 'EV Power',
      name,
      address,
      lat,
      lng,
      province,
      current,
      status: active ? 'Đang hoạt động' : 'Tạm dừng',
      type: 'Chưa rõ',
      chargers: null,
      source,
      observedOn
    }
  })
}
