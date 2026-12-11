# AGENTS.md

Guidance for AI coding agents working in this repository (`solarev-station-map` / **Nằm Ngay Mé Phải**).

## Project Overview

A Vietnam EV charging station map web app and installable PWA (`namngaymephai.com`) covering SolarEV, EverCharge, and EV-One stations. Built with React 19, TypeScript, Vite 7, `vite-plugin-pwa`, `lucide-react`, and `maplibre-gl`.

## Commands

- `npm install` — install dependencies
- `npm run dev` — start local Vite dev server
- `npm run build` — type-check and build production bundle (`tsc -b && vite build`, outputs to `dist/`)
- `npm run preview` — preview production build locally
- `npm test` — run Node unit tests (`tests/*.test.ts` via `--experimental-strip-types`)
- `node scripts/build-stations.mjs` — regenerate `public/data/stations.json` from `scripts/raw/` snapshots

Run `npm test` and `npm run build` after code changes to verify utilities, TypeScript compilation (`tsconfig.app.json` and `tsconfig.node.json`), and the Vite build.

## Architecture

### Entry Points (`vite.config.ts`)

- `index.html` — static landing page (`/`)
- `app/index.html` — React + MapLibre SPA (`/app/`), mounts `src/main.tsx`

### Data Pipeline

- `scripts/raw/{solarev,evercharge,evone}.json` — raw provider snapshots
- `scripts/build-stations.mjs` — normalizes station/pillar/connector records, strips test records, validates Vietnam bounding box (`lat` 8–24, `lng` 102–110) and unique IDs (`sev-*`, `evc-*`, `evo-*`), and writes `public/data/stations.json`
- Do not hand-edit `public/data/stations.json`; edit the raw snapshots or `scripts/build-stations.mjs` and re-run `node scripts/build-stations.mjs`.

### Frontend (`src/`)

- `src/types.ts` — domain types (`Station`, `StationsData`, `Pillar`, `PillarConnector`, `StationFilter`, `UserLocation`)
- `src/data/stations.ts` — `fetchStations()` (fetches `/data/stations.json`), `toGeoJSON()` (offsets coincident coordinates slightly so overlapping stations remain clickable), `brandKey()`
- `src/App.tsx` — root state (stations, filters including `onlyDc`/`onlyAvailable`, accent-insensitive Vietnamese search, configurable `nearMe` radius `5`/`15`/`50 km` via `RADIUS_OPTIONS`, distance sorting when location is available, `?station=<id>` URL deep-link sync, offline detection, geolocation, selection) and responsive layout switching via `useIsMobile()` (`<= 900px`):
  - Desktop: sidebar (`StatsBar`, `FilterBar`, `StationList`) + `MapView`
  - Mobile: fullscreen `MapView` + `MobileTopBar` + draggable `MobileSheet` (`StationList` or `StationDetail`)
- `src/hooks/useMapLibre.ts` & `src/components/MapView.tsx` — MapLibre GL initialization, GeoJSON clustering (`clusterMaxZoom: 14`, `clusterRadius: 50`), brand icon sprites (`/icons/brands/{solarev,evercharge,evone}.png`), map styles (`light` and `dark` via OpenFreeMap, `satellite` via Esri World Imagery), `mercator`/`globe` projection toggle, and desktop HTML popups (`popupHtml`). Note that `setStyle` clears sources/layers, so `style.load` re-runs `setupStationLayers` and increments `styleGeneration`.
- `src/utils/` — `distance.ts` (Haversine distance & formatting), `directions.ts` (Google Maps link), `pillars.ts` (Vietnamese status labels & summaries), `share.ts` (station deep-link URL & Web Share / clipboard helper)
- `src/styles/app.css` — stylesheet for the SPA, mobile sheet, and MapLibre popups

## Conventions & Gotchas

- **Language & Domain Strings**: UI text, comments, and union literals (`'Đang hoạt động' | 'Tạm dừng'`, `'Công cộng' | 'Cá nhân'`) are in Vietnamese. Preserve these exact strings unless intentionally migrating schemas across `scripts/build-stations.mjs`, `src/types.ts`, and UI components.
- **TypeScript Strictness**: `tsconfig.app.json` enables `strict`, `verbatimModuleSyntax`, `noUnusedLocals`, and `noUnusedParameters`. Always use `import type` for type-only imports.
- **Adding a Brand**: Updating data sources requires adding the provider transform in `scripts/build-stations.mjs`, adding its `brandKey` to `BRAND_KEYS` in `src/hooks/useMapLibre.ts`, and providing `/public/icons/brands/<brandKey>.png`.
- **PWA Precaching**: `vite.config.ts` uses `VitePWA` (`registerType: 'autoUpdate'`) precaching `**/*.{js,css,html,svg,png,json}` (excluding `og-mephai.png`), routing `/app/*` navigation fallback to `app/index.html`, and runtime-caching OpenFreeMap and Esri tiles.
