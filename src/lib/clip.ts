import { addProtocol, type RequestParameters } from 'maplibre-gl'
import { toLv95, toWgs84 } from './geodesy'

/** Extent of swisstopo's maps. Tiles turn blank further out, at some zoom levels earlier than at others. */
const [E0, N0, E1, N1] = [2420000, 1030000, 2900000, 1350000]
const TILE = /^https:\/\/wmts\.geo\.admin\.ch\/.*\/3857\/(\d+)\/(\d+)\/(\d+)\.jpeg$/
const SIZE = 256

/** Outline in web mercator, from 0 to 1. Many points as its edges are curved there. */
const outline = Array.from({ length: 128 }, (_, i) => {
  const t = (i % 32) / 32
  const [u, v] = [[t, 0], [1, t], [1 - t, 1], [0, 1 - t]][i >> 5]
  const [lon, lat] = toWgs84(E0 + u * (E1 - E0), N0 + v * (N1 - N0))
  return [lon / 360 + 0.5, 0.5 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / (2 * Math.PI)]
})

const tileOf = (url: string) => TILE.exec(url)?.slice(1).map(Number)

function isInside([z, x, y]: number[]) {
  return [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].every(([cx, cy]) => {
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * cy) / 2 ** z))) * 180) / Math.PI
    const [e, n] = toLv95((cx / 2 ** z) * 360 - 180, lat)
    return e >= E0 && e <= E1 && n >= N0 && n <= N1
  })
}

/** Sends tiles that reach over the edge of the extent through the clipping below. */
export function clipRequest(url: string): RequestParameters {
  const tile = tileOf(url)
  return { url: tile && !isInside(tile) ? `clip-${url}` : url }
}

addProtocol('clip-https', async ({ url }, { signal }) => {
  const source = url.slice('clip-'.length)
  const [z, x, y] = tileOf(source)!
  const canvas = new OffscreenCanvas(SIZE, SIZE)
  const c = canvas.getContext('2d')!
  const points = outline.map(([mx, my]) => [(mx * 2 ** z - x) * SIZE, (my * 2 ** z - y) * SIZE])
  const beyond = [0, 1].some((a) => points.every((p) => p[a] <= 0) || points.every((p) => p[a] >= SIZE))
  if (!beyond) {
    const res = await fetch(source, { signal })
    if (!res.ok) throw new Error(`${res.status} from ${source}`)
    const image = await createImageBitmap(await res.blob())
    c.beginPath()
    for (const [px, py] of points) c.lineTo(px, py)
    c.clip()
    c.drawImage(image, 0, 0)
    image.close()
  }
  return { data: await createImageBitmap(canvas) }
})
