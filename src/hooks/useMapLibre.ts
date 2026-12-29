import { language, tr, placeName } from '../i18n'
import { track } from '../analytics'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import type { FilterSpecification, GeoJSONSource, MapLayerMouseEvent, StyleSpecification } from 'maplibre-gl'
import type { AppMode, Place, Station, UserLocation } from '../types'
import { splitStationSources, toGeoJSON } from '../data/stations'
import { placesToGeoJSON } from '../data/places'
import { getBrandMeta, REGISTERED_BRANDS } from '../utils/brands'
import { directionsUrl } from '../utils/directions'
import { sharePlace, shareStation } from '../utils/share'
import { stationStats } from '../utils/pillars'
import { vietmapStyleUrl } from '../utils/vietmap'
import { goongStyleUrl } from '../utils/goong'
import type { AnchorPoint } from '../utils/navigation'

export const VIETNAM_CENTER: [number, number] = [108.2772, 14.0583]
const SOURCE_ID = 'stations'
// VinFast chiếm phần lớn số trạm nên gom riêng một nguồn, cụm màu xanh nằm dưới cụm các mạng khác.
const VF_SOURCE_ID = 'stations-vf'
// Trạm đang chọn nằm ở nguồn riêng, không gom cụm, vẽ trên cùng.
const SELECTED_SOURCE_ID = 'station-selected'
const SELECTED_LAYERS = ['selected-point', 'selected-icon']
const STATION_POINT_LAYERS = ['selected-icon', 'selected-point', 'unclustered-icon', 'unclustered-point', 'vf-icon', 'vf-point']
const STATION_CLUSTER_LAYERS = ['clusters', 'vf-clusters']
const STATION_LAYERS = [...STATION_CLUSTER_LAYERS, 'cluster-count', 'vf-cluster-count', ...STATION_POINT_LAYERS]

type StationCollection = ReturnType<typeof toGeoJSON>
const PLACE_SOURCE_ID = 'places'
const USER_SOURCE_ID = 'user-location'
const ROUTE_SOURCE_ID = 'route-preview'
const ANCHOR_SOURCE_ID = 'search-anchor'

export type MapStyleKey = 'light' | 'dark' | 'satellite' | 'vietmap' | 'goong'

const SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    satellite: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© Esri, Maxar, Earthstar Geographics'
    }
  },
  layers: [{ id: 'satellite', type: 'raster', source: 'satellite' }]
}

const VIETMAP_STYLE = vietmapStyleUrl('tm')
const GOONG_STYLE = goongStyleUrl('goong_map_web')

export const LIGHT_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty'
/** Chỗ bản đồ chính đang xem gần nhất, để form báo trạm mới mở đúng chỗ đó. Chỉ nằm trong bộ nhớ. */
export const lastViewport: { current: { center: [number, number]; zoom: number } | null } = { current: null }

const MAP_STYLES: Record<MapStyleKey, string | StyleSpecification> = {
  light: LIGHT_STYLE_URL,
  dark: 'https://tiles.openfreemap.org/styles/dark',
  satellite: SATELLITE_STYLE,
  vietmap: VIETMAP_STYLE ?? 'https://tiles.openfreemap.org/styles/liberty',
  goong: GOONG_STYLE ?? 'https://tiles.openfreemap.org/styles/liberty'
}

export interface Selection {
  id: string
  origin: 'map' | 'list'
}

interface UseMapLibreOptions {
  tumlum: boolean
  mode: AppMode
  stations: Station[]
  places: Place[]
  trip?: boolean
  showCafesOverlay: boolean
  provinceFilter?: string
  routeCoords?: [number, number][] | null
  anchorPoint?: AnchorPoint | null
  selection: Selection | null
  userLocation: UserLocation | null
  nearMe: boolean
  onSelect: (selection: Selection) => void
  onClearSelection: () => void
  onUserLocation: (location: UserLocation) => void
  onLocateError?: (code: number) => void
  /** Có nút định vị riêng (app) thì không gắn nút của MapLibre. */
  ownLocate?: boolean
  /** Tăng lên mỗi lần bấm nút định vị riêng: bay về vị trí và chạy theo tới khi người dùng kéo bản đồ. */
  recenter?: number
  isMobile: boolean
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string
  )
}

function hardwareSummaryHtml(station: Station): string {
  const stats = stationStats(station)
  const parts: string[] = []
  if (stats.maxPowerKw) {
    const currents = station.current || stats.currents.join('/')
    parts.push(
      `<span class="chip chip--power">⚡ ${currents ? `${currents} ` : ''}${tr('tối đa')} ${stats.maxPowerKw} kW</span>`
    )
  }
  if (station.status === 'Tạm dừng') {
    parts.push(`<span class="chip chip--unavailable">${tr('Tạm dừng')}</span>`)
  }
  if (stats.totalPillars) parts.push(`<span class="chip">${tr(stats.totalPillars + ' trụ')}</span>`)
  return `<div class="popup__summary">${parts.join('')}</div>`
}

