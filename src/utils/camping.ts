import type { Place, Station } from '../types.ts'
import { type Battery, type Plan, chargeStops, mealNear, planBattery } from './battery.ts'
import { alongRoute, type Stop } from './trip.ts'

export type LegRoute = {coordinates: [number,number][]; distanceMeters:number}
export interface CampNight {
  site: Place
  before: LegRoute
  after: LegRoute
}
export interface NightPlan extends Plan {
  atCamp: number | null
  morning: number | null
}

export function campCandidates(route: LegRoute, places: Place[], radius: number, kind: string) {
  const allowed = places.filter(p => {
    if (p.kind !== 'camping' || p.tags?.includes('Picnic')) return false
    const votes = p.campFacts?.votes
    const tent = !p.noTent && !votes?.tent.no
    const car = !votes?.sleeping.no && !votes?.parking.no
    if (kind === 'Ngủ trong xe') return car && !!p.tags?.includes(kind)
    if (kind === 'Lều qua đêm') return tent && !!p.tags?.includes(kind)
    if (kind === 'tent') return tent && !p.tags?.includes('Bãi RV')
    if (kind === 'car') return car && !p.tags?.includes('Dã ngoại tự nhiên')
    return (tent || car) && (kind === 'all' || p.tags?.includes(kind))
  })
  return alongRoute(route.coordinates,allowed,route.distanceMeters / 1000,radius)
}

export function planNight(night: CampNight, stations: Station[], food: Place[], b: Battery,
  network: string, radius: number, drain: number): NightPlan {
  const km = night.before.distanceMeters/1000
  const stopsBefore = alongRoute(night.before.coordinates,stations,km)
  const kmAfter = night.after.distanceMeters/1000
  const stopsAfter = alongRoute(night.after.coordinates,stations,kmAfter)
  const finish = (first: Plan) => nextDay(first, start =>
    planBattery(stopsAfter,food,kmAfter,{...b,start},network,radius), b, km, drain)
  const direct = finish(planBattery(stopsBefore,food,km,{...b,start:b.start},network,radius))
  if (direct.arrival !== null || direct.atCamp === null) return direct
  // Tới được bãi nhưng sáng hôm sau không đi hết đường: thử ghé sạc trước khi nghỉ,
  // bắt đầu từ trạm gần bãi nhất để qua đêm còn nhiều pin nhất.
  for (const stop of chargeStops(stopsBefore,km,b,network,radius).reverse()) {
    const detour = 2 * stop.offset * 100 / b.range
    const to = planBattery(stopsBefore.filter(s => s.km < stop.km),food,stop.km,b,network,radius)
    if (to.arrival === null || to.arrival - detour < b.reserve) continue
    const arrival = Math.floor(b.target - detour - (km - stop.km) * 100 / b.range + 1e-8)
    if (arrival < b.reserve || arrival <= direct.atCamp) continue
    const plan = finish({ arrival, limit: km,
      charges: [...to.charges, { stop, arrival: Math.floor(to.arrival - detour), meal: mealNear(stop.point as Station,food) }] })
    if (plan.arrival !== null) return plan
  }
  return direct
}

function nextDay(first: Plan, leg: (start: number) => Plan, b: Battery, km: number, drain: number): NightPlan {
  const atCamp = first.arrival
  const morning = atCamp === null ? null : Math.max(0, atCamp - drain)
  if (morning === null || morning <= b.reserve) return {...first, atCamp, morning, arrival:null}
  const second = leg(morning)
  const shift = (s: Stop) => ({...s, km:s.km+km})
  return {atCamp, morning, arrival:second.arrival, limit:km+second.limit,
    charges: [...first.charges,...second.charges.map(c=>({...c,stop:shift(c.stop)}))]}
}
