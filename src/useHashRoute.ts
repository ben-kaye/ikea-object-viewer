import { useEffect, useState } from 'react'

// Returns the current hash route, e.g. "entry/Bench/applaro" (without leading #/).
export function useHashRoute(): string {
  const read = () => window.location.hash.replace(/^#\/?/, '')
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => setRoute(read())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function navigate(to: string) {
  window.location.hash = `#/${to}`
}
