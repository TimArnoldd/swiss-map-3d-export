<script setup lang="ts">
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Feature, Geometry } from 'geojson'
import { AttributionControl, GeoJSONSource, Map as MapLibre, Marker, NavigationControl, ScaleControl, setWorkerUrl, type IControl, type MapMouseEvent } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { clipRequest } from '../lib/clip'
import { BASE_MAP_CREDIT, PHOTO_CREDIT } from '../lib/credits'
import { demSource } from '../lib/dem'
import { toLv95, toWgs84 } from '../lib/geodesy'
import { t } from '../lib/i18n'
import { REGIO_CREDIT } from '../lib/regio'
import { ringSquareMetres, shapeCenter, shapeRing, simplifyLine, type Shape, type Tool } from '../lib/shape'
import { drawStars } from '../lib/stars'
import type { XY } from '../lib/types'

const shape = defineModel<Shape | null>('shape', { required: true })
const tool = defineModel<Tool | null>('tool', { required: true })

const STYLE = 'https://vectortiles.geo.admin.ch/styles/ch.swisstopo.imagerybasemap.vt/style.json'
const RED = '#d8232a'
const KNOB_PX = 36
const CLOSE_PX = 16

setWorkerUrl(workerUrl)

const el = useTemplateRef<HTMLDivElement>('el')
const sky = useTemplateRef<HTMLCanvasElement>('sky')
const credit = useTemplateRef<HTMLDetailsElement>('credit')
const aerial = ref(true)
const tilted = ref(false)
const failed = ref(false)
const query = ref('')
const results = ref<{ label: string; center: XY; box: number[] | null }[]>([])

