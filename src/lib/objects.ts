import { Matrix4, Vector3, type Mesh } from 'three'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import dracoJs from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url'
import dracoWasm from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url'
import { frameBounds, toLocal, type Grid } from './frame'
import { bboxToWgs84, ecefToLv95 } from './geodesy'
import { fetchOk, pool, type Progress } from './net'
import type { Part } from './parts'

const LAYERS = {
  buildings: { id: 'ch.swisstopo.swissbuildings3d.3d', label: 'Buildings' },
  bridges: { id: 'ch.swisstopo.swisstlm3d.3d', label: 'Bridges' },
}

type Box = [number, number, number, number]
interface Tile {
  url: string
  transform: Matrix4
}

let loader: GLTFLoader | undefined
function gltf() {
  if (!loader) {
    const abs = (u: string) => new URL(u, import.meta.url).href
    const draco = new DRACOLoader()
    draco.setDecoderPath({ js: abs(dracoJs), wasm: abs(dracoWasm) } as any)
    loader = new GLTFLoader().setDRACOLoader(draco)
  }
  return loader
}

async function findTiles(url: string, bbox: Box, signal: AbortSignal): Promise<Tile[]> {
  const found: Tile[] = []
  const rad = bbox.map((v) => (v * Math.PI) / 180)
  const visitSet = async (href: string, parent: Matrix4): Promise<void> => {
    const res = await fetchOk(href, signal)
    if (!res.ok) throw new Error(`swisstopo 3D tiles answered ${res.status}`)
    await visit((await res.json()).root, href, parent)
  }
  const visit = async (tile: any, href: string, parent: Matrix4): Promise<void> => {
    const r = tile.boundingVolume?.region
    if (r && (r[0] > rad[2] || r[2] < rad[0] || r[1] > rad[3] || r[3] < rad[1])) return
    const transform = tile.transform ? parent.clone().multiply(new Matrix4().fromArray(tile.transform)) : parent
    const jobs: Promise<void>[] = []
    for (const c of [tile.content, ...(tile.contents ?? [])]) {
      const uri = c?.uri ?? c?.url
      if (!uri) continue
      const next = new URL(uri, href)
      if (next.pathname.endsWith('.json')) jobs.push(visitSet(next.href, transform))
      else found.push({ url: next.href, transform })
    }
    for (const child of tile.children ?? []) jobs.push(visit(child, href, transform))
    await Promise.all(jobs)
  }
  await visitSet(url, new Matrix4())
  return found
}

/** Projecting every vertex exactly is slow, so linearise per 256 m block (error of a few millimetres). */
function makeProjector(grid: Grid) {
  const exact = (x: number, y: number, z: number) => {
    const [e, n, h] = ecefToLv95(x, y, z)
    // swisstopo stores LN02 heights directly as tile heights, so there is no geoid offset to remove.
    return [...toLocal(grid.frame, e, n), h]
  }
  const S = 256
  const cache = new Map<string, Float64Array>()
  return (x: number, y: number, z: number, out: Float64Array, o: number) => {
    const cx = Math.round(x / S) * S, cy = Math.round(y / S) * S, cz = Math.round(z / S) * S
    const key = `${cx},${cy},${cz}`
    let m = cache.get(key)
    if (!m) {
      const c = exact(cx, cy, cz)
      const axes = [exact(cx + 100, cy, cz), exact(cx, cy + 100, cz), exact(cx, cy, cz + 100)]
      m = new Float64Array(12)
      for (let i = 0; i < 3; i++) {
        m[i * 4] = c[i]
        for (let a = 0; a < 3; a++) m[i * 4 + 1 + a] = (axes[a][i] - c[i]) / 100
      }
      cache.set(key, m)
    }
    const dx = x - cx, dy = y - cy, dz = z - cz
    for (let i = 0; i < 3; i++) out[o + i] = m[i * 4] + m[i * 4 + 1] * dx + m[i * 4 + 2] * dy + m[i * 4 + 3] * dz
  }
}

/** Below this height above ground an object counts as standing on it. */
const CLEARANCE = 1
/** Roof parts reach this many nodes into their building so that both join up. */
const JOINT = 2

export interface Objects {
  /** Top of everything that stands on the ground, NaN elsewhere. */
  solid: Float32Array
  parts: Part[]
}

