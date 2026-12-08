<script setup lang="ts">
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, FloatType, HemisphereLight, LinearFilter,
  LinearMipmapLinearFilter, Mesh, MeshDepthMaterial, MeshLambertMaterial, NearestFilter, PerspectiveCamera, Scene, SRGBColorSpace, Vector3,
  WebGLRenderer, WebGLRenderTarget,
} from 'three'
import { MapControls } from 'three/examples/jsm/controls/MapControls.js'
import { onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue'
import type { PreviewMesh } from '../lib/types'

const props = defineProps<{
  mesh: PreviewMesh | null
  bitmap: ImageBitmap | null
  baseColor: string
  crisp: boolean
}>()

const host = useTemplateRef<HTMLDivElement>('host')
const renderer = new WebGLRenderer({ antialias: true })
const scene = new Scene()
scene.background = new Color('#eef0f2')
const camera = new PerspectiveCamera(35, 1, 1, 5000)
camera.up.set(0, 0, 1)
const controls = new MapControls(camera, renderer.domElement)
controls.enableDamping = false
controls.zoomToCursor = true
controls.maxPolarAngle = Math.PI * 0.95
const sun = new DirectionalLight('#fff', 2.4)
sun.position.set(-1, 1, 1.4)
scene.add(new HemisphereLight('#fff', '#c8ccd2', 1.7), sun)

const top = new MeshLambertMaterial({ flatShading: true })
const walls = new MeshLambertMaterial({ flatShading: true, side: DoubleSide })
const model = new Mesh(new BufferGeometry(), [top, walls])
scene.add(model)

let queued = false
function draw() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => {
    queued = false
    renderer.render(scene, camera)
  })
}

const depthMesh = new Mesh(model.geometry, new MeshDepthMaterial({ side: DoubleSide }))
const depthPixel = new WebGLRenderTarget(1, 1, { type: FloatType })

/** Reads the depth from the GPU because raycasting millions of triangles is slow. */
function pointUnder(e: PointerEvent): Vector3 | null {
  const { left, top, width, height } = renderer.domElement.getBoundingClientRect()
  const x = e.clientX - left
  const y = e.clientY - top
  depthMesh.geometry = model.geometry
  camera.setViewOffset(width, height, x - 0.5, y - 0.5, 1, 1)
  renderer.setRenderTarget(depthPixel)
  renderer.render(depthMesh, camera)
  renderer.setRenderTarget(null)
  camera.clearViewOffset()
  const pixel = new Float32Array(4)
  renderer.readRenderTargetPixels(depthPixel, 0, 0, 1, 1, pixel)
  // The material writes 1 - depth, so 0 is the background.
  return pixel[0] > 0 ? new Vector3((x / width) * 2 - 1, 1 - (y / height) * 2, 1 - 2 * pixel[0]).unproject(camera) : null
}

/** Point the view rotates around, in the world and as seen from the camera. */
let pivot: { world: Vector3; view: Vector3 } | null = null

renderer.domElement.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') return
  const modifier = e.ctrlKey || e.metaKey || e.shiftKey
  if (e.button !== (modifier ? 0 : 2)) return
  const world = pointUnder(e)
  pivot = world && { world, view: world.clone().applyMatrix4(camera.matrixWorldInverse) }
})
controls.addEventListener('change', () => {
  if (pivot) {
    // The controls rotate around their target, so shift everything until the pivot is back in place.
    camera.updateMatrixWorld()
    const shift = pivot.world.clone().sub(pivot.view.clone().applyMatrix4(camera.matrixWorld))
    camera.position.add(shift)
    controls.target.add(shift)
  }
  draw()
})
controls.addEventListener('end', () => {
  if (!pivot) return
  // Panning and zooming depend on the target, so put it back on the ground in the middle of the view.
  const direction = camera.getWorldDirection(new Vector3())
  const ground = (pivot.world.z - camera.position.z) / direction.z
  const distance = Math.abs(direction.z) > 0.35 && ground > 0 ? ground : -pivot.view.z
  controls.target.copy(camera.position).addScaledVector(direction, distance)
  pivot = null
})

let framedSize = 0
function frameModel() {
  model.geometry.computeBoundingBox()
  const { min, max } = model.geometry.boundingBox!
  const size = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z)
  if (Math.abs(size - framedSize) < framedSize * 0.15) return
  framedSize = size
  controls.target.set(0, 0, max.z / 3)
  const away = size * Math.max(1, 1.05 / camera.aspect)
  camera.position.set(0, -away * 0.95, away * 1.08)
  camera.near = size / 200
  camera.far = size * 20
  camera.updateProjectionMatrix()
  controls.update()
}

watch(
  () => props.mesh,
  (m) => {
    model.geometry.dispose()
    model.geometry = new BufferGeometry()
    if (m) {
      model.geometry.setAttribute('position', new BufferAttribute(m.positions, 3))
      model.geometry.setAttribute('uv', new BufferAttribute(m.uvs, 2))
      model.geometry.setIndex(new BufferAttribute(m.index, 1))
      model.geometry.addGroup(0, m.topCount, 0)
      model.geometry.addGroup(m.topCount, m.index.length - m.topCount, 1)
      frameModel()
    }
    draw()
  },
  { immediate: true },
)

watch(
  () => [props.bitmap, props.baseColor, props.crisp] as const,
  ([bitmap, color, crisp]) => {
    if (top.map?.image !== bitmap) {
      top.map?.dispose()
      top.map = null
      if (bitmap) {
        const t = new CanvasTexture(bitmap)
        t.flipY = false
        t.colorSpace = SRGBColorSpace
        t.anisotropy = 8
        top.map = t
      }
    }
    if (top.map) {
      top.map.magFilter = crisp ? NearestFilter : LinearFilter
      top.map.minFilter = LinearMipmapLinearFilter
      top.map.needsUpdate = true
    }
    top.color.set(bitmap ? '#fff' : color)
    walls.color.set(color)
    top.needsUpdate = true
    draw()
  },
  { immediate: true },
)

let resize: ResizeObserver
onMounted(() => {
  host.value!.append(renderer.domElement)
  camera.aspect = host.value!.clientWidth / host.value!.clientHeight || 1
  framedSize = 0
  if (props.mesh) frameModel()
  resize = new ResizeObserver(([e]) => {
    const { width, height } = e.contentRect
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  })
  resize.observe(host.value!)
})
onBeforeUnmount(() => {
  resize.disconnect()
  controls.dispose()
  model.geometry.dispose()
  top.map?.dispose()
  depthPixel.dispose()
  renderer.dispose()
})
</script>

<template>
  <div ref="host" class="preview"></div>
</template>

<style scoped>
.preview { position: absolute; inset: 0; overflow: hidden; }
.preview :deep(canvas) { display: block; }
</style>
