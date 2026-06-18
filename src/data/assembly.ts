import * as THREE from 'three'
import type { Entry } from './types'

// Step index at which each part id first snaps into place. A part's place-step
// is the first step whose `parts` list mentions it. Grouped tokens like "0,1,2"
// (a sub-assembly already built in earlier steps) are split on "," but, because
// each member was already seen, they don't re-trigger a later fly-in. Parts
// never referenced default to step 0 (present from the start).
export function computePlaceSteps(entry: Entry): number[] {
  const place = new Array<number>(entry.parts_ct).fill(0)
  const seen = new Set<number>()
  entry.steps.forEach((step, s) => {
    for (const token of step.parts) {
      for (const idStr of token.split(',')) {
        const id = Number(idStr)
        if (Number.isInteger(id) && id >= 0 && id < place.length && !seen.has(id)) {
          seen.add(id)
          place[id] = s
        }
      }
    }
  })
  return place
}

// Per-part neighbour list parsed from `connection_relation`, an undirected edge
// list of [a, b] part-id pairs. The field is typed `unknown`, so every entry is
// validated as a 2-number array before use; malformed data yields empty lists.
export function buildAdjacency(entry: Entry): number[][] {
  const adj: number[][] = Array.from({ length: entry.parts_ct }, () => [])
  const rel = entry.connection_relation
  if (!Array.isArray(rel)) return adj
  for (const edge of rel) {
    if (!Array.isArray(edge) || edge.length < 2) continue
    const a = Number(edge[0])
    const b = Number(edge[1])
    if (!Number.isInteger(a) || !Number.isInteger(b)) continue
    if (a < 0 || a >= adj.length || b < 0 || b >= adj.length) continue
    if (!adj[a].includes(b)) adj[a].push(b)
    if (!adj[b].includes(a)) adj[b].push(a)
  }
  return adj
}

export const easeInOutCubic = (x: number): number =>
  x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2

// Minimal interface so this stays decoupled from the viewer's PartRecord.
interface OffsetPart {
  object: THREE.Object3D
  assembledPos: THREE.Vector3
  offset: THREE.Vector3
  placeStep: number
}

// Compute each part's exploded start position into `part.offset`: slide back
// toward the parts it's joined to in its own step, snapped to the dominant
// world axis; the step-0 hub part is frozen in place. Writes offsets in place.
export function computeOffsets(
  parts: OffsetPart[],
  adjacency: number[][],
  group: THREE.Object3D,
  entry: Entry,
): void {
  const groupBox = new THREE.Box3().setFromObject(group)
  if (groupBox.isEmpty()) return
  const groupCenter = groupBox.getCenter(new THREE.Vector3())
  const modelSize = groupBox.getSize(new THREE.Vector3()).length() || 1

  const centroids: THREE.Vector3[] = []
  parts.forEach((part, i) => {
    if (!part) return
    const c = new THREE.Box3().setFromObject(part.object).getCenter(new THREE.Vector3())
    c.sub(group.position) // world-space box → group-local
    centroids[i] = c
  })

  // Hub = the step-0 part the most other parts bolt onto, frozen as the anchor.
  const deg = new Array<number>(parts.length).fill(0)
  for (const conn of entry.steps[0]?.connections ?? []) {
    for (const token of conn) {
      for (const idStr of token.split(',')) {
        const id = Number(idStr)
        if (Number.isInteger(id) && id >= 0 && id < deg.length) deg[id]++
      }
    }
  }
  let hub = -1
  let hubDeg = -1
  parts.forEach((part, i) => {
    if (!part || part.placeStep !== 0) return
    if (deg[i] > hubDeg) {
      hubDeg = deg[i]
      hub = i
    }
  })

  // Per-part counterparts: the OTHER parts it is joined to in the step it
  // installs at, read from that step's `connections` (the joints actually made
  // then), not the lifetime adjacency. A connection group lists part tokens
  // bolted together; if part i is in a group, the rest are its counterparts.
  const stepCounterparts = (i: number, p: number): number[] => {
    const out = new Set<number>()
    const ids = (token: string) =>
      token.split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < parts.length)
    for (const conn of entry.steps[p]?.connections ?? []) {
      const members = conn.flatMap(ids)
      if (!members.includes(i)) continue
      for (const m of members) if (m !== i) out.add(m)
    }
    return [...out]
  }

  parts.forEach((part, i) => {
    if (!part) return
    const p = part.placeStep

    if (i === hub) {
      part.offset.copy(part.assembledPos) // frozen anchor
      return
    }
    // Prefer the counterparts joined in this very step; fall back to lifetime
    // neighbours already placed; then any neighbour.
    const stepTargets = stepCounterparts(i, p).filter((n) => centroids[n])
    const neighbours = adjacency[i] ?? []
    const placed = neighbours.filter((n) => parts[n] && parts[n].placeStep < p)
    const targets = (
      stepTargets.length ? stepTargets : placed.length ? placed : neighbours
    ).filter((n) => centroids[n])

    const dir = new THREE.Vector3()
    if (targets.length) {
      const mean = new THREE.Vector3()
      for (const n of targets) mean.add(centroids[n])
      mean.divideScalar(targets.length)
      dir.copy(centroids[i]).sub(mean)
    } else {
      dir.copy(centroids[i]).sub(groupCenter).add(group.position)
    }
    if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0)

    // Snap to the single dominant world axis so the part slides straight in
    // along x, y, or z rather than along a diagonal.
    const ax = Math.abs(dir.x), ay = Math.abs(dir.y), az = Math.abs(dir.z)
    if (ax >= ay && ax >= az) dir.set(Math.sign(dir.x) || 1, 0, 0)
    else if (ay >= az) dir.set(0, Math.sign(dir.y) || 1, 0)
    else dir.set(0, 0, Math.sign(dir.z) || 1)

    const stagger = 1 + 0.35 * p
    part.offset.copy(part.assembledPos).addScaledVector(dir, modelSize * 0.6 * stagger)
  })
}
