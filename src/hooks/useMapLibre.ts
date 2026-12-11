import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import type { GeoJSONSource, MapLayerMouseEvent, StyleSpecification } from 'maplibre-gl'
import type { Pillar, Station, UserLocation } from '../types'
import { toGeoJSON } from '../data/stations'
import { directionsUrl } from '../utils/directions'
import { shareStation } from '../utils/share'
import {
  availableCount,
  CONNECTOR_STATUS_LABEL,
  PILLAR_STATUS_LABEL,
  pillarLabel
} from '../utils/pillars'

const VIETNAM_CENTER: [number, number] = [108.2772, 14.0583]
const SOURCE_ID = 'stations'
const USER_SOURCE_ID = 'user-location'
const BRAND_KEYS = ['solarev', 'evercharge', 'evone']

export type MapStyleKey = 'light' | 'dark' | 'satellite'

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

const MAP_STYLES: Record<MapStyleKey, string | StyleSpecification> = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
  satellite: SATELLITE_STYLE
}

export interface Selection {
  id: string
  origin: 'map' | 'list'
}

interface UseMapLibreOptions {
  stations: Station[]
  selection: Selection | null
  userLocation: UserLocation | null
  nearMe: boolean
  onSelect: (selection: Selection) => void
  onClearSelection: () => void
  onUserLocation: (location: UserLocation) => void
  isMobile: boolean
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string
  )
}

function pillarHtml(pillar: Pillar, index: number): string {
  const detail = [pillar.vendor, pillar.model].filter(Boolean).join(' ')
  const connectors = pillar.connectors.length
    ? `<div class="popup__connectors">${pillar.connectors
        .map(
          (c) =>
            `<span class="chip chip--${c.status}">Cổng ${c.id}: ${CONNECTOR_STATUS_LABEL[c.status]}</span>`
        )
        .join('')}</div>`
    : ''
  return `
    <li class="popup__pillar">
      <div class="popup__pillar-row">
        <span class="popup__pillar-name">${escapeHtml(pillar.name || `Trụ ${index + 1}`)}</span>
        <span class="popup__pillar-power">${pillarLabel(pillar)}</span>
        <span class="chip chip--${pillar.status}">${PILLAR_STATUS_LABEL[pillar.status]}</span>
      </div>
      ${detail ? `<p class="popup__pillar-detail">${escapeHtml(detail)}</p>` : ''}
      ${connectors}
    </li>`
}

