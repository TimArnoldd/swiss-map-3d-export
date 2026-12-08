import { applyStyle, type Styled } from './color'
import { to3mf, toGlb, toStl, triangleLabels } from './exporters'
import { computeFrame, makeGrid, outlineDistance, type Grid } from './frame'
import { loadSurface, loadTerrain } from './heights'
import { loadImagery, type ColorRaster } from './imagery'
import { buildSolid, resample, type Solid } from './mesh'
import type { Progress } from './net'
import { loadObjects } from './objects'
import { fillPart, resamplePart, supportedParts, type Part } from './parts'
import type { DataParams, ExportFormat, ModelInfo, PreviewMesh, ShapeParams, StyleParams, XY } from './types'

const PREVIEW_CELLS = 1_500_000
const PAINT_CELLS = 3_000_000
const PREVIEW_PIXELS = 8192
/** Finer paint than this is invisible in print and only slows the slicer down. */
const PAINT_STEP_MM = 0.15
const NEUTRAL = '#c9c5bd'

interface Model {
  ring: XY[]
  grid: Grid
  heights: Float32Array
  regio: boolean
  dist: Float32Array | null
  parts: Part[]
  image: ColorRaster | null
  width: number
  depth: number
  floor: number
  peak: number
}

let model: Model
let style: Styled | null = null
let styleParams: StyleParams
let shape: ShapeParams
let abort = new AbortController()

/** Keeps the last result per layer so that toggling one layer doesn't reload the others. */
const cache = new Map<string, { key: string; value: unknown }>()
async function cached<T>(slot: string, key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(slot)
  if (hit?.key === key) return hit.value as T
  cache.delete(slot)
  const value = await load()
  cache.set(slot, { key, value })
  return value
}

/** Marks all nodes within rx/ry nodes of the mask. */
function grow(mask: Uint8Array, nx: number, ny: number, rx: number, ry: number) {
  const pass = (src: Uint8Array, r: number, lines: number, len: number, lineStep: number, step: number) => {
    const out = new Uint8Array(src.length)
    for (let l = 0; l < lines; l++) {
      let last = -Infinity
      for (let i = 0; i < len; i++) {
        const k = l * lineStep + i * step
        if (src[k]) last = i
        if (i - last <= r) out[k] = 1
      }
      last = Infinity
      for (let i = len - 1; i >= 0; i--) {
        const k = l * lineStep + i * step
        if (src[k]) last = i
        if (last - i <= r) out[k] = 1
      }
    }
    return out
  }
  return pass(pass(mask, rx, ny, nx, nx, 1), ry, nx, ny, 1, nx)
}

