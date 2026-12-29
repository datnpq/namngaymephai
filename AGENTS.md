# AGENTS.md

Guidance for AI coding agents working in this repository (`solarev-station-map` / **Nằm Ngay Mé Phải**).

## Project Overview

Installable PWA (`namngaymephai.com`) mapping ~23,000+ EV charging stations (cars & motorbikes) across Vietnam (plus a few SE Asian countries), with café / food stops near stations and an EV road-trip planner. React 19, TypeScript, Vite 7, `vite-plugin-pwa`, `maplibre-gl`, `lucide-react`. No backend: everything is static JSON in `public/data/` plus client-side calls to map/routing APIs.

## Commands

- `npm run dev` / `npm run build` (`tsc -b && vite build` → `dist/`) / `npm run preview`
- `npm test` — Node's built-in test runner on `tests/*.test.ts` (`--experimental-strip-types`, no Jest/Vitest)
- Single test: `node --test --experimental-strip-types --test-name-pattern="<name>" tests/utils.test.ts`
- Run `npm test` and `npm run build` after code changes. There is no linter; `tsc -b` is the type gate.

Because tests run TS directly in Node, `src/utils/*` and `src/data/*` import siblings **with the `.ts` extension** (`./distance.ts`) and must stay free of browser/Vite-only APIs at import time (env access is guarded with `typeof import.meta !== 'undefined'`).

### Data scripts (`scripts/`)

- `node scripts/build-stations.mjs` → `public/data/stations.json`
- `node scripts/fetch-cafes.mjs` (Overpass around stations → `scripts/raw/cafes-osm.json`) then `node scripts/build-cafes.mjs` → `public/data/cafes.json`
- `node scripts/build-places.mjs [poi.geojson]` → `cafes.json` + `food.json` from HOTOSM Vietnam POIs (default path is hard-coded to a file outside the repo; pass a path explicitly)
- `node scripts/fetch-dilab.mjs` (needs `DILAB_API_KEY`) → `scripts/raw/dilab-charging.json`

Never hand-edit `public/data/*.json`; change raw snapshots / provider adapters and rebuild.

## Architecture

### Entry points

- `index.html` — static landing page (`/`); `app/index.html` — the SPA (`/app/`), mounts `src/main.tsx`.

### Station data pipeline

`build-stations.mjs` composes adapters from `scripts/providers/`:
1. Primary providers (`solarev`, `evercharge`, `evone`, `evpower`) read `scripts/raw/<name>.json`.
2. Extra nationwide coverage: `dilab.mjs` if `raw/dilab-charging.json` exists, otherwise `osm_vn.mjs` (`raw/osm-stations-vn.json`); both dedupe against primary stations.
3. `survey.mjs` (`addSurvey`) merges hand-verified network lists (`hm`, `futa`, `tmt`, `oj`, `df`, `evia`, `esky`), throwing on inconsistent rows. IDs are prefixed per source and appear in shared `?station=` links, so **don't renumber IDs**; merged duplicates are kept as aliases so old links still resolve.
4. `raw/dilab-wrong-pins.json` lists DiLab stations whose pin is certainly wrong (another province, or a default pin shared by dozens). While the coordinates are unchanged they get `pinSuspect`: a warning, directions by address (`stationDirectionsUrl`), and no place in trip plans.
5. Shared helpers in `scripts/lib/normalize.mjs` (country bounds, test-record filtering, accent folding, province extraction).

Source notes for the survey networks live in `docs/khao-sat-mang-sac.md`.

### Frontend