/** Turns one building or bridge (nine numbers per triangle: u, v, height) into solid nodes and hanging parts. */
function addFeature(t: number[], type: 'building' | 'covered bridge' | 'bridge' | 'cable', grid: Grid, terrain: Float32Array, out: Objects) {
  const { nx, ny, dx, dy } = grid
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
  for (let k = 0; k < t.length; k += 3) {
    u0 = Math.min(u0, t[k]); u1 = Math.max(u1, t[k])
    v0 = Math.min(v0, t[k + 1]); v1 = Math.max(v1, t[k + 1])
  }
  // One spare node all around leaves room for widening bridges.
  const i0 = Math.max(0, Math.ceil(u0 / dx) - 1), i1 = Math.min(nx - 1, Math.floor(u1 / dx) + 1)
  const j0 = Math.max(0, Math.ceil(v0 / dy) - 1), j1 = Math.min(ny - 1, Math.floor(v1 / dy) + 1)
  const w = i1 - i0 + 1, h = j1 - j0 + 1
  if (w < 2 || h < 2) return
  const top = new Float32Array(w * h).fill(NaN)
  const bottom = new Float32Array(w * h).fill(NaN)
  let up = 0, down = 0
  for (let k = 0; k < t.length; k += 9) {
    const ax = t[k] / dx - i0, ay = t[k + 1] / dy - j0
    const bx = t[k + 3] / dx - i0, by = t[k + 4] / dy - j0
    const cx = t[k + 6] / dx - i0, cy = t[k + 7] / dy - j0
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (Math.abs(area) < 1e-6) continue
    if (area > 0) up += area
    else down -= area
    const ia = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), ib = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx)))
    const ja = Math.max(0, Math.ceil(Math.min(ay, by, cy))), jb = Math.min(h - 1, Math.floor(Math.max(ay, by, cy)))
    for (let j = ja; j <= jb; j++)
      for (let i = ia; i <= ib; i++) {
        const wb = ((i - ax) * (cy - ay) - (j - ay) * (cx - ax)) / area
        const wc = ((bx - ax) * (j - ay) - (by - ay) * (i - ax)) / area
        if (wb < -1e-6 || wc < -1e-6 || wb + wc > 1 + 1e-6) continue
        const z = t[k + 2] * (1 - wb - wc) + t[k + 5] * wb + t[k + 8] * wc
        const n = j * w + i
        if (!(top[n] >= z)) top[n] = z
        if (!(bottom[n] <= z)) bottom[n] = z
      }
  }

  const global = (k: number) => (j0 + Math.floor(k / w)) * nx + i0 + (k % w)
  const stand = (k: number) => {
    const n = global(k)
    if (!(out.solid[n] >= top[k])) out.solid[n] = top[k]
  }
  const around = (k: number) => {
    const list: number[] = []
    const i = k % w
    if (i > 0) list.push(k - 1)
    if (i < w - 1) list.push(k + 1)
    if (k >= w) list.push(k - w)
    if (k < w * (h - 1)) list.push(k + w)
    return list
  }

  if (type === 'bridge' || type === 'cable' || (type === 'covered bridge' && down > up / 2)) {
    // Widening by one node makes up for nodes missed at the edges and lets road segments overlap.
    const source = top.slice()
    const sourceBottom = bottom.slice()
    for (let k = 0; k < top.length; k++) {
      if (source[k] === source[k]) continue
      const near = around(k).filter((n) => source[n] === source[n])
      if (!near.length) continue
      top[k] = near.reduce((sum, n) => sum + source[n], 0) / near.length
      bottom[k] = near.reduce((sum, n) => sum + sourceBottom[n], 0) / near.length
    }
    out.parts.push({ kind: type === 'cable' ? 'cable' : 'bridge', i0, j0, w, h, top, bottom })
    return
  }

  // 1 = standing, 2 = hanging, 3 = hanging and attached to the standing part.
  const state = new Uint8Array(w * h)
  // Older building models are bare roof surfaces and walls without any underside.
  const closed = down > up / 2
  const hanging: number[] = []
  for (let k = 0; k < top.length; k++) {
    if (top[k] !== top[k]) continue
    state[k] = closed && bottom[k] > terrain[global(k)] + CLEARANCE ? 2 : 1
    if (state[k] === 2) hanging.push(k)
  }
  const queue = hanging.filter((k) => around(k).some((n) => state[n] === 1))
  for (const k of queue) state[k] = 3
  for (let q = 0; q < queue.length; q++)
    for (const n of around(queue[q]))
      if (state[n] === 2) {
        state[n] = 3
        queue.push(n)
      }
  for (let k = 0; k < state.length; k++) if (state[k] === 1 || state[k] === 2) stand(k)
  if (!queue.length) return

  const roofTop = new Float32Array(w * h).fill(NaN)
  const roofBottom = new Float32Array(w * h).fill(NaN)
  for (const k of queue) {
    roofTop[k] = top[k]
    roofBottom[k] = bottom[k]
  }
  let edge = queue
  for (let step = 0; step < JOINT; step++) {
    const joint: number[] = []
    for (const k of edge)
      for (const n of around(k))
        if (state[n] === 1 && roofTop[n] !== roofTop[n]) {
          // Slightly sunk into the building so that the surfaces don't coincide.
          roofTop[n] = top[n] - 0.05
          roofBottom[n] = Math.min(roofTop[n] - 0.05, roofBottom[k])
          joint.push(n)
        }
    edge = joint
  }
  out.parts.push({ kind: 'roof', i0, j0, w, h, top: roofTop, bottom: roofBottom })
}

