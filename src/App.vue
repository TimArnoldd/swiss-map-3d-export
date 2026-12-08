<script setup lang="ts">
import { computed, reactive, ref, shallowRef, useTemplateRef, watch } from 'vue'
import AboutDialog from './components/AboutDialog.vue'
import LegalDialog from './components/LegalDialog.vue'
import MapView from './components/MapView.vue'
import ModelPreview from './components/ModelPreview.vue'
import { call, cancel, Cancelled } from './lib/client'
import { modelCredit } from './lib/credits'
import { computeFrame, finestPixel, safeCell, safePixel } from './lib/frame'
import { errorText, language, LANGUAGES, num, t } from './lib/i18n'
import { ringSquareMetres, shapeArea, type Shape, type Tool } from './lib/shape'
import type { ColorMode, DataParams, ExportFormat, Imagery, ModelInfo, PaletteEntry, PreviewMesh, ShapeParams, StyleParams } from './lib/types'
import type { ErrorCode, ProgressLabel } from './locales/en'

const TOOLS: Tool[] = ['rect', 'circle', 'polygon', 'freehand']
const DETAILS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100, 250]
/** Printed size in mm that one automatic grid step aims for; nozzles can't show more. */
const AUTO_STEP_MM = 0.2
/** Objects vanish on coarser grids and would need huge downloads. */
const OBJECTS_MAX_CELL = 5

const tool = ref<Tool | null>(null)
const shape = shallowRef<Shape | null>(null)

const detail = reactive({ height: 0, color: 0 })
const layers = reactive({ buildings: true, bridges: true, vegetation: true, openBridges: true, overhangs: true, cableCars: false })
const print = reactive<ShapeParams>({ sizeMm: 180, exaggeration: 1, baseMm: 3 })
const mode = ref<ColorMode>('full')
const imagery = ref<Imagery>('photo')
const color = reactive({ count: 6, contrast: 0.6, brightness: 1.15, saturation: 1.3, smooth: 2, rematch: false, base: 0 })
const custom = ref<string[] | null>(null)

const palette = ref<PaletteEntry[]>([])
const mesh = shallowRef<PreviewMesh | null>(null)
const bitmap = shallowRef<ImageBitmap | null>(null)
const baseColor = ref('#c9c5bd')
const info = ref<ModelInfo | null>(null)
/** Code or technical message, see `errorText`. */
const error = ref<ErrorCode | (string & {})>('')
const progress = ref<{ label: ProgressLabel; value: number } | null>(null)
const exporting = ref(false)
const builtKey = ref('')
/** Small screens show one of the two at a time. */
const pane = ref<'map' | 'model'>('map')
/** Larger screens show both, unless the preview is collapsed. */
const collapsed = ref(false)

const SIDE = { min: 300, max: 600, initial: 340 }
/** Sidebar width in px, null for the default. */
const side = ref<number | null>(null)
/** Share of the map in percent, the rest is for the model. */
const share = ref(50)
const columns = computed(() => ({
  '--side': side.value === null ? undefined : `${side.value}px`,
  '--map': `${share.value}fr`,
  '--model': `${100 - share.value}fr`,
}))
const mapView = useTemplateRef('mapView')
const modelPane = useTemplateRef('modelPane')

type Divider = 'side' | 'share'
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
function moveDivider(which: Divider, x: number, y: number) {
  if (which === 'side') return void (side.value = Math.round(clamp(x, SIDE.min, Math.min(SIDE.max, innerWidth / 2))))
  const map = (mapView.value!.$el as HTMLElement).getBoundingClientRect()
  const model = modelPane.value!.getBoundingClientRect()
  const stacked = model.top > map.top
  const percent = stacked ? (y - map.top) / (model.bottom - map.top) : (x - map.left) / (model.right - map.left)
  const min = stacked ? 0.2 : Math.min(0.5, 240 / (model.right - map.left))
  share.value = +(clamp(percent, min, 1 - min) * 100).toFixed(2)
}
function dragDivider(which: Divider, e: PointerEvent) {
  if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) moveDivider(which, e.clientX, e.clientY)
}
function stepDivider(which: Divider, e: KeyboardEvent) {
  const step = { ArrowLeft: -20, ArrowUp: -20, ArrowRight: 20, ArrowDown: 20 }[e.key]
  if (!step) return
  e.preventDefault()
  const pane = which === 'side' ? mapView.value!.$el as HTMLElement : modelPane.value!
  const { left, top } = pane.getBoundingClientRect()
  moveDivider(which, left + step, top + step)
}

