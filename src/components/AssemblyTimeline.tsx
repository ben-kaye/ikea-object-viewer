import { useRef, useState } from 'react'

interface AssemblyTimelineProps {
  numSteps: number
  progress: number
  playing: boolean
  onScrub: (t: number) => void
  onTogglePlay: () => void
}

export function AssemblyTimeline({
  numSteps,
  progress,
  playing,
  onScrub,
  onTogglePlay,
}: AssemblyTimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  // While the user drags, the handle moves freely; on release it snaps to the
  // nearest keyframe. We keep the live drag value locally so the visual handle
  // can sit between keyframes during the drag.
  const [drag, setDrag] = useState<number | null>(null)

  if (numSteps < 1) return null

  // Keyframes are the discrete assembled states: step 1 done .. step N done.
  // Rendered as dots along the track, e.g. for 2 steps:  --- O ---- O
  const keyframes = Array.from({ length: numSteps }, (_, i) => i + 1)

  // Map a progress value (0..numSteps) to a track fraction (0..1) and back.
  const toFrac = (v: number) => v / numSteps
  const fromClientX = (clientX: number) => {
    const rect = trackRef.current!.getBoundingClientRect()
    const frac = (clientX - rect.left) / rect.width
    return Math.max(0, Math.min(numSteps, frac * numSteps))
  }
  const nearestKeyframe = (v: number) =>
    keyframes.reduce((best, k) =>
      Math.abs(k - v) < Math.abs(best - v) ? k : best,
    keyframes[0])

  const value = drag ?? progress
  const step = Math.min(numSteps, Math.round(value))

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    const v = fromClientX(e.clientX)
    setDrag(v)
    onScrub(v)
  }
  const handlePointerMove = (e: React.PointerEvent) => {
    if (drag === null) return
    const v = fromClientX(e.clientX)
    setDrag(v)
    onScrub(v)
  }
  const handlePointerUp = (e: React.PointerEvent) => {
    if (drag === null) return
    e.currentTarget.releasePointerCapture(e.pointerId)
    const snapped = nearestKeyframe(fromClientX(e.clientX))
    setDrag(null)
    onScrub(snapped)
  }

  return (
    <div className="timeline">
      <button className="timeline-play" onClick={onTogglePlay}>
        {playing ? '❚❚ Pause' : '▶ Play'}
      </button>

      <div
        className="timeline-track"
        ref={trackRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <div className="timeline-rail" />
        <div
          className="timeline-fill"
          style={{ width: `${toFrac(value) * 100}%` }}
        />
        {keyframes.map((k) => (
          <button
            key={k}
            type="button"
            className={`timeline-keyframe${value >= k - 0.001 ? ' is-reached' : ''}`}
            style={{ left: `${toFrac(k) * 100}%` }}
            title={`Step ${k}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onScrub(k)}
          />
        ))}
        <div
          className="timeline-handle"
          style={{ left: `${toFrac(value) * 100}%` }}
        />
      </div>

      <span className="timeline-readout">
        Step {step} of {numSteps}
      </span>
    </div>
  )
}
