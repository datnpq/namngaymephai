import { planBattery, presetBattery, validBattery } from '../src/utils/battery.ts'
import { alongRoute, suggestStops, tripUrl } from '../src/utils/trip.ts'
import { isVetcPartner, tripNetwork } from '../src/utils/networks.ts'
import { stationArtVehicle } from '../src/utils/spotArt.ts'
import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { formatKm, haversineKm } from '../src/utils/distance.ts'
import { directionsUrl, nearbyPlaceSearchUrl } from '../src/utils/directions.ts'
import { getBrandMeta, REGISTERED_BRAND_KEYS } from '../src/utils/brands.ts'
import {
  availableCount,
  formatConnectorType,
  isStationAvailable,
  matchesCharge,
  pillarLabel,
  pillarSummary,
  stationMaxPower,
  stationStats
} from '../src/utils/pillars.ts'
import { brandKey, splitStationSources, toGeoJSON } from '../src/data/stations.ts'
import { nearbyPlaces, nearestStationForPlace, placesToGeoJSON } from '../src/data/places.ts'
import { detectInstallPlatform } from '../src/utils/pwa.ts'
import {
  isVietmapServicesConfigured,
  isVietmapTilesConfigured,
  vietmapPlaceUrl,
  vietmapRouteUrl,
  vietmapSearchUrl,
  vietmapStyleUrl
} from '../src/utils/vietmap.ts'
import {
  goongAutocompleteUrl,
  goongDirectionUrl,
  goongPlaceDetailUrl,
  goongStyleUrl,
  isGoongApiConfigured,
  isGoongTilesConfigured
} from '../src/utils/goong.ts'
import { decodePolyline } from '../src/utils/polyline.ts'
import { formatRouteSummary } from '../src/utils/navigation.ts'
import { appsForStation, appStoreLinks, CHARGING_APPS } from '../src/utils/chargingApps.ts'
import type { Pillar, Place, PlacesData, Station, StationsData } from '../src/types.ts'

const makePillar = (overrides: Partial<Pillar> = {}): Pillar => ({
  name: 'Trụ 1',
  vendor: null,
  model: null,
  power: 120,
  current: 'DC',
  status: 'available',
  connectors: [],
  ...overrides
})

const makeStation = (overrides: Partial<Station> = {}): Station => ({
  id: 'test-1',
  country: 'VN',
  brand: 'EverCharge',
  owner: 'EverCharge',
  name: 'Trạm Test',
  address: '123 Lê Hồng Phong',
  province: 'TP. Hồ Chí Minh',
  type: 'Công cộng',
  mapAddress: '123 Lê Hồng Phong',
  status: 'Đang hoạt động',
  lat: 10.76,
  lng: 106.68,
  chargers: 2,
  pillars: [],
  ...overrides
})

describe('distance utils', () => {
  it('computes 0 km for identical coordinates and accurate Saigon-Hanoi distance', () => {
    assert.equal(haversineKm({ lat: 10.76, lng: 106.68 }, { lat: 10.76, lng: 106.68 }), 0)
    const km = haversineKm({ lat: 10.7769, lng: 106.7009 }, { lat: 21.0285, lng: 105.8542 })
    assert.ok(km > 1130 && km < 1160, `Expected ~1145 km, got ${km}`)
  })

  it('formats meters and kilometers cleanly', () => {
    assert.equal(formatKm(0.45), '450 m')
    assert.equal(formatKm(2.34), '2.3 km')
    assert.equal(formatKm(14.6), '15 km')
  })
})

