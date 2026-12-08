# Mortar & Mayhem

A retro, Amiga-flavoured castle-siege game in the build, arm, battle tradition, with **walls that actually crumble**.
A Bad Ideas Works production. *Where bad ideas receive suspiciously serious engineering.*

## Status: prototype 0.2, destruction sandbox

Before building the full game loop, we're answering one question: **is smashing walls fun on its own?**

- Top-down castle on a coastline, with a cannon ship you aim with the mouse or by touch
- Two weapons: **cannonball** (fast, small blast) and **mortar** (slow, high arc, big blast)
- Walls are grid tiles for gameplay, but each tile is drawn from **individual bricks**
  - A brick takes two hits: it **cracks**, then it **breaks**
  - Broken bricks fly off as **physics chunks** (pseudo-3D: x, y + height, gravity, bounce, spin)
  - Chunks **bounce off standing walls**, and slip through holes where bricks are already gone
  - Below 40% of its bricks a wall tile **collapses** into a rubble pile
- **Dust** clouds drift with the wind, **sparks** and fireballs, **screen shake** and **hit-stop**
- Rubble that comes to rest is **baked into the ground** canvas, so lots of debris costs nothing per frame
- Tuning sliders: gravity, blast force, blast radius, debris amount, dust amount, wind
- Slow motion, CRT scanline filter, sound effects synthesised with WebAudio (no audio files)

## Running it

It's a single `index.html` with no build step and no dependencies. Open it in a browser:

```bash
xdg-open index.html
```

Or serve the folder with any static server, e.g. `python3 -m http.server`.

## Controls

| Input | Action |
|---|---|
| Click / tap (hold to keep firing) | Fire at the reticle |
| `1` / `2` | Cannonball / Mortar |
| `R` | Rebuild the castle |
| `S` | Slow motion |
| `M` | Sound on/off |
| `C` | CRT filter on/off |

## Code map (`index.html`)

The script is split into commented sections, in this order:

1. **Setup & tunables**: resolution (400×240, scaled up pixelated), the `P` tunables, particle caps
2. **Terrain**: coastline function and the pixel-noise ground painter
3. **Walls**: `makeWall()` builds the brick layout, `buildCastle()` places tiles
4. **Particles**: chunks, dust, sparks, fire, splashes
5. **Impacts & destruction**: `impact()` damages bricks within the blast radius, `collapse()` drops a tile
6. **Firing / Update / Render**: the main simulation and drawing (back-to-front by row)
7. **Sound**: tiny noise/thump synth
8. **UI wiring & main loop**

Coordinate convention: entities live on a ground plane `(x, y)` with a height `z`, drawn at `y - z`.
Wall tops sit `WALL_H` pixels above the ground plane.

## Roadmap ideas

- [ ] Build phase: place falling-block wall pieces against the clock
- [ ] Territory: flood-fill to detect enclosed castles
- [ ] Arm phase: place cannons inside your territory
- [ ] Battle phase: enemy ships that shoot back
- [ ] Rubble that has to be cleared before rebuilding
- [ ] Tides, sea monsters, cursed building pieces, 2-player hot-seat
