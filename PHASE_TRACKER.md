# Phase tracker

**Paused 2026-12-26** at the owner's request. Nothing is being built until the owner asks to continue.

## Where we left off
- Live: https://felixbrodin.github.io/Nomad-C2/ (every push to main publishes the web app).
- Built and published: chart and boat profile (phase 1), GPX import and drawing routes (phase 3).
- Pilot box (phase 2): parts list, wiring and firmware are written. The firmware builds and passes its tests in GitHub Actions; no hardware yet.
- Waiting on the owner: test on iPhone and iPad, import a real Navionics GPX, confirm the draft, buy the pilot box parts.
- Next to build: phase 4, weather.

| Phase | Content | Status |
|---|---|---|
| 0 | Repository, phase tracker, README | Done 2026-12-24 |
| 1 | Chart, position, boat profile; computer, iPad and iPhone views | Built, awaiting test on iPhone and iPad |
| 2 | Pilot remote: ESP32 box on SeaTalk | [Parts and wiring](docs/pilot-box/README.md) and [firmware](firmware/README.md) written; not yet tried on hardware |
| 3 | Routes: draw, GPX import | Built, awaiting test with a real Navionics file |
| 4 | Weather (SMHI, MET Norway) | Not started |
| 5 | Steering along a route | Not started |
| 6 | Native app, built on the MacBook | Not started |
| 7 | Route optimisation | Not started |

## Phase 1 checklist
- [x] Base map, sea marks, Norwegian sea chart
- [x] Position, speed, course, follow, course up, night
- [x] Boat profile with required depth and clearance
- [x] Layouts for computer, iPad, iPhone (checked in desktop Chrome; phone width in a frame)
- [x] HTTPS address for the phone: https://felixbrodin.github.io/Nomad-C2/
- [ ] Test on a real iPhone and iPad, outdoors with position

## Open points
- Draft: 1.8 m given by the owner; the 1969 yard product sheet says 1.5 m. The app uses 1.8 m.
- Cruising speed 5 kn is assumed.
- Plotter model unknown; needed from phase 5 at the earliest.
- Swedish depths: no free source good enough for draft-based routing.

## Boat data (Karlskronavarvet product sheet, January 1969)
Length 9.81 m, waterline 8.6 m, beam 2.88 m, draft 1.5 m, displacement about 4 t, keel 2.2 t, sail area 47.85 m², Penta MD2 diesel 15 hp. Designer Arvid Laurin.
Owner's figures: draft 1.8 m, height above water 17.2 m.
