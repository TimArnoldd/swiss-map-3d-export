import { finestPixel, frameBounds, type Frame } from './frame'
import { fetchOk, pool, rateLimit, type Progress } from './net'
import type { Imagery } from './types'

/** swisstopo WMTS tile grid in LV95, index = zoom level. */
const WMTS_ORIGIN: [number, number] = [2420000, 1350000]
const WMTS_RESOLUTIONS = [
  4000, 3750, 3500, 3250, 3000, 2750, 2500, 2250, 2000, 1750, 1500, 1250, 1000, 750, 650, 500, 250, 100, 50, 20, 10, 5,
  2.5, 2, 1.5, 1, 0.5, 0.25, 0.1,
]
const SOURCES = {
  // Unlike `swissimage` this has no third-party satellite images abroad.
  photo: { layer: 'ch.swisstopo.swissimage-product', ext: 'jpeg', maxZoom: 28, label: 'Aerial photo' },
  map: { layer: 'ch.swisstopo.swisstlm3d-karte-farbe', ext: 'png', maxZoom: 27, label: 'Map image' },
}
const wmtsUrl = (layer: string, ext: string) =>
  `https://wmts.geo.admin.ch/1.0.0/${layer}/default/current/2056/{z}/{x}/{y}.${ext}`

export interface ColorRaster {
  w: number
  h: number
  rgba: Uint8ClampedArray
}

/** swisstopo asks for no more than 1200 map tiles per minute. */
const tileSlot = rateLimit(1000, 60_000)

function rasterSize(f: Frame, pixel: number): [number, number] {
  const p = Math.max(pixel, finestPixel(f))
  return [Math.max(2, Math.round(f.width / p)), Math.max(2, Math.round(f.height / p))]
}

/** Image aligned with the model frame, first row = top edge. */
export async function loadImagery(kind: Imagery, f: Frame, pixel: number, progress: Progress, signal: AbortSignal): Promise<ColorRaster> {
  const { layer, ext, maxZoom, label } = SOURCES[kind]
  const [w, h] = rasterSize(f, pixel)
  const px = f.width / w
  const py = f.height / h
  let z = WMTS_RESOLUTIONS.findIndex((r) => r <= px * 1.05)
  if (z < 0 || z > maxZoom) z = maxZoom
  const res = WMTS_RESOLUTIONS[z]
  const span = res * 256

  const b = frameBounds(f)
  const cu = f.width / 2
  const cv = f.height / 2
  const tiles: [number, number][] = []
  for (let ty = Math.floor((WMTS_ORIGIN[1] - b[3]) / span); ty <= (WMTS_ORIGIN[1] - b[1]) / span; ty++)
    for (let tx = Math.floor((b[0] - WMTS_ORIGIN[0]) / span); tx <= (b[2] - WMTS_ORIGIN[0]) / span; tx++) {
      // Skip corner tiles of the bounding box that a rotated frame never touches.
      const ex = WMTS_ORIGIN[0] + (tx + 0.5) * span - f.x0
      const ey = WMTS_ORIGIN[1] - (ty + 0.5) * span - f.y0
      const u = ex * f.cos + ey * f.sin
      const v = -ex * f.sin + ey * f.cos
      if (Math.abs(u - cu) < cu + span * 0.75 && Math.abs(v - cv) < cv + span * 0.75) tiles.push([tx, ty])
    }

  const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  let missing = 0
  progress(label, 0, tiles.length)
  await pool(
    tiles,
    16,
    async ([tx, ty]) => {
      const url = wmtsUrl(layer, ext).replace('{z}', `${z}`).replace('{x}', `${tx}`).replace('{y}', `${ty}`)
      await tileSlot(signal)
      const response = await fetchOk(url, signal)
      if (!response.ok || response.status === 204) {
        missing++
        return
      }
      const bmp = await createImageBitmap(await response.blob())
      const ex = WMTS_ORIGIN[0] + tx * span - f.x0
      const ey = WMTS_ORIGIN[1] - ty * span - f.y0
      ctx.setTransform(
        (f.cos * res) / px, (f.sin * res) / py,
        (-f.sin * res) / px, (f.cos * res) / py,
        (ex * f.cos + ey * f.sin) / px, h - (-ex * f.sin + ey * f.cos) / py,
      )
      ctx.drawImage(bmp, 0, 0, 256, 256)
      // An enlarged copy underneath hides the soft seams between rotated tiles.
      ctx.globalCompositeOperation = 'destination-over'
      ctx.drawImage(bmp, -2, -2, 260, 260)
      ctx.globalCompositeOperation = 'source-over'
      bmp.close()
    },
    (d) => progress(label, d, tiles.length),
  )
  if (missing === tiles.length) throw new Error('No imagery available for this area')
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = '#ddd'
  ctx.fillRect(0, 0, w, h)
  return { w, h, rgba: ctx.getImageData(0, 0, w, h).data as Uint8ClampedArray }
}
