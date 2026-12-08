import type { ProgressLabel } from '../locales/en'
import { fromUrl, Pool, type GeoTIFFImage } from 'geotiff'
import { frameBounds, toWorld, type Grid } from './frame'
import { bboxToWgs84 } from './geodesy'
import { fetchOk, pool, type Progress } from './net'
import { REGIO } from './regio'

const STAC = 'https://data.geo.admin.ch/api/stac/v1/collections'
const MAX_SAMPLES = 60_000_000

let decoders: Pool | undefined

interface Raster {
  x0: number
  y1: number
  res: number
  w: number
  h: number
  data: Float32Array
}

/** ox/oy: position of the image's top-left corner in raster pixels. */
async function readInto(r: Raster, img: GeoTIFFImage, ox: number, oy: number, signal: AbortSignal) {
  const wx0 = Math.max(0, -ox), wy0 = Math.max(0, -oy)
  const wx1 = Math.min(img.getWidth(), r.w - ox), wy1 = Math.min(img.getHeight(), r.h - oy)
  if (wx1 <= wx0 || wy1 <= wy0) return
  decoders ??= new Pool()
  const bands = await img.readRasters({ window: [wx0, wy0, wx1, wy1], pool: decoders, signal })
  const band = (bands as unknown as Float32Array[])[0]
  const w = wx1 - wx0
  for (let y = wy0; y < wy1; y++)
    for (let x = wx0; x < wx1; x++) {
      const v = band[(y - wy0) * w + x - wx0]
      if (v > 0 && v < 9000) r.data[(y + oy) * r.w + x + ox] = v
    }
}

/** Fills the gaps of `out`, averaging several lookups per node when the grid is coarser than the raster. */
function sample(grid: Grid, r: Raster, out: Float32Array) {
  const { frame: f, nx, ny, dx, dy } = grid
  const d = r.data
  const at = (x: number, y: number) => {
    const px = (x - r.x0) / r.res - 0.5
    const py = (r.y1 - y) / r.res - 0.5
    const ix = Math.floor(px), iy = Math.floor(py)
    if (ix < 0 || iy < 0 || ix + 1 >= r.w || iy + 1 >= r.h) return NaN
    const fx = px - ix, fy = py - iy
    const i = iy * r.w + ix
    const v = (d[i] * (1 - fx) + d[i + 1] * fx) * (1 - fy) + (d[i + r.w] * (1 - fx) + d[i + r.w + 1] * fx) * fy
    return v === v ? v : d[Math.round(py) * r.w + Math.round(px)]
  }
  const k = Math.min(6, Math.max(1, Math.round(Math.min(dx, dy) / r.res)))
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const n = j * nx + i
      if (out[n] === out[n]) continue
      let sum = 0, count = 0
      for (let b = 0; b < k; b++)
        for (let a = 0; a < k; a++) {
          const [x, y] = toWorld(f, (i + (a + 0.5) / k - 0.5) * dx, (j + (b + 0.5) / k - 0.5) * dy)
          const v = at(x, y)
          if (v === v) { sum += v; count++ }
        }
      if (count) out[n] = sum / count
    }
}

/** Newest 1 km tile per square kilometre. */
async function tileUrls(collection: string, grid: Grid, gsd: number, signal: AbortSignal) {
  const b = frameBounds(grid.frame)
  const newest = new Map<string, { year: number; e: number; n: number; href: string }>()
  let url: string | undefined = `${STAC}/${collection}/items?limit=100&bbox=${bboxToWgs84(b).map((v) => v.toFixed(6)).join(',')}`
  while (url) {
    const res = await fetchOk(url, signal)
    if (!res.ok) throw new Error(`swisstopo catalogue answered ${res.status}`)
    const page: any = await res.json()
    for (const item of page.features) {
      const m = /_(\d{4})_(\d{4})-(\d{4})$/.exec(item.id)
      if (!m) continue
      const year = +m[1], e = +m[2] * 1000, n = +m[3] * 1000
      if (e > b[2] || e + 1000 < b[0] || n > b[3] || n + 1000 < b[1]) continue
      const asset: any = Object.values(item.assets).find((a: any) => a.href.endsWith(`_${gsd}_2056_5728.tif`))
      const key = `${e}-${n}`
      if (asset && year > (newest.get(key)?.year ?? 0)) newest.set(key, { year, e, n, href: asset.href })
    }
    url = page.links.find((l: any) => l.rel === 'next')?.href
  }
  return [...newest.values()]
}