async function generate(p: DataParams, progress: Progress) {
  abort = new AbortController()
  const { signal } = abort
  const frame = computeFrame(p.area)
  const grid = makeGrid(frame, p.cell)
  const { nx, ny, dx, dy } = grid
  const key = JSON.stringify([p.area, p.cell])

  const { terrain, regio } = await cached('terrain', key, () => loadTerrain(grid, progress, signal))
  // Telling trees apart from buildings needs the building shapes even when they are switched off.
  const { imagery } = p
  const buildings = p.buildings || p.vegetation
    ? await cached('buildings', key, () => loadObjects('buildings', grid, terrain, progress, signal)) : null
  const bridges = p.bridges || p.cableCars || p.vegetation
    ? await cached('bridges', key, () => loadObjects('bridges', grid, terrain, progress, signal)) : null
  const surface = p.vegetation ? await cached('surface', key, () => loadSurface(grid, progress, signal)) : null
  const image = imagery
    ? await cached('image', `${key} ${p.pixel} ${imagery}`, () => loadImagery(imagery, grid.frame, p.pixel, progress, signal))
    : null
  signal.throwIfAborted()
  progress('Building model', 1, 1)

  const heights = terrain.slice()
  let lowest = Infinity
  for (const v of heights) if (v < lowest) lowest = v
  if (!isFinite(lowest)) throw new Error('No height data here. Please select an area inside Switzerland.')
  for (let i = 0; i < heights.length; i++) if (heights[i] !== heights[i]) heights[i] = lowest

  if (surface) {
    const objects = buildings!.solid.slice()
    for (const part of [...buildings!.parts, ...bridges!.parts]) if (part.kind !== 'cable') fillPart(part, nx, objects)
    const known = new Uint8Array(nx * ny)
    for (let i = 0; i < known.length; i++) known[i] = +(objects[i] > heights[i] + 0.3)
    const near = grow(known, nx, ny, Math.round(1.5 / dx), Math.round(1.5 / dy))
    for (let i = 0; i < heights.length; i++) if (!near[i] && surface[i] > heights[i] + 1) heights[i] = surface[i]
  }
  const shown = [p.buildings && buildings, p.bridges && bridges].filter((l) => !!l)
  for (const { solid } of shown) for (let i = 0; i < heights.length; i++) if (solid[i] > heights[i]) heights[i] = solid[i]
  const dist = outlineDistance(grid, p.area.ring)
  const all = shown.flatMap((l) => l.parts).filter((part) => part.kind !== 'cable')
  const wanted = all.filter((part) => (part.kind === 'bridge' ? p.openBridges : p.overhangs))
  const cables = p.cableCars ? bridges!.parts.filter((part) => part.kind === 'cable') : []
  const open = supportedParts([...wanted, ...cables], nx, heights, dist)
  const parts = [...wanted, ...cables].filter((part) => open.has(part))
  for (const part of all) if (!open.has(part)) fillPart(part, nx, heights)
  let floor = Infinity
  let peak = -Infinity
  for (let i = 0; i < heights.length; i++) {
    if (dist && dist[i] <= 0) continue
    if (heights[i] < floor) floor = heights[i]
    if (heights[i] > peak) peak = heights[i]
  }
  for (const part of parts) for (const z of part.top) if (z > peak) peak = z
  if (!isFinite(floor)) throw new Error('The selected area is too small for this height detail')
  model = { ring: p.area.ring, grid, heights, regio, dist, parts, image, width: frame.width, depth: frame.height, floor, peak }
}

const mmPerMetre = () => shape.sizeMm / Math.max(model.width, model.depth)

/** `cell` asks for a finer mesh than the height grid. */
function build(maxCells: number, cell = Infinity) {
  let { grid, heights, dist, parts } = model
  const factor = Math.min(Math.max(1, grid.dx / cell), Math.sqrt(maxCells / (grid.nx * grid.ny)))
  if (factor < 0.99 || factor > 1.2) {
    const nodes = (n: number) => Math.max(3, Math.round((n - 1) * factor) + 1)
    ;({ grid, heights } = resample(grid, heights, nodes(grid.nx), nodes(grid.ny)))
    dist = outlineDistance(grid, model.ring)
    parts = parts.map((part) => resamplePart(part, model.grid, grid))
  }
  return buildSolid(grid, heights, dist, parts, mmPerMetre(), model.floor, shape)
}

function makeUvs({ positions }: Solid) {
  const w = model.grid.frame.width * mmPerMetre()
  const d = model.grid.frame.height * mmPerMetre()
  const uvs = new Float32Array((positions.length / 3) * 2)
  for (let i = 0, o = 0; i < positions.length; i += 3) {
    uvs[o++] = positions[i] / w + 0.5
    uvs[o++] = 0.5 - positions[i + 1] / d
  }
  return uvs
}

function textureCanvas(s: Styled) {
  const canvas = new OffscreenCanvas(s.w, s.h)
  canvas.getContext('2d')!.putImageData(new ImageData(s.rgba, s.w, s.h), 0, 0)
  return canvas
}

