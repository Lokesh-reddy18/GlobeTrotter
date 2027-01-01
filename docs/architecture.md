# How the game fits together

## For an Android developer

| Here | Roughly in Android |
|---|---|
| `index.html` + `src/ui/style.css` | layout XML and styles, for menus and HUD |
| `<canvas>` | a `SurfaceView` that Three.js draws into |
| `src/main.js` | Activity + ViewModel: creates everything, owns the screen state, runs the loop |
| `setAnimationLoop` | `Choreographer` frame callback |
| `update(dt)` | what each object does per frame; `dt` is seconds since the last one |

Three.js words: a **scene** is the list of things to draw, a **camera** is the viewpoint, and a **mesh** is a shape (geometry) plus a look (material). A **Group** moves several meshes together, like a `ViewGroup`.

## Layout

```
src/
  main.js        creates everything, owns the screen state, runs the loop
  config/        levels.js (waves, story lines), tuning.js (numbers), palette.js (colours). Start here.
  core/          asset loading, input (keyboard, mouse, touch), geometry helpers
  game/          rules (unit-tested, no graphics), per-level stages, story scenes
  player/        player movement and defence; boat, horse, foot, sled; the rider
  combat/        weapons, arrows, telegraphed boss attacks
  enemies/       wave enemies: rush, shoot or dive, stealth and shields
  bosses/        one file per boss, all with the same functions, and the shard they leave
  hazards/       one file per level twist, and the sled escape
  characters/    hero, rower, people, animals and monsters: loading and animation
  world/         camera, lights, sky moods, one file per place, the arena borders
  graphics/      shape helpers and materials, hit effects, small meshes
  audio/         sound effects generated in code, background music
  ui/            HUD, menus and styles
public/
  models/        heroes/, animals/, enemies/, rocks/ (built by scripts/build-rocks.mjs) and CREDITS.txt
  animations/    captured movement, reduced to JSON (talk*.json by scripts/build-motion.mjs)
  textures/      stone, masonry, sandstone, sand, snow, rock, earth, plaster, bark, water
  music/         default/ tracks; your own files go beside that folder
test/            rules, hit checks, asset paths
docs/            this page and the screenshots
```

Files are named in kebab-case and imports are relative. Things that live in the scene are made by a `create…` function that returns an object, usually with `update(dt)` and `clear()`.

## One frame

`step()` in `main.js` runs: player → enemies → weapons → boss and its attacks → hazards → check for wave cleared, win or loss. Then the scene is rendered.

## Adding a level

1. Add an entry to `LEVELS` in `config/levels.js`.
2. Add a matching entry, in the same position, to `game/stages.js`: scenery, enemies, boss and hazards.
3. Add a button in `index.html`.

## Things to keep in mind

- `graphics/shapes.js` merges many small shapes into one mesh. A phone pays per mesh drawn (a "draw call") far more than per triangle, so hundreds of steps and diyas stay cheap. A merged mesh cannot move in parts, so anything animated (oars, flags) is kept separate.
- Use `discard()` from `graphics/shapes.js` to remove short-lived objects. Removing from the scene alone does not free graphics memory.
- All models load before the menu appears. A new one must be loaded the same way, or it can attack while still invisible.

## Hero model

`public/models/heroes/` holds Male_Adult_17 from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT licensed (notice in `LICENSE-rocketbox.txt` there). The textures are shrunk to 1024px and the hoodie is repainted as a leather jacket. Hair, bow and quiver are made in code.