- `src/App.tsx` holds all root state. `mode` is `stations` | `cafes` | `food` (URL `?mode=`; stations use `?station=<id>`, places `?place=<id>`). Café/food JSON is lazy-loaded only when a places tab, the café overlay, a station detail, or trip planning needs it. Layout switches at `useIsMobile()` (≤900px): desktop sidebar + map vs. fullscreen map + `MobileTopBar` + draggable `MobileSheet`.
- Mobile shell: `.m-shell` holds `.m-app` (or the trip planner) and `BottomNav` (Bản đồ · Đã lưu · Lịch trình · Tôi; a left rail in short landscape, hidden once a trip is planned). The nav owns the bottom safe area, so nothing inside `.m-app` should add it again. "Đã lưu" is stations mode with `onlySaved`; leaving it restores the previous filter. "Tôi" is `MePage`. `SignInChooser` must stay mounted exactly once on mobile, or iOS only offers Apple sign-in.
- Location: `useGeolocation` reports a `LocationProblem` (`src/utils/locationProblem.ts`) and `App.tsx` keeps the wanted action in `locateFor`, so `LocationHelp` can explain, open Settings and resume it. Apple forbids forcing the permission: always leave the area search as a way out. In the app the map uses its own locate button instead of MapLibre's `GeolocateControl`.
- Map: `src/hooks/useMapLibre.ts` + `MapView.tsx`. Styles: OpenFreeMap `light`/`dark`, Esri `satellite`, and `vietmap` / `goong` (each falls back to OpenFreeMap when its key is missing). `setStyle` wipes sources/layers, so `style.load` re-runs layer setup and bumps `styleGeneration`. `toGeoJSON()` in `src/data/stations.ts` fans out coincident points so they stay clickable and computes `pinState`.
- Brands: `src/utils/brands.ts` is the single registry (`BRAND_TABLE`, `brandKey()` slugifier, `getBrandMeta()`). Unregistered brands render with the `khac` icon on the map. To add a brand with its own pin, add it to `BRAND_TABLE` (or the mark list) and provide the icon under `public/icons/brands/` or `public/icons/marks/`.
- Trip planner (`TripPlanner.tsx`): `src/utils/navigation.ts` abstracts address search + routing over Goong and Vietmap (`goong.ts`, `vietmap.ts`, `polyline.ts`); `trip.ts` (`alongRoute`) projects stations/places onto the route via a grid index, skipping private/paused/offline/bike-only stations; `battery.ts` (car range presets with sources) plans charging stops; `networks.ts` flags VETC partner networks.
- Div-based dialogs (`role="dialog"`) use `useModalFocus()` for focus; components that must not be dismissed halfway register `useBackHandler`.
- Styles: `a11y.css` (touch targets, loaded last), `src/styles/app.css` (core), `trip.css`, `discover.css`, `tumlum.css`.

### Environment

`.env.example` lists `VITE_VIETMAP_TILES_KEY`, `VITE_VIETMAP_SERVICES_KEY`, `VITE_GOONG_TILES_KEY`, `VITE_GOONG_API_KEY` (client, in `.env.local`) `VITE_FIREBASE_*` (web config), and `DILAB_API_KEY` (scripts only). The app must keep working when any of these are absent.

Firebase lives in `src/firebase.ts`: the SDK is loaded via dynamic `import()` so it stays out of the main bundle. Analytics (GA4, `G-…` measurement ID) starts from `main.tsx` in production builds only.
- Events: send them through `track()` in `src/analytics.ts`. It is safe to call from Node tests and queues events until Analytics is ready. Current events: `screen_view`, `select_content`, `search`, `near_me`, `route_preview`, `trip_open`, `trip_planned`, `share`, `save_station`, `station_submit_open`, `station_submit_existing`, `station_submit`, `get_directions` (via a delegated click listener), `click_outbound`, `login`, `logout`, `delete_account`, `name_report`.
- Never send email, uid or user coordinates as event params.
- Google sign-in (`useAuth`, `AccountButton`) syncs saved stations to Firestore `users/{uid}.savedStations`, merging with localStorage and never overwriting. The button only shows when `VITE_ENABLE_LOGIN=1`. `firestore.rules` is a copy of the live rules (owner-only read/write, which includes delete); edit them in the Firebase console and copy back.
- `firebase/auth` is loaded at startup only if the `nnmp.signedIn` flag is set.

### Community backend (Cloudflare Pages Functions + D1)