function popupHtml(station: Station): string {
  const active = station.status === 'Đang hoạt động'
  const pillars = station.pillars
  const pillarsSection = pillars.length
    ? `
      <p class="popup__pillars-title">Trụ sạc (${availableCount(pillars)}/${pillars.length} sẵn sàng)</p>
      <ul class="popup__pillars">${pillars.map(pillarHtml).join('')}</ul>`
    : `<p class="popup__pillars-title popup__pillars-title--muted">⚡ ${station.chargers} điểm sạc — chưa có dữ liệu chi tiết trụ</p>`
  return `
    <div class="popup">
      <h3 class="popup__name">${escapeHtml(station.name)}</h3>
      ${station.address ? `<p class="popup__address">${escapeHtml(station.address)}</p>` : ''}
      <div class="popup__meta">
        <span class="badge badge--owner">${escapeHtml(station.brand)}</span>
        <span class="badge ${active ? 'badge--active' : 'badge--paused'}">${station.status}</span>
        <span class="badge badge--neutral">${station.type}</span>
      </div>
      ${pillarsSection}
      <div class="popup__actions">
        <a class="popup__directions" href="${directionsUrl(station)}" target="_blank" rel="noopener noreferrer">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
          Chỉ đường
        </a>
        <button type="button" class="popup__share" data-share-station="${escapeHtml(station.id)}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          <span>Chia sẻ</span>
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

function applySelectedStyle(map: maplibregl.Map, selectedId: string | null) {
  if (!map.getLayer('unclustered-point')) return
  const id = selectedId ?? ''
  map.setPaintProperty('unclustered-point', 'circle-radius', [
    'case',
    ['==', ['get', 'id'], id],
    18,
    14
  ])
  map.setPaintProperty('unclustered-point', 'circle-stroke-width', [
    'case',
    ['==', ['get', 'id'], id],
    3.5,
    2.5
  ])
  map.setPaintProperty('unclustered-point', 'circle-color', [
    'case',
    ['==', ['get', 'id'], id],
    '#ccfbf1',
    '#ffffff'
  ])
}

async function setupStationLayers(
  map: maplibregl.Map,
  data: GeoJSON.GeoJSON,
  userLoc: UserLocation | null,
  selectedId: string | null
) {
  await Promise.allSettled(
    BRAND_KEYS.map(async (key) => {
      const image = await map.loadImage(`/icons/brands/${key}.png`)
      if (!map.hasImage(`brand-${key}`)) map.addImage(`brand-${key}`, image.data)
    })
  )
  if (map.getSource(SOURCE_ID)) return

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

  map.addSource(SOURCE_ID, {
    type: 'geojson',
    data,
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
      'circle-radius': ['step', ['get', 'point_count'], 16, 5, 20, 10, 26],
      'circle-stroke-width': 2,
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
      'text-font': ['Noto Sans Bold'],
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
      'circle-radius': 14,
      'circle-stroke-width': 2.5,
      'circle-stroke-color': ['case', ['get', 'active'], '#0d9488', '#94a3b8']
    }
  })

  map.addLayer({
    id: 'unclustered-icon',
    type: 'symbol',
    source: SOURCE_ID,
    filter: ['!', ['has', 'point_count']],
    layout: {
      'icon-image': ['concat', 'brand-', ['get', 'brandKey']],
      'icon-size': 0.34,
      'icon-allow-overlap': true
    },
    paint: {
      'icon-opacity': ['case', ['get', 'active'], 1, 0.55]
    }
  })

  applySelectedStyle(map, selectedId)
}

export function useMapLibre({
  stations,
  selection,
  userLocation,
  nearMe,
  onSelect,
  onClearSelection,
  onUserLocation,
  isMobile
}: UseMapLibreOptions) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const popupRef = useRef<maplibregl.Popup | null>(null)
  const programmaticCloseRef = useRef(false)
  const wasNearMeActiveRef = useRef(false)
  const [styleKey, setStyleKey] = useState<MapStyleKey>('light')
  const [globe, setGlobe] = useState(false)
  // tăng sau mỗi lần style load xong để effect dữ liệu chạy lại (setStyle xóa source)
  const [styleGeneration, setStyleGeneration] = useState(0)

  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const onClearSelectionRef = useRef(onClearSelection)
  onClearSelectionRef.current = onClearSelection
  const onUserLocationRef = useRef(onUserLocation)
  onUserLocationRef.current = onUserLocation
  const stationsRef = useRef(stations)
  stationsRef.current = stations
  const selectionRef = useRef(selection)
  selectionRef.current = selection
  const userLocationRef = useRef(userLocation)
  userLocationRef.current = userLocation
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

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLES.light,
      center: VIETNAM_CENTER,
      zoom: 5.2
    })
    mapRef.current = map

    // mobile: không cần nút zoom (pinch), geolocate nằm bottom-right phía trên sheet
    if (!isMobileRef.current) {
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    }

    const geolocate = new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
      showUserLocation: true
    })
    map.addControl(geolocate, isMobileRef.current ? 'bottom-right' : 'top-right')
    geolocate.on('geolocate', (e) => {
      onUserLocationRef.current({ lat: e.coords.latitude, lng: e.coords.longitude })
    })

    // chạy cho style đầu tiên và mỗi lần setStyle
    map.on('style.load', async () => {
      map.setProjection({ type: globeRef.current ? 'globe' : 'mercator' })
      await setupStationLayers(
        map,
        toGeoJSON(stationsRef.current),
        userLocationRef.current,
        selectionRef.current?.id ?? null
      )
      setStyleGeneration((g) => g + 1)
    })

    map.on('click', async (e: MapLayerMouseEvent) => {
      if (!map.getLayer('clusters')) return
      const stationFeature = map.queryRenderedFeatures(e.point, {
        layers: ['unclustered-icon', 'unclustered-point']
      })[0]
      if (stationFeature) {
        onSelectRef.current({ id: stationFeature.properties.id as string, origin: 'map' })
        return
      }

      const clusterFeature = map.queryRenderedFeatures(e.point, { layers: ['clusters'] })[0]
      if (clusterFeature) {
        const clusterId = clusterFeature.properties.cluster_id as number
        const source = map.getSource(SOURCE_ID) as GeoJSONSource
        const zoom = await source.getClusterExpansionZoom(clusterId)
        map.easeTo({
          center: (clusterFeature.geometry as GeoJSON.Point).coordinates as [number, number],
          zoom,
          duration: 900,
          easing: (t) => 1 - Math.pow(1 - t, 3)
        })
        return
      }

      onClearSelectionRef.current()
    })

    for (const layer of ['clusters', 'unclustered-point', 'unclustered-icon']) {
      map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'))
      map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''))
    }

    return () => {
      closePopup()
      map.remove()
      mapRef.current = null
      setStyleGeneration(0)
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return
    const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined
    source?.setData(toGeoJSON(stations))
  }, [stations, styleGeneration])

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

  useEffect(() => {
    const map = mapRef.current
    if (!map || styleGeneration === 0) return

    applySelectedStyle(map, selection?.id ?? null)

    if (!selection) {
      closePopup()
      return
    }

    const station = stationsRef.current.find((s) => s.id === selection.id)
    if (!station) {
      closePopup()
      return
    }

    // mobile: bottom sheet che nửa dưới → đẩy tâm camera lên vùng còn thấy được
    const padding = isMobileRef.current
      ? { bottom: Math.round(window.innerHeight * 0.45), top: 0, left: 0, right: 0 }
      : undefined

    if (selection.origin === 'list') {
      // bay cinematic: vẽ cung cao, hạ xuống với camera nghiêng
      map.flyTo({
        center: [station.lng, station.lat],
        zoom: Math.max(map.getZoom(), 15.2),
        pitch: 52,
        bearing: -18,
        duration: 2400,
        curve: 1.6,
        essential: true,
        padding
      })
    } else {
      map.easeTo({
        center: [station.lng, station.lat],
        zoom: Math.max(map.getZoom(), 14.5),
        pitch: Math.max(map.getPitch(), 40),
        duration: 900,
        easing: (t) => 1 - Math.pow(1 - t, 3),
        padding
      })
    }

    // mobile không dùng popup — chi tiết trạm hiện trong bottom sheet
    if (!isMobileRef.current) {
      closePopup()
      const popup = new maplibregl.Popup({ offset: 14, maxWidth: '340px' })
        .setLngLat([station.lng, station.lat])
        .setHTML(popupHtml(station))
        .addTo(map)
      popup.on('close', () => {
        if (!programmaticCloseRef.current) {
          popupRef.current = null
          onClearSelectionRef.current()
        }
      })
      const shareBtn = popup.getElement()?.querySelector<HTMLButtonElement>('[data-share-station]')
      shareBtn?.addEventListener('click', async () => {
        const result = await shareStation(station)
        if (result === 'copied') {
          const label = shareBtn.querySelector('span')
          if (label) {
            label.textContent = 'Đã chép link'
            setTimeout(() => {
              label.textContent = 'Chia sẻ'
            }, 2000)
          }
        }
      })
      popupRef.current = popup
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection, styleGeneration])

  const changeStyle = (key: MapStyleKey) => {
    if (key === styleKey) return
    setStyleKey(key)
    mapRef.current?.setStyle(MAP_STYLES[key])
  }

  const toggleGlobe = () => {
    const next = !globe
    setGlobe(next)
    mapRef.current?.setProjection({ type: next ? 'globe' : 'mercator' })
  }

  return { containerRef, styleKey, changeStyle, globe, toggleGlobe }
}
