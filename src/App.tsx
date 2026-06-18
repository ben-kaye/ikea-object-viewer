import { useDataset } from './data/useDataset'
import { useHashRoute } from './useHashRoute'
import { entryKey } from './data/paths'
import { BrowseGrid } from './components/BrowseGrid'
import { EntryDetail } from './components/EntryDetail'

export function App() {
  const { data, error, loading } = useDataset()
  const route = useHashRoute()

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#/">IKEA-Manual Dataset Viewer</a>
        {data && <span className="muted">{data.length} objects</span>}
      </header>
      <main className="content">
        {loading && <p className="status">Loading dataset…</p>}
        {error && <p className="status error">{error}</p>}
        {data && <Router data={data} route={route} />}
      </main>
    </div>
  )
}

function Router({ data, route }: { data: ReturnType<typeof useDataset>['data'] & {}; route: string }) {
  if (route.startsWith('entry/')) {
    const key = route.slice('entry/'.length)
    const entry = data.find((e) => entryKey(e) === decodeURIComponent(key))
    if (entry) return <EntryDetail entry={entry} />
    return <p className="status error">Entry not found: {key}</p>
  }
  return <BrowseGrid data={data} />
}