describe('pillar utils', () => {
  it('summarizes pillar power/current groups and counts availability', () => {
    const pillars = [
      makePillar({ current: 'DC', power: 120, status: 'available' }),
      makePillar({ current: 'DC', power: 120, status: 'unavailable' }),
      makePillar({ current: 'AC', power: 22, status: 'available' })
    ]
    assert.equal(pillarLabel(pillars[0]), 'DC 120 kW')
    assert.equal(pillarLabel(makePillar({ current: null, power: null })), 'Trụ sạc')
    assert.equal(availableCount(pillars), 2)
    assert.equal(pillarSummary(pillars), 'DC 120 kW ×2 · AC 22 kW')
    assert.equal(formatConnectorType('TWO_CONNECTOR'), '2 súng sạc')
  })

  it('computes station stats and respects paused station status', () => {
    const activeStation = makeStation({
      status: 'Đang hoạt động',
      pillars: [
        makePillar({
          power: 120,
          current: 'DC',
          status: 'available',
          connectors: [
            { id: 1, status: 'available' },
            { id: 2, status: 'charging' }
          ]
        }),
        makePillar({
          power: 22,
          current: 'AC',
          status: 'busy',
          connectors: [{ id: 1, status: 'charging' }]
        })
      ]
    })
    assert.equal(isStationAvailable(activeStation), true)
    assert.equal(stationMaxPower(activeStation), 120)
    assert.deepEqual(stationStats(activeStation), {
      totalPillars: 2,
      availablePillars: 1,
      busyPillars: 1,
      faultedPillars: 0,
      unavailablePillars: 0,
      totalConnectors: 3,
      availableConnectors: 1,
      maxPowerKw: 120,
      currents: ['DC', 'AC']
    })

    const pausedStation = makeStation({
      status: 'Tạm dừng',
      pillars: activeStation.pillars
    })
    assert.equal(isStationAvailable(pausedStation), false)
    assert.equal(stationStats(pausedStation).availablePillars, 0)
    assert.equal(stationStats(pausedStation).availableConnectors, 0)
  })
})

describe('directions, brands & stations helpers', () => {
  it('builds Google Maps directions URL and brand metadata', () => {
    const station = makeStation({ lat: 10.762622, lng: 106.660172 })
    assert.equal(
      directionsUrl(station),
      'https://www.google.com/maps/dir/?api=1&destination=10.762622%2C106.660172'
    )
    assert.equal(
      nearbyPlaceSearchUrl(station, 'cafe'),
      'https://www.google.com/maps/search/cafe/@10.762622,106.660172,16z'
    )
    assert.ok(REGISTERED_BRAND_KEYS.includes('solarev'))
    assert.ok(REGISTERED_BRAND_KEYS.includes('evercharge'))
    assert.ok(REGISTERED_BRAND_KEYS.includes('evone'))
    assert.equal(brandKey('EV-One'), 'evone')
    assert.equal(brandKey('SolarEV'), 'solarev')
    assert.equal(brandKey('VinFast'), 'vinfast')
    assert.equal(brandKey('Charge+'), 'chargeplus')
    assert.equal(brandKey('PV Power'), 'pvpower')
    assert.equal(brandKey('Khác'), 'khac')
    assert.equal(getBrandMeta('EV-One').logo, '/icons/brands/evone.png')
    assert.equal(getBrandMeta('EverCharge').logo, '/icons/brands/evercharge.png')
    assert.equal(getBrandMeta('SolarEV').logo, '/icons/brands/solarev.png')
    assert.equal(getBrandMeta('VinFast').logo, '/icons/brands/vinfast.png')
    assert.equal(getBrandMeta('Charge+').logo, '/icons/marks/chargeplus.jpg')
  })

  it('offsets coincident coordinates and sets pinState in toGeoJSON', () => {
    const a = makeStation({
      id: 'a',
      lat: 10.887278,
      lng: 106.699623,
      pillars: [makePillar({ status: 'available' })]
    })
    const b = makeStation({
      id: 'b',
      lat: 10.887278,
      lng: 106.699623,
      pillars: [makePillar({ status: 'busy' })]
    })
    const c = makeStation({ id: 'c', lat: 10.9, lng: 106.7, status: 'Tạm dừng' })
    const geo = toGeoJSON([a, b, c])
    const [fa, fb, fc] = geo.features
    assert.notDeepEqual(fa.geometry.coordinates, fb.geometry.coordinates)
    assert.deepEqual(fc.geometry.coordinates, [106.7, 10.9])
    assert.equal(fa.properties?.pinState, 'available')
    assert.equal(fb.properties?.pinState, 'busy')
    assert.equal(fc.properties?.pinState, 'paused')
  })

  it('validates public/data/stations.json invariants and reconciled pillar statuses', () => {
    const data = JSON.parse(
      readFileSync(new URL('../public/data/stations.json', import.meta.url), 'utf8')
    ) as StationsData
    assert.ok(data.stations.length > 0)
    const ids = new Set(data.stations.map((s) => s.id))
    assert.equal(ids.size, data.stations.length)
    for (const brand of new Set(data.stations.map(s => s.brand))) {
      const meta = getBrandMeta(brand)
      assert.ok(REGISTERED_BRAND_KEYS.includes(meta.key), brand)
      assert.ok(readFileSync(new URL('../public' + meta.logo, import.meta.url)).length > 0)
      if (brand !== 'Khác') assert.notEqual(meta.logo, getBrandMeta('Khác').logo)
    }
    assert.equal(data.stations.find(s => s.id === 'dl-29132')?.sourceLabel, 'EVIA')
    assert.ok(!ids.has('evia-cu-chi-2'))
    assert.ok(data.stations.some(s => s.venueBrand === 'Geely' && isVetcPartner(s.brand)))
    assert.ok(data.stations.some(s => s.venueBrand === 'BYD' && s.type === 'Chưa rõ'))
    assert.ok(!isVetcPartner('Charge+'))
    for (const s of data.stations.filter(s => s.sourceLabel)) {
      assert.ok(s.source?.startsWith('https://') && s.observedOn)
      assert.equal(s.availability, undefined)
      assert.equal(s.type, s.sourceLabel === 'ChargeLink' ? 'Công cộng' : 'Chưa rõ')
    }
    assert.equal(ids.size, data.stations.length)
    for (const s of data.stations) {
      assert.equal(s.country, 'VN')
      assert.ok(s.lat >= 8 && s.lat <= 24, `lat out of range for ${s.id}`)
      assert.ok(s.lng >= 102 && s.lng <= 110, `lng out of range for ${s.id}`)
      assert.ok(s.name.length > 0, `empty name for ${s.id}`)
      assert.ok(s.province && s.province.length > 0, `missing province for ${s.id}`)
      for (const p of s.pillars ?? []) {
        if (p.status === 'available' && p.connectors.length > 0) {
          assert.ok(
            p.connectors.some((c) => c.status === 'available'),
            `pillar marked available with no available connector in ${s.id}`
          )
        }
      }
    }
    const cafesData = JSON.parse(
      readFileSync(new URL('../public/data/cafes.json', import.meta.url), 'utf8')
    ) as PlacesData
    const foodData = JSON.parse(
      readFileSync(new URL('../public/data/food.json', import.meta.url), 'utf8')
    ) as PlacesData
    assert.ok(cafesData.places.length > 1000)
    assert.ok(foodData.places.length > 1000)
  })
})

