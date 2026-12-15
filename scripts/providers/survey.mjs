import { readRawJson } from '../lib/normalize.mjs'

// Chỉ thay thế điểm đã đối chiếu thủ công, giữ mã trong liên kết đã chia sẻ.
export function addSurvey(rawDir, existing) {
  const stations = new Map(existing.map(s => [s.id, s]))
  if (stations.size !== existing.length) throw new Error('Trùng mã trạm ban đầu')
  for (const key of ['hm', 'futa', 'tmt', 'oj', 'df', 'evia', 'esky']) {
    const { label, url, observedOn, specsUrl, items } = readRawJson(rawDir, key + '.json')
    for (const row of items) {
      const id = key === 'hm' ? row.id : key + '-' + row.id
      const previous = id === 'evia-cu-chi-2' ? stations.get('dl-29132') : undefined
      if (previous && (previous.brand !== 'EVIA' || previous.source ||
          Math.hypot(row.lat - previous.lat, row.lng - previous.lng) > 0.001)) {
        throw new Error('Cần đối chiếu lại EVIA Củ Chi 2')
      }
      if (stations.has(id) || !row.id || !row.brand || !row.address ||
          !Number.isFinite(row.lat) || !Number.isFinite(row.lng)) throw new Error('Kiểm tra trạm ' + id)
      const stationId = previous?.id ?? id
      stations.set(stationId, {
        country: 'VN', vehicle: 'car', chargers: null, status: 'Chưa rõ', type: 'Chưa rõ',
        owner: 'Chưa rõ', ...row, id: stationId, source: url, sourceLabel: label, observedOn,
        ...(specsUrl && row.maxPowerKw ? { specsUrl } : {})
      })
    }
  }
  return [...stations.values()]
}
