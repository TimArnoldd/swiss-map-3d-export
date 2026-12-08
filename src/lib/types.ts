/** LV95 easting/northing in metres. */
export type XY = [number, number]

export interface Area {
  ring: XY[]
  /** Corners ordered lower-left, lower-right, upper-right, upper-left in the rectangle's own orientation. */
  isRect: boolean
}

export type Imagery = 'photo' | 'map'
export type ColorMode = 'reduced' | 'full' | 'none'

export interface DataParams {
  area: Area
  cell: number
  pixel: number
  buildings: boolean
  bridges: boolean
  vegetation: boolean
  /** Keep the space below free instead of filling it. */
  openBridges: boolean
  overhangs: boolean
  cableCars: boolean
  imagery: Imagery | null
}

export interface StyleParams {
  mode: ColorMode
  count: number
  /** 0 = colours by area as in the photo, 1 = as different from each other as possible. */
  contrast: number
  brightness: number
  saturation: number
  /** Radius in colour pixels of the clean-up filter. */
  smooth: number
  /** Output colours chosen by the user, null = use the detected ones. */
  custom: string[] | null
  /** Assign every pixel to the nearest custom colour instead of keeping detected regions. */
  rematch: boolean
  /** Palette index used for walls and bottom. */
  base: number
}

export interface ShapeParams {
  sizeMm: number
  exaggeration: number
  baseMm: number
}

export interface PaletteEntry {
  color: string
  share: number
}

export interface PreviewMesh {
  positions: Float32Array
  uvs: Float32Array
  index: Uint32Array
  /** Index entries belonging to the top surface, the rest is walls and bottom. */
  topCount: number
}

export interface ModelInfo {
  widthMm: number
  depthMm: number
  heightMm: number
  triangles: number
  minHeight: number
  maxHeight: number
  /** Contains swissALTIRegio terrain, which needs a longer credit. */
  regio: boolean
}

export type ExportFormat = '3mf' | 'stl' | 'glb'
