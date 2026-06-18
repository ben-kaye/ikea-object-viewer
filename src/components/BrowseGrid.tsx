import { useMemo, useState } from 'react'
import type { Dataset } from '../data/types'
import { entryKey } from '../data/paths'

export function BrowseGrid({ data }: { data: Dataset }) {
  const [query, setQuery] = useState('')
  const [cat, setCat] = useState<string>('All')

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const e of data) counts.set(e.category, (counts.get(e.category) ?? 0) + 1)
    return ['All', ...[...counts.keys()].sort()]
  }, [data])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return data.filter((e) => {
      if (cat !== 'All' && e.category !== cat) return false
      if (q && !`${e.category} ${e.name}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [data, query, cat])

  return (
    <div className="browse">
      <div className="controls">
        <input
          className="search"
          placeholder="Search objects…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="chips">
          {categories.map((c) => (
            <button
              key={c}
              className={`chip ${c === cat ? 'active' : ''}`}
              onClick={() => setCat(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <span className="muted count">{filtered.length} shown</span>
      </div>

      <div className="grid">
        {filtered.map((e) => (
          <a key={entryKey(e)} className="card" href={`#/entry/${encodeURIComponent(entryKey(e))}`}>
            <span className="card-cat">{e.category}</span>
            <span className="card-name">{e.name}</span>
            <span className="card-meta">
              {e.parts_ct} parts · {e.steps.length} steps
            </span>
          </a>
        ))}
      </div>
    </div>
  )
}