function stationPopupHtml(station: Station): string {
  const brand = getBrandMeta(station.brand)
  const showOwner = station.owner && station.owner !== 'Chưa rõ' && station.owner !== station.brand
  return `
    <div class="popup">
      <div class="popup__brand-row">
        <span class="brand-badge brand-badge--sm" style="--brand-color:${brand.color};--brand-bg:${brand.softBg};--brand-border:${brand.border}">
          <img class="brand-badge__logo" src="${brand.logo}" alt="" aria-hidden="true" />
          <span class="brand-badge__name">${escapeHtml(brand.name)}</span>
        </span>
        ${station.code ? `<span class="popup__code">${escapeHtml(station.code)}</span>` : ''}
        ${station.contributed ? `<span class="popup__code">${tr('Cộng đồng góp')}</span>` : ''}
      </div>
      <h3 class="popup__name">${escapeHtml(station.name)}</h3>
      ${station.address ? `<p class="popup__address">${escapeHtml(station.address)}</p>` : ''}
      ${showOwner ? `<p class="popup__owner">${tr('Vận hành:')} ${escapeHtml(station.owner)}</p>` : ''}
      ${hardwareSummaryHtml(station)}
      <div class="popup__actions">
        <a class="popup__directions" href="${directionsUrl(station)}" target="_blank" rel="noopener noreferrer">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
          ${tr('Chỉ đường')}
        </a>
        <button type="button" class="popup__share" data-share-id="${escapeHtml(station.id)}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          <span>${tr('Chia sẻ')}</span>
        </button>
      </div>
    </div>`
}

function placePopupHtml(place: Place): string {
  const isCafe = place.kind === 'cafe'
  const badgeText = place.kind === 'camping' ? '⛺ Dã ngoại' : place.kind === 'fuel' ? '⛽ Cây xăng' : place.kind === 'swap' ? '🔋 Đổi pin' : isCafe ? '☕ Cà phê' : place.kind === 'fast_food' ? '🍔 Ăn nhanh' : '🍜 Quán ăn'
  const badgeClass = isCafe ? 'badge--cafe' : 'badge--food'
  const tagsHtml = (place.tags ?? [])
    .slice(0, 3)
    .map((t) => `<span class="chip chip--power">${escapeHtml(tr(t))}</span>`)
    .join('')
  return `
    <div class="popup">
      <div class="popup__brand-row">
        <span class="badge ${badgeClass}">${tr(badgeText)}</span>
        ${place.brand ? `<span class="popup__code">${escapeHtml(place.brand)}</span>` : ''}
      </div>
      <h3 class="popup__name">${escapeHtml(placeName(place))}</h3>
      ${place.address ? `<p class="popup__address">${escapeHtml(place.address)}</p>` : ''}
      ${place.openHours ? `<p class="popup__owner">${tr('Giờ mở:')} ${escapeHtml(tr(place.openHours))}</p>` : ''}
      ${tagsHtml ? `<div class="popup__summary">${tagsHtml}</div>` : ''}
      <div class="popup__actions">
        <a class="popup__directions" href="${directionsUrl(place)}" target="_blank" rel="noopener noreferrer">
          ${tr('Chỉ đường')}
        </a>
        <button type="button" class="popup__share" data-share-id="${escapeHtml(place.id)}">
          <span>${tr('Chia sẻ')}</span>
        </button>
      </div>
    </div>`
}

function userLocationGeoJSON(loc: UserLocation | null): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: loc
      ? [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [loc.lng, loc.lat] },
            properties: {}
          }
        ]
      : []
  }
}

function routeGeoJSON(
  coords: [number, number][] | null | undefined
): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  return {
    type: 'FeatureCollection',
    features:
      coords && coords.length >= 2
        ? [
            {
              type: 'Feature',
              geometry: { type: 'LineString', coordinates: coords },
              properties: {}
            }
          ]
        : []
  }
}

function anchorGeoJSON(anchor: AnchorPoint | null | undefined): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: anchor
      ? [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [anchor.lng, anchor.lat] },
            properties: { label: anchor.label }
          }
        ]
      : []
  }
}

function applySelectedStyle(map: maplibregl.Map, selectedId: string | null) {
  const id = selectedId ?? ''
  for (const [pointLayer, iconLayer] of [['unclustered-point', 'unclustered-icon'], ['vf-point', 'vf-icon']]) {
    applySelectedPoint(map, id, pointLayer, iconLayer)
  }
  applySelectedPlace(map, id)
}

function applySelectedPoint(map: maplibregl.Map, id: string, pointLayer: string, iconLayer: string) {
  if (map.getLayer(pointLayer)) {
    map.setPaintProperty(pointLayer, 'circle-radius', [
      'case',
      ['==', ['get', 'id'], id],
      21,
      16
    ])
    map.setPaintProperty(pointLayer, 'circle-stroke-width', [
      'case',
      ['==', ['get', 'id'], id],
      4,
      2.8
    ])
    map.setPaintProperty(pointLayer, 'circle-color', [
      'case',
      ['==', ['get', 'id'], id],
      '#ccfbf1',
      '#ffffff'
    ])
  }
  if (map.getLayer(iconLayer)) {
    map.setLayoutProperty(iconLayer, 'icon-size', [
      'case',
      ['==', ['get', 'id'], id],
      0.9,
      0.72
    ])
  }
}

function applySelectedPlace(map: maplibregl.Map, id: string) {
  if (map.getLayer('place-points')) {
    map.setPaintProperty('place-points', 'circle-radius', [
      'case',
      ['==', ['get', 'id'], id],
      13,
      9
    ])
    map.setPaintProperty('place-points', 'circle-stroke-width', [
      'case',
      ['==', ['get', 'id'], id],
      3.5,
      2.2
    ])
  }
}