let map: MapLibre
let loaded = false
const lngLat = ([x, y]: XY) => toWgs84(x, y)
const at = (e: PointerEvent): XY => {
  const r = map.getCanvas().getBoundingClientRect()
  const p = map.unproject([e.clientX - r.left, e.clientY - r.top])
  return toLv95(p.lng, p.lat)
}
const metresPerPixel = () => (40075016 * Math.cos((map.getCenter().lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom())
const pixelDistance = (a: XY, b: XY) => map.project(lngLat(a)).dist(map.project(lngLat(b)))

/** Corners clicked or line drawn so far. */
let draft: XY[] = []
let hover: XY | null = null

function renderOutline() {
  if (!loaded) return
  const features: Feature[] = []
  const add = (geometry: Geometry) => features.push({ type: 'Feature', properties: {}, geometry })
  if (draft.length) {
    const line = (hover ? [...draft, hover] : draft).map(lngLat)
    if (line.length > 2) add({ type: 'Polygon', coordinates: [[...line, line[0]]] })
    add({ type: 'LineString', coordinates: line })
    if (tool.value === 'polygon') add({ type: 'MultiPoint', coordinates: draft.map(lngLat) })
  } else if (shape.value) {
    const ring = shapeRing(shape.value).map(lngLat)
    add({ type: 'Polygon', coordinates: [[...ring, ring[0]]] })
  }
  ;(map.getSource('outline') as GeoJSONSource).setData({ type: 'FeatureCollection', features })
}

/** Selected buildings turn red in 3D because they cover the marked ground. */
function tintBuildings() {
  if (!loaded || !tilted.value) return
  const ring = shape.value && !active && pointer === null ? shapeRing(shape.value) : []
  const step = Math.ceil(ring.length / 60)
  const outline = ring.filter((_, i) => i % step === 0).map(lngLat)
  map.setPaintProperty('buildings', 'fill-extrusion-color', outline.length
    ? ['case', ['<=', ['distance', { type: 'Polygon', coordinates: [[...outline, outline[0]]] }], 0], '#e2575d', '#d8d2c8']
    : '#d8d2c8')
}
let tintTimer = 0

interface Handle {
  look: string
  title: string
  at: XY
  drag: (p: XY) => Shape
}

/** Drag functions work on `s`, the shape as it was when dragging started. */
function handles(s: Shape): Handle[] {
  const text = t.value.map
  const center = shapeCenter(s)
  const list: Handle[] = [{
    look: 'move', title: text.move, at: center,
    drag: ([x, y]) => {
      const dx = x - center[0]
      const dy = y - center[1]
      return s.kind === 'polygon'
        ? { ...s, ring: s.ring.map(([a, b]): XY => [a + dx, b + dy]) }
        : { ...s, cx: s.cx + dx, cy: s.cy + dy }
    },
  }]
  if (s.kind === 'circle')
    list.push({ look: 'corner', title: text.resize, at: [s.cx + s.r, s.cy], drag: ([x, y]) => ({ ...s, r: Math.max(3, Math.hypot(x - s.cx, y - s.cy)) }) })
  if (s.kind === 'rect') {
    const cos = Math.cos(s.angle)
    const sin = Math.sin(s.angle)
    const ring = shapeRing(s)
    ring.forEach((corner, i) => {
      const fixed = ring[(i + 2) % 4]
      list.push({
        look: 'corner', title: text.resize, at: corner,
        drag: ([x, y]) => {
          const dx = x - fixed[0]
          const dy = y - fixed[1]
          return {
            ...s, cx: (x + fixed[0]) / 2, cy: (y + fixed[1]) / 2,
            w: Math.max(5, Math.abs(dx * cos + dy * sin)), h: Math.max(5, Math.abs(-dx * sin + dy * cos)),
          }
        },
      })
    })
    const d = s.h / 2 + KNOB_PX * metresPerPixel()
    list.push({
      look: 'rotate', title: text.rotate, at: [s.cx - sin * d, s.cy + cos * d],
      drag: ([x, y]) => ({ ...s, angle: Math.atan2(y - s.cy, x - s.cx) - Math.PI / 2 }),
    })
  }
  if (s.kind === 'polygon') {
    // Freehand outlines have many points, so these only show up under the pointer.
    const quiet = s.freehand ? ' quiet' : ''
    s.ring.forEach((p, i) => {
      const n = s.ring[(i + 1) % s.ring.length]
      list.push({ look: `corner${quiet}`, title: text.moveCorner, at: p, drag: (q) => ({ ...s, ring: s.ring.with(i, q) }) })
      list.push({ look: `middle${quiet}`, title: text.addCorner, at: [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2], drag: (q) => ({ ...s, ring: s.ring.toSpliced(i + 1, 0, q) }) })
    })
  }
  return list
}

let markers: Marker[] = []
let active: Marker | null = null
let layout = ''

function renderHandles() {
  if (!loaded) return
  const list = shape.value && !tool.value ? handles(shape.value) : []
  const key = list.map((h) => h.look).join()
  if (key === layout || active) {
    // While an added corner is being dragged the old markers stay until it is dropped.
    if (key === layout) list.forEach((h, i) => markers[i] !== active && markers[i].setLngLat(lngLat(h.at)))
    return
  }
  layout = key
  for (const m of markers) m.remove()
  markers = list.map((h, i) => {
    const element = document.createElement('div')
    element.className = `handle ${h.look}`
    element.title = h.title
    const marker = new Marker({ element, draggable: true, opacityWhenCovered: '0.6' }).setLngLat(lngLat(h.at)).addTo(map)
    let drag: Handle['drag'] | undefined
    marker.on('dragstart', () => {
      active = marker
      drag = handles(shape.value!)[i].drag
    })
    marker.on('drag', () => {
      const p = marker.getLngLat()
      shape.value = drag!(toLv95(p.lng, p.lat))
    })
    marker.on('dragend', () => {
      active = null
      render()
    })
    return marker
  })
}

function render() {
  renderOutline()
  renderHandles()
  clearTimeout(tintTimer)
  tintTimer = window.setTimeout(tintBuildings, 250)
}

let pointer: number | null = null
let start: XY
let before: Shape | null = null
/** Reading `shape` right after setting it still returns the old value. */
let drawn: Shape | null = null

function stopDrawing() {
  pointer = null
  draft = []
  hover = null
  map.dragPan.enable()
}

function onPointerDown(e: PointerEvent) {
  // Ctrl + drag turns the map.
  if (!tool.value || tool.value === 'polygon' || e.button || e.ctrlKey || (e.target as Element).closest('.handle')) return
  if (pointer !== null) {
    // A second finger means zooming, not drawing.
    shape.value = before
    stopDrawing()
    return render()
  }
  map.dragPan.disable()
  pointer = e.pointerId
  before = shape.value
  drawn = null
  start = at(e)
  if (tool.value === 'freehand') draft = [start]
}

function onPointerMove(e: PointerEvent) {
  if (tool.value === 'polygon' && draft.length && e.pointerType === 'mouse') {
    hover = at(e)
    return renderOutline()
  }
  if (e.pointerId !== pointer) return
  const p = at(e)
  if (tool.value === 'freehand') {
    if (pixelDistance(p, draft[draft.length - 1]) > 2) draft.push(p)
    return renderOutline()
  }
  let dx = p[0] - start[0]
  let dy = p[1] - start[1]
  if (tool.value === 'circle') {
    shape.value = drawn = { kind: 'circle', cx: start[0], cy: start[1], r: Math.hypot(dx, dy) }
    return
  }
  // New rectangles line up with the screen, also when the map is turned.
  const bearing = map.getBearing()
  const angle = Math.abs(bearing) < 0.5 ? 0 : (-bearing * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  let u = dx * cos + dy * sin
  let v = -dx * sin + dy * cos
  if (e.shiftKey) {
    const side = Math.max(Math.abs(u), Math.abs(v))
    u = side * (Math.sign(u) || 1)
    v = side * (Math.sign(v) || 1)
  }
  dx = u * cos - v * sin
  dy = u * sin + v * cos
  shape.value = drawn = { kind: 'rect', cx: start[0] + dx / 2, cy: start[1] + dy / 2, w: Math.abs(u), h: Math.abs(v), angle }
}

function onPointerUp(e: PointerEvent) {
  if (e.pointerId !== pointer) return
  const minimum = 12 * metresPerPixel()
  if (tool.value === 'freehand') {
    const ring = simplifyLine(draft, 1.5 * metresPerPixel())
    if (ring.length > 2 && ringSquareMetres(ring) > minimum ** 2) drawn = { kind: 'polygon', ring, freehand: true }
  }
  const s = drawn
  const size = !s ? 0 : s.kind === 'rect' ? Math.min(s.w, s.h) : s.kind === 'circle' ? s.r : Infinity
  shape.value = size < minimum ? before : s
  if (size < minimum) drawn = null
  else tool.value = null
  stopDrawing()
  render()
}

function onClick(e: MapMouseEvent) {
  if (tool.value !== 'polygon') return
  const p = toLv95(e.lngLat.lng, e.lngLat.lat)
  const closes = draft.length && (pixelDistance(p, draft[0]) < CLOSE_PX || pixelDistance(p, draft[draft.length - 1]) < CLOSE_PX / 2)
  if (!closes) draft.push(p)
  else if (draft.length > 2) {
    shape.value = { kind: 'polygon', ring: draft }
    stopDrawing()
    tool.value = null
  }
  render()
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') tool.value = null
}

watch(tool, (on) => {
  if (!map) return
  stopDrawing()
  el.value!.classList.toggle('drawing', !!on)
  // Delayed so that the double-click finishing a polygon doesn't zoom.
  if (on) map.doubleClickZoom.disable()
  else setTimeout(() => !tool.value && map.doubleClickZoom.enable(), 400)
  render()
})
watch(shape, render)
watch(aerial, () => map.setLayoutProperty('map', 'visibility', aerial.value ? 'none' : 'visible'))
const renderSky = () => drawStars(sky.value!, map)
watch(tilted, (on) => {
  map.setTerrain(on ? { source: 'dem' } : null)
  if (map.terrain) {
    // The skirts that hide gaps between tiles would hang down visibly below the edge of the map.
    const length = map.terrain.getSkirtLength.bind(map.terrain)
    map.terrain.getSkirtLength = (zoom) => Math.min(1500, length(zoom))
  }
  map.setLayoutProperty('buildings', 'visibility', on ? 'visible' : 'none')
  tintBuildings()
  map.easeTo(on ? { pitch: 60 } : { pitch: 0, bearing: 0 })
})

let controls: IControl[] = []
/** MapLibre only reads texts when a control is added. */
function addControls() {
  for (const c of controls) map.removeControl(c)
  Object.assign(map._locale, t.value.map.controls)
  map.getCanvas().setAttribute('aria-label', t.value.map.map)
  const navigation = new NavigationControl({ visualizePitch: true })
  const attribution = new AttributionControl({ compact: false, customAttribution: [`${t.value.aerialPhoto} © ${PHOTO_CREDIT}`, BASE_MAP_CREDIT] })
  // As a control it stacks above the attribution, whose HTML filter doesn't allow <details>.
  const terrain: IControl = { onAdd: () => credit.value!, onRemove: () => {} }
  controls = [navigation, attribution, terrain]
  map.addControl(navigation, 'top-left')
  map.addControl(attribution, 'bottom-right')
  map.addControl(terrain, 'bottom-right')
}
watch(t, () => {
  addControls()
  layout = ''
  renderHandles()
})

onMounted(() => {
  map = new MapLibre({
    container: el.value!,
    style: STYLE,
    transformRequest: clipRequest,
    bounds: [5.9, 45.75, 10.55, 47.85],
    maxBounds: [2.5, 43.8, 14, 49.6],
    maxPitch: 80,
    boxZoom: false,
    // Same feel as the model preview.
    dragRotate: { around: 'pointer' },
    rotateSpeed: 0.4,
    pitchSpeed: -0.4,
    attributionControl: false,
  })
  map.addControl(new ScaleControl())
  addControls()
  map.on('error', (e) => {
    console.warn(e.error)
    if (!map.isStyleLoaded() && !loaded) failed.value = true
  })
  map.on('load', () => {
    map.addSource('map', {
      type: 'raster', tileSize: 256, maxzoom: 19,
      tiles: ['https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg'],
    })
    map.addSource('dem', demSource)
    map.setLayoutProperty('background', 'visibility', 'none')
    map.addSource('outline', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
    map.addLayer({ id: 'map', type: 'raster', source: 'map', layout: { visibility: aerial.value ? 'none' : 'visible' } })
    map.addLayer({
      id: 'buildings', type: 'fill-extrusion', source: 'base_v1.0.0', 'source-layer': 'building', minzoom: 14,
      layout: { visibility: 'none' },
      paint: {
        'fill-extrusion-color': '#d8d2c8',
        'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.85,
      },
    })
    map.addLayer({ id: 'area', type: 'fill', source: 'outline', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': RED, 'fill-opacity': 0.2 } })
    map.addLayer({ id: 'edge', type: 'line', source: 'outline', layout: { 'line-join': 'round' }, paint: { 'line-color': RED, 'line-width': 3 } })
    map.addLayer({
      id: 'corners', type: 'circle', source: 'outline', filter: ['==', ['geometry-type'], 'Point'],
      paint: { 'circle-radius': 6, 'circle-color': '#fff', 'circle-stroke-color': RED, 'circle-stroke-width': 2.5 },
    })
    loaded = true
    failed.value = false
    render()
  })
  map.on('click', onClick)
  map.on('zoom', renderHandles)
  map.on('move', renderSky)
  map.on('resize', renderSky)
  renderSky()
  el.value!.classList.toggle('drawing', !!tool.value)
  // Capturing runs before MapLibre starts to pan.
  el.value!.addEventListener('pointerdown', onPointerDown, { capture: true })
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)
  window.removeEventListener('keydown', onKey)
  map.remove()
})

let timer = 0
let request = 0
function search() {
  clearTimeout(timer)
  const text = query.value.trim()
  const id = ++request
  if (text.length < 2) return (results.value = [])
  timer = window.setTimeout(async () => {
    try {
      const url = `https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&sr=2056&limit=7&searchText=${encodeURIComponent(text)}`
      const json = await (await fetch(url)).json()
      if (id !== request) return
      results.value = json.results.map(({ attrs: a }: any) => ({
        label: a.label.replace(/<[^>]*>/g, ''),
        center: [a.y, a.x],
        box: /^BOX\(/.test(a.geom_st_box2d ?? '') ? a.geom_st_box2d.match(/[\d.]+/g).map(Number) : null,
      }))
    } catch {
      results.value = []
    }
  }, 300)
}
function go(r = results.value[0]) {
  if (!r) return
  if (r.box && r.box[2] - r.box[0] > 300)
    map.fitBounds([toWgs84(r.box[0], r.box[1]), toWgs84(r.box[2], r.box[3])], { padding: 50, pitch: map.getPitch(), bearing: map.getBearing(), duration: 0 })
  else map.jumpTo({ center: lngLat(r.center), zoom: 16 })
  results.value = []
  query.value = r.label
}
</script>

<template>
  <div class="map">
    <canvas ref="sky" class="sky"></canvas>
    <div ref="el" class="canvas"></div>
    <details v-show="tilted" ref="credit" class="maplibregl-ctrl credit">
      <summary>{{ t.map.terrain }} © swisstopo, INGV, geoland.at, BVV, LGL, IGN</summary>
      {{ REGIO_CREDIT }}
    </details>
    <form class="search" @submit.prevent="go()">
      <input v-model="query" type="search" :placeholder="t.map.searchHint" :aria-label="t.map.search" @input="search" />
      <ul v-if="results.length">
        <li v-for="(r, i) in results" :key="i"><button type="button" @click="go(r)">{{ r.label }}</button></li>
      </ul>
    </form>
    <div class="views">
      <button type="button" @click="aerial = !aerial">{{ aerial ? t.map.map : t.map.aerial }}</button>
      <button type="button" :aria-pressed="tilted" @click="tilted = !tilted">{{ tilted ? '2D' : '3D' }}</button>
    </div>
    <p v-if="failed" class="failed">{{ t.map.failed }}</p>
  </div>
</template>

<style scoped>
.canvas { position: absolute; inset: 0; }
.sky { position: absolute; inset: 0; width: 100%; height: 100%; }
.canvas.drawing :deep(.maplibregl-canvas-container) { cursor: crosshair; }
.search { position: absolute; top: 10px; left: 50px; width: min(320px, calc(100% - 180px)); }
.search input { width: 100%; box-shadow: 0 1px 5px #0003; border-color: transparent; height: 36px; }
.search ul { margin: 4px 0 0; padding: 4px; list-style: none; background: #fff; border-radius: 8px; box-shadow: 0 4px 16px #0003; }
.search li button { width: 100%; height: auto; text-align: left; border: 0; background: none; padding: 7px 8px; }
.search li button:hover { background: #f1f2f4; }
.views { position: absolute; top: 10px; right: 10px; display: flex; gap: 6px; }
.views button { height: 36px; box-shadow: 0 1px 5px #0003; border-color: transparent; }
.credit { margin: 0 !important; padding: 2px 5px; max-width: 420px; background: #ffffff80; font: 12px/20px 'Helvetica Neue', Arial, Helvetica, sans-serif; overflow-wrap: anywhere; }
.credit[open] { background: #fff; line-height: 16px; }
.credit summary { cursor: pointer; }
.failed { position: absolute; inset: auto 12px 40px; padding: 8px 12px; border-radius: 7px; background: #fff; }

.map :deep(.handle) { display: grid; place-items: center; width: 18px; height: 18px; border: 3px solid #d8232a; border-radius: 50%; background: #fff; cursor: pointer; touch-action: none; }
/* Larger touch target than the visible dot. */
.map :deep(.handle)::before { content: ''; position: absolute; inset: -12px; border-radius: 50%; }
.map :deep(.handle.middle) { width: 12px; height: 12px; border-width: 2px; opacity: 0.75; }
.map :deep(.handle.middle)::before { inset: -6px; }
.map :deep(.handle.rotate), .map :deep(.handle.move) { width: 28px; height: 28px; border: 2px solid #fff; background: #d8232a; color: #fff; font: 17px/1 system-ui, sans-serif; }
.map :deep(.handle.rotate)::after { content: '↻'; }
.map :deep(.handle.move)::after { content: '✥'; }
.map :deep(.handle.move) { cursor: move; }
.map :deep(.handle.quiet:not(:hover, :active)) { opacity: 0 !important; }
.map :deep(.handle.quiet)::before { inset: -5px; }
</style>
