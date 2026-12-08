import { addProtocol, type RasterDEMSourceSpecification } from 'maplibre-gl'
import { DEM_SIZE } from './regio'

interface Job {
  resolve: (v: { data: ImageBitmap }) => void
  reject: (e: Error) => void
}

const pending = new Map<number, Job>()
let worker: Worker | undefined
let counter = 0

// Separate from the export worker, which is blocked while it calculates.
function start() {
  const w = new Worker(new URL('./demWorker.ts', import.meta.url), { type: 'module' })
  w.onmessage = ({ data: { id, bitmap, error } }) => {
    const job = pending.get(id)
    pending.delete(id)
    if (!job) bitmap?.close()
    else if (bitmap) job.resolve({ data: bitmap })
    else job.reject(new Error(error))
  }
  w.onerror = (e) => {
    for (const job of pending.values()) job.reject(new Error(e.message || 'The terrain could not be loaded'))
    pending.clear()
  }
  return w
}

addProtocol('swissaltiregio', ({ url }, { signal }) =>
  new Promise((resolve, reject) => {
    const w = (worker ??= start())
    const id = ++counter
    pending.set(id, { resolve, reject })
    signal.addEventListener('abort', () => {
      if (!pending.delete(id)) return
      w.postMessage({ id })
      reject(new DOMException('Aborted', 'AbortError'))
    })
    w.postMessage({ id, tile: url.split('://')[1].split('/').map(Number) })
  }),
)

/** Zoom 13 is about 6.5 m per pixel, the data has 10 m. */
export const demSource: RasterDEMSourceSpecification = {
  type: 'raster-dem', encoding: 'terrarium', tileSize: DEM_SIZE, maxzoom: 13,
  tiles: ['swissaltiregio://{z}/{x}/{y}'],
}
