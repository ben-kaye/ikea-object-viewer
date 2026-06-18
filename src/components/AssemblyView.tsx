import { useEffect, useRef, useState } from 'react'
import type { Entry } from '../data/types'
import { ObjViewer, type ObjViewerHandle } from './ObjViewer'
import { AssemblyTimeline } from './AssemblyTimeline'

// Wraps the 3D viewer with assembly-playback controls. Owns the React-facing
// progress/playing state; the viewer holds the live scene and is driven through
// its imperative handle so scrubbing never rebuilds the scene.
export function AssemblyView({ entry }: { entry: Entry }) {
  const viewerRef = useRef<ObjViewerHandle>(null)
  const numSteps = entry.steps.length
  // Default: fully assembled.
  const [progress, setProgress] = useState(numSteps)
  const [playing, setPlaying] = useState(false)

  // Reset to assembled when switching entries.
  useEffect(() => {
    setProgress(numSteps)
    setPlaying(false)
  }, [entry, numSteps])

  const handleScrub = (t: number) => {
    setPlaying(false)
    viewerRef.current?.pause()
    setProgress(t)
    viewerRef.current?.setProgress(t)
  }

  const handleTogglePlay = () => {
    if (playing) {
      viewerRef.current?.pause()
      setPlaying(false)
    } else {
      viewerRef.current?.play()
      // play() rewinds to 0 if it had finished; mirror that in the slider.
      if (progress >= numSteps) setProgress(0)
      setPlaying(true)
    }
  }

  return (
    <div className="assembly">
      <ObjViewer
        ref={viewerRef}
        entry={entry}
        onProgressChange={(t, ended) => {
          setProgress(t)
          if (ended) setPlaying(false)
        }}
      />
      <AssemblyTimeline
        numSteps={numSteps}
        progress={progress}
        playing={playing}
        onScrub={handleScrub}
        onTogglePlay={handleTogglePlay}
      />
    </div>
  )
}
