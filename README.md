# Runekeep

An original wizard puzzle platformer in the tradition of 1980s
home-computer games: ladders, ropes, keys, treasure and spell scrolls, drawn in
a 16-colour 8-bit palette and lit with modern glows and particles.

It is a plain static web app - no framework, no build step, no dependencies -
that runs on phones and desktops and installs as an offline app.

## Play

```sh
npm start          # serves the folder at http://127.0.0.1:8080
```

It is published on [revision](https://revision.studio) at https://runekeep.revision.site/,
which also makes it work offline. Served any other way it plays, only not offline.

| | Keyboard | Touch |
|---|---|---|
| Move / climb | Arrows or WASD | D-pad |
| Jump (hold for higher) | Space, Z | Jump |
| Cast spell | X, Shift, Enter | Spell |
| Pause / restart | Esc / R | Pause button |

Gamepads work too (d-pad or stick to move, A to jump, X to cast, Start to pause; they also drive the menus). Take the key, reach the door; gems are optional. Fifteen
levels are built in: ten single-screen chambers, then five larger levels that scroll with
the wizard. The **level editor** lets you paint your own chambers, from one screen up to
96 × 48 tiles (pan with two fingers, the wheel or the arrow keys; pinch or Ctrl+wheel to zoom;
Undo or Ctrl+Z), have the solver prove they can be won, and share them as a link.

## How it is put together

| File | Role |
|---|---|
| `src/sim.js` | The whole game simulation. Pure, DOM-free, integer maths, fixed 60 Hz step - identical results everywhere. |
| `src/levels.js` | Built-in levels as ASCII maps (legend at the top of the file); a map from 24 x 15 up to 96 x 48 tiles. |
| `src/solver.js` | A* search over the real simulation; produces frame-exact winning input recordings. |
| `src/solutions.js` | Generated: a verified winning run and a collect-everything run for each level. |
| `src/render.js`, `src/sprites.js` | Canvas renderer; all art is generated from pixel maps at load time. |
| `src/editor.js`, `src/solver-worker.js` | Level editor and its background "verify winnable" check. |
| `src/main.js`, `src/input.js`, `src/audio.js`, `src/store.js` | App shell, input, chip-style sound, saved progress. |
| `src/update.js`, `manifest.webmanifest` | Offline play and updates through revision's service worker; install metadata. |

## Testing

```sh
npm test           # physics, level winnability, PWA checks (about 3 seconds, no dependencies)
npm run test:e2e   # the real app in headless Chromium (needs Playwright)
```

- **Physics** - jump height, gaps, ledges, ladders, ropes, fall damage, every
  hazard, creature and spell, plus determinism and a fuzz test asserting the
  wizard never ends a frame inside stone.
- **Levels** - every level is validated, its stored solutions are replayed
  frame by frame (win, and win with every gem), and the solver must rediscover
  a route from scratch. Solutions are pinned to a hash of the level, so an
  edited level fails the suite until it has been re-proven.
- **PWA** - manifest and icon sanity, and no external requests.
- **Browser** - keyboard and touch play, phone portrait and landscape layout,
  the editor and solver, share links, and updates.

### Changing or adding a level

1. Edit `src/levels.js`.
2. `npm run solve` - re-solves changed levels and rewrites `src/solutions.js`.
   It exits non-zero if a level cannot be won.
3. `npm test`.

`npm run icons` regenerates the app icons from the wizard sprite.
