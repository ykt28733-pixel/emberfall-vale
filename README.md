# Emberfall Vale — Lantern Courier

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/ykt28733-pixel/emberfall-vale/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/ykt28733-pixel/emberfall-vale/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

An original open-world delivery game built for make.fun's "Make the best open world game" bounty ($175 in USDC).

One valley, eight named districts — Lantern Harbor, Ember Market, Old Bramble Mill,
Crystal Lake, Pinewood Camp, the Watchtower, the Sunken Chapel and the Ember Shrine —
stitched together by a lantern road, a river with a single stone bridge, and a golden
route ribbon that always points at your next delivery.

## The game

You are the vale's lantern courier on the last shift before full dark. Deliver five
parcels in order — festival lanterns, glowing flour, borrowed moonlight, the
watchtower signal lens, and finally the First Lantern itself — before the timer dies.
Cross the world on foot or ride the ember cart (twice as fast on roads), gather
fireflies for score, talk to villagers, and use your lantern pulse to drive off the
shadow wisps that hunt your light. Dusk visibly deepens as the clock runs down.
Win by lighting the shrine; lose if dark falls or the wisps snuff your five hearts.

Controls: WASD / arrows move · Shift sprint · E ride & talk · Space lantern pulse ·
M full map · P pause · R restart. Mouse clicks pulse (or open the minimap).

Systems: quest chain with distance/compass tracker, minimap + full map with live route,
rideable vehicle with road speed bonus, wandering named NPCs with dialogue, enemy AI
that scales per delivery, collectibles, day-to-dusk lighting, synthesized WebAudio
sound, title / pause / win / lose screens with final score.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# or any static server over game/, e.g. python3 -m http.server --directory game
```

Hand in (writes game/, screenshots/ and dossier.json to the output dir):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

No network requests, no libraries, no build step: plain canvas + ES modules.
Screenshots are real renders via `game/index.html?shot=1..4` (see shots.json).