describe('nearby places helpers', () => {
  it('filters places by country and radius and finds nearest station', () => {
    const station = makeStation({ id: 'st-1', lat: 10.7769, lng: 106.7009, country: 'VN' })
    const places: Place[] = [
      {
        id: 'p-far',
        country: 'VN',
        kind: 'cafe',
        name: 'Quán Xa',
        address: '',
        lat: 10.8,
        lng: 106.7
      },
      {
        id: 'p-near',
        country: 'VN',
        kind: 'cafe',
        name: 'Quán Gần',
        brand: 'Highlands Coffee',
        address: 'Lê Lợi',
        lat: 10.778,
        lng: 106.701,
        tags: ['Ngồi làm việc'],
        nearStationId: 'st-1',
        nearStationKm: 0.12
      },
      {
        id: 'p-th',
        country: 'TH',
        kind: 'restaurant',
        name: 'Bangkok Spot',
        address: '',
        lat: 10.777,
        lng: 106.701
      }
    ]
    const nearby = nearbyPlaces(station, places, 0.65, 5)
    assert.equal(nearby.length, 1)
    assert.equal(nearby[0].place.id, 'p-near')
    assert.ok(nearby[0].walkMinutes >= 1)
    assert.equal(placesToGeoJSON(places).features.length, 3)

    const linked = nearestStationForPlace(places[1], [station])
    assert.equal(linked?.station.id, 'st-1')
    assert.equal(linked?.distanceKm, 0.12)
  })
})

