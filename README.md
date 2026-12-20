# Alpine Mail Run — a golden-hour flight game

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/shincanx/alpine-mail-run-flight-e2/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/shincanx/alpine-mail-run-flight-e2/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Built for the make.fun bounty **Make the best flight game**:
https://make.fun/bounty/best-flight-game-20261220-1200

Fly the evening mail in a red-and-cream prop plane over a golden-hour alpine
valley: snow peaks, a turquoise river, patchwork fields, pine slopes and a lit
village with a church tower. Thread **8 glowing mail rings** in sequence, mind
your throttle, stall margin and fuel, then land on **runway 18** beside the
Alpine Mail hangar.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Static files only — `game/index.html` plays offline in desktop Chrome with no
network request, no build step and no libraries.

## Controls

- **W/S or ↑/↓** pitch · **A/D or ←/→** bank to turn · **Q/E** rudder
- **Shift/Ctrl** throttle · **mouse** steers · **wheel** throttle
- **C** cockpit/chase view · **P** pause · **R** restart · **M** mute

## What's inside

- `game/src/world.js` — deterministic valley: terrain, river, runway, village, rings
- `game/src/flight-model.js` — throttle/pitch/roll/yaw, energy, stall, fuel
- `game/src/render.js` — hand-rolled 3D projection on Canvas 2D, chase plane, lit cockpit
- `game/src/hud.js` — altitude/speed/heading, compass tape, horizon, minimap, mission card
- `game/src/audio.js` — procedural WebAudio engine, ring chimes, stall horn
- `game/src/main.js` — state, input, mission loop, landing/crash judgement
- `main.ts` — hands `game/` + `screenshots/` in with the vendored make.fun dossier library

## Screenshots

![Cover: chase view toward ring 1 over the river and village](screenshots/1-cover.jpg)
![Banking through the River Bend ring, runway below](screenshots/2-river-ring.jpg)
![Final approach to runway 18](screenshots/3-runway-final.jpg)
![Cockpit view with six lit gauges](screenshots/4-cockpit.jpg)

MIT licensed. Original art, names and sounds — no assets, everything drawn and
synthesised in code.
