# Matus Racing

A 2.5D side-scrolling racing and stunt game that runs in the browser. The world is rendered in 3D with [Three.js](https://threejs.org/) (WebGL), while the car uses a custom 2D spring-suspension physics model running at a fixed 120 Hz.

Drive as far as you can over procedurally generated terrain, hit ramps and logs, collect fuel and boost cans, and perform flips for bonus points.

## Features

- **Two modes:** Distance Mode (score is distance plus bonus points) and Trick Mode (bigger jumps, rings, and milestone bonuses).
- **Two biomes:** Summer Hills and Winter Snow, each with its own textures, colours, snow particles and scenery.
- **Seven cars:** Six tuned cars plus a placeholder seventh (`car4.glb`). Stats are defined in `src/config.ts`.
- **Procedural world:** Endless seeded terrain streamed in chunks, with hills, ramps, logs, water pools, trees, grass, sky photos, and the occasional dog.
- **Physics tricks:** Rotate in the air to flip; land upright to keep going. Land on the roof or sink in a pool and the run ends.
- **Synthesized audio:** Engine sound, boost, pickups and UI tones are generated with WebAudio; no audio files.
- **Keyboard and touch controls**, responsive portrait/landscape camera, and best scores saved in `localStorage`.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Gas / accelerate | `D` or `→` | `GAS` button |
| Brake / reverse | `A` or `←` | `BRAKE` button |
| Pause / resume | `P` or `Esc` | `Pause` button / `Resume` |
| Restart | `R` | `Restart` on pause or game-over screen |
| Flip in the air | Gas rotates forward, brake rotates backward | `GAS` / `BRAKE` |
| Switch car (garage) | `A`/`D` or `←`/`→` | On-screen arrows or car cards |

## Run locally

Requirements: [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
npm run dev
```

Open the URL printed by Vite (default `http://127.0.0.1:5173`).

Other scripts:

```bash
npm run build      # type-check and build static files into dist/
npm run preview    # serve the production build locally
npm run typecheck  # TypeScript check without building
```

> Opening `index.html` directly from the file system does not work: browsers block ES modules and asset requests over `file://`. Always use a local dev server or a static web server.

## Deploy to GitHub Pages

The game is fully static, so GitHub Pages can host it directly.

1. Push the repository to GitHub.
2. In the repository settings, open **Pages** and set **Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` builds the project and publishes `dist/` on every push to `main`.
4. The site is available at `https://<user>.github.io/<repo>/`.

`vite.config.ts` sets `base: './'`, so the build works under any repository sub-path.

## Project structure

```
index.html              Page markup and UI screens
public/                 Static assets copied as-is (cars, dog, sky photos)
src/
  main.ts               Entry point: renderer, game loop and state
  config.ts             Tuning constants, car list, biomes, sky palettes
  input.ts              Keyboard, focus and pedal controls
  camera.ts             Chase camera
  overlay.ts            2D effects: speed lines, drunk tint, ring arrows
  terrain.ts            Chunk streaming, meshes and world items
  heights.ts            Seeded height field: hills, pools, ramps, logs
  textures.ts           Procedural canvas textures
  tree.ts               Pine geometry
  scenery.ts            Sky shader, clouds, ridges, weather, sky photos
  car.ts                GLB car loading, garage rig, dog model
  physics.ts            Car physics and run rules (120 Hz step)
  particles.ts          Sprite particle pool
  audio.ts              WebAudio engine and sound effects
  ui.ts                 HUD, toast, loading overlay, option buttons
  util.ts               Shared math, material and texture helpers
  style.css             UI styles
vite.config.ts          Vite configuration
tsconfig.json           TypeScript configuration
```

## Tuning

- `src/config.ts`
  - `TUNE`: gravity, suspension spring/damping, boost strength and duration, fuel drain, milestone values, air control, fog and exposure.
  - `CARS`: per-car `speed`, `acc`, `susp`, `weight`, badge colour and model rotation.
  - `BIOMES` / `SKIES`: biome colours, sky palettes and tree/grass palettes.
- `src/heights.ts`: terrain height functions (`H0`, `H`), pool placement and ramp/log shapes.
- `src/terrain.ts`: item spacing and chunk decoration density.
- `src/scenery.ts`: sky shader, clouds, distant ridges, backdrop buildings and trees.

The placeholder seventh car uses `public/car4.glb` with placeholder name and stats (`speed: 31`, `acc: 21`, `susp: 1.25`, `weight: 1.02`). Rename and retune it once its model is identified.

## Assets

- Car and dog models are in `public/*.glb` (glTF binary).
- Sky photos are in `public/sky*.webp`.
- Fonts: [Lilita One](https://fonts.google.com/specimen/Lilita+One) via Google Fonts.
- Three.js is licensed under the MIT License.

Original game concept and code by the repository author; see git history for changes.
