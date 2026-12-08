# Swiss 3D Map Export

Select any area of Switzerland and download it as a 3D model (3MF multicolor, STL, GLB).
Everything runs in the browser; all data comes live from swisstopo, no API key needed.

## Features

- Free area selection: rotatable rectangle, circle, polygon, freehand
- Adjustable height and color detail
- 2D and 3D map for selecting, with touch support
- Buildings, bridges, cable cars and vegetation, each optional
- Optional open bridges and real roof overhangs
- Full color, 2–16 tunable colors, or no color
- Aerial photo or topographic map as color source
- Live 3D preview
- Export as 3MF, STL or GLB
- In German, French, Italian and English

## Usage

```
npm install
npm run dev      # development
npm run build    # static site in dist/, can be hosted anywhere
```

## Hosting

Currently at [3d.share.vodka](https://3d.share.vodka), on a server in Switzerland. A Caddy reverse proxy has the `dist/` folder mounted as a volume and serves it as static files.

## Data

| Data | Source | Resolution |
| --- | --- | --- |
| Terrain | swissALTI3D, swissALTIRegio for large areas and across the border | 0.5 m / 10 m |
| Buildings | swissBUILDINGS3D (3D tiles) | vector |
| Bridges, cable cars | swissTLM3D (3D tiles) | vector |
| Vegetation | swissSURFACE3D Raster minus known buildings and bridges | 0.5 m |
| 3D map view (not in exports) | swissALTIRegio | 10 m |
| Colors | SWISSIMAGE or swissTLM3D map | 0.1 m / 0.25 m |

## Credits

Data © swisstopo. When you publish, share or sell a model or prints of it, add the credit the app shows next to the download.

- swissALTIRegio: Bundesamt für Landestopografie swisstopo; Tarquini S., I. Isola, M. Favalli, A. Battistini, G. Dotta (2023). TINITALY, a digital elevation model of Italy with a 10 meters cell size (Version 1.1). Istituto Nazionale di Geofisica e Vulcanologia (INGV). https://doi.org/10.13127/tinitaly/1.1; DGM Österreich, geoland.at; DGM1, Bayerische Vermessungsverwaltung – www.geodaten.bayern.de; DGM1, Baden-Württemberg: LGL, www.lgl-bw.de, dl-de/by-2-0; RGEAlti, Institut National de l’information géographique et forestière, données originales téléchargées sur https://geoservices.ign.fr/rgealti#telechargement5m, mise à jour du juillet 2023
- Aerial photos in the map view (not in exports), which shows SPOT 5 satellite images outside Switzerland: © CNES, Spot Image, swisstopo, NPOC
- Base map outside Switzerland (map view only, not in exports): © [OpenMapTiles](https://openmaptiles.org/) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)

Not affiliated with or endorsed by swisstopo. The code is under the [MIT license](LICENSE); `npm run build` writes the licenses of all libraries to `dist/licenses.txt`.