function applyModeVisibility(map: maplibregl.Map, mode: AppMode, showCafesOverlay: boolean, hasVinFast: boolean, hasOthers: boolean) {
  const showStations = mode === 'stations'
  const showPlaces = mode !== 'stations' || showCafesOverlay

  for (const id of STATION_LAYERS) {
    if (map.getLayer(id)) {
      // Ẩn nhóm đã bỏ chọn ngay cả khi MapLibre đang dựng lại cụm trong worker.
      const visible = showStations && (SELECTED_LAYERS.includes(id) || (id.startsWith('vf-') ? hasVinFast : hasOthers))
      map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none')
    }
  }
  for (const id of ['place-clusters', 'place-cluster-count', 'place-points']) {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', showPlaces ? 'visible' : 'none')
    }
  }

  const placeColor = mode === 'camping' ? '#11634e' : mode === 'fuel' ? '#c2410c' : mode === 'swap' ? '#047857' : mode === 'food' ? '#b3282d' : '#92400e'
  const placeClusterMid = mode === 'camping' ? '#104438' : mode === 'fuel' ? '#9a3412' : mode === 'swap' ? '#065f46' : mode === 'food' ? '#991b1b' : '#78350f'
  if (map.getLayer('place-clusters')) {
    map.setPaintProperty('place-clusters', 'circle-color', [
      'step',
      ['get', 'point_count'],
      placeColor,
      25,
      placeClusterMid
    ])
  }
  if (map.getLayer('place-points')) {
    map.setPaintProperty('place-points', 'circle-color', ['case', ['==', ['get', 'kind'], 'camping'], '#11634e', placeColor])
  }
}

function clusterTextFontForStyle(styleKey: MapStyleKey): string[] {
  return styleKey === 'goong' ? ['OpenSans Bold'] : ['Noto Sans Bold']
}

async function setupLayers(
  map: maplibregl.Map,
  disposed: () => boolean,
  stationsData: StationCollection,
  placesData: GeoJSON.GeoJSON,
  mode: AppMode,
  showCafesOverlay: boolean,
  userLoc: UserLocation | null,
  selectedId: string | null,
  styleKey: MapStyleKey,
  routeCoords?: [number, number][] | null,
  anchorPoint?: AnchorPoint | null
) {
  await Promise.allSettled(
    REGISTERED_BRANDS.map(async ({ key, logo }) => {
      const image = new Image()
      image.src = logo
      await image.decode()
      if (disposed() || map.hasImage(`brand-${key}`)) return
      const scale = 64 / Math.max(image.naturalWidth, image.naturalHeight)
      image.width = Math.max(1, Math.round(image.naturalWidth * scale))
      image.height = Math.max(1, Math.round(image.naturalHeight * scale))
      map.addImage(`brand-${key}`, image, { pixelRatio: 2 })
    })
  )
  if (disposed() || map.getSource(SOURCE_ID)) return

  map.addSource(USER_SOURCE_ID, {
    type: 'geojson',
    data: userLocationGeoJSON(userLoc)
  })

  map.addLayer({
    id: 'user-location-halo',
    type: 'circle',
    source: USER_SOURCE_ID,
    paint: {
      'circle-radius': 18,
      'circle-color': '#0ea5e9',
      'circle-opacity': 0.18
    }
  })

  map.addLayer({
    id: 'user-location-dot',
    type: 'circle',
    source: USER_SOURCE_ID,
    paint: {
      'circle-radius': 7,
      'circle-color': '#0284c7',
      'circle-stroke-width': 2.5,
      'circle-stroke-color': '#ffffff'
    }
  })

  map.addSource(ROUTE_SOURCE_ID, {
    type: 'geojson',
    data: routeGeoJSON(routeCoords)
  })

  map.addLayer({
    id: 'route-casing',
    type: 'line',
    source: ROUTE_SOURCE_ID,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#ffffff',
      'line-width': 8,
      'line-opacity': 0.92
    }
  })

  map.addLayer({
    id: 'route-line',
    type: 'line',
    source: ROUTE_SOURCE_ID,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#0284c7',
      'line-width': 4.5,
      'line-opacity': 0.95
    }
  })

  map.addSource(ANCHOR_SOURCE_ID, {
    type: 'geojson',
    data: anchorGeoJSON(anchorPoint)
  })

  map.addLayer({
    id: 'anchor-halo',
    type: 'circle',
    source: ANCHOR_SOURCE_ID,
    paint: {
      'circle-radius': 18,
      'circle-color': '#b3282d',
      'circle-opacity': 0.16
    }
  })

  map.addLayer({
    id: 'anchor-dot',
    type: 'circle',
    source: ANCHOR_SOURCE_ID,
    paint: {
      'circle-radius': 7,
      'circle-color': '#b3282d',
      'circle-stroke-width': 2.5,
      'circle-stroke-color': '#ffffff'
    }
  })

  map.addSource(PLACE_SOURCE_ID, {
    type: 'geojson',
    data: placesData,
    cluster: true,
    clusterMaxZoom: 15,
    clusterRadius: 48
  })

  map.addLayer({
    id: 'place-clusters',
    type: 'circle',
    source: PLACE_SOURCE_ID,
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': ['step', ['get', 'point_count'], '#92400e', 25, '#78350f'],
      'circle-radius': ['step', ['get', 'point_count'], 15, 25, 19, 100, 24],
      'circle-stroke-width': 2,
      'circle-stroke-color': '#fef3c7'
    }
  })

  map.addLayer({
    id: 'place-cluster-count',
    type: 'symbol',
    source: PLACE_SOURCE_ID,
    filter: ['has', 'point_count'],
    layout: {
      'text-field': '{point_count_abbreviated}',
      'text-font': clusterTextFontForStyle(styleKey),
      'text-size': 12
    },
    paint: { 'text-color': '#ffffff' }
  })

  map.addLayer({
    id: 'place-points',
    type: 'circle',
    source: PLACE_SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': '#92400e',
      'circle-radius': 9,
      'circle-stroke-width': 2.2,
      'circle-stroke-color': '#ffffff'
    }
  })

  const { others, vinfast, selected } = splitStationSources(stationsData, selectedId)
  addVinFastLayers(map, vinfast, styleKey)

  map.addSource(SOURCE_ID, {
    type: 'geojson',
    data: others,
    cluster: true,
    clusterMaxZoom: 14,
    clusterRadius: 50
  })

  map.addLayer({
    id: 'clusters',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': ['step', ['get', 'point_count'], '#14b8a6', 5, '#0d9488', 10, '#0f766e'],
      'circle-radius': ['step', ['get', 'point_count'], 17, 5, 21, 10, 27],
      'circle-stroke-width': 2.5,
      'circle-stroke-color': '#ffffff'
    }
  })

  map.addLayer({
    id: 'cluster-count',
    type: 'symbol',
    source: SOURCE_ID,
    filter: ['has', 'point_count'],
    layout: {
      'text-field': '{point_count_abbreviated}',
      'text-font': clusterTextFontForStyle(styleKey),
      'text-size': 13
    },
    paint: { 'text-color': '#ffffff' }
  })

  map.addLayer({
    id: 'unclustered-point',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': '#ffffff',
      'circle-radius': 16,
      'circle-stroke-width': 2.8,
      'circle-stroke-color': '#64748b'
    }
  })

  map.addLayer({
    id: 'unclustered-icon',
    type: 'symbol',
    source: SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    layout: {
      'icon-image': ['concat', 'brand-', ['get', 'brandKey']],
      'icon-size': 0.72,
      'icon-allow-overlap': true
    },
    paint: {
      'icon-opacity': ['case', ['get', 'active'], 1, 0.5]
    }
  })

  addSelectedLayers(map, selected)

  const hasVinFast = vinfast.features.length > 0 || selected.features.some((f) => f.properties?.brandKey === 'vinfast')
  const hasOthers = others.features.length > 0 || selected.features.some((f) => f.properties?.brandKey !== 'vinfast')
  applyModeVisibility(map, mode, showCafesOverlay, hasVinFast, hasOthers)
  applySelectedStyle(map, selectedId)
}

