import { useEffect, useRef } from 'react'
import type { RleMask } from '../data/types'
import { decodeRle, maskToImageData, partColor } from '../data/rle'

// Renders all RLE masks for a step onto one canvas, each part a different colour.
export function MaskOverlay({ masks }: { masks: RleMask[] }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || masks.length === 0) return
    const [h, w] = masks[0].size
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, w, h)

    // Composite each part's mask onto an offscreen buffer.
    const composite = ctx.createImageData(w, h)
    masks.forEach((m, i) => {
      try {
        const decoded = decodeRle(m)
        const img = maskToImageData(decoded, partColor(i))
        for (let p = 0; p < img.data.length; p += 4) {
          if (img.data[p + 3] > 0) {
            composite.data[p] = img.data[p]
            composite.data[p + 1] = img.data[p + 1]
            composite.data[p + 2] = img.data[p + 2]
            composite.data[p + 3] = img.data[p + 3]
          }
        }
      } catch {
        /* skip malformed mask */
      }
    })
    ctx.putImageData(composite, 0, 0)
  }, [masks])

  if (masks.length === 0) return <p className="muted">No masks.</p>
  return <canvas ref={ref} className="mask-canvas" />
}