describe('pwa platform detection', () => {
  it('detects iOS Safari, in-app WebViews, and Android/other browsers', () => {
    const iosSafari =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
    const iosChrome =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1'
    const zaloAndroid =
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Zalo/24.10.01 Mobile Safari/537.36'
    const fbIos =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354 [FBAN/FBIOS;FBAV/480.0.0]'
    const androidChrome =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'

    assert.equal(detectInstallPlatform(iosSafari), 'ios-safari')
    assert.equal(detectInstallPlatform(iosChrome), 'android-or-other')
    assert.equal(detectInstallPlatform(zaloAndroid), 'in-app')
    assert.equal(detectInstallPlatform(fbIos), 'in-app')
    assert.equal(detectInstallPlatform(androidChrome), 'android-or-other')
  })
})

describe('vietmap url helpers', () => {
  it('returns null without keys and builds valid v4 URLs with explicit test keys', () => {
    assert.equal(isVietmapTilesConfigured(''), false)
    assert.equal(isVietmapServicesConfigured(''), false)
    assert.equal(vietmapStyleUrl('tm', ''), null)
    assert.equal(vietmapSearchUrl('Highlands', { apiKey: '' }), null)
    assert.equal(vietmapRouteUrl({ lat: 10.77, lng: 106.7 }, { lat: 10.78, lng: 106.71 }, { apiKey: '' }), null)

    assert.equal(isVietmapTilesConfigured('tile-test-key'), true)
    assert.equal(isVietmapServicesConfigured('svc-test-key'), true)

    assert.equal(
      vietmapStyleUrl('tm', 'tile-test-key'),
      'https://maps.vietmap.vn/maps/styles/tm/style.json?apikey=tile-test-key'
    )

    const search = vietmapSearchUrl('Highlands Coffee', {
      focus: { lat: 10.7769, lng: 106.7009 },
      apiKey: 'svc-test-key'
    })
    assert.ok(search?.startsWith('https://maps.vietmap.vn/api/search/v4?'))
    assert.ok(search?.includes('apikey=svc-test-key'))
    assert.ok(search?.includes('text=Highlands+Coffee'))
    assert.ok(search?.includes('focus=10.7769%2C106.7009'))

    assert.equal(
      vietmapPlaceUrl('ref-123', 'svc-test-key'),
      'https://maps.vietmap.vn/api/place/v4?apikey=svc-test-key&refid=ref-123'
    )

    const route = vietmapRouteUrl(
      { lat: 10.7769, lng: 106.7009 },
      { lat: 10.8012, lng: 106.7155 },
      { vehicle: 'car', pointsEncoded: false, annotations: 'toll', apiKey: 'svc-test-key' }
    )
    assert.ok(route?.startsWith('https://maps.vietmap.vn/api/route/v4?'))
    assert.ok(route?.includes('vehicle=car'))
    assert.ok(route?.includes('point=10.7769%2C106.7009'))
    assert.ok(route?.includes('point=10.8012%2C106.7155'))
    assert.ok(route?.includes('points_encoded=false'))
    assert.ok(route?.includes('annotations=toll'))
  })
})

