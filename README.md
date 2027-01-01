# Globe Trotter

A five-level 3D action game for the browser. A fallen meteor has torn time open, and Rudhra races Kumbha across the ages for its shards.

Built with [Three.js](https://threejs.org) and [Vite](https://vite.dev). It runs on desktop and phone, with no server, account or saved data.

**Play it:** [globe-trotter-eta.vercel.app](https://globe-trotter-eta.vercel.app)

![Rudhra fights the meteor guardian from a boat on the Ganga](docs/screenshots/kashi.jpg)

## Quick start

Needs Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev              # open the printed URL
npm run dev -- --host    # also reachable from a phone on the same Wi-Fi
```

## Levels

All levels are open from the start.

| | Place | How you play | Boss | Twist |
|---|---|---|---|---|
| 1 | Ghats of Kashi | archery from a boat | meteor guardian | whirlpools |
| 2 | African Savanna | on foot: crouch, sneak, throw spears | meteor rhino: make it charge into rocks | stampede |
| 3 | Antarctic Ice | sled escape, then a fire torch | meteor yeti: fire melts its ice | cracking ice |
| 4 | Roman Arena | sword and shield | two lions | spikes and blades |
| 5 | Return to Kashi | all four weapons | Kumbha, three forms | each form fears one weapon |

| African Savanna | Antarctic Ice |
|---|---|
| ![Vultures and hyenas close in on the savanna](docs/screenshots/savanna.jpg) | ![The yeti on cracking ice](docs/screenshots/antarctica.jpg) |
| **Roman Arena** | **Return to Kashi** |
| ![Twin lions in the arena](docs/screenshots/rome.jpg) | ![Kumbha over the river](docs/screenshots/finale.jpg) |

## Look and feel

- Each level is lit from its own sky, with bloom, a soft vignette and textured rock, ice, sand and stone.
- People and animals walk, run, turn, flinch and fall at a pace that matches how they move. The boat, horse and sled lean and throw up spray, dust and snow.
- Each fighting ground has a visible edge: a rope line in Kashi, a stake fence on the savanna, an ice ridge in Antarctica and the arena wall in Rome.
- Story scenes have talking gestures, soft focus and a cheering crowd.

## Controls

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Move | WASD or arrows | left side of the screen |
| Aim and attack | mouse, left click | right side of the screen |
| Block (sword) or dodge | right click or Space | button |
| Crouch | Shift | button |
| Change weapon | 1 to 4 | weapon bar |
| Pause | P | button |

## Development

| Command | What it does |
|---|---|
| `npm run check` | lint, format check, tests and build. Run it before pushing. |
| `npm test` | tests for the rules, hit checks and asset paths |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run build` / `npm run preview` | production files in `dist/` / serve them |

How the code is laid out, how a frame runs and how to add a level: [docs/architecture.md](docs/architecture.md).

## Music

The game plays `public/music/<name>.mp3` if that file exists, otherwise the bundled track in `public/music/default/`. Names: `kashi`, `savanna`, `antarctica`, `rome`, `finale`. Your own files are ignored by git, but `npm run build` copies them into `dist/`, so do not publish a build that holds music you have no right to share.

## Deploying

Vercel detects Vite by itself (build `npm run build`, output `dist`). No config file is needed.
