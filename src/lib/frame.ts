import type { Area, XY } from './types'

/** Model-aligned rectangle in LV95, origin is its lower-left corner. */
export interface Frame {
  x0: number
  y0: number
  cos: number
  sin: number
  width: number
  height: number
  clip: boolean
}

export interface Grid {
  frame: Frame
  nx: number
  ny: number
  dx: number
  dy: number
}

/** Beyond these sizes exports still work but get slow, huge and may run out of memory. */
const SAFE_CELLS = 6_000_000
const SAFE_PIXELS = 40_000_000
const SAFE_PIXEL_SIDE = 8192
/** Browsers can't create larger images. */
const MAX_PIXELS = 200_000_000
const MAX_PIXEL_SIDE = 16384

type Size = { width: number; height: number }
const finestFor = (f: Size, side: number, total: number) =>
  Math.max(Math.max(f.width, f.height) / side, Math.sqrt((f.width * f.height) / total))
export const safePixel = (f: Size) => finestFor(f, SAFE_PIXEL_SIDE, SAFE_PIXELS)
export const finestPixel = (f: Size) => finestFor(f, MAX_PIXEL_SIDE - 1, MAX_PIXELS)
export const safeCell = (f: Size) => Math.sqrt((f.width * f.height) / SAFE_CELLS)

export function toWorld(f: Frame, u: number, v: number): XY {
  return [f.x0 + u * f.cos - v * f.sin, f.y0 + u * f.sin + v * f.cos]
}

export function toLocal(f: Frame, x: number, y: number): XY {
  const dx = x - f.x0
  const dy = y - f.y0
  return [dx * f.cos + dy * f.sin, -dx * f.sin + dy * f.cos]
}

function hull(points: XY[]): XY[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (src: XY[]) => {
    const out: XY[] = []
    for (const q of src) {
      while (out.length > 1) {
        const a = out[out.length - 2]
        const b = out[out.length - 1]
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break
        out.pop()
      }
      out.push(q)
    }
    out.pop()
    return out
  }
  return [...half(p), ...half(p.reverse())]
}

/** Smallest rectangle around the area, rotated freely but kept as north-up as possible. */
export function computeFrame(area: Area): Frame {
  const r = area.ring
  if (area.isRect) {
    const width = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1])
    const height = Math.hypot(r[3][0] - r[0][0], r[3][1] - r[0][1])
    return {
      x0: r[0][0], y0: r[0][1],
      cos: (r[1][0] - r[0][0]) / width, sin: (r[1][1] - r[0][1]) / width,
      width, height, clip: false,
    }
  }
  const h = hull(r)
  let best: Frame | null = null
  for (let i = -1; i < h.length; i++) {
    let angle = 0
    if (i >= 0) {
      const a = h[i]
      const b = h[(i + 1) % h.length]
      angle = Math.atan2(b[1] - a[1], b[0] - a[0])
      angle -= Math.round(angle / (Math.PI / 2)) * (Math.PI / 2)
    }
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (const [x, y] of h) {
      const u = x * cos + y * sin
      const v = -x * sin + y * cos
      u0 = Math.min(u0, u); u1 = Math.max(u1, u)
      v0 = Math.min(v0, v); v1 = Math.max(v1, v)
    }
    if (!best || (u1 - u0) * (v1 - v0) < best.width * best.height * 0.99)
      best = { x0: u0 * cos - v0 * sin, y0: u0 * sin + v0 * cos, cos, sin, width: u1 - u0, height: v1 - v0, clip: true }
  }
  return best!
}

export function makeGrid(frame: Frame, cell: number): Grid {
  let f = frame
  if (f.clip) {
    // Clipped shapes need all outermost nodes to lie outside the outline.
    const pad = 1.5 * cell
    const [x0, y0] = toWorld(f, -pad, -pad)
    f = { ...f, x0, y0, width: f.width + 2 * pad, height: f.height + 2 * pad }
  }
  const nx = Math.max(2, Math.round(f.width / cell)) + 1
  const ny = Math.max(2, Math.round(f.height / cell)) + 1
  return { frame: f, nx, ny, dx: f.width / (nx - 1), dy: f.height / (ny - 1) }
}

export function frameBounds(f: Frame): [number, number, number, number] {
  const c = [toWorld(f, 0, 0), toWorld(f, f.width, 0), toWorld(f, f.width, f.height), toWorld(f, 0, f.height)]
  const xs = c.map((p) => p[0])
  const ys = c.map((p) => p[1])
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}

/** Signed distance to the outline (positive inside), exact only close to it. Null for unclipped rectangles. */
export function outlineDistance(grid: Grid, ring: XY[]): Float32Array | null {
  const { frame, nx, ny, dx, dy } = grid
  if (!frame.clip) return null
  const pts = ring.map(([x, y]) => toLocal(frame, x, y))
  const dist = new Float32Array(nx * ny).fill(1e6)
  const reach = 2 * Math.max(dx, dy)

  pts.forEach(([ax, ay], s) => {
    const [bx, by] = pts[(s + 1) % pts.length]
    const len2 = (bx - ax) ** 2 + (by - ay) ** 2
    if (!len2) return
    const j0 = Math.max(0, Math.ceil((Math.min(ay, by) - reach) / dy))
    const j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by) + reach) / dy))
    for (let j = j0; j <= j1; j++) {
      const y = j * dy
      let xa = ax, xb = bx
      if (Math.abs(by - ay) > 1e-9) {
        const clampT = (t: number) => Math.min(1, Math.max(0, t))
        xa = ax + (bx - ax) * clampT((y - reach - ay) / (by - ay))
        xb = ax + (bx - ax) * clampT((y + reach - ay) / (by - ay))
      }
      const i0 = Math.max(0, Math.ceil((Math.min(xa, xb) - reach) / dx))
      const i1 = Math.min(nx - 1, Math.floor((Math.max(xa, xb) + reach) / dx))
      for (let i = i0; i <= i1; i++) {
        const x = i * dx
        const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2))
        const d = Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
        if (d < dist[j * nx + i]) dist[j * nx + i] = d
      }
    }
  })

  const eps = 1e-3 * Math.min(dx, dy)
  for (let j = 0; j < ny; j++) {
    const y = j * dy
    const hits: number[] = []
    pts.forEach(([ax, ay], s) => {
      const [bx, by] = pts[(s + 1) % pts.length]
      if (ay > y !== by > y) hits.push(ax + ((y - ay) / (by - ay)) * (bx - ax))
    })
    hits.sort((a, b) => a - b)
    let n = 0
    for (let i = 0; i < nx; i++) {
      while (n < hits.length && hits[n] <= i * dx) n++
      const k = j * nx + i
      dist[k] = (n & 1 ? 1 : -1) * Math.max(dist[k], eps)
    }
  }
  return dist
}
