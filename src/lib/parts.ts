import type { Grid } from './frame'

/** Free-hanging piece on a window of the height grid, NaN where it doesn't exist. Heights in metres. */
export interface Part {
  kind: 'bridge' | 'roof' | 'cable'
  i0: number
  j0: number
  w: number
  h: number
  top: Float32Array
  bottom: Float32Array
}

/** Closes the space below a part by raising the ground to its top. */
export function fillPart(p: Part, nx: number, heights: Float32Array) {
  for (let k = 0; k < p.top.length; k++) {
    const n = (p.j0 + Math.floor(k / p.w)) * nx + p.i0 + (k % p.w)
    if (p.top[k] > heights[n] || heights[n] !== heights[n]) heights[n] = p.top[k]
  }
}

/** Parts that rest on the ground, directly or through other parts. The rest would float in mid-air. */
export function supportedParts(parts: Part[], nx: number, heights: Float32Array, dist: Float32Array | null): Set<Part> {
  const at = new Map<number, number[]>()
  const links = parts.map(() => new Set<number>())
  const supported = new Set<number>()
  parts.forEach((p, id) => {
    for (let k = 0; k < p.top.length; k++) {
      if (p.top[k] !== p.top[k]) continue
      const n = (p.j0 + Math.floor(k / p.w)) * nx + p.i0 + (k % p.w)
      if (dist && dist[n] <= 0) continue
      if (p.bottom[k] <= heights[n] && p.top[k] >= heights[n] - 0.5) supported.add(id)
      const others = at.get(n)
      if (!others) {
        at.set(n, [id])
        continue
      }
      for (const o of others) {
        const q = parts[o]
        const m = (Math.floor(n / nx) - q.j0) * q.w + (n % nx) - q.i0
        if (q.bottom[m] <= p.top[k] && p.bottom[k] <= q.top[m]) {
          links[id].add(o)
          links[o].add(id)
        }
      }
      others.push(id)
    }
  })
  for (const id of supported) for (const o of links[id]) supported.add(o)
  return new Set([...supported].map((id) => parts[id]))
}

export function resamplePart(p: Part, from: Grid, to: Grid): Part {
  const fx = (from.nx - 1) / (to.nx - 1)
  const fy = (from.ny - 1) / (to.ny - 1)
  const i0 = Math.ceil(p.i0 / fx - 1e-9)
  const j0 = Math.ceil(p.j0 / fy - 1e-9)
  const w = Math.max(0, Math.floor((p.i0 + p.w - 1) / fx + 1e-9) - i0 + 1)
  const h = Math.max(0, Math.floor((p.j0 + p.h - 1) / fy + 1e-9) - j0 + 1)
  const top = new Float32Array(w * h)
  const bottom = new Float32Array(w * h)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = Math.min(p.w - 1, Math.max(0, (i + i0) * fx - p.i0))
      const y = Math.min(p.h - 1, Math.max(0, (j + j0) * fy - p.j0))
      const x0 = Math.floor(x), y0 = Math.floor(y)
      const x1 = Math.min(p.w - 1, x0 + 1), y1 = Math.min(p.h - 1, y0 + 1)
      const u = x - x0, v = y - y0
      const read = (a: Float32Array) => {
        const value = (a[y0 * p.w + x0] * (1 - u) + a[y0 * p.w + x1] * u) * (1 - v) + (a[y1 * p.w + x0] * (1 - u) + a[y1 * p.w + x1] * u) * v
        return value === value ? value : a[Math.round(y) * p.w + Math.round(x)]
      }
      top[j * w + i] = read(p.top)
      bottom[j * w + i] = read(p.bottom)
    }
  return { kind: p.kind, i0, j0, w, h, top, bottom }
}

/**
 * Closed shell of a part. `z` returns the printed top and bottom of a window node, or null to leave it out.
 * Calls `triangle` with vertex ids obtained from `vertex`.
 */
export function partShell(
  p: Part,
  z: (k: number) => [number, number] | null,
  vertex: (k: number, z: number) => number,
  triangle: (a: number, b: number, c: number) => void,
) {
  const { w, h, top } = p
  const heights = Array.from({ length: w * h }, (_, k) => (top[k] === top[k] ? z(k) : null))
  let faces: number[] = []
  const edges = new Map<number, [number, number]>()
  const size = w * h
  const face = (a: number, b: number, c: number) => {
    faces.push(a, b, c)
    for (const [s, e] of [[a, b], [b, c], [c, a]]) if (!edges.delete(e * size + s)) edges.set(s * size + e, [s, e])
  }
  for (;;) {
    faces = []
    edges.clear()
    for (let j = 0; j < h - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const a = j * w + i, b = a + 1, c = a + w + 1, d = a + w
        const A = heights[a], B = heights[b], C = heights[c], D = heights[d]
        if (A && B && C && D) {
          if (Math.abs(A[0] - C[0]) <= Math.abs(B[0] - D[0])) {
            face(a, b, c)
            face(a, c, d)
          } else {
            face(a, b, d)
            face(b, c, d)
          }
        } else if (A && B && C) face(a, b, c)
        else if (A && C && D) face(a, c, d)
        else if (A && B && D) face(a, b, d)
        else if (B && C && D) face(b, c, d)
      }
    // Where two pieces touch in a single node the shell would not be manifold, so drop that node.
    const seen = new Set<number>()
    let pinched = false
    for (const [s] of edges.values()) {
      if (seen.has(s)) {
        heights[s] = null
        pinched = true
      }
      seen.add(s)
    }
    if (!pinched) break
  }
  const upper = new Map<number, number>()
  const lower = new Map<number, number>()
  const id = (k: number, side: 0 | 1) => {
    const map = side ? lower : upper
    let v = map.get(k)
    if (v === undefined) map.set(k, (v = vertex(k, heights[k]![side])))
    return v
  }
  for (let f = 0; f < faces.length; f += 3) {
    const [a, b, c] = [faces[f], faces[f + 1], faces[f + 2]]
    triangle(id(a, 0), id(b, 0), id(c, 0))
    triangle(id(a, 1), id(c, 1), id(b, 1))
  }
  for (const [s, e] of edges.values()) {
    triangle(id(e, 0), id(s, 0), id(s, 1))
    triangle(id(e, 0), id(s, 1), id(e, 1))
  }
}
