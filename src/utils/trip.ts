import type { Station, Place, UserLocation } from '../types'
import { haversineKm } from './distance.ts'
import { stationMaxPower } from './pillars.ts'
import { isVetcPartner } from './networks.ts'

export interface Stop {
  point: Station | Place
  km: number
  offset: number
}

// Chia ô để chỉ chiếu các địa điểm gần mỗi đoạn đường. Tọa độ tuyến theo [kinh độ, vĩ độ].
export function alongRoute(coords: [number, number][], points: (Station | Place)[], distanceKm: number) {
  const cells = new Map<number, (Station | Place)[]>()
  const cell = (v: number) => Math.floor(v * 20)
  const key = (x: number, y: number) => x * 10000 + y
  for (const p of points) {
    if ('owner' in p && (p.access === 'internal' || p.type === 'Cá nhân' || p.status === 'Tạm dừng' ||
      p.availability === 'offline' || p.vehicle === 'bike')) continue
    const k = key(cell(p.lng), cell(p.lat))
    if (!cells.has(k)) cells.set(k, [])
    cells.get(k)!.push(p)
  }

  const closest = new Map<Station | Place, Stop>()
  let length = 0
  for (let i = 1; i < coords.length; i++) {
    const [a, b] = coords[i - 1]
    const [c, d] = coords[i]
    const scale = 111.195 * Math.cos((b + d) * Math.PI / 360)
    const dx = (c - a) * scale
    const dy = (d - b) * 111.195
    const squared = dx * dx + dy * dy
    if (!squared) continue
    const segment = haversineKm({ lng: a, lat: b }, { lng: c, lat: d })
    const pad = 3 / scale
    for (let x = cell(Math.min(a,c) - pad); x <= cell(Math.max(a,c) + pad); x++) {
      for (let y = cell(Math.min(b,d) - pad); y <= cell(Math.max(b,d) + pad); y++) {
        for (const point of cells.get(key(x, y)) ?? []) {
          const px = (point.lng - a) * scale
          const py = (point.lat - b) * 111.195
          const t = Math.max(0, Math.min(1, (px * dx + py * dy) / squared))
          const offset = Math.sqrt((px - t * dx) ** 2 + (py - t * dy) ** 2)
          if (offset <= 3 && offset < (closest.get(point)?.offset ?? Infinity)) {
            closest.set(point, { point, offset, km: length + segment * t })
          }
        }
      }
    }
    length += segment
  }
  return Array.from(closest.values(), stop => ({
    ...stop, km: stop.km * (distanceKm > 0 ? distanceKm / length : 1)
  })).sort((a,b) => a.km - b.km)
}

// Mỗi chặng chọn một trạm và một quán, ưu tiên bám đường và quyền vào đã rõ.
export function suggestStops(stops: Stop[], network: string, radius: number, leg: number) {
  const best = new Map<string, { stop: Stop; score: number }>()
  for (const stop of stops) {
    const { point, km, offset } = stop
    if (offset > radius) continue
    const station = 'owner' in point
    let score = offset + 0.4 * Math.abs((km % leg) / leg - 0.5)
    if (station) {
      if (network === 'vetc' ? !isVetcPartner(point.brand) : network !== 'all' && point.brand !== network) continue
      if (point.type !== 'Công cộng') score += 0.6
      if (point.status !== 'Đang hoạt động') score += 0.3
      if ((stationMaxPower(point) ?? 0) >= 60) score -= 0.25
    }
    const k = Math.floor(km / leg) + (station ? 's' : 'f')
    if (score < (best.get(k)?.score ?? Infinity)) best.set(k, { stop, score })
  }
  return [...best.values()].map(v => v.stop).sort((a,b) => a.km - b.km)
}

export function tripUrl(start: UserLocation, end: UserLocation, stops: Stop[]) {
  const pos = (p: UserLocation) => p.lat + ',' + p.lng
  const params = new URLSearchParams({ api: '1', origin: pos(start), destination: pos(end), travelmode: 'driving' })
  if (stops.length) params.set('waypoints', stops.map(s => pos(s.point)).join('|'))
  return 'https://www.google.com/maps/dir/?' + params
}
