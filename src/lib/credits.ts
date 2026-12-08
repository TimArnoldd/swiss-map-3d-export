import { REGIO_CREDIT } from './regio'

/** The map view shows SPOT 5 satellite images outside Switzerland. Wording as on map.geo.admin.ch. */
export const PHOTO_CREDIT = 'CNES, Spot Image, swisstopo, NPOC'

/** According to swisstopo, its base map uses this data outside Switzerland. */
export const BASE_MAP_CREDIT =
  '<a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'

export const modelCredit = (regio: boolean) => (regio ? REGIO_CREDIT : '© swisstopo')