async function loadTiles(collection: string, gsds: number[], label: ProgressLabel, grid: Grid, progress: Progress, signal: AbortSignal) {
  const out = new Float32Array(grid.nx * grid.ny).fill(NaN)
  progress(label, 0, 1)
  const cell = Math.min(grid.dx, grid.dy) * 1.01
  const gsd = gsds.filter((g) => g <= cell).at(-1) ?? gsds[0]
  const tiles = await tileUrls(collection, grid, gsd, signal)
  if (!tiles.length) return out

  // File overviews halve the resolution each time; both products offer at least 2 and 4 m.
  let res = gsd
  while (res * 2 <= cell && res < (gsd === 2 ? 4 : 2)) res *= 2
  const b = frameBounds(grid.frame)
  const x0 = (Math.floor(b[0] / res) - 2) * res
  const y1 = (Math.ceil(b[3] / res) + 2) * res
  const w = Math.ceil((b[2] - x0) / res) + 2
  const h = Math.ceil((y1 - b[1]) / res) + 2
  const raster: Raster = { x0, y1, res, w, h, data: new Float32Array(w * h).fill(NaN) }

  await pool(
    tiles,
    8,
    async ({ e, n, href }) => {
      signal.throwIfAborted()
      const tif = await fromUrl(href, {}, signal)
      const img = await tif.getImage(Math.log2(res / gsd))
      if (img.getWidth() !== 1000 / res) throw new Error('Unexpected terrain tile layout')
      await readInto(raster, img, Math.round((e - x0) / res), Math.round((y1 - n - 1000) / res), signal)
    },
    (d) => progress(label, d, tiles.length),
  )
  sample(grid, raster, out)
  return out
}

async function fillFromRegio(grid: Grid, out: Float32Array, progress: Progress, signal: AbortSignal) {
  progress('overview', 0, 1)
  const tif = await fromUrl(REGIO, {}, signal)
  const base = await tif.getImage()
  const [ox, oy] = base.getOrigin()
  const b = frameBounds(grid.frame)
  const cell = Math.min(grid.dx, grid.dy) * 1.01
  let img = base
  let res = 10
  for (let i = 1; i < (await tif.getImageCount()); i++) {
    const next = await tif.getImage(i)
    const nextRes = (10 * base.getWidth()) / next.getWidth()
    if (nextRes > cell && ((b[2] - b[0]) * (b[3] - b[1])) / res ** 2 <= MAX_SAMPLES) break
    img = next
    res = nextRes
  }
  const px = Math.floor((b[0] - ox) / res) - 2
  const py = Math.floor((oy - b[3]) / res) - 2
  const w = Math.ceil((b[2] - b[0]) / res) + 5
  const h = Math.ceil((b[3] - b[1]) / res) + 5
  const raster: Raster = { x0: ox + px * res, y1: oy - py * res, res, w, h, data: new Float32Array(w * h).fill(NaN) }
  await readInto(raster, img, -px, -py, signal)
  sample(grid, raster, out)
}

export const usesFineTerrain = (cell: number) => cell < 8

export async function loadTerrain(grid: Grid, progress: Progress, signal: AbortSignal) {
  const out = usesFineTerrain(Math.min(grid.dx, grid.dy))
    ? await loadTiles('ch.swisstopo.swissalti3d', [0.5, 2], 'terrain', grid, progress, signal)
    : new Float32Array(grid.nx * grid.ny).fill(NaN)
  const regio = out.some((v) => v !== v)
  if (regio) await fillFromRegio(grid, out, progress, signal)
  return { terrain: out, regio }
}

export const loadSurface = (grid: Grid, progress: Progress, signal: AbortSignal) =>
  loadTiles('ch.swisstopo.swisssurface3d-raster', [0.5], 'vegetation', grid, progress, signal)
