# Nomad C2

Navigation software for a Laurin 32 sailing along the Swedish and Norwegian coasts: charts, boat limits, and later tiller pilot control, routes and weather. Runs in a browser on computer, iPad and iPhone; a native build comes later.

**Aid to navigation only.** Keep the chart plotter and official charts as the reference. The chart sources used here are not approved for navigation.

## Install and run

Needs [Node.js](https://nodejs.org) 22.12 or newer.

```
git clone <this repository>
cd Nomad-C2/app
npm install
npm run dev
```

Open the address it prints (normally http://localhost:5173).

| Command | Does |
|---|---|
| `npm test` | runs the tests |
| `npm run build` | builds the web app into `app/dist` |
| `npm run preview` | serves the built app |

## On iPhone and iPad

Location only works when the app is served over **HTTPS** (or from `localhost` on the same device). Opening the computer's LAN address on the phone shows the chart but no position. Once the app is published on an HTTPS address: open it in Safari, tap Share, then **Add to Home Screen**.

Live at **https://felixbrodin.github.io/Nomad-C2/**. Every push to `main` is tested, built and published there by `.github/workflows/pages.yml`.

## Using it

- Right edge: Norwegian sea chart, sea marks, follow boat, course up, night, zoom.
- Boat: draft, height and margins, set with the slider or minus and plus. Saved on the device.
- Routes: import a GPX file (routes and tracks) or draw one by tapping. Shows courses (true), distances and time at your cruising speed. Saved on the device. **Not checked for depth or height.**
- Dragging the chart stops following; press Follow to resume.

## Charts

All sources are listed in `app/src/config/charts.ts`; changing supplier means editing that file.

| Source | Use | Terms |
|---|---|---|
| OpenStreetMap | base map | [tile usage policy](https://operations.osmfoundation.org/policies/tiles/): light use, no bulk download |
| OpenSeaMap | sea marks | © OpenSeaMap |
| Kartverket sjøkart | Norwegian sea chart | © Kartverket, not for navigation |

Charts need a network connection; offline charts are not built yet.

## Documents

- [Phase tracker](PHASE_TRACKER.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Interfaces](docs/INTEROP.md)
