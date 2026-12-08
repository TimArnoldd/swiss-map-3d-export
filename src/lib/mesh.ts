import type { ErrorCode } from '../locales/en'
import earcut from 'earcut'
import type { Grid } from './frame'
import { partShell, type Part } from './parts'
import type { ShapeParams } from './types'

/** Thinnest printable deck or eave, and the smallest gap worth keeping open below it. */
const MIN_THICKNESS_MM = 0.6
const MIN_GAP_MM = 0.3

export interface Solid {
  /** Millimetres, centred on the origin, bottom at z = 0. */
  positions: Float32Array<ArrayBuffer>
  index: Uint32Array<ArrayBuffer>
  /** Index entries that take their colour from the image, the rest is walls and bottom. */
  topCount: number
}

export function resample(grid: Grid, h: Float32Array, nx: number, ny: number) {
  const heights = new Float32Array(nx * ny)
  for (let j = 0; j < ny; j++) {
    const y = (j / (ny - 1)) * (grid.ny - 1)
    const j0 = Math.min(grid.ny - 2, Math.floor(y))
    const fy = y - j0
    for (let i = 0; i < nx; i++) {
      const x = (i / (nx - 1)) * (grid.nx - 1)
      const i0 = Math.min(grid.nx - 2, Math.floor(x))
      const fx = x - i0
      const k = j0 * grid.nx + i0
      heights[j * nx + i] =
        (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fy) + (h[k + grid.nx] * (1 - fx) + h[k + grid.nx + 1] * fx) * fy
    }
  }
  const { frame } = grid
  const next: Grid = { frame, nx, ny, dx: frame.width / (nx - 1), dy: frame.height / (ny - 1) }
  return { grid: next, heights }
}

class Triples<T extends Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer>> {
  length = 0
  constructor(public data: T) {}
  push(a: number, b: number, c: number) {
    if (this.length + 3 > this.data.length) {
      const bigger = new (this.data.constructor as any)(Math.ceil(this.data.length * 1.5) + 1024)
      bigger.set(this.data)
      this.data = bigger
    }
    this.data[this.length++] = a
    this.data[this.length++] = b
    this.data[this.length++] = c
  }
  done() {
    return this.data.slice(0, this.length) as T
  }
}

/**
 * Watertight solid below a height grid, cut along the outline (dist = 0).
 * `scale` is millimetres per metre, `floor` the terrain height that sits on top of the base plate.
 */
