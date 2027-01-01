# Globe Trotter

Unofficial fan game, not affiliated with the film *Varanasi*. It uses some character names; story, designs, art and sound are original.

## Run

```sh
npm install
npm run dev              # open the printed URL
npm run dev -- --host    # also reachable from a phone on the same Wi-Fi
npm test                 # game-rule tests
npm run build            # production files in dist/
npm run preview          # serve dist/
```

**Levels** (all open from the start; nothing is saved):

| | Place | How you play | Boss | Twist |
|---|---|---|---|---|
| 1 | Ghats of Kashi | archery from a boat | meteor guardian | whirlpools |
| 2 | African Savanna | on foot: crouch, sneak, throw spears | meteor rhino: make it charge into rocks | stampede |
| 3 | Antarctic Ice | sled escape, then a fire torch | meteor yeti: fire melts its ice | cracking ice |
| 4 | Roman Arena | sword and shield | two lions | spikes and blades |
| 5 | Return to Kashi | all four weapons | Kumbha, three forms | each form fears one weapon |

**Controls:** WASD or arrows move, mouse aims, left click attacks, right click or Space blocks (sword) or dodges, Shift crouches, 1–4 change weapon, P pauses. On phones the left half moves, the right half aims and attacks, and buttons cover block/dodge, crouch and weapons.

## Music

The game plays `public/music/<name>.mp3` if that file exists, otherwise the bundled track in `public/music/default/`. Names: `kashi`, `savanna`, `antarctica`, `rome`, `finale`.

`npm run build` copies your own files into `dist/`, so do not publish a build that holds music you have no right to share.

Bundled tracks, by Kevin MacLeod ([incompetech.com](https://incompetech.com)), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): Jalandhar, Kumasi Groove, Ice Flow, Five Armies, Volatile Reaction. Keep this credit (it is also on the start screen) if you publish.

**Deploying later:** Vercel detects Vite by itself (build `npm run build`, output `dist`). No config file is needed.

## How it fits together (for an Android developer)

| Here | Roughly in Android |
|---|---|
| `index.html` + `src/style.css` | layout XML and styles, for menus and HUD |
| `<canvas>` | a `SurfaceView` that Three.js draws into |
| `src/main.js` | Activity + ViewModel: creates everything, owns the screen state, runs the loop |
| `setAnimationLoop` | `Choreographer` frame callback |
| `update(dt)` | what each object does per frame; `dt` is seconds since the last one |

Three.js words: a **scene** is the list of things to draw, a **camera** is the viewpoint, and a **mesh** is a shape (geometry) plus a look (material). A **Group** moves several meshes together, like a `ViewGroup`.

To add a level: add an entry to `LEVELS` in `config/levels.js`, then a matching entry in `game/stages.js` with its scenery, enemies, boss and hazards, and a button in `index.html`.

One frame, in `step()` in `main.js`: player → enemies → weapons → boss and its attacks → hazards → check for wave cleared, win or loss. Then the scene is rendered.

## Project layout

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
  world/         camera, lights, sky moods, one file per place
  graphics/      shape helpers and materials, hit effects, small meshes
  audio/         sound effects generated in code, background music
  ui/            HUD, menus and styles
public/
  models/        heroes/, animals/, enemies/ and CREDITS.txt
  animations/    captured movement clips
  textures/      stone, plaster, earth, bark, water
  music/         default/ tracks; your own files go beside that folder
test/            rule tests
```

File names are kebab-case, each module exports `create…` functions, and imports are relative.

```sh
npm run lint      # ESLint
npm run format    # Prettier
npm run check     # lint, format check, tests and build
```

`graphics/shapes.js` merges many small shapes into one mesh. A phone pays per mesh drawn (a "draw call") far more than per triangle, so hundreds of steps and diyas stay cheap. A merged mesh cannot move in parts, so anything animated (oars, flags) is kept separate.

## Hero model

`public/models/heroes/` holds Male_Adult_17 from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT licensed (notice in `LICENSE-rocketbox.txt` there). The textures are shrunk to 1024px and the hoodie is repainted as a leather jacket. Hair, bow and quiver are made in code.

## Other assets

Sources and licences are listed in `public/models/CREDITS.txt`. The vulture is CC BY 4.0, so keep its credit if you publish.
