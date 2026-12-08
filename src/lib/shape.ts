import type { Area, XY } from './types'

/** Angle is counter-clockwise in radians. */
export type Shape =
  | { kind: 'rect'; cx: number; cy: number; w: number; h: number; angle: number }
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'polygon'; ring: XY[]; freehand?: boolean }

export type Tool = 'rect' | 'circle' | 'polygon' | 'freehand'

export function shapeRing(s: Shape): XY[] {
  if (s.kind === 'polygon') return s.ring
  if (s.kind === 'circle')
    return Array.from({ length: 240 }, (_, i): XY => {
      const a = (i / 240) * 2 * Math.PI
      return [s.cx + s.r * Math.cos(a), s.cy + s.r * Math.sin(a)]
    })
  const cos = Math.cos(s.angle)
  const sin = Math.sin(s.angle)
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]): XY => {
    const x = (u * s.w) / 2
    const y = (v * s.h) / 2
    return [s.cx + x * cos - y * sin, s.cy + x * sin + y * cos]
  })
}

export const shapeArea = (s: Shape): Area => ({
  ring: shapeRing(s).map(([x, y]): XY => [x, y]),
  isRect: s.kind === 'rect',
})

export function ringSquareMetres(ring: XY[]) {
  // Relative to the first point, otherwise the large coordinates cost precision.
  const [ox, oy] = ring[0]
  let sum = 0
  ring.forEach(([x, y], i) => {
    const [px, py] = ring[(i || ring.length) - 1]
    sum += (px - ox) * (y - oy) - (x - ox) * (py - oy)
  })
  return Math.abs(sum) / 2
}

export function shapeCenter(s: Shape): XY {
  if (s.kind !== 'polygon') return [s.cx, s.cy]
  const xs = s.ring.map((p) => p[0])
  const ys = s.ring.map((p) => p[1])
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
}

/** Drops points that deviate less than `tolerance` metres from the line (Douglas-Peucker). */
export function simplifyLine(line: XY[], tolerance: number): XY[] {
  if (line.length < 3) return line
  const [a, b] = [line[0], line[line.length - 1]]
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  let far = 0
  let max = -1
  for (let i = 1; i < line.length - 1; i++) {
    const t = Math.min(1, Math.max(0, ((line[i][0] - a[0]) * dx + (line[i][1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
    const d = Math.hypot(line[i][0] - a[0] - t * dx, line[i][1] - a[1] - t * dy)
    if (d > max) {
      max = d
      far = i
    }
  }
  if (max <= tolerance) return [a, b]
  return [...simplifyLine(line.slice(0, far + 1), tolerance).slice(0, -1), ...simplifyLine(line.slice(far), tolerance)]
}