- `functions/api/*` holds the routes: `me`, `reports`, `submissions`, `community-stations`, `facts`, `leaderboard`, `stations/[id]`. Shared server code lives in `server/` (`lib.ts`: Firebase ID-token RS256 verification via WebCrypto, `route()` error and D1-quota wrapper; `community.ts`: queries and scoring). It lives outside `functions/` so it doesn't become a route.
- Rules shared by client and server (points, levels Lính mới → Trùm sò, badges, validation, report matching) are in `src/community/rules.ts`, covered by `tests/community.test.ts`. Points are only ever awarded server-side.
- Parallel requests must not double-award: claim the slot or award points inside one SQL statement or D1 batch (`claimReportSlot`, `submitReport`), never read-then-write. `reports.confirmed` is 0 (never matched), 1 (matches now) or 2 (was rewarded, then the data changed). Covered by `tests/points-integrity.test.ts`.
- In `server/lib.ts`, read bodies with `readJson()` (counts real bytes) and wrap public GET lists in `edgeCached()`. Its cache key ignores the query string, so never use it for a route whose answer depends on the query or the user.
- `wrangler.jsonc` (with `pages_build_output_dir`) is the **source of truth** for the Pages project's bindings and vars and overrides the dashboard. Binding `DB` → D1 `namngaymephai-community`. Never put secrets there.
- Schema lives in `migrations/`. Apply with `npx wrangler d1 migrations apply namngaymephai-community --local`, or `--remote` for production.
- Local dev: `npm run build && npx wrangler pages dev dist`. `node --experimental-strip-types scripts/community-smoke.mts` runs the scoring flow against local D1 without a Google login.
- `npm run build` also type-checks Functions (`tsconfig.functions.json`). Node strip-types mode forbids TS parameter properties and enums in files that tests or scripts import.
- The client merges `/api/facts` into stations that have no official pillar data (`Station.community`).
- "Báo trạm mới": members suggest a missing station; it is public only after review.
  - Shared rules and validation are in `src/community/submissions.ts`, queries in `server/submissions.ts`, tables in migration `0005`. Routes: `GET/POST /api/submissions` (own list / submit) and public `GET /api/community-stations` (approved only, never uid or note).
  - Two submissions within 100 m with a compatible brand are one place: the second user becomes a confirmation. Limit 5 per user per day.
  - Moderate with `node scripts/review-submissions.mjs [approve|reject <id>] [--remote]` (local D1 by default). `reject` also takes down an approved station. There is no admin page or admin uid. Approval is one `UPDATE`; the trigger in `0005` awards the reward fixed at submit time (`newStationReward(brand)`: VinFast 20, other networks 50) / `newStationConfirm` in the same statement, once.
  - The client appends approved stations as `cm-<id>` (`src/data/communityStations.ts`) after facts load, and keeps the same array when there are none so the map GeoJSON is not rebuilt.
- Name moderation (migration `0006`): `src/community/nickname.ts` filters display names (accented words are matched with accents, so "lon" or "Bưởi" pass). Leaderboard rows carry a random `public_id`, never the uid; `POST /api/name-reports` takes it. Three different reporters of the same name hide it (`name_state` 1, renaming does not undo it). Moderate with `node scripts/review-names.mjs [hide|show|block|unblock <id>] [--remote]`. Member writes go through `requireActiveUser()`, which refuses blocked accounts.
- The deploy workflow does not run D1 migrations: apply them with `--remote` before pushing code that needs them.
- Account deletion (required by App Store and Google Play): `DELETE /api/me` → `deleteAccount()` in `server/community.ts` deletes the `users` row and keeps the user's `reports` under a random `deleted:<uuid>` id (not derived from the uid; approved suggestions, and pending ones someone else confirmed, are kept the same way without their note, other suggestions are deleted; migration `0003` keeps a SHA-256 of the uid for 2 days so sessions older than the deletion get 401 and the daily limit survives; anonymised reports never confirm new ones). The client flow is `src/accountDeletion.ts`: re-authenticate first (Google, or always Apple for Apple accounts on iOS), then D1, then Firestore `users/{uid}`, then revoke Apple access (best effort, `src/native/appleRevoke.ts`), then the Firebase Auth user last. Device-local data is left alone. The button and confirm step live in `CommunityProfile`. The public page `public/xoa-tai-khoan/index.html` (the URL given to Google Play) must describe the same behaviour. Covered by `tests/account-deletion.test.ts`, which runs the real migrations on `node:sqlite` (`tests/helpers/d1.ts`).
- "Xe của tôi": `src/community/vehicles.ts` is the fixed vehicle allowlist (no free text) plus scope rules, covered by `tests/vehicles.test.ts`. The choice lives in localStorage (`useVehicle`) and syncs to `users.vehicle` (migration `0002`) with a one-time bonus. `StationFilter.network` (`all` | `vinfast` | `others`) defaults from the vehicle: non-VinFast owners start on `others`. Shared `?station=` links and "open station" widen the scope so hidden stations still open. A vehicle shows on the leaderboard only when `vehicle_public` is set, and fleet stats need 5 or more members.

