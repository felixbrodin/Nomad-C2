# Architecture

## Operational view
One sailor, one boat. The device shows chart and position and holds the boat's limits. Later it commands the tiller pilot and follows routes.

## System view
Built now: a static web app (`app/`) running entirely on the device. Chart tiles come from public servers; position from the device's location service; boat profile in browser storage. No server of our own, no accounts.

Phase 2 (written, untested): an ESP32 box (`firmware/`) wired to the ST2000+ SeaTalk line, serving a pilot remote page over its own Wi-Fi. An HTTPS web page cannot call a local device without TLS, so that page comes from the box itself. The native app (phase 6) can combine the two.

## Technical view
TypeScript, Vite, MapLibre GL, Vitest. `src/config/` holds what is meant to be swappable (charts, boat defaults), `src/nav.ts` the pure calculations, `src/main.ts` the screen. `src/gpx.ts` and `src/route.ts` import and measure routes; `src/routes-ui.ts` shows and draws them. `public/sw.js` keeps the app shell usable without network.
