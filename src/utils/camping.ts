import type { Place, Station } from '../types.ts'
import { type Battery, type Plan, planBattery } from './battery.ts'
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
  const leg = (r: LegRoute, start: number) => planBattery(
    alongRoute(r.coordinates,stations,r.distanceMeters/1000), food, r.distanceMeters/1000,
    {...b,start},network,radius)
  const first = leg(night.before,b.start)
  const atCamp = first.arrival
  const morning = atCamp === null ? null : Math.max(0, atCamp - drain)
  if (morning === null || morning <= b.reserve) return {...first, atCamp, morning, arrival:null}
  const second = leg(night.after,morning)
  const shift = (s: Stop) => ({...s, km:s.km+km})
  return {atCamp, morning, arrival:second.arrival, limit:km+second.limit,
    charges: [...first.charges,...second.charges.map(c=>({...c,stop:shift(c.stop)}))]}
}
