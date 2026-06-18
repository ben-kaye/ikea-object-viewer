import type { Entry, Step } from './types'

const enc = (s: string) => s.split('/').map(encodeURIComponent).join('/')

export function entryKey(e: { category: string; name: string }) {
  return `${e.category}/${e.name}`
}

const base = (e: Entry, root: string) =>
  `/dataset/${root}/${enc(e.category)}/${enc(e.name)}`

export const pdfPath = (e: Entry) => `${base(e, 'pdfs')}/0.pdf`
export const maskPath = (e: Entry, s: Step) =>
  `${base(e, 'mask')}/step_${s.step_id}_mask.png`
export const lineSegPath = (e: Entry, s: Step) =>
  `${base(e, 'line_seg')}/step_${s.step_id}.svg`
export const partsDir = (e: Entry) => `${enc(e.category)}/${enc(e.name)}`
export const objPath = (e: Entry, file: string) =>
  `/dataset/parts/${partsDir(e)}/${file}`

export async function listObjFiles(e: Entry): Promise<string[]> {
  const res = await fetch(`/dataset-list/parts/${partsDir(e)}`)
  if (!res.ok) return []
  const items: { name: string; dir: boolean }[] = await res.json()
  return items
    .filter((i) => !i.dir && i.name.toLowerCase().endsWith('.obj'))
    .map((i) => i.name)
    .sort()
}
