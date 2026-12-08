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

## Usage

```
npm install
npm run dev      # development
npm run build    # static site in dist/, can be hosted anywhere
```

## Data

| Data | Source | Resolution |
| --- | --- | --- |
| Terrain | swissALTI3D, swissALTIRegio for large areas and across the border | 0.5 m / 10 m |
| Buildings | swissBUILDINGS3D (3D tiles) | vector |
| Bridges, cable cars | swissTLM3D (3D tiles) | vector |
| Vegetation | swissSURFACE3D Raster minus known buildings and bridges | 0.5 m |
| 3D map view (not in exports) | Mapterhorn elevation tiles | |
| Colors | SWISSIMAGE or swissTLM3D map | 0.1 m / 0.25 m |

Data © swisstopo.
