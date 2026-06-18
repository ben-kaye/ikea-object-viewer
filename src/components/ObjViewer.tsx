import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Entry } from '../data/types'
import { listObjFiles, objPath } from '../data/paths'
import { partColor } from '../data/rle'

interface PartRecord {
  object: THREE.Object3D
  materials: THREE.MeshStandardMaterial[]
  // Centre of the part in group-local coords, used to place the hover label.
  anchor: THREE.Vector3
  // Sampled surface points (same frame as anchor) used to find the silhouette
  // point nearest the label so the leader line touches the part's outline.
  samples: THREE.Vector3[]
}

const cssColor = (i: number) => {
  const [r, g, b] = partColor(i)
  return `rgb(${r}, ${g}, ${b})`
}

export function ObjViewer({ entry }: { entry: Entry }) {
  const [files, setFiles] = useState<string[]>([])
  const [focused, setFocused] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const mountRef = useRef<HTMLDivElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const lineRef = useRef<SVGLineElement>(null)

  // Per-part records, indexed by part index. Lives across renders so the focus
  // and hover effects can mutate materials without rebuilding the scene.
  const partsRef = useRef<PartRecord[]>([])
  const hoveredRef = useRef<number | null>(null)
  const focusedRef = useRef<number | null>(null)
  const applyFocusRef = useRef<((f: number | null) => void) | null>(null)

  useEffect(() => {
    setFocused(null)
    listObjFiles(entry).then(setFiles)
  }, [entry])

  // Build the scene once per entry. All parts are always loaded; focus and
  // hover are applied afterwards by separate effects / the render loop.
  useEffect(() => {
    const mount = mountRef.current
    if (!mount || files.length === 0) return

    const width = mount.clientWidth || 640
    const height = 420
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xf5f5f3)
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.001, 1000)
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(window.devicePixelRatio)
    renderer.setSize(width, height)
    // Sort ghosted (transparent) parts front-to-back instead of three's default
    // back-to-front. Combined with depthWrite=true on dimmed parts, the nearest
    // ghost surface writes depth first and farther layers fail the depth test —
    // so each pixel shows a single uniform veil instead of compounding alpha.
    renderer.setTransparentSort((a, b) => {
      if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder
      if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder
      if (a.z !== b.z) return a.z - b.z
      return a.id - b.id
    })
    mount.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xffffff, 0.65))
    const key = new THREE.DirectionalLight(0xffffff, 0.85)
    key.position.set(1, 1, 1)
    scene.add(key)
    const fill = new THREE.DirectionalLight(0xffffff, 0.4)
    fill.position.set(-1, 0.5, -1)
    scene.add(fill)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true

    // Group holds parts in their shared (assembly) coordinate frame.
    const group = new THREE.Group()
    scene.add(group)

    const parts: PartRecord[] = []
    partsRef.current = parts

    let frame = 0
    let disposed = false
    let loaded = 0
    setError(null)
    const loader = new OBJLoader()

    const recomputeAnchors = () => {
      for (const part of parts) {
        if (!part) continue
        part.object.updateWorldMatrix(true, true)
        const box = new THREE.Box3().setFromObject(part.object)
        if (!box.isEmpty()) box.getCenter(part.anchor)
        // Sample surface points in the same (world) frame as the anchor. Cap
        // the total so per-frame projection stays cheap.
        const samples: THREE.Vector3[] = []
        const budget = 160
        part.object.traverse((c) => {
          const mesh = c as THREE.Mesh
          if (!mesh.isMesh) return
          const pos = mesh.geometry.getAttribute('position')
          if (!pos) return
          const stride = Math.max(1, Math.ceil(pos.count / budget))
          const v = new THREE.Vector3()
          for (let i = 0; i < pos.count; i += stride) {
            v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
            samples.push(v.clone())
          }
        })
        part.samples = samples
      }
    }

    const fitCamera = () => {
      const box = new THREE.Box3().setFromObject(group)
      if (box.isEmpty()) return
      const size = box.getSize(new THREE.Vector3()).length()
      const center = box.getCenter(new THREE.Vector3())
      // Re-center the whole group so parts keep their relative positions.
      group.position.sub(center)
      camera.position.set(size * 0.7, size * 0.5, size * 0.9 || 5)
      camera.near = (size || 1) / 100
      camera.far = (size || 1) * 100
      camera.updateProjectionMatrix()
      controls.target.set(0, 0, 0)
      controls.update()
      recomputeAnchors()
    }

    files.forEach((file) => {
      const idx = files.indexOf(file)
      loader.load(
        objPath(entry, file),
        (obj) => {
          if (disposed) return
          const materials: THREE.MeshStandardMaterial[] = []
          const [r, g, b] = partColor(idx)
          obj.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              const mesh = c as THREE.Mesh
              mesh.userData.partIdx = idx
              const mat = new THREE.MeshStandardMaterial({
                color: new THREE.Color(r / 255, g / 255, b / 255),
                metalness: 0.1,
                roughness: 0.75,
              })
              mesh.material = mat
              materials.push(mat)
            }
          })
          group.add(obj)
          parts[idx] = { object: obj, materials, anchor: new THREE.Vector3(), samples: [] }
          loaded += 1
          if (loaded === files.length) {
            fitCamera()
            applyFocus(focusedRef.current)
          }
        },
        undefined,
        () => !disposed && setError(`Could not load ${file}`),
      )
    })

    // Dim every part except the focused one (null = all at full opacity).
    const applyFocus = (focus: number | null) => {
      parts.forEach((part, i) => {
        if (!part) return
        const dim = focus !== null && i !== focus
        for (const mat of part.materials) {
          mat.opacity = dim ? 0.15 : 1
          mat.transparent = dim
          // Keep depth writes on even when dimmed so ghosted parts occlude one
          // another — only the front-most surface shows per pixel (the renderer's
          // transparent sort is set front-to-back), giving a uniform veil instead
          // of alpha compounding where parts overlap.
          mat.depthWrite = true
          // Toggling `transparent` at runtime is a no-op since three r148 unless
          // the material is flagged dirty — without this the blend never enables
          // and dimmed parts stay fully opaque. (three.js issue #25307)
          mat.needsUpdate = true
        }
      })
    }
    // Expose so the focus effect can call into this scene instance.
    applyFocusRef.current = applyFocus

    // Raycasting for hover + click.
    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    let downX = 0
    let downY = 0

    const pickAt = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect()
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(ndc, camera)
      const hits = raycaster.intersectObjects(group.children, true)
      for (const hit of hits) {
        const idx = hit.object.userData.partIdx
        if (typeof idx === 'number') return idx
      }
      return null
    }

    const onPointerMove = (e: PointerEvent) => {
      const idx = pickAt(e.clientX, e.clientY)
      hoveredRef.current = idx
      renderer.domElement.style.cursor = idx !== null ? 'pointer' : 'default'
    }
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX
      downY = e.clientY
    }
    const onPointerUp = (e: PointerEvent) => {
      // Ignore drags (orbit) — only treat near-stationary clicks as selection.
      if (Math.abs(e.clientX - downX) > 4 || Math.abs(e.clientY - downY) > 4) return
      const idx = pickAt(e.clientX, e.clientY)
      if (idx !== null) setFocused((cur) => (cur === idx ? null : idx))
    }
    const onPointerLeave = () => {
      hoveredRef.current = null
    }
    const el = renderer.domElement
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('pointerleave', onPointerLeave)

    const worldAnchor = new THREE.Vector3()
    const proj = new THREE.Vector3()
    const updateLabel = () => {
      const label = labelRef.current
      const line = lineRef.current
      const idx = hoveredRef.current
      const part = idx !== null ? parts[idx] : null
      if (!label || !line) return
      if (idx === null || !part) {
        label.style.display = 'none'
        line.style.display = 'none'
        return
      }
      // Project the part anchor (already world-space) to canvas pixel coords.
      worldAnchor.copy(part.anchor)
      worldAnchor.project(camera)
      const px = (worldAnchor.x * 0.5 + 0.5) * width
      const py = (-worldAnchor.y * 0.5 + 0.5) * height

      // Project every sample once, and find the silhouette's supporting point
      // in the label direction (up-and-right) — its furthest extent that way.
      // dir points up-right in screen space (y grows downward).
      const dx = 0.55
      const dy = -0.84
      let supX = px
      let supY = py
      let supDot = -Infinity
      for (const s of part.samples) {
        proj.copy(s).project(camera)
        const qx = (proj.x * 0.5 + 0.5) * width
        const qy = (-proj.y * 0.5 + 0.5) * height
        const dot = qx * dx + qy * dy
        if (dot > supDot) {
          supDot = dot
          supX = qx
          supY = qy
        }
      }
      // Anchor the label just beyond the hull's supporting point, so it always
      // sits outside the part's silhouette. The line starts here.
      const margin = 72
      const sx = Math.min(Math.max(supX + dx * margin, 4), width - 90)
      const sy = Math.min(Math.max(supY + dy * margin, 4), height - 16)
      const lx = sx
      const ly = Math.max(sy - 12, 4)
      // Leader target = the silhouette's outermost point in the label direction
      // (the point on the outline the label was pushed out beyond).
      const tx = supX
      const ty = supY
      const color = cssColor(idx)
      label.style.display = 'block'
      label.style.left = `${lx}px`
      label.style.top = `${ly}px`
      label.style.borderColor = color
      label.textContent = `Part ${idx + 1}`
      line.style.display = 'block'
      line.setAttribute('x1', String(sx))
      line.setAttribute('y1', String(sy))
      line.setAttribute('x2', String(tx))
      line.setAttribute('y2', String(ty))
      line.setAttribute('stroke', color)
    }

    const animate = () => {
      frame = requestAnimationFrame(animate)
      controls.update()
      updateLabel()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('pointerleave', onPointerLeave)
      controls.dispose()
      renderer.dispose()
      mount.removeChild(renderer.domElement)
      partsRef.current = []
      applyFocusRef.current = null
    }
  }, [entry, files])

  // Bridge between the React `focused` state and the live scene's applyFocus.
  useEffect(() => {
    focusedRef.current = focused
    applyFocusRef.current?.(focused)
  }, [focused])

  if (files.length === 0) return <p className="muted">No part meshes found.</p>

  return (
    <div className="obj">
      <div className="obj-files">
        <button
          className={`chip ${focused === null ? 'active' : ''}`}
          onClick={() => setFocused(null)}
        >
          Assembled ({files.length})
        </button>
        {files.map((f, i) => (
          <button
            key={f}
            className={`chip ${i === focused ? 'active' : ''}`}
            onClick={() => setFocused((cur) => (cur === i ? null : i))}
          >
            <span className="chip-swatch" style={{ background: cssColor(i) }} />
            Part {i + 1}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      <div ref={mountRef} className="obj-canvas">
        <svg className="obj-overlay">
          <line ref={lineRef} className="obj-leader" />
        </svg>
        <div ref={labelRef} className="obj-label" />
      </div>
    </div>
  )
}