export async function loadObjects(
  kind: keyof typeof LAYERS, grid: Grid, terrain: Float32Array, progress: Progress, signal: AbortSignal,
): Promise<Objects> {
  const { id, label } = LAYERS[kind]
  progress(label, 0, 1)
  const out: Objects = { solid: new Float32Array(grid.nx * grid.ny).fill(NaN), parts: [] }
  const bounds = frameBounds(grid.frame)
  const tiles = await findTiles(`https://3d.geo.admin.ch/${id}/v1/tileset.json`, bboxToWgs84(bounds), signal)
  if (!tiles.length) return out
  const project = makeProjector(grid)
  const yUp = new Matrix4().makeRotationX(Math.PI / 2)
  const v = new Vector3()

  await pool(
    tiles,
    10,
    async ({ url, transform }) => {
      const res = await fetchOk(url, signal)
      if (!res.ok) throw new Error(`3D tile missing (${res.status})`)
      const buf = await res.arrayBuffer()
      const view = new DataView(buf)
      const text = (o: number, n: number) => new TextDecoder().decode(new Uint8Array(buf, o, n))
      let start = 0
      let rtc = [0, 0, 0]
      let table: Record<string, unknown[] | undefined> = {}
      if (text(0, 4) === 'b3dm') {
        const [featJson, featBin, batchJson, batchBin] = [12, 16, 20, 24].map((o) => view.getUint32(o, true))
        start = 28 + featJson + featBin + batchJson + batchBin
        if (batchJson) table = JSON.parse(text(28 + featJson + featBin, batchJson))
        if (featJson) rtc = JSON.parse(text(28, featJson)).RTC_CENTER ?? rtc
      }
      const { scene } = await gltf().parseAsync(buf.slice(start), '')
      scene.updateMatrixWorld(true)
      const features = new Map<number, number[]>()
      scene.traverse((o) => {
        const mesh = o as Mesh
        if (!mesh.isMesh) return
        const pos = mesh.geometry.getAttribute('position')
        const toTile = yUp.clone().multiply(mesh.matrixWorld)
        const pts = new Float64Array(pos.count * 3)
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(toTile)
          v.set(v.x + rtc[0], v.y + rtc[1], v.z + rtc[2]).applyMatrix4(transform)
          project(v.x, v.y, v.z, pts, i * 3)
        }
        const idx = mesh.geometry.index
        const count = idx ? idx.count : pos.count
        const at = (i: number) => (idx ? idx.getX(i) : i) * 3
        const ids = mesh.geometry.getAttribute('_batchid')
        for (let i = 0; i < count; i += 3) {
          const feature = ids ? Math.round(ids.getX(at(i) / 3)) : 0
          let list = features.get(feature)
          if (!list) features.set(feature, (list = []))
          for (let c = 0; c < 3; c++) {
            const o = at(i + c)
            list.push(pts[o], pts[o + 1], pts[o + 2])
          }
        }
        mesh.geometry.dispose()
      })
      for (const [feature, list] of features) {
        // Only cable car and chairlift lines have a buffer radius.
        const type = kind === 'bridges'
          ? table.BufferRadius?.[feature] != null ? 'cable' : 'bridge'
          : /gedeckt/i.test(String(table.OBJEKTART?.[feature])) ? 'covered bridge' : 'building'
        addFeature(list, type, grid, terrain, out)
      }
    },
    (d) => progress(label, d, tiles.length),
  )
  return out
}
