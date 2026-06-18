import { useState } from 'react'
import type { Entry } from '../data/types'
import { pdfPath } from '../data/paths'
import { JsonTree } from './JsonTree'
import { StepCard } from './StepCard'
import { PdfViewer } from './PdfViewer'
import { AssemblyView } from './AssemblyView'

type Tab = 'overview' | 'steps' | 'pdf'

export function EntryDetail({ entry }: { entry: Entry }) {
  const [tab, setTab] = useState<Tab>('overview')
  const [pdfPage, setPdfPage] = useState<number | undefined>()

  const openPage = (page: number) => {
    setPdfPage(page)
    setTab('pdf')
  }

  const tabs: [Tab, string][] = [
    ['overview', 'Overview'],
    ['steps', `Steps (${entry.steps.length})`],
    ['pdf', 'Manual'],
  ]

  return (
    <div className="detail">
      <a className="back" href="#/">← all objects</a>
      <div className="detail-head">
        <span className="card-cat">{entry.category}</span>
        <h1>{entry.name}</h1>
        <span className="muted">{entry.parts_ct} parts · {entry.steps.length} steps</span>
      </div>

      <nav className="tabs">
        {tabs.map(([t, label]) => (
          <button
            key={t}
            className={`tab ${tab === t ? 'active' : ''}`}
            onClick={() => setTab(t)}
          >
            {label}
          </button>
        ))}
      </nav>

      <section className="tabpanel">
        {tab === 'overview' && (
          <div className="overview">
            <div className="overview-3d">
              <h2 className="section-label">Assembly</h2>
              <AssemblyView entry={entry} />
            </div>
            <dl className="facts">
              <dt>Category</dt><dd>{entry.category}</dd>
              <dt>Name</dt><dd>{entry.name}</dd>
              <dt>Primitive parts</dt><dd>{entry.parts_ct}</dd>
              <dt>Steps</dt><dd>{entry.steps.length}</dd>
            </dl>
            <JsonTree label="connection_relation" value={entry.connection_relation} />
            <JsonTree label="geometric_equivalence_relation" value={entry.geometric_equivalence_relation} />
            <JsonTree label="assembly_tree" value={entry.assembly_tree} />
          </div>
        )}

        {tab === 'steps' && (
          <div className="steps">
            {entry.steps.map((s) => (
              <StepCard key={s.step_id_global} entry={entry} step={s} onOpenPage={openPage} />
            ))}
          </div>
        )}

        {tab === 'pdf' && <PdfViewer url={pdfPath(entry)} jumpToPage={pdfPage} />}
      </section>
    </div>
  )
}
