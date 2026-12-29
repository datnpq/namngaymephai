import type { Place, Station } from '../types'
import { haversineKm } from './distance.ts'
import { stationMaxPower } from './pillars.ts'
import { matchesNetwork } from './networks.ts'
import type { Stop } from './trip.ts'

export const vinfastSource = 'https://vinfastauto.com/vn_vi/cau-hoi-thuong-gap/cau-hoi-xe-o-to/san-pham'
export const bydSource = 'https://www.byd.com/content/dam/byd-site/vn/proudct-specs/new-catalogue-2024/Brochure%20Catalogue_BYD_ATTO%203_VN_view.pdf#page=2'
export const cars: [string, number, string][] = [
  ['VinFast VF 3', 215, 'NEDC'], ['VinFast VF 5', 326, 'NEDC'],
  ['VinFast VF 6 Eco', 485, 'NEDC'], ['VinFast VF 6 Plus', 460, 'NEDC'],
  ['VinFast VF 7 Eco', 498, 'NEDC'], ['VinFast VF 7 Plus 1 cầu', 504, 'NEDC'],
  ['VinFast VF 8 Eco', 562, 'NEDC'], ['VinFast VF 8 Plus', 457, 'WLTP'],
  ['VinFast VF 9 Eco', 626, 'WLTP'], ['VinFast VF 9 Plus', 602, 'WLTP'],
  ['VinFast Limo Green', 450, 'NEDC'], ['VinFast Herio Green', 326, 'NEDC'],
  ['VinFast Minio Green', 210, 'NEDC'], ['VinFast Nerio Green', 318.6, 'NEDC'],
  ['BYD Atto 3 Dynamic', 410, 'NEDC'], ['BYD Atto 3 Premium', 480, 'NEDC']
]

export interface Battery {
  model: string
  range: number
  start: number
  reserve: number
  target: number
}

/** Pin mặc định cho một dòng xe trong `cars` (70% tầm chạy công bố). Dòng lạ: chỉ xem trạm và quán. */
export function presetBattery(model: string | undefined): Battery {
  const preset = cars.find(([name]) => name === model)
  return { model: preset ? preset[0] : '', range: preset ? Math.floor(preset[1] * 0.7) : 0, start: 80, reserve: 15, target: 80 }
}

export function validBattery(b: Battery) {
  return b.range >= 30 && b.range <= 1200 && b.start >= 1 && b.start <= 100 &&
    b.reserve >= 5 && b.reserve <= 40 && b.target >= 60 && b.target <= 100
}

export interface Charge {
  stop: Stop
  arrival: number
  meal?: { place: Place; distance: number }
}
export interface Plan {
  charges: Charge[]
  arrival: number | null
  limit: number
}

// Tính lịch qua đêm gọi lại nhiều lần cho cùng một trạm; quét hơn 12.000 quán mỗi lần sẽ làm đơ màn hình.
const mealCache = new WeakMap<Place[], Map<Station, Charge['meal']>>()
export function mealNear(station: Station, food: Place[]) {
  let known = mealCache.get(food)
  if (!known) mealCache.set(food, known = new Map())
  if (!known.has(station)) known.set(station, findMeal(station, food))
  return known.get(station)
}

function findMeal(station: Station, food: Place[]) {
  let meal: Charge['meal']
  for (const place of food) {
    if (Math.abs(station.lat - place.lat) > .008 || Math.abs(station.lng - place.lng) > .008) continue
    const distance = haversineKm(station, place)
    if (distance <= .8 && (!meal || distance < meal.distance)) meal = { place, distance }
  }
  return meal
}

/** Trạm trên tuyến mà xe này dừng sạc được. */
export function chargeStops(stops: Stop[], total: number, b: Battery, network: string, radius: number) {
  return stops.filter(({point, km, offset}) => {
    if (!('owner' in point) || km < 0 || km >= total || offset > radius ||
        point.access !== undefined || point.type === 'Cá nhân' || point.status === 'Tạm dừng' || point.availability === 'offline' ||
        (point.vehicle !== 'car' && point.vehicle !== 'all')) return false
    if (!b.model.startsWith('VinFast') && point.brand === 'VinFast') return false
    return matchesNetwork(point.brand, network)
  }).sort((a,b) => a.km - b.km)
}

// Mỗi lần rời tuyến ước tính đường vào và ra bằng hai lần khoảng cách vuông góc mỗi chiều.
// Tính ngược từ đích. Ưu tiên đi xa nhất, ít lần sạc, rồi mới xét tiện ích.
export function planBattery(stops: Stop[], food: Place[], total: number, b: Battery, network: string, radius: number): Plan {
  if (!validBattery(b) || !(total > 0)) return { charges: [], arrival: null, limit: 0 }
  const candidates = chargeStops(stops, total, b, network, radius)
  const usable = (soc: number) => (soc - b.reserve) * b.range / 100
  const remaining = (km: number) => Math.floor(b.reserve + km * 100 / b.range + 1e-8)
  const limit = Math.max(0, usable(b.start))
  if (b.start <= b.reserve) return { charges: [], arrival: null, limit }
  if (limit >= total) return { charges: [], arrival: remaining(limit - total), limit }

  interface Leg {
    index: number
    reach: number
    count: number
    score: number
    meal: Charge['meal']
    next?: Leg
  }
  const legs: Leg[] = []
  function choose(index: number, reach: number) {
    if (reach >= total) return
    let best: Leg | undefined
    let bestScore = -Infinity
    for (let j = index + 1; j < candidates.length; j++) {
      const { km, offset } = candidates[j]
      if (km > reach) break
      if (km + 2 * offset > reach || (index >= 0 && candidates[index].km === km)) continue
      const leg = legs[j]
      if (leg.reach <= reach || km + usable(b.target) - 2 * offset <= reach) continue
      // Ưu tiên tới trạm còn dư khoảng 10% trên mức dự phòng.
      const margin = (reach - km - 2 * offset) * 100 / b.range
      const rank = leg.score - Math.abs(margin - 10) * (margin < 10 ? .65 : .18)
      if (!best || leg.reach > best.reach ||
        (leg.reach === best.reach && (leg.count < best.count ||
          (leg.count === best.count && rank > bestScore)))) {
        best = { ...leg, score: rank }
        bestScore = rank
      }
    }
    return best
  }

  for (let i = candidates.length - 1; i >= 0; i--) {
    const { point, km, offset } = candidates[i]
    const station = point as Station
    const reach = km + usable(b.target) - 2 * offset
    const next = choose(i, reach)
    const meal = mealNear(station, food)
    const score = (station.type === 'Công cộng' ? 5 : 0) +
      (station.status === 'Đang hoạt động' ? 2 : 0) +
      ((stationMaxPower(station) ?? 0) >= 60 ? 2 : 0) +
      (meal ? 4 - meal.distance : 0) - offset * 2 -
      (reach >= total ? Math.max(0, 5 - (reach - total) * 100 / b.range) : 0)
    legs[i] = {
      index: i, reach: next?.reach ?? Math.min(total, reach),
      count: 1 + (next?.count ?? 0), score: score + (next?.score ?? 0), meal, next
    }
  }

  const charges: Charge[] = []
  let reach = limit
  for (let leg = choose(-1, limit); leg; leg = leg.next) {
    const stop = candidates[leg.index]
    charges.push({ stop, arrival: remaining(reach - stop.km - 2 * stop.offset), meal: leg.meal })
    reach = stop.km + usable(b.target) - 2 * stop.offset
  }
  return { charges, arrival: reach >= total ? remaining(reach - total) : null, limit: reach }
}