const area = computed(() => (shape.value ? shapeArea(shape.value) : null))
const frame = computed(() => {
  const f = area.value && computeFrame(area.value)
  return f && f.width > 1 && f.height > 1 ? f : null
})

/** Finest detail that is comfortable for browser and slicer. */
const safe = computed(() => (frame.value ? { cell: safeCell(frame.value), pixel: safePixel(frame.value) } : { cell: 0, pixel: 0 }))
const autoStep = computed(() => {
  const f = frame.value
  return f ? Math.max(0.1, (AUTO_STEP_MM * Math.max(f.width, f.height)) / Math.max(10, print.sizeMm)) : 1
})
const cell = computed(() => detail.height || Math.max(autoStep.value, safe.value.cell))
const pixel = computed(() => detail.color || Math.max(autoStep.value, safe.value.pixel))
const heightWarning = computed(() => {
  if (!frame.value || cell.value >= safe.value.cell * 0.999) return ''
  const triangles = (2 * frame.value.width * frame.value.height) / cell.value ** 2
  const size = (triangles * 50) / 1e9
  return t.value.heightWarning(num(triangles / 1e6), size < 10 ? num(size, 1, 1) : num(size))
})
const colorWarning = computed(() => {
  if (!frame.value || mode.value === 'none' || pixel.value >= safe.value.pixel * 0.999) return ''
  const finest = finestPixel(frame.value)
  return finest > pixel.value ? `${t.value.colorWarning} ${t.value.colorLimit(meters(finest))}` : t.value.colorWarning
})
const objectsPossible = computed(() => cell.value < OBJECTS_MAX_CELL)

const meters = (m: number) => (m < 1 ? `${num(m * 100)} cm` : `${num(m, m < 10 ? 1 : 0)} m`)
const distance = (m: number) => (m < 1000 ? `${num(m)} m` : `${num(m / 1000, 2, 2)} km`)
const areaText = computed(() => {
  if (!frame.value || !area.value) return ''
  const m2 = ringSquareMetres(area.value.ring)
  const size = m2 < 1e5 ? `${num(m2)} m²` : `${num(m2 / 1e6, 2, 2)} km²`
  return `${distance(frame.value.width)} × ${distance(frame.value.height)} · ${size}`
})

const infoText = computed(() => {
  const i = info.value
  if (!i) return ''
  const size = `${num(i.widthMm)} × ${num(i.depthMm)} × ${num(i.heightMm, 1, 1)}`
  return t.value.modelInfo(size, `${Math.round(i.minHeight)}–${Math.round(i.maxHeight)}`, num(i.triangles / 1e6, 1, 1))
})

const rect = computed(() => (shape.value?.kind === 'rect' ? shape.value : null))
const degrees = computed(() => {
  const d = Math.round(((-(rect.value?.angle ?? 0) * 180) / Math.PI) * 10) / 10
  return +((((d + 180) % 360 + 360) % 360) - 180).toFixed(1)
})
function setRect(key: 'w' | 'h' | 'angle', event: Event) {
  const v = (event.target as HTMLInputElement).valueAsNumber
  if (!rect.value || !isFinite(v) || (key !== 'angle' && v < 5)) return
  shape.value = { ...rect.value, [key]: key === 'angle' ? (-v * Math.PI) / 180 : v }
}

