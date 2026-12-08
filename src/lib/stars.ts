import type { Map as MapLibre } from 'maplibre-gl'

const COUNT = 24_000
const TINTS = ['#ffffff', '#cfe0ff', '#fff1d6', '#ffd9bd']

interface Star { x: number; y: number; z: number; size: number; alpha: number; tint: string }

/** Covers the whole sphere, as space is also visible past the edges of the map. */
function createStars(): Star[] {
  // Fixed seed, so that the sky is always the same.
  let seed = 7
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const tilt = 1.1
  return Array.from({ length: COUNT }, (_, i) => {
    const milkyWay = i % 5 < 2
    const turn = random() * 2 * Math.PI
    const up = milkyWay ? (random() + random() + random() - 1.5) * 0.25 : random() * 2 - 1
    const side = Math.sqrt(1 - up * up)
    const y = side * Math.sin(turn)
    const light = random() ** (milkyWay ? 8 : 5)
    return {
      x: side * Math.cos(turn),
      y: y * Math.cos(tilt) - up * Math.sin(tilt),
      z: y * Math.sin(tilt) + up * Math.cos(tilt),
      size: 1 + 1.6 * light,
      alpha: (milkyWay ? 0.3 : 0.35) + 0.7 * light,
      tint: TINTS[Math.floor(random() * TINTS.length)],
    }
  })
}

let stars: Star[] | undefined

/** Draws the sky as seen by the map's camera. */
export function drawStars(canvas: HTMLCanvasElement, map: MapLibre) {
  const w = canvas.clientWidth, h = canvas.clientHeight
  const ratio = window.devicePixelRatio
  const pw = Math.round(w * ratio), ph = Math.round(h * ratio)
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw
    canvas.height = ph
  }
  const c = canvas.getContext('2d')!
  c.setTransform(ratio, 0, 0, ratio, 0, 0)
  c.globalAlpha = 1
  c.fillStyle = '#060a18'
  c.fillRect(0, 0, w, h)

  const rad = Math.PI / 180
  const sb = Math.sin(map.getBearing() * rad), cb = Math.cos(map.getBearing() * rad)
  const se = -Math.cos(map.getPitch() * rad), ce = Math.sin(map.getPitch() * rad)
  const focal = h / 2 / Math.tan((map.getVerticalFieldOfView() * rad) / 2)
  for (const s of (stars ??= createStars())) {
    const ahead = s.x * sb + s.y * cb
    const depth = ahead * ce + s.z * se
    if (depth < 0.1) continue
    const px = w / 2 + (focal * (s.x * cb - s.y * sb)) / depth
    const py = h / 2 - (focal * (s.z * ce - ahead * se)) / depth
    if (px < 0 || py < 0 || px > w || py > h) continue
    c.globalAlpha = s.alpha
    c.fillStyle = s.tint
    c.beginPath()
    c.arc(px, py, s.size / 2, 0, 7)
    c.fill()
  }
}