describe('goong url helpers', () => {
  it('returns null without keys and builds valid v2 URLs with explicit test keys', () => {
    assert.equal(isGoongTilesConfigured(''), false)
    assert.equal(isGoongApiConfigured(''), false)
    assert.equal(goongStyleUrl('goong_map_web', ''), null)
    assert.equal(goongAutocompleteUrl('Highlands', { apiKey: '' }), null)
    assert.equal(
      goongDirectionUrl({ lat: 10.77, lng: 106.7 }, { lat: 10.78, lng: 106.71 }, { apiKey: '' }),
      null
    )

    assert.equal(isGoongTilesConfigured('goong-tile-test'), true)
    assert.equal(isGoongApiConfigured('goong-rs-test'), true)

    assert.equal(
      goongStyleUrl('goong_map_web', 'goong-tile-test'),
      'https://tiles.goong.io/assets/goong_map_web.json?api_key=goong-tile-test'
    )

    const autocomplete = goongAutocompleteUrl('Hồ Hoàn Kiếm', {
      location: { lat: 21.0278, lng: 105.8342 },
      limit: 5,
      apiKey: 'goong-rs-test'
    })
    assert.ok(autocomplete?.startsWith('https://rsapi.goong.io/v2/place/autocomplete?'))
    assert.ok(autocomplete?.includes('api_key=goong-rs-test'))
    assert.ok(autocomplete?.includes('location=21.0278%2C105.8342'))
    assert.ok(autocomplete?.includes('limit=5'))

    assert.equal(
      goongPlaceDetailUrl('place-xyz', 'goong-rs-test'),
      'https://rsapi.goong.io/v2/place/detail?api_key=goong-rs-test&place_id=place-xyz'
    )

    const dir = goongDirectionUrl(
      { lat: 21.046623, lng: 105.790168 },
      { lat: 21.046666, lng: 105.790169 },
      { vehicle: 'car', alternatives: true, apiKey: 'goong-rs-test' }
    )
    assert.ok(dir?.startsWith('https://rsapi.goong.io/v2/direction?'))
    assert.ok(dir?.includes('vehicle=car'))
    assert.ok(dir?.includes('alternatives=true'))
  })
})

describe('polyline and navigation helpers', () => {
  it('decodes standard encoded polyline into [lng, lat] coordinates and formats route summary', () => {
    const coords = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')
    assert.equal(coords.length, 3)
    assert.ok(Math.abs(coords[0][0] - -120.2) < 1e-4)
    assert.ok(Math.abs(coords[0][1] - 38.5) < 1e-4)
    assert.ok(Math.abs(coords[2][0] - -126.453) < 1e-4)
    assert.ok(Math.abs(coords[2][1] - 43.252) < 1e-4)

    assert.equal(formatRouteSummary(4831, 861), '4.8 km · ~14 phút')
    assert.equal(formatRouteSummary(450, 40), '450 m · ~1 phút')
    assert.equal(formatRouteSummary(125400, 5400), '125 km · ~1g 30p')
  })
})

describe('charging apps directory', () => {
  it('has unique ids, valid official store URLs, and maps station brands + VETC roaming correctly', () => {
    const ids = new Set(CHARGING_APPS.map((a) => a.id))
    assert.equal(ids.size, CHARGING_APPS.length)
    assert.ok(CHARGING_APPS.length >= 20)

    for (const app of CHARGING_APPS) {
      assert.ok(app.iosUrl || app.androidUrl, `${app.id} missing any store URL`)
      if (app.iosUrl) {
        assert.ok(app.iosUrl.startsWith('https://apps.apple.com/'), `${app.id} invalid iOS URL`)
      }
      if (app.androidUrl) {
        assert.ok(
          app.androidUrl.startsWith('https://play.google.com/store/apps/details?id='),
          `${app.id} invalid Android URL`
        )
      }
    }

    assert.equal(appsForStation('E Charge VN', 'car')[0]?.id, 'evpower')
    assert.equal(appsForStation('VGE', 'car')[0]?.id, 'vge')

    const eboostApps = appsForStation('EBOOST', 'car')
    assert.deepEqual(
      eboostApps.map((a) => a.id),
      ['eboost', 'vetc']
    )

    const vfCar = appsForStation('VinFast', 'car')
    assert.deepEqual(
      vfCar.map((a) => a.id),
      ['vinfast']
    )

    const vfBike = appsForStation('VinFast', 'bike')
    assert.equal(vfBike[0]?.id, 'vinfast-escooter')

    const vetcApp = CHARGING_APPS.find((a) => a.id === 'vetc')!
    assert.deepEqual(
      appStoreLinks(vetcApp, 'ios').map((l) => l.store),
      ['ios']
    )
    assert.deepEqual(
      appStoreLinks(vetcApp, 'android').map((l) => l.store),
      ['android']
    )
    assert.deepEqual(
      appStoreLinks(vetcApp, 'web', 'Android 14').map((l) => l.store),
      ['android', 'ios']
    )
  })
})

