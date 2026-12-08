# Swiss 3D Map Export

Browser app: select an area of Switzerland, get a printable 3D model (3MF multicolor, STL, GLB). Vue 3, Vite, TypeScript, MapLibre, three.js. Features and data sources are in `README.md`, open work before publishing in `TODO.md`.

## Principles

- Client-side only: no server, no API keys. Prefer open swisstopo data.
- Don't trade away quality or precision.
- Only stable package versions, no betas or other prereleases.
- Keep the UI simple and intuitive. Docs and code are in English.
- UI text goes into all four files in `src/locales/` (de-CH, fr-CH, it-CH, en-US), never directly into components. Swiss spelling: no ß.
- No copyright text on the 3D model itself. Users are told to credit the sources themselves (see `TODO.md`).

## Commands

- `npm run dev`: development server
- `npm run build`: type check and static build to `dist/`

There are no automated tests. Check changes in a real browser against live data.

## Hosting

Currently 3d.share.vodka: Caddy on a server in Switzerland serves the mounted `dist/` folder, without access logs. If any of this changes, update the privacy note in all `src/locales/` files.

## Structure

- `src/App.vue`: settings and the generate/export flow
- `src/components/`: `MapView` (area selection), `ModelPreview` (three.js), `LegalDialog` (terms, privacy, credits), `AboutDialog`
- `src/lib/dem.ts`, `demWorker.ts`: terrain of the 3D map view, not used by exports
- `src/lib/i18n.ts`: current language, texts and number format. The worker sends keys (`ProgressLabel`, `ErrorCode`), not texts.
- `src/lib/credits.ts`: credit users have to add to their model
- `licenses.ts`: Vite plugin that writes `licenses.txt`, only in builds
- `src/lib/worker.ts`: pipeline, runs in a web worker and is called through `client.ts`
  1. `frame.ts`: model-aligned grid and outline clipping
  2. `heights.ts`, `objects.ts`, `imagery.ts`: terrain and vegetation, buildings and bridges, colors
  3. `color.ts`: color reduction
  4. `mesh.ts`, `parts.ts`: watertight solid, plus separate shells for open bridges and roof overhangs
  5. `exporters.ts`: file formats

## Good to know

- Everything is in LV95 (EPSG:2056) metres until `mesh.ts` converts to millimetres.
- swisstopo's 3D tiles already contain LN02 heights. Applying a geoid correction puts buildings about 50 m too low.
- Exports use `swissimage-product`, which is white further abroad. The map view's `swissimage` shows third-party SPOT 5 images there, so don't use it for exports.
- Terrain is measured every 0.5 m; only aerial photos have 10 cm.
- Buildings come in two versions: 3.0 has closed solids with eaves, 2.0 (e.g. Zermatt) only roofs and walls without undersides.
- The bridge tiles also contain cable cars; only those have `BufferRadius` set.
- Never block a detail setting. Warn in orange and let the user decide.
- Bridge data contains decks only, no pillars. Decks that would float are filled down to the ground.
- 3MF colors are stored per triangle (`paint_color` for Bambu Studio and OrcaSlicer, `slic3rpe:mmu_segmentation` for PrusaSlicer). Not yet tested in a real slicer.

## When changing mesh code

Export an STL for a rectangle, a circle and a concave polygon, with open bridges and overhangs on and off. Merge vertices by position: every edge must be shared by exactly two triangles running in opposite directions.