## Conventions & Gotchas

- **Vietnamese domain strings**: UI text, comments and union literals (`'Đang hoạt động' | 'Tạm dừng' | 'Chưa rõ'`, `'Công cộng' | 'Cá nhân'`) are Vietnamese and shared between `scripts/`, `src/types.ts` and components. Keep them exact.
- **TypeScript**: `strict`, `verbatimModuleSyntax`, `noUnusedLocals/Parameters`. Use `import type` for type-only imports.
- **PWA caching** (`vite.config.ts`): precache excludes `data/*.json` (served StaleWhileRevalidate as `app-data`), `navigateFallback` is off, and `/` + `/app/*` navigations are NetworkFirst. Map tiles are CacheFirst.
- **Deploy**: Cloudflare Pages via Wrangler (see CLAUDE.md). Rebuild `dist/` right before deploying; a stale `dist/` is easy to ship.

## Native apps (Capacitor)

- `capacitor.config.ts` (app ID `com.namngaymephai.app`) wraps a separate build: `npm run build:native` runs `vite build --mode native` into `dist-native/`, which holds only the map app without PWA or landing page. `scripts/finish-native-build.mjs` then moves `app/index.html` to the root, and `cap sync` copies it into `android/`. Never point Capacitor at `dist/`; that folder is what gets deployed to the web.
- The Capacitor 9 CLI needs Node ≥ 24. On this machine, put `C:\ProgramData\nvm\v24.23.0` first in PATH for `npx cap …` commands; the global Node stays at 22.
- Gradle needs `JAVA_HOME` set to Android Studio's `jbr` and `ANDROID_HOME` set to `%LOCALAPPDATA%\Android\Sdk`. Build with `cd android && ./gradlew assembleDebug`.
- `src/platform.ts` (`isNative`, `API_BASE`, `publicAppUrl()`):
  - The app calls `/api/*` on `https://namngaymephai.com`. `route()` in `server/lib.ts` adds CORS only for Capacitor's own origins, and every route exports `onRequestOptions = preflight`. A `functions/api/_middleware.ts` broke all Functions in production (requests fell through to the SPA), so do not use one.
  - Share links always point to the real site.
  - The install banner and the "Trang chủ" link are hidden inside the app.
- Google sign-in in the app goes through `@capacitor-firebase/authentication` with `skipNativeAuth`, then `signInWithCredential` in the JS SDK, so `getIdToken()` and the backend stay unchanged.
  - Android needs `android/app/google-services.json` from the Firebase console, plus the SHA-1 of the signing key.
  - That file and keystores are gitignored and must never be committed (the repo is public).
- `ios/` is generated and synced on Windows too (`cap sync` needs Developer Mode there for its symlink), but it can only be compiled on macOS. `.github/workflows/ios.yml` (simulator build, no signing) is the compile check; treat iOS changes as unverified until it passes. `GoogleService-Info.plist` is gitignored. See `docs/native/` and `docs/store/`.
- `src/native/` holds the native-only glue (back button, links, share, geolocation, deep links, fresh data), all behind `isNative` and dynamic imports.
