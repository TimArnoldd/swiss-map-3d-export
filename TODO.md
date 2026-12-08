# TODO before publishing

Only ticked items are done. Terms were checked on 2026-12-08, re-check them before going live.

## Legal

Approach: no copyright text on the 3D model. The app credits its sources, and users are told that crediting them on whatever they publish, print or sell is their own responsibility.

- [x] **Notice at download:** required checkbox before the first export, not pre-ticked, linking to the terms. Draft:
  > I will credit the data sources myself when I publish, share or sell this model or prints of it (at least "© swisstopo"), and I accept the terms of use.
- [x] **Show the matching credit** with a copy button next to the download, so users know exactly what to write:
  - Normal: `© swisstopo`
  - Large areas (height detail 8 m or coarser) and areas reaching across the border use swissALTIRegio, which needs the long credit from [its terms](https://www.swisstopo.admin.ch/en/height-model-swissaltiregio) (swisstopo, TINITALY/INGV, geoland.at, Bavaria, Baden-Württemberg, IGN)
- [x] **Credits in the app and README:** all sources incl. the long swissALTIRegio credit. The 3D map already shows it. This duty is ours and can't be passed on to users.
- [x] **Terms of use page:**
  - Users are responsible for how they use exports, including source credits and third-party rights
  - Provided as is: no guarantee for accuracy, completeness, printability or availability
  - Not for navigation, construction, surveying or safety-related use
  - Liability excluded as far as the law allows (Swiss law doesn't allow it for intent or gross negligence)
  - Not affiliated with or endorsed by swisstopo; don't use its logo
  - Swiss law, place of jurisdiction
- [x] **Privacy note:** visitors' browsers contact swisstopo servers directly (IP address, search terms, viewed area). Mention the web host's logs too.
- [x] **Library licenses:** generate a file with all bundled license texts at build time and link it in the app.
- [x] **Private contact** in the privacy note
- [x] **No third-party satellite images in exports:** they use `ch.swisstopo.swissimage-product`, which is white further abroad.
- [x] **`LICENSE` file:** MIT, already in the GitHub repo

## Technical

- [ ] **Keep to** (exports already pause before 1,200 tiles per minute) swisstopo's [fair use limits](https://www.geo.admin.ch/en/general-terms-of-use-fsdi):
  - Map tiles: 1,200 per minute. Tiles of the map view are not counted yet.
  - General API: 40 per minute. Affects the place search, which runs while typing.
  - [ ] **First verify with swisstopo (info@geo.admin.ch) whether the limits count per app or per visitor, before implementing anything here.**
  - The limits seem to count for the whole app as a yearly average (631 million tiles, 21 million API requests), not per visitor. Ask info@geo.admin.ch if the site gets popular. About 20,000 users a day counts as fair use.
- [x] **Replace Mapterhorn with swisstopo data** in the 3D map view: swissALTIRegio is converted to map tiles in the browser.
- [ ] **Test the multicolor 3MF** in Bambu Studio, OrcaSlicer and PrusaSlicer.

## Features

- [ ] **Easier touchpad navigation on laptops**, in the map and the model preview:
  - [x] Ctrl + drag rotates, also while a drawing tool is active, and the sidebar mentions it
  - [ ] Two fingers pan, pinch zooms. Browsers don't tell touchpads and mouse wheels apart, so this needs a guess or a setting, tested on real Windows and Mac touchpads.
- [x] **Translation:** de-CH, fr-CH, it-CH and en-US. Defaults to the language set in the browser.
  - [x] Have the translated terms and privacy note proofread (not done by native speakers or lawyers)
- [ ] **About page:** replace the placeholder text in `AboutDialog.vue` (in all languages, see `src/locales/`), then uncomment the "About" button in `App.vue`
- [ ] **Easter egg** somewhere in the sky view: "proof that earth is flat", details TBD

## Sources

- [swisstopo terms for free geodata](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices): use, processing, redistribution and commercial use allowed, source credit mandatory
- [geo.admin.ch terms of use](https://www.geo.admin.ch/en/general-terms-of-use-fsdi): fair use, no registration, no guarantee
