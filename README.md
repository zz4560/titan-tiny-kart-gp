# titan-tiny-kart-gp

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/zz4560/titan-tiny-kart-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/zz4560/titan-tiny-kart-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Titan & Tiny Kart GP: grow giant to smash barriers or shrink to slip through shortcut tunnels — 12 tracks, 12 racers, 10 items, 4 cups, 3 laps**

Every racer carries a size state — **TINY, NORMAL or GIANT** — and the whole race turns on choosing the right one at the right moment. Go **GIANT** (2.2×) to smash straight through the striped smash-barriers and shove smaller rivals aside, but your steering turns heavy and the shortcut tunnels bounce you off their arches. Go **TINY** (0.45×) to slip through the "TINY ONLY" shortcut tunnels that cut whole bends off the track, nimble as a mouse — until a giant squishes you flat. Size is timed, shown on a big HUD meter, and two of the ten items change it, so the size decision never stops: smash the barrier line, or shrink and take the tunnel?

Everything is drawn in code (Canvas 2D) and every sound is synthesised with WebAudio — engine, pickup, grow, shrink, barrier smash, fanfare. No image assets, no fonts, no network requests; the game plays fully offline.

## Run it

```sh
node serve.ts
# then open http://localhost:8080/
```

Node 22 or newer; no dependencies to install. (Any static file server pointed at `game/` works too.)

## Controls

- **WASD / arrow keys** — drive (accelerate, brake/reverse, steer)
- **Shift** — drift; release for a mini-boost
- **Space / E** — use the item in your slot (drive through a glowing **? ITEM** box to pick one up)
- **P / Esc** pause · **R** restart · **M** mute · **Enter** confirm
- **Mouse** — all menus (mode, cup, track, driver, laps) are clickable

## Content counts

- **12 tracks across 6 worlds** (2 per world), each a distinct spline shape, palette and code-drawn scenery: Meadow (Daisy Loop, Clover Climb), Desert Dunes (Mirage Mile, Scorpion Bend), Snowcap (Frostbite Ring, Avalanche Alley), Neon Harbor (Docklight Dash, Midnight Marina), Volcano (Ember Circuit, Caldera Run), Candy Clouds (Sugar Spiral, Marshmallow GP)
- **4 cups** of 3 tracks each (Sprout Cup, Neon Cup, Titan Cup, Tiny Crown Cup), points 15/12/10/8/6/4/3/2/1/1/0/0 per race, cup standings and a champion screen; every cup has a crowned champion rival who races faster
- **12 racers** per race — you plus 11 named AI rivals who also grow, shrink, dive for tunnels when tiny and line up on barriers when giant; **6 selectable drivers** with distinct speed/acceleration/grip stats
- **10 items**: Titan Tonic (grow GIANT), Pebble Pill (shrink TINY), Rocket Soda (boost), Bubble Shield, Soap Slick (drop a hazard), Magnet Mitt, Anchor Drop (slows the leader), Mirror Mist (swap places with the racer ahead), Golden Gear (brief invincibility + speed), Spring Boots (hop)
- **24 TINY-only shortcut tunnels** and **36 smash-barriers** (2 tunnels + 3 barriers on every track), 16 item boxes, 3 boost pads and 2 soap patches per track, plus a moving hazard in every world
- **3 laps** by default (selectable 1/3/5), lap counter, live position (e.g. POS 3/12), race timer, best lap, minimap with racer dots, live standings with size tags
- **3 modes**: Grand Prix (full cup), Single Race (pick any of the 12 tracks), Time Trial (solo against your best-lap ghost)
- **~2,900 lines** of dependency-free code across `game/src/` (`data.js`, `track.js`, `race.js`, `render.js`, `main.js`, `audio.js`); the race simulation runs headlessly, which is how all 12 tracks were verified finishable over a full 3-lap race

## Screenshots

- `screenshots/1-cover.jpg` — mid-race on Daisy Loop: you are GIANT, smashing through a barrier ("BARRIER SMASHED!"), a tiny rival slips into the "TINY ONLY SHORTCUT TUNNEL", item boxes on the road, HUD at LAP 2/3, POS 3/12, SIZE: GIANT.
- `screenshots/2-grid.jpg` — all 12 karts on the starting grid under the Daisy Loop gantry, countdown at 3, smash-barrier sign ahead.
- `screenshots/3-tiny.jpg` — you are TINY inside a shortcut tunnel on Mirage Mile, cutting the bend while a giant rival takes the long way round; Titan Tonic waiting in the item slot.
- `screenshots/4-finish.jpg` — crossing the Sugar Spiral finish line in 1st, confetti, Sprout Cup results with times, best laps and +15 points.

Screenshot staging is built into the game itself (`?shot=giant|grid|tiny|finish`); every screenshot is a real render of the game code.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
