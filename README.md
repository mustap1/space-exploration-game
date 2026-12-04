# Vela Drift — Chart the Kestrel Reach

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/mustap1/space-exploration-game/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/mustap1/space-exploration-game/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An original 2D space exploration game, entered in the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200).

Fly the survey ship across the Kestrel Reach: scan seven planets and three anomalies, mine what they hold, mind your fuel, dodge the asteroid belt and the solar flares of Aureline — then bring the completed chart home to Port Meridian.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **WASD / arrows** — thrust (inertial drift: nothing stops the ship but the brake)
- **Space** — brake
- **E** (hold) — scan a nearby world, then mine it
- **Click** — set an autopilot waypoint
- **P** — pause · **M** — mute · **R** — fly again after the mission ends

## What is in the game

- A living star system: seven planets on slow orbits (each with its own palette, resources and log entry), three anomaly sites, an asteroid belt, a home station and a flaring star
- Real decisions: fuel and time make every route a choice; ice worlds refuel you, ore sells at the dock, a full chart only counts once you come home
- Hazards: asteroid collisions, solar flares near the star, running dry far from port
- A ship's log that records every discovery, a minimap of the Reach, and synthesized WebAudio sound (thrust, scan pings, discovery chimes) — no audio files

## Layout

- `game/` — the playable game, static files only (`index.html` + `src/*.js`)
- `screenshots/` — real renders of the game in a browser
- `main.ts` — the hand-in program (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