describe('Bộ lọc và độ tin cậy của trạm', () => {
  it('không suy ra dòng điện từ công suất', () => {
    const ac = makeStation({ pillars: [makePillar({ current: 'AC', power: 22 })] })
    const unknown = makeStation({ pillars: [], maxPowerKw: 120 })
    assert.equal(matchesCharge(ac, 'dc'), false)
    assert.equal(matchesCharge(ac, 'ac'), true)
    assert.equal(matchesCharge(unknown, 'dc'), false)
    assert.equal(matchesCharge(unknown, 'unknown'), true)
    assert.equal(matchesCharge(unknown, 'dc120'), true)
  })

  it('trạm không có thông tin trụ không được tô màu sẵn sàng', () => {
    const s = makeStation({ pillars: [], chargers: null, current: 'DC' })
    assert.equal(matchesCharge(s, 'dc'), true)
    assert.equal(matchesCharge(s, 'dc60'), false)
    assert.equal(isStationAvailable(s), false)
    assert.equal(toGeoJSON([s]).features[0].properties?.pinState, 'unknown')
  })

  it('kiểm tra dữ liệu theo nguồn và liên kết cũ', () => {
    const data = JSON.parse(readFileSync(new URL('../public/data/stations.json', import.meta.url), 'utf8')) as StationsData
    const ids = new Set(data.stations.map((s) => s.id))
    assert.equal(ids.size, data.stations.length)
    assert.equal(data.stations.find(s => s.id === 'dl-29132')?.sourceLabel, 'EVIA')
    assert.ok(!ids.has('evia-cu-chi-2'))
    assert.ok(data.stations.some(s => s.venueBrand === 'Geely' && isVetcPartner(s.brand)))
    assert.ok(data.stations.some(s => s.venueBrand === 'BYD' && s.type === 'Chưa rõ'))
    assert.ok(!isVetcPartner('Charge+'))
    for (const s of data.stations.filter(s => s.sourceLabel)) {
      assert.ok(s.source?.startsWith('https://') && s.observedOn)
      assert.equal(s.availability, undefined)
      assert.equal(s.type, s.sourceLabel === 'ChargeLink' ? 'Công cộng' : 'Chưa rõ')
    }
    for (const [oldId, id] of Object.entries(data.aliases ?? {})) {
      assert.ok(!ids.has(oldId) && ids.has(id))
    }
    assert.ok(data.stations.some((s) => s.brand === 'EV Power' && s.current && s.source))
    assert.ok(!data.stations.some((s) => s.brand.startsWith('Cà phê') || s.province === 'Thừa Thiên Huế'))
    for (const s of data.stations.filter((s) => s.id.startsWith('dl-') && !s.source)) {
      if (!s.pillars?.length) assert.equal(s.chargers, null)
      if (!s.availability) assert.equal(s.status, 'Chưa rõ')
    }
  })
})

describe('Lịch trình ô tô', () => {
  const road: [number, number][] = [[106, 11], [106, 11], [107, 11], [107, 12]]
  const a = makeStation({ lat: 11.001, lng: 106.25, brand: 'EBOOST', vehicle: 'car', type: 'Công cộng', status: 'Đang hoạt động' })
  const b = { ...a, lat: 11.5, lng: 107, id: 'b', brand: 'EV-One' }
  const food: Place = { id: 'f', lat: 11, lng: 106.26, kind: 'restaurant', name: 'Cơm', address: '', country: 'VN' }

  it('chiếu lên đoạn đường, bỏ điểm gần đường chim bay và trạm không phù hợp', () => {
    const stops = alongRoute(road, [
      b, { ...a, lat: 11.5, lng: 106.5 }, { ...a, type: 'Cá nhân' },
      { ...a, vehicle: 'bike' }, { ...a, status: 'Tạm dừng' }, a, food
    ], 220)
    assert.deepEqual(stops.map(s => s.point), [a, food, b])
    assert.ok(Math.abs(stops[0].offset - 0.111) < 0.002)
    assert.ok(Math.abs(stops[2].km - 165) < 1)
    assert.deepEqual(alongRoute([], [a], 0), [])
  })

  it('lọc mạng vẫn giữ quán ăn và xếp điểm dừng theo chiều đi', () => {
    const stops = alongRoute(road, [a, b, food, { ...a, lat: 11.003 }], 220)
    const picks = suggestStops(stops, 'vetc', 1, 30)
    assert.deepEqual(picks.map(s => s.point), [a, food])
    assert.deepEqual(suggestStops(stops, 'all', 0.05, 30).map(s => s.point), [food,b])
    const url = new URL(tripUrl(a, b, picks))
    assert.equal(url.searchParams.get('waypoints'), '11.001,106.25|11,106.26')
    assert.ok(!new URL(tripUrl(a,b,[])).searchParams.has('waypoints'))
  })
})

