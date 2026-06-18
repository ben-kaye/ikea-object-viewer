import type { Entry, Step } from '../data/types'
import { maskPath, lineSegPath } from '../data/paths'
import { MaskOverlay } from './MaskOverlay'
import { JsonTree } from './JsonTree'

export function StepCard({
  entry,
  step,
  onOpenPage,
}: {
  entry: Entry
  step: Step
  onOpenPage: (page: number) => void
}) {
  return (
    <div className="step">
      <div className="step-head">
        <h3>Step {step.step_id}</h3>
        <button className="link" onClick={() => onOpenPage(step.page_id + 1)}>
          page {step.page_id} →
        </button>
        <span className="tag">{step.part_segmentation_split}</span>
      </div>

      <div className="step-facts">
        <div>
          <span className="k">parts</span>
          <span className="v">{step.parts.join(', ')}</span>
        </div>
        <div>
          <span className="k">connections</span>
          <span className="v">
            {step.connections.map((c) => `[${c.join('–')}]`).join(' ') || '—'}
          </span>
        </div>
      </div>

      <div className="step-media">
        <figure>
          <figcaption>Mask</figcaption>
          <img loading="lazy" src={maskPath(entry, step)} alt={`step ${step.step_id} mask`} />
        </figure>
        <figure>
          <figcaption>Line segmentation</figcaption>
          <img loading="lazy" src={lineSegPath(entry, step)} alt={`step ${step.step_id} line seg`} />
        </figure>
        <figure>
          <figcaption>Decoded RLE overlay</figcaption>
          <MaskOverlay masks={step.masks} />
        </figure>
      </div>

      <div className="step-json">
        <JsonTree label={`intrinsics (${step.intrinsics.length})`} value={step.intrinsics} />
        <JsonTree label={`extrinsics (${step.extrinsics.length})`} value={step.extrinsics} />
      </div>
    </div>
  )
}