const UNCLUSTERED_STATION_LAYERS = ['unclustered-point', 'unclustered-icon', 'vf-point', 'vf-icon']

function applySelectedFilter(map: maplibregl.Map, selectedId: string | null) {
  const base: FilterSpecification = ['!', ['has', 'point_count']]
  const filter: FilterSpecification = selectedId ? ['all', base, ['!=', ['get', 'id'], selectedId]] : base
  for (const id of UNCLUSTERED_STATION_LAYERS) if (map.getLayer(id)) map.setFilter(id, filter)
}

function addSelectedLayers(map: maplibregl.Map, data: StationCollection) {
  map.addSource(SELECTED_SOURCE_ID, { type: 'geojson', data })
  map.addLayer({
    id: 'selected-point',
    type: 'circle',
    source: SELECTED_SOURCE_ID,
    paint: {
      'circle-color': '#ccfbf1',
      'circle-radius': 21,
      'circle-stroke-width': 4,
      'circle-stroke-color': ['case', ['==', ['get', 'brandKey'], 'vinfast'], '#1456d9', '#64748b']
    }
  })
  map.addLayer({
    id: 'selected-icon',
    type: 'symbol',
    source: SELECTED_SOURCE_ID,
    layout: {
      'icon-image': ['concat', 'brand-', ['get', 'brandKey']],
      'icon-size': 0.9,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true
    },
    paint: {
      'icon-opacity': ['case', ['get', 'active'], 1, 0.5]
    }
  })
}

function addVinFastLayers(map: maplibregl.Map, data: StationCollection, styleKey: MapStyleKey) {
  map.addSource(VF_SOURCE_ID, {
    type: 'geojson',
    data,
    cluster: true,
    clusterMaxZoom: 14,
    clusterRadius: 60
  })
  map.addLayer({
    id: 'vf-clusters',
    type: 'circle',
    source: VF_SOURCE_ID,
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': '#eaf1ff',
      'circle-radius': ['step', ['get', 'point_count'], 17, 10, 21, 100, 25, 1000, 29],
      'circle-stroke-width': 2,
      'circle-stroke-color': '#1456d9'
    }
  })
  map.addLayer({
    id: 'vf-cluster-count',
    type: 'symbol',
    source: VF_SOURCE_ID,
    filter: ['has', 'point_count'],
    layout: {
      'text-field': [
        'format',
        ['get', 'point_count_abbreviated'], { 'font-scale': 1 },
        '\nVinFast', { 'font-scale': 0.62 }
      ],
      'text-font': clusterTextFontForStyle(styleKey),
      'text-size': 12,
      'text-line-height': 1
    },
    paint: { 'text-color': '#1456d9' }
  })
  map.addLayer({
    id: 'vf-point',
    type: 'circle',
    source: VF_SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': '#ffffff',
      'circle-radius': 16,
      'circle-stroke-width': 2.8,
      'circle-stroke-color': '#1456d9'
    }
  })
  map.addLayer({
    id: 'vf-icon',
    type: 'symbol',
    source: VF_SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    layout: {
      'icon-image': 'brand-vinfast',
      'icon-size': 0.72,
      'icon-allow-overlap': true
    },
    paint: {
      'icon-opacity': ['case', ['get', 'active'], 1, 0.5]
    }
  })
}