const dataParams = computed((): DataParams | null =>
  area.value && frame.value && {
    area: area.value,
    cell: cell.value,
    pixel: pixel.value,
    buildings: layers.buildings && objectsPossible.value,
    bridges: layers.bridges && objectsPossible.value,
    vegetation: layers.vegetation && objectsPossible.value,
    openBridges: layers.openBridges,
    overhangs: layers.overhangs,
    cableCars: layers.cableCars && objectsPossible.value,
    imagery: mode.value === 'none' ? null : imagery.value,
  })
const dataKey = computed(() => JSON.stringify(dataParams.value))
const outdated = computed(() => !!mesh.value && dataKey.value !== builtKey.value)

const styleParams = (): StyleParams => ({
  mode: mode.value,
  count: color.count,
  contrast: color.contrast,
  brightness: color.brightness,
  saturation: color.saturation,
  smooth: color.smooth,
  custom: custom.value && [...custom.value],
  rematch: color.rematch,
  base: Math.min(color.base, color.count - 1),
})
const validPrint = () => print.sizeMm >= 10 && print.baseMm >= 0.4 && print.exaggeration > 0

async function updateStyle() {
  const s = await call('style', styleParams())
  bitmap.value = s.bitmap
  palette.value = s.palette
  baseColor.value = s.baseColor
}
async function updateShape() {
  const s = await call('shape', { ...print })
  mesh.value = s.mesh
  info.value = s.info
}

/** Runs one update at a time and repeats it if settings changed meanwhile. */
function latest(run: () => Promise<void>) {
  let running = false
  let again = false
  return async () => {
    if (running) return void (again = true)
    running = true
    try {
      do {
        again = false
        await run()
      } while (again)
    } catch (e) {
      error.value = (e as Error).message
    } finally {
      running = false
    }
  }
}
const ready = () => !!mesh.value && !progress.value
const refreshStyle = latest(async () => { if (ready()) await updateStyle() })
const refreshShape = latest(async () => { if (ready() && validPrint()) await updateShape() })

watch(() => [color.count, color.contrast, color.brightness, color.saturation, imagery.value], () => (custom.value = null))
watch([color, custom], refreshStyle, { deep: true })
watch(mode, (m, old) => {
  // Switching between full and reduced needs no new data.
  if (m !== 'none' && old !== 'none') refreshStyle()
})
watch(print, refreshShape)

async function generate() {
  if (!dataParams.value) return
  if (!validPrint()) return void (error.value = 'checkPrint')
  const key = dataKey.value
  error.value = ''
  collapsed.value = false
  tool.value = null
  progress.value = { label: 'starting', value: 0 }
  try {
    await call('generate', JSON.parse(key), (label, done, total) => (progress.value = { label, value: done / (total || 1) }))
    await updateStyle()
    await updateShape()
    builtKey.value = key
    pane.value = 'model'
  } catch (e) {
    if (!(e instanceof Cancelled)) error.value = (e as Error).message
  } finally {
    progress.value = null
  }
}

async function save(format: ExportFormat) {
  error.value = ''
  collapsed.value = false
  pane.value = 'model'
  exporting.value = true
  try {
    const blob = await call('export', format)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `swiss-map.${format}`
    a.click()
    exported.value = true
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    exporting.value = false
  }
}

function setColor(i: number, value: string) {
  palette.value[i].color = value
  custom.value = palette.value.map((p) => p.color)
}
const about = useTemplateRef('about')
const legal = useTemplateRef('legal')
const accepted = ref(false)
const exported = ref(false)
const copied = ref(false)
const credit = computed(() => modelCredit(!!info.value?.regio))
watch(credit, () => (copied.value = false))
async function copyCredit() {
  try {
    await navigator.clipboard.writeText(credit.value)
    copied.value = true
  } catch {
    error.value = 'copyFailed'
  }
}
const blocked = computed(() => !!progress.value || exporting.value || outdated.value || !accepted.value)
</script>

