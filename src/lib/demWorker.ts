import { fromUrl, type GeoTIFFImage } from 'geotiff'
import { toLv95 } from './geodesy'
import { DEM_SIZE, REGIO } from './regio'

/** Positions are projected every STEP pixels and interpolated in between. */
const STEP = 16

interface Level { img: GeoTIFFImage; res: number; w: number; h: number }
interface Pyramid { x0: number; y1: number; levels: Level[] }

async function open(): Promise<Pyramid> {
  // Missing in geotiff's types. Without a block size nothing is cached.
  const options: object = { blockSize: 65536, cacheSize: 400 }
  const tif = await fromUrl(REGIO, options)
  const base = await tif.getImage()
  const [x0, y1] = base.getOrigin()
  const levels: Level[] = []
  for (let i = 0; i < (await tif.getImageCount()); i++) {
    const img = await tif.getImage(i)
    levels.push({ img, res: (10 * base.getWidth()) / img.getWidth(), w: img.getWidth(), h: img.getHeight() })
  }
  return { x0, y1, levels }
}

let pyramid: Promise<Pyramid> | undefined
const getPyramid = () =>
  (pyramid ??= open().catch((e) => {
    pyramid = undefined
    throw e
  }))

const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v))

async function render(z: number, x: number, y: number, signal: AbortSignal) {
  const { x0, y1, levels } = await getPyramid()
  signal.throwIfAborted()

  const n = DEM_SIZE / STEP + 1
  const es = new Float64Array(n * n)
  const ns = new Float64Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const lon = ((x + i / (n - 1)) / 2 ** z) * 360 - 180
      const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + j / (n - 1))) / 2 ** z))) * 180) / Math.PI
      ;[es[j * n + i], ns[j * n + i]] = toLv95(lon, lat)
    }

  // MapLibre's terrain mesh has one node per two pixels, finer data would be wasted.
  const c = (n * n - 1) / 2
  const pixel = Math.hypot(es[c + 1] - es[c], ns[c + 1] - ns[c]) / STEP
  const { img, res, w, h } = levels.filter((l) => l.res <= 2 * pixel).at(-1) ?? levels[0]

  // Clamping continues the outermost heights beyond the data instead of dropping to zero.
  const px = es.map((e) => clamp((e - x0) / res - 0.5, w - 1))
  const py = ns.map((v) => clamp((y1 - v) / res - 0.5, h - 1))
  const wx = Math.floor(Math.min(...px)), wy = Math.floor(Math.min(...py))
  const ww = Math.ceil(Math.max(...px)) - wx + 1, wh = Math.ceil(Math.max(...py)) - wy + 1
  // Not given the signal: neighbouring tiles share the same downloads.
  const bands = await img.readRasters({ window: [wx, wy, wx + ww, wy + wh] })
  signal.throwIfAborted()
  const d = (bands as unknown as Float32Array[])[0]

  const out = new ImageData(DEM_SIZE, DEM_SIZE)
  for (let j = 0; j < DEM_SIZE; j++) {
    const v = (j + 0.5) / STEP, cj = Math.floor(v), fv = v - cj
    for (let i = 0; i < DEM_SIZE; i++) {
      const u = (i + 0.5) / STEP, ci = Math.floor(u), fu = u - ci
      const k = cj * n + ci
      const lerp = (a: Float64Array) => (a[k] * (1 - fu) + a[k + 1] * fu) * (1 - fv) + (a[k + n] * (1 - fu) + a[k + n + 1] * fu) * fv
      const sx = lerp(px) - wx, sy = lerp(py) - wy
      const ix = Math.floor(sx), iy = Math.floor(sy)
      const fx = sx - ix, fy = sy - iy
      const s = iy * ww + ix
      const right = ix + 1 < ww ? 1 : 0, down = iy + 1 < wh ? ww : 0
      const height = (d[s] * (1 - fx) + d[s + right] * fx) * (1 - fy) + (d[s + down] * (1 - fx) + d[s + down + right] * fx) * fy
      // Terrarium encoding: 1/256 m steps, offset by 32768 m.
      const t = Math.round((height + 32768) * 256)
      const o = (j * DEM_SIZE + i) * 4
      out.data[o] = t >> 16
      out.data[o + 1] = t >> 8 & 255
      out.data[o + 2] = t & 255
      out.data[o + 3] = 255
    }
  }
  return createImageBitmap(out, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
}

const running = new Map<number, AbortController>()

self.onmessage = async ({ data: { id, tile } }: MessageEvent<{ id: number; tile?: [number, number, number] }>) => {
  if (!tile) return running.get(id)?.abort()
  const abort = new AbortController()
  running.set(id, abort)
  try {
    const bitmap = await render(...tile, abort.signal)
    self.postMessage({ id, bitmap }, { transfer: [bitmap] })
  } catch (e: any) {
    self.postMessage({ id, error: e?.message || String(e) })
  } finally {
    running.delete(id)
  }
}
