import { useEffect, useState } from 'react'
import type { Dataset } from './types'

let cache: Dataset | null = null
let inflight: Promise<Dataset> | null = null

function load(): Promise<Dataset> {
  if (cache) return Promise.resolve(cache)
  if (!inflight) {
    inflight = fetch('/dataset/main_data.json')
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to load dataset (${r.status})`)
        return r.json()
      })
      .then((d: Dataset) => {
        cache = d
        return d
      })
  }
  return inflight
}

export function useDataset() {
  const [data, setData] = useState<Dataset | null>(cache)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    load()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(String(e)))
    return () => {
      alive = false
    }
  }, [])

  return { data, error, loading: !data && !error }
}