<template>
  <div class="app" :class="[{ split: mesh, collapsed }, `show-${pane}`]" :style="columns">
    <aside>
      <h1>Swiss 3D Map Export</h1>

      <section>
        <h2>{{ t.area }}</h2>
        <div class="segments four">
          <button v-for="id in TOOLS" :key="id" type="button" :class="{ on: tool === id }" @click="tool = tool === id ? null : id; pane = 'map'">
            {{ t.tools[id].label }}
          </button>
        </div>
        <p v-if="tool" class="hint">{{ t.tools[tool].hint }}</p>
        <p v-else-if="shape" class="hint">{{ t.editHints[shape.kind === 'polygon' && shape.freehand ? 'freehand' : shape.kind] }}</p>
        <p v-else class="hint">{{ t.chooseShape }}</p>
        <p class="hint mouse">{{ t.rotateView }}</p>
        <div v-if="rect" class="row three">
          <label>{{ t.width }}<input type="number" min="5" step="10" :value="Math.round(rect.w)" @change="setRect('w', $event)" /></label>
          <label>{{ t.height }}<input type="number" min="5" step="10" :value="Math.round(rect.h)" @change="setRect('h', $event)" /></label>
          <label>{{ t.rotation }}<input type="number" step="1" :value="degrees" @change="setRect('angle', $event)" /></label>
        </div>
        <p v-if="areaText" class="value">{{ areaText }}</p>
      </section>

      <section>
        <h2>{{ t.detail }}</h2>
        <label class="line">
          {{ t.heights }}
          <select v-model.number="detail.height" :class="{ risky: heightWarning }">
            <option :value="0">{{ t.auto(meters(Math.max(autoStep, safe.cell))) }}</option>
            <option v-for="d in DETAILS" :key="d" :value="d" :class="{ risky: d < safe.cell }">{{ d < safe.cell ? '⚠ ' : '' }}{{ meters(d) }}</option>
          </select>
        </label>
        <label v-if="mode !== 'none'" class="line">
          {{ t.colors }}
          <select v-model.number="detail.color" :class="{ risky: colorWarning }">
            <option :value="0">{{ t.auto(meters(Math.max(autoStep, safe.pixel))) }}</option>
            <option v-for="d in DETAILS" :key="d" :value="d" :class="{ risky: d < safe.pixel }">{{ d < safe.pixel ? '⚠ ' : '' }}{{ meters(d) }}</option>
          </select>
        </label>
        <p v-if="heightWarning" class="warning">{{ heightWarning }}</p>
        <p v-if="colorWarning" class="warning">{{ colorWarning }}</p>
        <p v-if="cell < 0.5" class="hint">{{ t.terrainLimit }}</p>
      </section>

      <section>
        <h2>{{ t.show }}</h2>
        <label class="check"><input v-model="layers.buildings" type="checkbox" :disabled="!objectsPossible" />{{ t.buildings }}</label>
        <label class="check sub"><input v-model="layers.overhangs" type="checkbox" :disabled="!objectsPossible || !layers.buildings" />{{ t.overhangs }}</label>
        <label class="check"><input v-model="layers.bridges" type="checkbox" :disabled="!objectsPossible" />{{ t.bridges }}</label>
        <label class="check sub"><input v-model="layers.openBridges" type="checkbox" :disabled="!objectsPossible || !(layers.bridges || layers.buildings)" />{{ t.openBridges }}</label>
        <label class="check"><input v-model="layers.cableCars" type="checkbox" :disabled="!objectsPossible" />{{ t.cableCars }}</label>
        <label class="check"><input v-model="layers.vegetation" type="checkbox" :disabled="!objectsPossible" />{{ t.vegetation }}</label>
        <p v-if="objectsPossible && (layers.openBridges || layers.overhangs || layers.cableCars)" class="hint">{{ t.supports }}</p>
        <p v-if="!objectsPossible" class="hint">{{ t.objectsLimit(meters(OBJECTS_MAX_CELL)) }}</p>
      </section>

      <section>
        <h2>{{ t.color }}</h2>
        <div class="segments">
          <button type="button" :class="{ on: mode === 'reduced' }" @click="mode = 'reduced'">{{ t.multicolor }}</button>
          <button type="button" :class="{ on: mode === 'full' }" @click="mode = 'full'">{{ t.fullColor }}</button>
          <button type="button" :class="{ on: mode === 'none' }" @click="mode = 'none'">{{ t.noColor }}</button>
        </div>
        <template v-if="mode !== 'none'">
          <label class="line">
            {{ t.source }}
            <select v-model="imagery">
              <option value="photo">{{ t.aerialPhoto }}</option>
              <option value="map">{{ t.topographicMap }}</option>
            </select>
          </label>
          <template v-if="mode === 'reduced'">
            <label class="line">{{ t.colorCount }}<input v-model.lazy.number="color.count" type="range" min="2" max="16" /><output>{{ color.count }}</output></label>
            <label class="line">{{ t.contrast }}<input v-model.lazy.number="color.contrast" type="range" min="0" max="1" step="0.1" /><output>{{ Math.round(color.contrast * 100) }}%</output></label>
            <label class="line">{{ t.smooth }}<input v-model.lazy.number="color.smooth" type="range" min="0" max="10" /><output>{{ color.smooth }}</output></label>
          </template>
          <label class="line">{{ t.brightness }}<input v-model.lazy.number="color.brightness" type="range" min="0.5" max="2" step="0.05" /><output>{{ Math.round(color.brightness * 100) }}%</output></label>
          <label class="line">{{ t.saturation }}<input v-model.lazy.number="color.saturation" type="range" min="0" max="3" step="0.1" /><output>{{ Math.round(color.saturation * 100) }}%</output></label>
          <template v-if="mode === 'reduced' && palette.length">
            <div class="palette">
              <label v-for="(p, i) in palette" :key="i" :title="`${t.colorNumber(i + 1)}: ${p.color}`">
                <input type="color" :value="p.color" :aria-label="t.colorNumber(i + 1)" @change="setColor(i, ($event.target as HTMLInputElement).value)" />
                <span>{{ i + 1 }} · {{ Math.round(p.share * 100) }}%</span>
              </label>
            </div>
            <label class="check"><input v-model="color.rematch" type="checkbox" />{{ t.rematch }}</label>
            <label class="line">
              {{ t.baseAndWalls }}
              <select v-model.number="color.base">
                <option v-for="(_, i) in palette" :key="i" :value="i">{{ t.colorNumber(i + 1) }}</option>
              </select>
            </label>
            <button v-if="custom" type="button" class="link" @click="custom = null">{{ t.resetColors }}</button>
          </template>
        </template>
      </section>

      <section>
        <h2>{{ t.print }}</h2>
        <div class="row three">
          <label>{{ t.longestSide }}<input v-model.lazy.number="print.sizeMm" type="number" min="10" max="2000" step="10" /></label>
          <label>{{ t.heightScale }}<input v-model.lazy.number="print.exaggeration" type="number" min="0.1" max="10" step="0.1" /></label>
          <label>{{ t.base }}<input v-model.lazy.number="print.baseMm" type="number" min="0.4" max="50" step="0.5" /></label>
        </div>
      </section>

      <footer>
        <p v-if="error" class="error" role="alert">{{ errorText(error) }}</p>
        <div v-if="progress" class="progress">
          <span>{{ t.progress[progress.label] }}</span>
          <progress :value="progress.value"></progress>
          <button type="button" @click="cancel()">{{ t.cancel }}</button>
        </div>
        <button v-else-if="!mesh || outdated" type="button" class="primary" :disabled="!dataParams || exporting" @click="generate">
          {{ !dataParams ? t.selectArea : mesh ? t.update : t.create }}
        </button>
        <template v-if="mesh && !progress && !outdated">
          <div class="source">
            <span :title="credit">{{ t.credit(credit) }}</span>
            <button type="button" class="link" @click="copyCredit">{{ copied ? t.copied : t.copy }}</button>
          </div>
          <label v-if="!exported" class="check consent">
            <input v-model="accepted" type="checkbox" />
            <span>{{ t.consent[0] }}<button type="button" class="link" @click="legal!.open('terms')">{{ t.consent[1] }}</button>{{ t.consent[2] }}</span>
          </label>
        </template>
        <div v-if="mesh && !progress" class="downloads">
          <button v-if="mode === 'reduced'" type="button" :class="{ primary: !outdated }" :disabled="blocked" @click="save('3mf')">3MF<small>{{ t.formats['3mf'] }}</small></button>
          <button type="button" :class="{ primary: !outdated && mode === 'none' }" :disabled="blocked" @click="save('stl')">STL<small>{{ t.formats.stl }}</small></button>
          <button v-if="mode !== 'none'" type="button" :class="{ primary: !outdated && mode === 'full' }" :disabled="blocked" @click="save('glb')">GLB<small>{{ t.formats.glb }}</small></button>
        </div>
        <p v-if="exporting" class="hint">{{ t.writing }}</p>
        <nav>
          <!-- <button type="button" class="link" @click="about!.open()">About</button> -->
          <button type="button" class="link" @click="legal!.open('terms')">{{ t.links.terms }}</button>
          <button type="button" class="link" @click="legal!.open('privacy')">{{ t.links.privacy }}</button>
          <button type="button" class="link" @click="legal!.open('credits')">{{ t.links.credits }}</button>
          <select v-model="language" :aria-label="t.language">
            <option v-for="(l, id) in LANGUAGES" :key="id" :value="id" :lang="l.locale">{{ l.name }}</option>
          </select>
        </nav>
      </footer>
    </aside>
    <AboutDialog ref="about" />
    <LegalDialog ref="legal" />

    <div v-if="mesh" class="segments switch">
      <button type="button" :class="{ on: pane === 'map' }" @click="pane = 'map'">{{ t.mapPane }}</button>
      <button type="button" :class="{ on: pane === 'model' }" @click="pane = 'model'">{{ t.modelPane }}</button>
    </div>
    <MapView ref="mapView" v-model:shape="shape" v-model:tool="tool" class="pane selection" />
    <div v-if="mesh" ref="modelPane" class="pane model">
      <ModelPreview :mesh="mesh" :bitmap="bitmap" :base-color="baseColor" :crisp="mode === 'reduced'" />
      <p v-if="infoText" class="info">{{ infoText }}</p>
      <p v-if="outdated && !progress" class="stale">{{ t.outdated }}</p>
    </div>
    <button v-if="mesh" type="button" class="toggle" @click="collapsed = !collapsed">{{ collapsed ? t.showModel : t.hideModel }}</button>
    <div
      class="divider" role="separator" tabindex="0" :aria-label="t.resizeSettings" :title="t.resizeHint"
      :aria-valuenow="side ?? SIDE.initial" :aria-valuemin="SIDE.min" :aria-valuemax="SIDE.max"
      @mousedown.prevent @pointerdown.left="($event.currentTarget as HTMLElement).setPointerCapture($event.pointerId)"
      @pointermove="dragDivider('side', $event)" @keydown="stepDivider('side', $event)" @dblclick="side = null"
    ></div>
    <div
      v-if="mesh && !collapsed" class="divider between" role="separator" tabindex="0" :aria-label="t.resizePanes" :title="t.resizeHint"
      :aria-valuenow="Math.round(share)"
      @mousedown.prevent @pointerdown.left="($event.currentTarget as HTMLElement).setPointerCapture($event.pointerId)"
      @pointermove="dragDivider('share', $event)" @keydown="stepDivider('share', $event)" @dblclick="share = 50"
    ></div>
  </div>
</template>
