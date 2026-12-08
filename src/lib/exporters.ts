import { strToU8, Zip, ZipDeflate } from 'fflate'
import { fromHex, type Styled } from './color'
import type { Solid } from './mesh'

type Bytes = Uint8Array<ArrayBuffer>

export function toStl({ positions: p, index }: Solid): Blob {
  const count = index.length / 3
  const head = new ArrayBuffer(84)
  new DataView(head).setUint32(80, count, true)
  // Written in pieces because very large models exceed the size of a single buffer.
  const parts = [new Blob([head])]
  const CHUNK = 1_000_000
  for (let first = 0; first < count; first += CHUNK) {
    const last = Math.min(count, first + CHUNK)
    const buf = new ArrayBuffer((last - first) * 50)
    const view = new DataView(buf)
    for (let t = first, o = 0; t < last; t++, o += 50) {
      const a = index[t * 3] * 3, b = index[t * 3 + 1] * 3, c = index[t * 3 + 2] * 3
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
      const len = Math.hypot(n[0], n[1], n[2]) || 1
      for (let k = 0; k < 3; k++) {
        view.setFloat32(o + k * 4, n[k] / len, true)
        view.setFloat32(o + 12 + k * 4, p[a + k], true)
        view.setFloat32(o + 24 + k * 4, p[b + k], true)
        view.setFloat32(o + 36 + k * 4, p[c + k], true)
      }
    }
    parts.push(new Blob([buf]))
  }
  return new Blob(parts, { type: 'model/stl' })
}

/** Palette index per triangle. Walls and bottom get `base`. */
export function triangleLabels({ positions: p, index, topCount }: Solid, style: Styled, widthMm: number, depthMm: number, base: number) {
  const { w, h, labels } = style
  const out = new Uint8Array(index.length / 3).fill(base)
  for (let t = 0; t < topCount; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3
    const x = Math.floor(((p[a] + p[b] + p[c]) / 3 / widthMm + 0.5) * w)
    const y = Math.floor((0.5 - (p[a + 1] + p[b + 1] + p[c + 1]) / 3 / depthMm) * h)
    out[t / 3] = labels![Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]
  }
  return out
}

/** Whole-triangle paint code (1-based filament) shared by PrusaSlicer, Bambu Studio and OrcaSlicer. */
const paintCode = (filament: number) =>
  filament < 3 ? `${filament * 4}` : `${(filament - 3).toString(16).toUpperCase()}C`

export async function to3mf({ positions: p, index }: Solid, colors: string[], labels: Uint8Array): Promise<Blob> {
  const parts: Bytes[] = []
  let failure: Error | null = null
  const zip = new Zip((err, chunk) => {
    if (err) failure = err
    else parts.push(chunk as Bytes)
  })
  const add = (name: string) => {
    const file = new ZipDeflate(name, { level: 4 })
    zip.add(file)
    return file
  }
  add('[Content_Types].xml').push(strToU8(
    '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'), true)
  add('_rels/.rels').push(strToU8(
    '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'), true)

  const model = add('3D/3dmodel.model')
  let text = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06">
<metadata name="slic3rpe:Version3mf">1</metadata>
<metadata name="slic3rpe:MmPaintingVersion">1</metadata>
<resources>
<basematerials id="1">${colors.map((c, i) => `<base name="Color ${i + 1}" displaycolor="${c.toUpperCase()}"/>`).join('')}</basematerials>
<object id="2" type="model" name="Swiss 3D map" pid="1" pindex="0"><mesh><vertices>
`
  const flush = (last = false) => {
    model.push(strToU8(text), last)
    text = ''
  }
  for (let i = 0; i < p.length; i += 3) {
    text += `<vertex x="${p[i].toFixed(3)}" y="${p[i + 1].toFixed(3)}" z="${p[i + 2].toFixed(3)}"/>\n`
    if (text.length > 1 << 20) flush()
  }
  text += '</vertices><triangles>\n'
  const paint = colors.map((_, i) => {
    const code = paintCode(i + 1)
    return i ? ` pid="1" p1="${i}" paint_color="${code}" slic3rpe:mmu_segmentation="${code}"` : ''
  })
  for (let t = 0; t < index.length; t += 3) {
    text += `<triangle v1="${index[t]}" v2="${index[t + 1]}" v3="${index[t + 2]}"${paint[labels[t / 3]]}/>\n`
    if (text.length > 1 << 20) flush()
  }
  text += '</triangles></mesh></object>\n</resources>\n<build><item objectid="2" transform="1 0 0 0 1 0 0 0 1 128 128 0"/></build>\n</model>'
  flush(true)
  zip.end()
  if (failure) throw failure
  return new Blob(parts, { type: 'model/3mf' })
}

export async function toGlb(solid: Solid, uvs: Float32Array, texture: Blob | null, baseColor: string): Promise<Blob> {
  const { positions: p, index, topCount } = solid
  const pos = new Float32Array(p.length)
  const min = [Infinity, Infinity, Infinity]
  const max = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < p.length; i += 3) {
    pos[i] = p[i] / 1000
    pos[i + 1] = p[i + 2] / 1000
    pos[i + 2] = -p[i + 1] / 1000
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i + k])
      max[k] = Math.max(max[k], pos[i + k])
    }
  }
  const chunks: Bytes[] = []
  const bufferViews: object[] = []
  let size = 0
  const addView = (data: ArrayBufferView, target?: number) => {
    const bytes = new Uint8Array(data.buffer as ArrayBuffer, data.byteOffset, data.byteLength)
    const padding = -bytes.length & 3
    bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.length, target })
    chunks.push(bytes, new Uint8Array(padding))
    size += bytes.length + padding
  }
  addView(pos, 34962)
  addView(uvs, 34962)
  addView(index, 34963)
  if (texture) addView(new Uint8Array(await texture.arrayBuffer()))

  const base = fromHex(baseColor).map((c) => (c / 255) ** 2.2)
  const plain = { pbrMetallicRoughness: { baseColorFactor: [...base, 1], metallicFactor: 0, roughnessFactor: 1 } }
  const textured = { pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 } }
  const json = {
    asset: { version: '2.0', generator: 'Swiss 3D Map Export', copyright: '© swisstopo' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'Swiss 3D map' }],
    meshes: [{
      primitives: [
        { attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 },
        { attributes: { POSITION: 0 }, indices: 3, material: 1 },
      ],
    }],
    materials: [texture ? textured : plain, plain],
    ...(texture && {
      textures: [{ source: 0, sampler: 0 }],
      samplers: [{ wrapS: 33071, wrapT: 33071 }],
      images: [{ bufferView: 3, mimeType: texture.type }],
    }),
    accessors: [
      { bufferView: 0, componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max },
      { bufferView: 1, componentType: 5126, count: uvs.length / 2, type: 'VEC2' },
      { bufferView: 2, componentType: 5125, count: topCount, type: 'SCALAR' },
      { bufferView: 2, byteOffset: topCount * 4, componentType: 5125, count: index.length - topCount, type: 'SCALAR' },
    ],
    bufferViews,
    buffers: [{ byteLength: size }],
  }
  const encoded = strToU8(JSON.stringify(json))
  const meta = new Uint8Array(encoded.length + (-encoded.length & 3)).fill(32)
  meta.set(encoded)
  const head = new Uint32Array([0x46546c67, 2, 28 + meta.length + size, meta.length, 0x4e4f534a])
  return new Blob([head, meta, new Uint32Array([size, 0x004e4942]), ...chunks], { type: 'model/gltf-binary' })
}
