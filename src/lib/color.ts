import type { ColorRaster } from './imagery'
import type { PaletteEntry, StyleParams } from './types'

type RGB = [number, number, number]
type Lab = [number, number, number]

const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})

function oklab(r: number, g: number, b: number): Lab {
  const R = linear[r], G = linear[g], B = linear[b]
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab([L, a, b]: Lab): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const encode = (c: number) => {
    const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055
    return Math.round(255 * Math.min(1, Math.max(0, v)))
  }
  return [
    encode(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    encode(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    encode(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

const toHex = (c: RGB) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('')
export const fromHex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB

function adjust(r: number, g: number, b: number, brightness: number, saturation: number): RGB {
  const y = 0.299 * r + 0.587 * g + 0.114 * b
  const f = (c: number) => Math.round(Math.min(255, Math.max(0, (y + (c - y) * saturation) * brightness)))
  return [f(r), f(g), f(b)]
}

/** Hue counts more than lightness, otherwise sun and shade would use up the palette. */
const HUE_WEIGHT = 8
const dist2 = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + HUE_WEIGHT * ((a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2)

function nearest(c: Lab, list: Lab[]) {
  let best = 0
  let bestDist = Infinity
  for (let i = 0; i < list.length; i++) {
    const d = dist2(c, list[i])
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  }
  return best
}

interface Swatch {
  color: Lab
  weight: number
}

function kmeans(points: Swatch[], centers: Lab[], rounds: number) {
  for (let round = 0; round < rounds; round++) {
    const sums = centers.map(() => [0, 0, 0, 0])
    for (const { color, weight } of points) {
      const s = sums[nearest(color, centers)]
      for (let i = 0; i < 3; i++) s[i] += color[i] * weight
      s[3] += weight
    }
    sums.forEach((s, i) => {
      if (s[3]) centers[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]
    })
  }
  return centers
}

/** Adds the colour that is worst represented so far, ignoring those closer than `gap`. */
function addFarthest(points: Swatch[], centers: Lab[], gap = 0) {
  let best = -1
  let bestScore = 0
  points.forEach(({ color, weight }, i) => {
    const d = centers.length ? dist2(color, centers[nearest(color, centers)]) : 1
    if (d > gap * gap && d * weight > bestScore) {
      bestScore = d * weight
      best = i
    }
  })
  if (best >= 0) centers.push(points[best].color)
  return best >= 0
}

/** Picks k colours. High contrast favours rare but different colours over many shades of a common one. */
function choosePalette(samples: Lab[], k: number, contrast: number): Lab[] {
  const points = samples.map((color) => ({ color, weight: 1 }))
  const fine: Lab[] = []
  while (fine.length < 64 && addFarthest(points, fine));
  kmeans(points, fine, 6)
  const counts = fine.map(() => 0)
  for (const s of samples) counts[nearest(s, fine)]++
  const swatches = fine
    .map((color, i) => ({ color, weight: counts[i] / samples.length }))
    .filter((s) => s.weight > 0.002)
    .map((s) => ({ color: s.color, weight: s.weight ** (1 - 0.6 * contrast) }))

  const centers: Lab[] = []
  while (centers.length < k && addFarthest(swatches, centers));
  kmeans(swatches, centers, 15)

  const gap = 0.2 * contrast
  for (let guard = 0; guard < 3 * k; guard++) {
    let pair: [number, number] | null = null
    let closest = gap * gap
    for (let i = 0; i < centers.length; i++)
      for (let j = i + 1; j < centers.length; j++) {
        const d = dist2(centers[i], centers[j])
        if (d < closest) {
          closest = d
          pair = [i, j]
        }
      }
    if (!pair) break
    const [i, j] = pair
    const removed = centers[j]
    const merged = centers[i].map((v, c) => (v + removed[c]) / 2) as Lab
    const rest = centers.map((c, n) => (n === i ? merged : c)).filter((_, n) => n !== j)
    if (!addFarthest(swatches, rest, gap)) break
    centers.splice(0, centers.length, ...rest)
  }
  return centers
}

/** Averaging dulls colours; this brings them back for output only. */
function vivid([L, a, b]: Lab, contrast: number): Lab {
  const chroma = 1 + 0.7 * contrast
  return [0.55 + (L - 0.55) * (1 + 0.3 * contrast), a * chroma, b * chroma]
}

/** Replaces each label by the most frequent one in a (2r+1)² window. */
function majority(labels: Uint8Array, w: number, h: number, k: number, r: number) {
  const out = new Uint8Array(labels.length)
  const best = new Uint16Array(labels.length)
  const rows = new Uint8Array(labels.length)
  const col = new Uint16Array(w)
  for (let l = 0; l < k; l++) {
    for (let y = 0; y < h; y++) {
      const o = y * w
      let s = 0
      for (let x = 0; x < Math.min(r, w); x++) s += +(labels[o + x] === l)
      for (let x = 0; x < w; x++) {
        if (x + r < w) s += +(labels[o + x + r] === l)
        if (x - r - 1 >= 0) s -= +(labels[o + x - r - 1] === l)
        rows[o + x] = s
      }
    }
    col.fill(0)
    for (let y = 0; y < Math.min(r, h); y++) for (let x = 0; x < w; x++) col[x] += rows[y * w + x]
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (y + r < h) col[x] += rows[i + r * w]
        if (y - r - 1 >= 0) col[x] -= rows[i - (r + 1) * w]
        if (col[x] > best[i]) {
          best[i] = col[x]
          out[i] = l
        }
      }
  }
  return out
}

export interface Styled {
  w: number
  h: number
  rgba: Uint8ClampedArray<ArrayBuffer>
  labels: Uint8Array | null
  palette: PaletteEntry[]
}

export function applyStyle(img: ColorRaster, p: StyleParams, inside: (x: number, y: number) => boolean): Styled {
  const { w, h, rgba: src } = img
  const rgba = new Uint8ClampedArray(src.length)
  if (p.mode === 'full') {
    if (p.brightness === 1 && p.saturation === 1) rgba.set(src)
    else
      for (let i = 0; i < src.length; i += 4) {
        const c = adjust(src[i], src[i + 1], src[i + 2], p.brightness, p.saturation)
        rgba[i] = c[0]
        rgba[i + 1] = c[1]
        rgba[i + 2] = c[2]
        rgba[i + 3] = 255
      }
    return { w, h, rgba, labels: null, palette: [] }
  }

  const samples: Lab[] = []
  const step = Math.max(1, Math.sqrt((w * h) / 60000))
  for (let y = step / 2; y < h; y += step)
    for (let x = step / 2; x < w; x += step) {
      const px = Math.floor(x), py = Math.floor(y)
      if (!inside(px, py)) continue
      const i = (py * w + px) * 4
      samples.push(oklab(...adjust(src[i], src[i + 1], src[i + 2], p.brightness, p.saturation)))
    }
  if (!samples.length) samples.push([0.5, 0, 0])
  const found = choosePalette(samples, p.count, p.contrast)
  const hits = found.map(() => 0)
  for (const s of samples) hits[nearest(s, found)]++
  const centers = found.map((c, i) => ({ c, n: hits[i] })).sort((a, b) => b.n - a.n).map((e) => e.c)
  const detected = centers.map((c) => toHex(fromOklab(vivid(c, p.contrast))))
  const colors = detected.map((c, i) => p.custom?.[i] ?? c)
  const targets = centers.map((c, i) => (p.rematch && colors[i] !== detected[i] ? oklab(...fromHex(colors[i])) : c))

  const lut = new Uint8Array(1 << 18)
  const expand = (v: number) => (v << 2) | (v >> 4)
  for (let i = 0; i < lut.length; i++)
    lut[i] = nearest(
      oklab(...adjust(expand(i >> 12), expand((i >> 6) & 63), expand(i & 63), p.brightness, p.saturation)),
      targets,
    )
  let labels = new Uint8Array(w * h)
  for (let i = 0, o = 0; i < labels.length; i++, o += 4)
    labels[i] = lut[((src[o] >> 2) << 12) | ((src[o + 1] >> 2) << 6) | (src[o + 2] >> 2)]
  if (p.smooth > 0) labels = majority(labels, w, h, centers.length, p.smooth)

  const rgb = colors.map(fromHex)
  const share = colors.map(() => 0)
  let total = 0
  for (let i = 0, o = 0; i < labels.length; i++, o += 4) {
    const c = rgb[labels[i]]
    rgba[o] = c[0]
    rgba[o + 1] = c[1]
    rgba[o + 2] = c[2]
    rgba[o + 3] = 255
    if (i % 7 === 0 && inside(i % w, (i / w) | 0)) {
      share[labels[i]]++
      total++
    }
  }
  return { w, h, rgba, labels, palette: colors.map((color, i) => ({ color, share: share[i] / (total || 1) })) }
}