describe('Ước tính pin dọc tuyến', () => {
  const car = { model: 'VinFast VF 5', start: 60, range: 200, reserve: 15, target: 80 }
  const at = (km: number, overrides: Partial<Station> = {}, offset = 0) => ({
    point: makeStation({ id: String(km), lat: 11, lng: 106 + km / 100, vehicle: 'car',
      type: 'Công cộng', status: 'Đang hoạt động', brand: 'VinFast', ...overrides }),
    km, offset
  })
  const meal: Place = { id: 'com', name: 'Quán cơm', kind: 'restaurant', country: 'VN',
    address: '', lat: 11, lng: 106.7 }
  it('đi thẳng ở ngưỡng dự phòng và không lập tuyến khi pin đã cạn', () => {
    assert.equal(planBattery([], [], 90, car, 'all', 1).arrival, 15)
    assert.equal(planBattery([], [], 91, car, 'all', 1).arrival, null)
    assert.equal(planBattery([at(0)], [], 50, { ...car, start: 5 }, 'all', 1).arrival, null)
    assert.equal(validBattery({ ...car, range: 0 }), false)
    assert.equal(validBattery({ ...car, start: 101 }), false)
  })
  it('chọn được chuỗi đủ pin dù trạm có quán ăn dẫn tới đoạn đứt', () => {
    const result = planBattery([at(70), at(85), at(210)], [meal], 330, car, 'all', 1)
    assert.deepEqual(result.charges.map(c => c.stop.km), [85,210])
    assert.deepEqual(result.charges.map(c => c.arrival), [17,17])
    assert.equal(result.arrival, 20)
  })
  it('ưu tiên trạm có đồ ăn và tính cả đường vào lẫn đường ra', () => {
    const result = planBattery([at(70), at(72)], [meal], 185, car, 'all', 1)
    assert.equal(result.charges[0].meal?.place.id, meal.id)
    assert.equal(planBattery([at(89, {}, 1)], [], 180, car, 'all', 1).arrival, null)
    const detour = planBattery([at(70, {}, 1)], [], 190, car, 'all', 1)
    assert.equal(detour.charges[0].arrival, 24)
    assert.equal(detour.arrival, 19)
  })
  it('không đề xuất trạm ngoài mạng, riêng tư, xe máy hoặc trạm VinFast cho BYD', () => {
    const stops = [at(70), at(71, { brand: 'EBOOST', type: 'Cá nhân' }),
      at(72, { brand: 'EBOOST', vehicle: 'bike' }), at(73, { brand: 'EBOOST', status: 'Tạm dừng' })]
    assert.equal(planBattery(stops, [], 180, { ...car, model: 'BYD' }, 'all', 1).arrival, null)
    assert.equal(planBattery(stops, [], 180, car, 'vetc', 1).arrival, null)
    assert.equal(planBattery([at(80, { access: 'unverified' })], [], 180, car, 'all', 1).arrival, null)
    assert.equal(planBattery([...stops, at(80, { brand: 'EBOOST' })], [], 180, car, 'vetc', 1).arrival, 30)
  })
})