function previewBitmap(s: Styled) {
  const full = textureCanvas(s)
  const scale = PREVIEW_PIXELS / Math.max(s.w, s.h)
  if (scale >= 1) return full.transferToImageBitmap()
  const small = new OffscreenCanvas(Math.round(s.w * scale), Math.round(s.h * scale))
  small.getContext('2d')!.drawImage(full, 0, 0, small.width, small.height)
  return small.transferToImageBitmap()
}

const baseColor = () => style?.palette[styleParams.base]?.color ?? NEUTRAL

const api = {
  generate,

  async style(p: StyleParams) {
    styleParams = p
    const { grid, dist, image } = model
    const inside = (x: number, y: number) => {
      if (!dist) return true
      const i = Math.round(((x + 0.5) / image!.w) * (grid.nx - 1))
      const j = Math.round((1 - (y + 0.5) / image!.h) * (grid.ny - 1))
      return dist[j * grid.nx + i] > 0
    }
    style = image && p.mode !== 'none' ? applyStyle(image, p, inside) : null
    return {
      bitmap: style && previewBitmap(style),
      palette: style?.palette ?? [],
      baseColor: baseColor(),
    }
  },

  async shape(p: ShapeParams): Promise<{ mesh: PreviewMesh; info: ModelInfo }> {
    shape = p
    const solid = build(PREVIEW_CELLS)
    const { grid, width, depth, floor, peak } = model
    return {
      mesh: { positions: solid.positions, uvs: makeUvs(solid), index: solid.index, topCount: solid.topCount },
      info: {
        widthMm: width * mmPerMetre(),
        depthMm: depth * mmPerMetre(),
        heightMm: p.baseMm + (peak - floor) * mmPerMetre() * p.exaggeration,
        triangles: (solid.index.length / 3) * Math.max(1, (grid.nx * grid.ny) / PREVIEW_CELLS),
        minHeight: floor,
        maxHeight: peak,
        regio: model.regio,
      },
    }
  },

  async export(format: ExportFormat, progress: Progress): Promise<Blob> {
    progress('Writing file', 1, 1)
    if (format === '3mf') {
      if (!style?.labels) throw new Error('Multicolor export needs reduced colors')
      // Paint is stored per triangle, so the mesh has to be about as fine as the colour pixels.
      const { width, height } = model.grid.frame
      const solid = build(Math.max(PAINT_CELLS, model.grid.nx * model.grid.ny), Math.max(width / style.w, PAINT_STEP_MM / mmPerMetre()))
      const labels = triangleLabels(solid, style, width * mmPerMetre(), height * mmPerMetre(), styleParams.base)
      return to3mf(solid, style.palette.map((c) => c.color), labels)
    }
    const solid = build(Infinity)
    if (format === 'stl') return toStl(solid)
    const texture = style && await textureCanvas(style).convertToBlob(
      style.labels ? { type: 'image/png' } : { type: 'image/jpeg', quality: 0.95 })
    return toGlb(solid, makeUvs(solid), texture, baseColor())
  },
}

export type Api = typeof api

self.onmessage = async ({ data }: MessageEvent) => {
  if (data.cancel) return abort.abort()
  const { id, method, arg } = data
  const progress: Progress = (label, done, total) => self.postMessage({ id, progress: { label, done, total } })
  try {
    const result = await (api as any)[method](arg, progress)
    const transfer: Transferable[] = []
    if (result?.bitmap) transfer.push(result.bitmap)
    if (result?.mesh) transfer.push(result.mesh.positions.buffer, result.mesh.uvs.buffer, result.mesh.index.buffer)
    self.postMessage({ id, result }, { transfer })
  } catch (e: any) {
    console.error(e)
    const cancelled = method === 'generate' && abort.signal.aborted
    // Stops downloads that are still running after one of them failed.
    if (method === 'generate') abort.abort()
    const error = e instanceof RangeError ? 'Not enough memory for this detail. Choose coarser detail or a smaller area.' : e?.message || String(e)
    self.postMessage({ id, error, cancelled })
  }
}
