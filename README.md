# Mortar & Mayhem

A retro, Amiga-flavoured castle-siege game in the build, arm, battle tradition, with **walls that actually crumble**.
A Bad Ideas Works production. *Where bad ideas receive suspiciously serious engineering.*

## Status: prototype 0.3, first playable game

A complete round loop, Rampart-style, with comedy turned up:

1. **Arm:** place cannons inside your enclosed territory (the glowing area)
2. **Battle:** enemy ships sail in, taunt you and shell your walls; click or hold to fire back. Each cannon reloads separately
3. **Repair:** place wall pieces with names like *Long Boi*, *The Other L (Evil)* and the rare and beloved *Gerald*
4. **Check:** a flood-fill from the map edge and the sea decides which castles are enclosed. No castles = game over

Features:
- Three castles to claim: **Castle Grumbleton**, **Fort Mediocre** and **The Shed** (it's a shed)
- Ships with names (*HMS Questionable*, *SS Tax Audit*...), speech bubbles, hit lines and dramatic last words
- **Sheep.** They graze, get launched by explosions, land on walls, fall in the sea, and complain about it
- Crumbling brick walls, physics debris that bounces off walls, dust, sparks, screen shake and hit-stop
- Sound synthesised with WebAudio: booms, baas, fanfares and a sad trombone
- Difficulty ramps each round; best score is kept in the browser
- The original physics test bed lives on as [`sandbox.html`](sandbox.html)

## Running it

No build step and no dependencies. Open `index.html` in a browser:

```bash
xdg-open index.html
```

Or serve the folder with any static server, e.g. `python3 -m http.server`.

## Controls

| Input | Action |
|---|---|
| Click / tap | Place cannon (Arm), fire (Battle, hold to keep firing), place wall piece (Repair) |
| Right-click, mouse wheel, `R` | Rotate the wall piece |
| Touch | Tap to preview a piece or cannon, tap the same spot again to place it |
| `P` / `Esc` | Pause |
| `M` | Sound on/off |
| `C` | CRT filter on/off |

## Code map

Plain scripts that share globals, loaded in this order by `index.html`:

| File | What lives there |
|---|---|
| `js/sound.js` | Tiny WebAudio synth: noise bursts and tones, plus named effects (`boom`, `baa`, `trombone`...) |
| `js/core.js` | Constants, terrain, brick walls, particles, `impact()` and `collapse()`, particle physics |
| `js/game.js` | All the jokes (`TXT`), castles, pieces, territory flood-fill, cannons, ships, sheep, phases, speech bubbles |
| `js/render.js` | Drawing, back-to-front by tile row |
| `js/main.js` | HUD, banners, menus, input, main loop |
| `css/style.css` | The beige monitor and everything around it |

Coordinate convention: entities live on a ground plane `(x, y)` with a height `z`, drawn at `y - z`.
Wall tops sit `WALL_H` pixels above the ground plane. The internal resolution is 400x240, scaled up with crisp pixels.

## Roadmap ideas

- [x] Build phase, territory flood-fill, arm phase, battle phase
- [ ] Bigger cannons for bigger territory (mortar unlock?)
- [ ] Rubble that has to be cleared before rebuilding
- [ ] Tides, sea monsters, cursed building pieces, 2-player hot-seat