export function buildSolid(
  grid: Grid, h: Float32Array, dist: Float32Array | null, parts: Part[], scale: number, floor: number, shape: ShapeParams,
): Solid {
  const { nx, ny, dx, dy, frame } = grid
  const pos = new Triples(new Float32Array(nx * ny * 3 + 4096))
  const tri = new Triples(new Uint32Array((nx - 1) * (ny - 1) * 6 + 4096))
  const ids = new Int32Array(nx * ny).fill(-1)
  const cuts = new Map<number, number>()
  /** Outline edges, interior on the left. */
  const next = new Map<number, number>()

  const addVertex = (x: number, y: number, z: number) => {
    pos.push(x, y, z)
    return pos.length / 3 - 1
  }
  const toZ = (height: number) => shape.baseMm + Math.max(0, height - floor) * scale * shape.exaggeration
  const addTop = (x: number, y: number, height: number) =>
    addVertex((x - frame.width / 2) * scale, (y - frame.height / 2) * scale, toZ(height))
  const node = (n: number) => {
    if (ids[n] < 0) ids[n] = addTop((n % nx) * dx, Math.floor(n / nx) * dy, h[n])
    return ids[n]
  }
  const cut = (a: number, b: number) => {
    if (a > b) [a, b] = [b, a]
    const key = a * 4 + (b - a === 1 ? 0 : b - a === nx ? 1 : b - a === nx + 1 ? 2 : 3)
    let id = cuts.get(key)
    if (id === undefined) {
      const t = Math.min(0.99, Math.max(0.01, dist![a] / (dist![a] - dist![b])))
      const ax = a % nx, ay = Math.floor(a / nx)
      const bx = b % nx, by = Math.floor(b / nx)
      id = addTop((ax + (bx - ax) * t) * dx, (ay + (by - ay) * t) * dy, h[a] + (h[b] - h[a]) * t)
      cuts.set(key, id)
    }
    return id
  }
  const triangle = (a: number, b: number, c: number) => {
    const inA = !dist || dist[a] > 0, inB = !dist || dist[b] > 0, inC = !dist || dist[c] > 0
    const n = +inA + +inB + +inC
    if (n === 3) return tri.push(node(a), node(b), node(c))
    if (n === 0) return
    // Rotate so that `a` is the odd one out.
    if (inB !== inA && inB !== inC) [a, b, c] = [b, c, a]
    else if (inC !== inA && inC !== inB) [a, b, c] = [c, a, b]
    const ab = cut(a, b)
    const ac = cut(a, c)
    if (n === 1) {
      tri.push(node(a), ab, ac)
      next.set(ab, ac)
    } else {
      tri.push(ab, node(b), node(c))
      tri.push(ab, node(c), ac)
      next.set(ac, ab)
    }
  }

  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx + 1, d = a + nx
      // Split along the flatter diagonal to keep ridges and roof edges sharp.
      if (Math.abs(h[a] - h[c]) <= Math.abs(h[b] - h[d])) {
        triangle(a, b, c)
        triangle(a, c, d)
      } else {
        triangle(a, b, d)
        triangle(b, c, d)
      }
    }
  if (!tri.length) throw new Error('tooSmall' satisfies ErrorCode)
  if (!dist) {
    const rim: number[] = []
    for (let i = 0; i < nx - 1; i++) rim.push(i)
    for (let j = 0; j < ny - 1; j++) rim.push(j * nx + nx - 1)
    for (let i = nx - 1; i > 0; i--) rim.push((ny - 1) * nx + i)
    for (let j = ny - 1; j > 0; j--) rim.push(j * nx)
    rim.forEach((n, k) => next.set(node(n), node(rim[(k + 1) % rim.length])))
  }

  parts.forEach((p, id) => {
    // Distinct offsets keep overlapping shells from sharing points, which slicers report as errors.
    const nudge = ((id % 32) + 1) * 5e-4
    const globalNode = (k: number) => (p.j0 + Math.floor(k / p.w)) * nx + p.i0 + (k % p.w)
    partShell(
      p,
      (k) => {
        const n = globalNode(k)
        const ground = toZ(h[n])
        const upper = toZ(p.top[k]) - nudge
        if ((dist && dist[n] <= 0) || upper < ground - MIN_THICKNESS_MM) return null
        let lower = Math.min(toZ(p.bottom[k]) - nudge, upper - MIN_THICKNESS_MM)
        if (lower < ground + MIN_GAP_MM) lower = Math.min(lower, ground - MIN_GAP_MM - nudge)
        return [upper, Math.max(lower, shape.baseMm * (0.2 + nudge))]
      },
      (k, z) => {
        const n = globalNode(k)
        return addVertex(((n % nx) * dx - frame.width / 2) * scale + nudge / 10, (Math.floor(n / nx) * dy - frame.height / 2) * scale, z)
      },
      (a, b, c) => tri.push(a, b, c),
    )
  })
  const topCount = tri.length

  const X = (v: number) => pos.data[v * 3]
  const Y = (v: number) => pos.data[v * 3 + 1]
  const tolerance = 0.03 * Math.min(dx, dy) * scale
  interface Loop { ids: number[]; xy: number[]; area: number }
  const loops: Loop[] = []
  while (next.size) {
    const loop: number[] = []
    let v = next.keys().next().value!
    while (next.has(v)) {
      loop.push(v)
      const following = next.get(v)!
      next.delete(v)
      v = following
    }
    const n = loop.length

    // Dense ring halfway down the base; below it the wall only keeps real corners.
    const mid = loop.map((t) => addVertex(X(t), Y(t), shape.baseMm / 2))
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n
      tri.push(loop[m], loop[k], mid[k])
      tri.push(loop[m], mid[k], mid[m])
    }
    const straight = (a: number, b: number) => {
      const ax = X(loop[a]), ay = Y(loop[a])
      const ex = X(loop[b % n]) - ax, ey = Y(loop[b % n]) - ay
      const len = Math.hypot(ex, ey)
      if (!len) return false
      for (let k = a + 1; k < b; k++) {
        const px = X(loop[k]) - ax, py = Y(loop[k]) - ay
        const along = (px * ex + py * ey) / len
        if (Math.abs(px * ey - py * ex) / len > tolerance || along < 0 || along > len) return false
      }
      return true
    }
    let keep = [0]
    while (keep[keep.length - 1] < n) {
      const a = keep[keep.length - 1]
      let end = a + 1
      let stride = 1
      while (end + stride <= n && straight(a, end + stride)) {
        end += stride
        stride *= 2
      }
      for (; stride >= 1; stride = Math.floor(stride / 2))
        if (end + stride <= n && straight(a, end + stride)) end += stride
      keep.push(end)
    }
    keep.pop()
    if (keep.length < 3) keep = loop.map((_, k) => k)
    const bottom = keep.map((k) => addVertex(X(loop[k]), Y(loop[k]), 0))
    keep.forEach((from, s) => {
      const to = keep[s + 1] ?? n
      for (let k = from; k < to; k++) tri.push(mid[(k + 1) % n], mid[k], bottom[s])
      tri.push(mid[to % n], bottom[s], bottom[(s + 1) % bottom.length])
    })
    const xy = bottom.flatMap((b) => [X(b), Y(b)])
    let area = 0
    for (let k = 0, p = bottom.length - 1; k < bottom.length; p = k++)
      area += xy[p * 2] * xy[k * 2 + 1] - xy[k * 2] * xy[p * 2 + 1]
    loops.push({ ids: bottom, xy, area })
  }

  const contains = (xy: number[], x: number, y: number) => {
    let odd = false
    for (let k = 0, p = xy.length - 2; k < xy.length; p = k, k += 2)
      if (xy[k + 1] > y !== xy[p + 1] > y && x < xy[k] + ((y - xy[k + 1]) / (xy[p + 1] - xy[k + 1])) * (xy[p] - xy[k]))
        odd = !odd
    return odd
  }
  const outer = loops.filter((l) => l.area > 0).sort((a, b) => a.area - b.area)
  const holes = new Map(outer.map((o) => [o, [] as Loop[]]))
  for (const l of loops)
    if (l.area <= 0) holes.get(outer.find((o) => contains(o.xy, l.xy[0], l.xy[1])) ?? outer[0])?.push(l)
  for (const [o, inner] of holes) {
    const parts = [o, ...inner]
    const verts = parts.flatMap((p) => p.ids)
    const xy = parts.flatMap((p) => p.xy)
    const starts: number[] = []
    let offset = o.ids.length
    for (const p of inner) {
      starts.push(offset)
      offset += p.ids.length
    }
    // earcut drops exactly collinear points, which would open the mesh; nudging them avoids that.
    const expected = (verts.length + 2 * starts.length - 2) * 3
    let t = earcut(xy, starts)
    for (let attempt = 1; attempt < 8 && t.length !== expected; attempt++)
      t = earcut(xy.map((v, i) => v + ((((i + 1) * 7919 * attempt) % 1000) / 1000 - 0.5) * 2e-5 * attempt), starts)
    // earcut's output winding is consistent, so one summed area tells its direction.
    let sum = 0
    for (let k = 0; k < t.length; k += 3) {
      const a = t[k] * 2, b = t[k + 1] * 2, c = t[k + 2] * 2
      sum += (xy[b] - xy[a]) * (xy[c + 1] - xy[a + 1]) - (xy[b + 1] - xy[a + 1]) * (xy[c] - xy[a])
    }
    for (let k = 0; k < t.length; k += 3)
      if (sum > 0) tri.push(verts[t[k]], verts[t[k + 2]], verts[t[k + 1]])
      else tri.push(verts[t[k]], verts[t[k + 1]], verts[t[k + 2]])
  }
  return { positions: pos.done(), index: tri.done(), topCount }
}
