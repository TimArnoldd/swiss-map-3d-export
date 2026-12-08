import proj4 from 'proj4'

proj4.defs(
  'EPSG:2056',
  '+proj=somerc +lat_0=46.95240555555556 +lon_0=7.439583333333333 +k_0=1 +x_0=2600000 +y_0=1200000 +ellps=bessel +towgs84=674.374,15.056,405.346,0,0,0,0 +units=m +no_defs',
)
const lv95 = proj4('EPSG:4326', 'EPSG:2056')

export const toLv95 = (lon: number, lat: number) => lv95.forward([lon, lat]) as [number, number]
export const toWgs84 = (e: number, n: number) => lv95.inverse([e, n]) as [number, number]

export function bboxToWgs84([x0, y0, x1, y1]: [number, number, number, number]): [number, number, number, number] {
  const c = [toWgs84(x0, y0), toWgs84(x1, y0), toWgs84(x1, y1), toWgs84(x0, y1)]
  const lon = c.map((p) => p[0])
  const lat = c.map((p) => p[1])
  return [Math.min(...lon), Math.min(...lat), Math.max(...lon), Math.max(...lat)]
}

const A = 6378137
const E2 = 0.0066943799901413165
const B = A * Math.sqrt(1 - E2)
const EP2 = E2 / (1 - E2)

/** Returns easting, northing and ellipsoidal height. */
export function ecefToLv95(x: number, y: number, z: number): [number, number, number] {
  const p = Math.hypot(x, y)
  const t = Math.atan2(z * A, p * B)
  const lat = Math.atan2(z + EP2 * B * Math.sin(t) ** 3, p - E2 * A * Math.cos(t) ** 3)
  const h = p * Math.cos(lat) + z * Math.sin(lat) - A * Math.sqrt(1 - E2 * Math.sin(lat) ** 2)
  const [e, n] = toLv95((Math.atan2(y, x) * 180) / Math.PI, (lat * 180) / Math.PI)
  return [e, n, h]
}
