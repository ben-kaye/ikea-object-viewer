import { useState } from 'react'

export function JsonTree({ label, value }: { label: string; value: unknown }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="jsontree">
      <button className="disclosure" onClick={() => setOpen((o) => !o)}>
        <span className="caret">{open ? '▾' : '▸'}</span> {label}
      </button>
      {open && <pre className="json">{JSON.stringify(value, null, 2)}</pre>}
    </div>
  )
}
