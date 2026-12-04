# Starfall Survey

[![Bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Mulyana01/space-game-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Mulyana01/space-game-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Pilot the survey ship **Kestrel** across a star map. Visit planets and sites, scan for Helium-3, crystals and ancient artifacts, and manage limited fuel — every route is a decision. Discoveries are logged in the mission log and change what you do next; artifacts reveal farther sectors.

Entry for the make.fun bounty **[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)** — $175 split among the top 50 entries.

## How to play

- **WASD / Arrow keys** — thrust (drift is real: plan your burns)
- **Space** — scan a nearby planet or site
- **E** — land / dock at a depot to refuel
- **Mouse click** — set a waypoint, or click a planet to scan it

HUD shows fuel gauge, resource counts (Helium-3, Crystal, Artifact), mission clock, score, discovery log and a star-map minimap. Mission lasts 5 minutes; score = resources + discoveries.

## Run locally

```bash
node serve.ts
# open http://localhost:8091/
```

Single-page HTML5 canvas game, no external assets, no network requests. Sound is synthesized with WebAudio.