export function useMapLibre({
  tumlum,
  mode,
  stations,
  places,
  trip = false,
  showCafesOverlay,
  provinceFilter = 'all',
  routeCoords = null,
  anchorPoint = null,
  selection,
  userLocation,
  nearMe,
  onSelect,
  onClearSelection,
  onUserLocation,
  onLocateError,
  ownLocate = false,
  recenter = 0,
  isMobile
}: UseMapLibreOptions) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const hoverPopupRef = useRef<maplibregl.Popup | null>(null)
  const programmaticCloseRef = useRef(false)
  const wasNearMeActiveRef = useRef(false)
  const prevProvinceRef = useRef(provinceFilter)
  const [styleKey, setStyleKey] = useState<MapStyleKey>('light')
  const styleKeyRef = useRef<MapStyleKey>('light')
  styleKeyRef.current = styleKey
  const [globe, setGlobe] = useState(false)
  const [mapError, setMapError] = useState<string | null>(null)
  const [styleGeneration, setStyleGeneration] = useState(0)

  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const onClearSelectionRef = useRef(onClearSelection)
  onClearSelectionRef.current = onClearSelection
  const onUserLocationRef = useRef(onUserLocation)
  onUserLocationRef.current = onUserLocation
  const onLocateErrorRef = useRef(onLocateError)
  onLocateErrorRef.current = onLocateError
  const followRef = useRef(false)
  const modeRef = useRef(mode)
  modeRef.current = mode
  const stationsRef = useRef(stations)
  stationsRef.current = stations
  const placesRef = useRef(places)
  placesRef.current = places
  const showCafesOverlayRef = useRef(showCafesOverlay)
  showCafesOverlayRef.current = showCafesOverlay
  const selectionRef = useRef(selection)
  selectionRef.current = selection
  const userLocationRef = useRef(userLocation)
  userLocationRef.current = userLocation
  const routeCoordsRef = useRef(routeCoords)
  routeCoordsRef.current = routeCoords
  const anchorPointRef = useRef(anchorPoint)
  anchorPointRef.current = anchorPoint
  const globeRef = useRef(globe)
  globeRef.current = globe
  const isMobileRef = useRef(isMobile)
  isMobileRef.current = isMobile

  const closePopup = () => {
    if (!popupRef.current) return
    programmaticCloseRef.current = true
    popupRef.current.remove()
    popupRef.current = null
    programmaticCloseRef.current = false
  }

  const closeHoverPopup = () => {
    if (!hoverPopupRef.current) return
    hoverPopupRef.current.remove()
    hoverPopupRef.current = null
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: MAP_STYLES.light,
        center: VIETNAM_CENTER,
        // Màn hình 3x (iPhone Pro Max) vẽ gấp 2,25 lần số điểm ảnh so với 2x mà mắt khó thấy khác.
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        ...(trip && window.innerWidth <= 900 ? { attributionControl: { compact: true } } : {}),
        zoom: 5.2
      })
    } catch {
      setMapError(
        'Trình duyệt không hỗ trợ WebGL để hiển thị bản đồ — bạn vẫn có thể tra cứu và chỉ đường từ danh sách.'
      )
      return
    }
    mapRef.current = map
    map.on('moveend', () => {
      const { lng, lat } = map.getCenter()
      lastViewport.current = { center: [lng, lat], zoom: map.getZoom() }
    })

    if (!isMobileRef.current) {
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    }

    const geolocate = new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
      showUserLocation: true
    })
    if (!ownLocate) map.addControl(geolocate, 'top-right')
    geolocate.on('error', (e) => onLocateErrorRef.current?.(e.code))
    map.on('dragstart', () => { followRef.current = false })
    geolocate.on('trackuserlocationstart', () => track('map_locate'))
    geolocate.on('geolocate', (e) => {
      onUserLocationRef.current({ lat: e.coords.latitude, lng: e.coords.longitude })
    })

    // Mở lúc mất mạng thì nền bản đồ không về được: báo cho biết, có mạng thì tải lại.
    let styled = false
    const retryStyle = () => {
      if (!styled && navigator.onLine && mapRef.current === map) map.setStyle(MAP_STYLES[styleKeyRef.current])
    }
    window.addEventListener('online', retryStyle)
    map.once('remove', () => window.removeEventListener('online', retryStyle))
    map.on('style.load', async () => {
      styled = true
      setMapError(null)
      map.setProjection({ type: globeRef.current ? 'globe' : 'mercator' })
      await setupLayers(
        map,
        () => mapRef.current !== map,
        toGeoJSON(stationsRef.current),
        placesToGeoJSON(placesRef.current),
        modeRef.current,
        showCafesOverlayRef.current,
        userLocationRef.current,
        selectionRef.current?.id ?? null,
        styleKeyRef.current,
        routeCoordsRef.current,
        anchorPointRef.current
      )
      if (mapRef.current !== map) return
      setStyleGeneration((g) => g + 1)
    })

    map.on('error', (ev) => {
      const current = styleKeyRef.current
      if (!styled) setMapError('Chưa tải được bản đồ nền. Có mạng lại bản đồ sẽ tự hiện, danh sách vẫn dùng được.')
      if (current !== 'vietmap' && current !== 'goong') return
      const err = ev?.error as { status?: number; message?: string } | undefined
      const status = err?.status
      if (status === 401 || status === 403 || status === 429 || !map.isStyleLoaded()) {
        styleKeyRef.current = 'light'
        setStyleKey('light')
        map.setStyle(MAP_STYLES.light)
      }
    })

    map.on('click', async (e: MapLayerMouseEvent) => {
      if (!map.getLayer('clusters')) return

      if (modeRef.current === 'stations') {
        const stationFeature = map.queryRenderedFeatures(e.point, {
          layers: STATION_POINT_LAYERS
        })[0]
        if (stationFeature) {
          closeHoverPopup()
          onSelectRef.current({ id: stationFeature.properties.id as string, origin: 'map' })
          return
        }

        const clusterFeature = map.queryRenderedFeatures(e.point, { layers: STATION_CLUSTER_LAYERS })[0]
        if (clusterFeature) {
          closeHoverPopup()
          const clusterId = clusterFeature.properties.cluster_id as number
          const source = map.getSource(clusterFeature.source) as GeoJSONSource
          const zoom = await source.getClusterExpansionZoom(clusterId)
          map.easeTo({
            center: (clusterFeature.geometry as GeoJSON.Point).coordinates as [number, number],
            zoom,
            duration: 900,
            easing: (t) => 1 - Math.pow(1 - t, 3)
          })
          return
        }
      }

      if (map.getLayer('place-points') && (modeRef.current !== 'stations' || showCafesOverlayRef.current)) {
        const placeFeature = map.queryRenderedFeatures(e.point, { layers: ['place-points'] })[0]
        if (placeFeature) {
          closeHoverPopup()
          const id = placeFeature.properties.id as string
          if (trip || modeRef.current !== 'stations') {
            onSelectRef.current({ id, origin: 'map' })
          } else {
            const place = placesRef.current.find((p) => p.id === id)
            if (place) {
              closePopup()
              popupRef.current = new maplibregl.Popup({ offset: 14, maxWidth: '320px' })
                .setLngLat([place.lng, place.lat])
                .setHTML(placePopupHtml(place))
                .addTo(map)
            }
          }
          return
        }

        const placeCluster = map.queryRenderedFeatures(e.point, { layers: ['place-clusters'] })[0]
        if (placeCluster) {
          closeHoverPopup()
          const clusterId = placeCluster.properties.cluster_id as number
          const source = map.getSource(PLACE_SOURCE_ID) as GeoJSONSource
          const zoom = await source.getClusterExpansionZoom(clusterId)
          map.easeTo({
            center: (placeCluster.geometry as GeoJSON.Point).coordinates as [number, number],
            zoom,
            duration: 800,
            easing: (t) => 1 - Math.pow(1 - t, 3)
          })
          return
        }
      }

      onClearSelectionRef.current()
    })

    if (!isMobileRef.current) {
      map.on('mousemove', (e: MapLayerMouseEvent) => {
        if (!map.getLayer('unclustered-point')) return
        if (modeRef.current === 'stations') {
          const feature = map.queryRenderedFeatures(e.point, {
            layers: STATION_POINT_LAYERS
          })[0]
          if (feature) {
            const id = feature.properties.id as string
            if (selectionRef.current?.id === id) {
              closeHoverPopup()
              return
            }
            const st = stationsRef.current.find((s) => s.id === id)
            if (!st) return
            const coords = (feature.geometry as GeoJSON.Point).coordinates as [number, number]
            const stats = stationStats(st)
            const power = stats.maxPowerKw ? ` · ${stats.maxPowerKw} kW` : ''
            const html = `<div class="hover-tip"><strong>${escapeHtml(st.name)}</strong><span>${escapeHtml(st.brand)}${power}</span></div>`
            if (!hoverPopupRef.current) {
              hoverPopupRef.current = new maplibregl.Popup({
                closeButton: false,
                closeOnClick: false,
                offset: 18,
                className: 'map-hover-popup'
              })
            }
            hoverPopupRef.current.setLngLat(coords).setHTML(html).addTo(map)
            return
          }
        }

        if (map.getLayer('place-points') && (modeRef.current !== 'stations' || showCafesOverlayRef.current)) {
          const pf = map.queryRenderedFeatures(e.point, { layers: ['place-points'] })[0]
          if (pf) {
            const id = pf.properties.id as string
            if (selectionRef.current?.id === id) {
              closeHoverPopup()
              return
            }
            const coords = (pf.geometry as GeoJSON.Point).coordinates as [number, number]
            const name = escapeHtml(String(pf.properties.name ?? ''))
            const sub = [pf.properties.brand, pf.properties.openHours]
              .filter(Boolean)
              .map((v) => escapeHtml(String(v)))
              .join(' · ')
            const html = `<div class="hover-tip"><strong>${name}</strong>${sub ? `<span>${sub}</span>` : ''}</div>`
            if (!hoverPopupRef.current) {
              hoverPopupRef.current = new maplibregl.Popup({
                closeButton: false,
                closeOnClick: false,
                offset: 14,
                className: 'map-hover-popup'
              })
            }
            hoverPopupRef.current.setLngLat(coords).setHTML(html).addTo(map)
            return
          }
        }

        closeHoverPopup()
      })
    }

    for (const layer of [
      ...STATION_CLUSTER_LAYERS,
      ...STATION_POINT_LAYERS,
      'place-clusters',
      'place-points'
    ]) {
      map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'))
      map.on('mouseleave', layer, () => {
        map.getCanvas().style.cursor = ''
        if (!STATION_CLUSTER_LAYERS.includes(layer) && layer !== 'place-clusters') closeHoverPopup()
      })
    }

    return () => {
      closeHoverPopup()
      closePopup()
      map.remove()
      mapRef.current = null
      setStyleGeneration(0)
    }
  }, [])

  // Dựng GeoJSON (~24.000 điểm) ở lượt render hoãn: danh sách trạm hiện ra trước,
  // bản đồ nhận điểm ngay sau đó, thay vì cả hai cùng chờ trong một lượt render dài.
  const geoStations = useDeferredValue(stations)
  const stationsGeo = useMemo(() => toGeoJSON(geoStations), [geoStations])
  // Chỉ tách lại nguồn khi trạm được chọn thật sự có trên bản đồ (bỏ qua chọn quán).
  const selectedStationId = selection && stations.some((s) => s.id === selection.id) ? selection.id : null
  // Hai nguồn gom cụm chỉ nạp lại khi danh sách trạm đổi. Chọn một trạm không gửi lại
  // hơn 20.000 điểm cho worker gom cụm (trước đây mỗi lần chạm trạm là giật trên iPhone).
  const baseSources = useMemo(() => splitStationSources(stationsGeo, null), [stationsGeo])
  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return
    ;(map.getSource(SOURCE_ID) as GeoJSONSource | undefined)?.setData(baseSources.others)
    ;(map.getSource(VF_SOURCE_ID) as GeoJSONSource | undefined)?.setData(baseSources.vinfast)
  }, [baseSources, styleGeneration])
  // Trạm đang chọn vẽ riêng trên lớp của nó; lớp chấm thường chỉ ẩn đúng trạm đó bằng bộ lọc.
  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return
    const features = selectedStationId
      ? stationsGeo.features.filter((f) => f.properties?.id === selectedStationId)
      : []
    ;(map.getSource(SELECTED_SOURCE_ID) as GeoJSONSource | undefined)?.setData({ ...stationsGeo, features })
    applySelectedFilter(map, selectedStationId)
  }, [stationsGeo, selectedStationId, styleGeneration])

  // Đổi màu trên lớp hiện tại để giữ nguyên vị trí, mức zoom và trạm đã chọn.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !styleGeneration || !map.getLayer('clusters')) return
    map.setPaintProperty('clusters', 'circle-color', tumlum ? '#ffc93c' : [
      'step', ['get', 'point_count'], '#14b8a6', 5, '#0d9488', 10, '#0f766e'
    ])
    map.setPaintProperty('clusters', 'circle-radius', [
      'step', ['get', 'point_count'], tumlum ? 15 : 17, 5, tumlum ? 18 : 21, 10, tumlum ? 22 : 27
    ])
    map.setPaintProperty('clusters', 'circle-stroke-color', tumlum ? '#1b1a3a' : '#ffffff')
    map.setPaintProperty('cluster-count', 'text-color', tumlum ? '#1b1a3a' : '#ffffff')
    if (map.getLayer('vf-clusters')) {
      map.setPaintProperty('vf-clusters', 'circle-color', tumlum ? '#dfe8ff' : '#eaf1ff')
      map.setPaintProperty('vf-clusters', 'circle-stroke-color', tumlum ? '#1b1a3a' : '#1456d9')
      map.setPaintProperty('vf-clusters', 'circle-stroke-width', tumlum ? 2.5 : 2)
    }
  }, [tumlum, styleGeneration])

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return
    const source = map.getSource(PLACE_SOURCE_ID) as GeoJSONSource | undefined
    source?.setData(placesToGeoJSON(places))
  }, [places, styleGeneration])

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return
    applyModeVisibility(map, mode, showCafesOverlay, stations.some(s => s.brand === 'VinFast'), stations.some(s => s.brand !== 'VinFast'))
    if (!map.getLayer('place-clusters')) return
    map.setPaintProperty('place-clusters', 'circle-stroke-color', tumlum ? '#1b1a3a' : '#fef3c7')
    map.setPaintProperty('place-cluster-count', 'text-color', tumlum ? '#1b1a3a' : '#ffffff')
    if (tumlum) {
      const color = mode === 'camping' ? '#76df99' : mode === 'fuel' ? '#ffae59' : mode === 'swap' ? '#63e2bf' : mode === 'food' ? '#19b98a' : '#ff81a5'
      map.setPaintProperty('place-clusters', 'circle-color', color)
      map.setPaintProperty('place-points', 'circle-color', ['case', ['==', ['get', 'kind'], 'camping'], '#76df99', color])
    }
  }, [mode, showCafesOverlay, styleGeneration, tumlum, stations])

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return
    const source = map.getSource(USER_SOURCE_ID) as GeoJSONSource | undefined
    source?.setData(userLocationGeoJSON(userLocation))

    const nearMeActive = nearMe && !!userLocation
    if (nearMeActive && !wasNearMeActiveRef.current && userLocation && !selectionRef.current) {
      map.flyTo({
        center: [userLocation.lng, userLocation.lat],
        zoom: 12.6,
        duration: 1200,
        essential: true
      })
    }
    wasNearMeActiveRef.current = nearMeActive
  }, [userLocation, nearMe, styleGeneration])

  const recenteredRef = useRef(recenter)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !recenter) return
    const pressed = recenteredRef.current !== recenter
    if (pressed) followRef.current = true
    if (!userLocation || !followRef.current) return
    recenteredRef.current = recenter
    const center: [number, number] = [userLocation.lng, userLocation.lat]
    if (pressed) map.flyTo({ center, zoom: Math.max(map.getZoom(), 14), duration: 900, essential: true })
    else map.easeTo({ center, duration: 500 })
  }, [recenter, userLocation])

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return
    const source = map.getSource(ROUTE_SOURCE_ID) as GeoJSONSource | undefined
    source?.setData(routeGeoJSON(routeCoords))

    if (routeCoords && routeCoords.length >= 2) {
      if (trip) map.resize()
      let minLng = Infinity
      let minLat = Infinity
      let maxLng = -Infinity
      let maxLat = -Infinity
      for (const [lng, lat] of routeCoords) {
        if (lng < minLng) minLng = lng
        if (lat < minLat) minLat = lat
        if (lng > maxLng) maxLng = lng
        if (lat > maxLat) maxLat = lat
      }
      const mapHeight = containerRef.current?.clientHeight ?? window.innerHeight
      const safeBottom = Math.min(114, Math.floor(mapHeight * .36))
      map.fitBounds(
        [
          [minLng, minLat],
          [maxLng, maxLat]
        ],
        {
          padding: isMobileRef.current
            ? { top: Math.min(132, Math.round(mapHeight * .26)), right: 65, bottom: safeBottom, left: 24 }
            : { top: 80, right: 72, bottom: 72, left: 72 },
          ...(trip ? {
            pitch: 0, bearing: 0,
            padding: mapHeight < 400
              ? { top: 22, bottom: 50, left: 36, right: 26 }
              : 72
          } : {}),
          maxZoom: 15.8,
          duration: 950
        }
      )
      if (trip) {
        const markers = [routeCoords[0], routeCoords[routeCoords.length - 1]].map((point, i) => {
          const el = document.createElement('span')
          el.className = 'trip-pin'
          el.textContent = i ? 'B' : 'A'
          return new maplibregl.Marker({ element: el }).setLngLat(point).addTo(map)
        })
        return () => { markers.forEach(marker => marker.remove()) }
      }
    }
  }, [routeCoords, styleGeneration, trip])

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return
    const source = map.getSource(ANCHOR_SOURCE_ID) as GeoJSONSource | undefined
    source?.setData(anchorGeoJSON(anchorPoint))

    if (anchorPoint && !selectionRef.current) {
      map.flyTo({
        center: [anchorPoint.lng, anchorPoint.lat],
        zoom: 13.4,
        duration: 1100,
        essential: true
      })
    }
  }, [anchorPoint, styleGeneration])

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return

    closeHoverPopup()
    applySelectedStyle(map, selection?.id ?? null)

    if (!selection) {
      closePopup()
      return
    }

    const station =
      mode === 'stations' ? stationsRef.current.find((s) => s.id === selection.id) : undefined
    const place =
      trip || mode !== 'stations' ? placesRef.current.find((p) => p.id === selection.id) : undefined
    const target = station ?? place

    if (!target) {
      closePopup()
      return
    }

    const mapHeight = containerRef.current?.clientHeight ?? window.innerHeight
    const safeBottom = Math.min(316, Math.round(mapHeight * .4))
    const padding = isMobileRef.current
      ? { bottom: safeBottom, top: mapHeight < 500 ? 60 : 116, left: 0, right: 48 }
      : { bottom: 0, top: 0, left: 0, right: 0 }

    // Chừa chỗ cho thẻ thông tin phía trên điểm đã chọn.
    const offset: [number, number] = [0, isMobileRef.current ? 0 : Math.round(mapHeight * 0.22)]
    if (selection.origin === 'list') {
      map.flyTo({
        center: [target.lng, target.lat],
        zoom: Math.max(map.getZoom(), 15.4),
        pitch: 50,
        bearing: -16,
        duration: 2000,
        curve: 1.5,
        essential: true,
        offset,
        padding
      })
    } else {
      map.easeTo({
        center: [target.lng, target.lat],
        zoom: Math.max(map.getZoom(), 14.8),
        pitch: Math.max(map.getPitch(), 40),
        duration: 850,
        easing: (t) => 1 - Math.pow(1 - t, 3),
        offset,
        padding
      })
    }

    if (!isMobileRef.current) {
      closePopup()
      const html = station ? stationPopupHtml(station) : place ? placePopupHtml(place) : ''
      const popup = new maplibregl.Popup({ anchor: 'bottom', offset: 18, maxWidth: '340px', className: 'selection-popup' })
        .setLngLat([target.lng, target.lat])
        .setHTML(html)
        .addTo(map)
      popup.on('close', () => {
        if (!programmaticCloseRef.current) {
          popupRef.current = null
          onClearSelectionRef.current()
        }
      })
      const shareBtn = popup.getElement()?.querySelector<HTMLButtonElement>('[data-share-id]')
      shareBtn?.addEventListener('click', async () => {
        const result = station ? await shareStation(station) : await sharePlace(place!)
        if (result === 'copied') {
          const label = shareBtn.querySelector('span')
          if (label) {
            label.textContent = tr('Đã chép link')
            setTimeout(() => {
              label.textContent = tr('Chia sẻ')
            }, 2000)
          }
        }
      })
      popupRef.current = popup
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, styleGeneration, mode, language])

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return
    const prev = prevProvinceRef.current
    prevProvinceRef.current = provinceFilter
    if (provinceFilter === prev || provinceFilter === 'all' || selectionRef.current) return

    const points: { lat: number; lng: number }[] = mode === 'stations' ? stations : places
    if (points.length === 0) return

    if (points.length === 1) {
      map.flyTo({ center: [points[0].lng, points[0].lat], zoom: 13.5, duration: 900, essential: true })
      return
    }

    let minLng = Infinity
    let minLat = Infinity
    let maxLng = -Infinity
    let maxLat = -Infinity
    for (const p of points) {
      if (p.lng < minLng) minLng = p.lng
      if (p.lat < minLat) minLat = p.lat
      if (p.lng > maxLng) maxLng = p.lng
      if (p.lat > maxLat) maxLat = p.lat
    }
    map.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat]
      ],
      {
        padding: isMobileRef.current
          ? { top: window.innerHeight < 500 ? 62 : 120, right: 64, bottom: Math.min(340, Math.round(window.innerHeight * .44)), left: 25 }
          : { top: 64, right: 64, bottom: 64, left: 64 },
        maxZoom: 13.2,
        duration: 900
      }
    )
  }, [provinceFilter, mode, stations, places, styleGeneration])

  const changeStyle = (key: MapStyleKey) => {
    if (key === styleKeyRef.current) return
    styleKeyRef.current = key
    track('map_style', { map_style: key })
    setStyleKey(key)
    mapRef.current?.setStyle(MAP_STYLES[key])
  }

  const toggleGlobe = () => {
    const next = !globe
    track('map_globe', { enabled: next })
    setGlobe(next)
    mapRef.current?.setProjection({ type: next ? 'globe' : 'mercator' })
  }

  return { containerRef, styleKey, changeStyle, globe, toggleGlobe, mapError }
}