describe('Lịch trình theo xe đi', () => {
  it('điền sẵn pin theo dòng xe, dòng lạ thì chỉ xem trạm và quán', () => {
    assert.deepEqual(presetBattery('BYD Atto 3 Dynamic'), { model: 'BYD Atto 3 Dynamic', range: 287, start: 80, reserve: 15, target: 80 })
    assert.equal(presetBattery(undefined).model, '')
    assert.equal(presetBattery('Xe lạ').model, '')
  })
  it('xe VinFast không bị kẹt ở "Ngoài VinFast" thừa hưởng từ bản đồ', () => {
    assert.equal(tripNetwork('others', 'VinFast VF 5'), 'all')
    assert.equal(tripNetwork('others', 'BYD Atto 3 Dynamic'), 'others')
    assert.equal(tripNetwork('VinFast', 'BYD Atto 3 Dynamic'), 'all')
    assert.equal(tripNetwork('VinFast', 'VinFast VF 5'), 'VinFast')
    assert.equal(tripNetwork('others', ''), 'others')
    assert.equal(tripNetwork('EBOOST', 'VinFast VF 5'), 'EBOOST')
    assert.equal(tripNetwork('vetc', 'VinFast VF 5'), 'vetc')
  })
  it('BYD trên bản đồ, VF 5 khi đi: lập được lộ trình qua trạm VinFast', () => {
    const vf5 = presetBattery('VinFast VF 5')
    const stops = [70, 140, 210].map(km => ({
      point: makeStation({ id: 'vf' + km, brand: 'VinFast', vehicle: 'car', type: 'Công cộng', status: 'Đang hoạt động' }),
      km, offset: 0
    }))
    assert.equal(planBattery(stops, [], 260, vf5, 'others', 1).arrival, null)
    assert.notEqual(planBattery(stops, [], 260, vf5, tripNetwork('others', vf5.model), 1).arrival, null)
  })
})

describe('Trạm đang chọn trên bản đồ', () => {
  it('tách trạm đang chọn khỏi nguồn gom cụm và giữ tọa độ đã xòe', () => {
    const a = makeStation({ id: 'a', brand: 'EV-One', lat: 10.79, lng: 106.68 })
    const b = makeStation({ id: 'b', brand: 'NVCharge', lat: 10.79, lng: 106.68 })
    const v = makeStation({ id: 'v', brand: 'VinFast', lat: 10.8, lng: 106.7 })
    const geo = toGeoJSON([a, b, v])
    const split = splitStationSources(geo, 'a')
    assert.deepEqual(split.selected.features.map(f => f.properties?.id), ['a'])
    assert.deepEqual(split.others.features.map(f => f.properties?.id), ['b'])
    assert.deepEqual(split.vinfast.features.map(f => f.properties?.id), ['v'])
    assert.deepEqual(split.selected.features[0].geometry.coordinates, geo.features[0].geometry.coordinates)
    assert.notDeepEqual(split.selected.features[0].geometry.coordinates, [a.lng, a.lat])
    assert.deepEqual(splitStationSources(geo, 'v').vinfast.features, [])
    const none = splitStationSources(geo, null)
    assert.equal(none.selected.features.length, 0)
    assert.equal(none.others.features.length + none.vinfast.features.length, 3)
  })
})

describe('Minh họa trạm', () => {
  it('trạm chỉ cho xe máy vẽ xe máy, không vẽ ô tô', () => {
    assert.equal(stationArtVehicle({ vehicle: 'bike' }), 'bike')
    assert.equal(stationArtVehicle({ vehicle: 'car' }), 'car')
    assert.equal(stationArtVehicle({ vehicle: 'all' }), 'car')
    assert.equal(stationArtVehicle({}), 'car')
  })
})

describe('normalizeText', () => {
  // Cách bỏ dấu cũ (NFD cả chuỗi): bản nhanh phải cho kết quả y hệt.
  const reference = (v: string) => v.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

  it('bỏ dấu tiếng Việt giống hệt cách chuẩn hóa cả chuỗi', async () => {
    const { normalizeText } = await import('../src/utils/text.ts')
    assert.equal(normalizeText('Đường Hồ Chí Minh, Thủ Đức'), 'duong ho chi minh, thu duc')
    const samples = [
      'Trạm Sạc SOLAREV 1 Đường 48', 'Phường Phước Long B', 'Ế ẩm Ỹ ỵ',
      'a\u0301\u0323 e\u0302\u0301', // dấu rời (đã tách sẵn)
      'Ǆ ﬁ 한국 Ω \u212B İ 😀x', 'Charge+ EV-One'
    ]
    for (const s of samples) assert.equal(normalizeText(s), reference(s), s)
  })
})
