export interface RleMask {
  size: [number, number] // [height, width]
  counts: string // COCO compressed RLE
}

export interface Step {
  parts: string[]
  connections: string[][]
  page_id: number
  step_id: number
  step_id_global: number
  part_segmentation_split: string
  masks: RleMask[]
  intrinsics: number[][][]
  extrinsics: number[][][]
}

export interface Entry {
  category: string
  name: string
  parts_ct: number
  steps: Step[]
  connection_relation: unknown
  geometric_equivalence_relation: unknown
  assembly_tree: unknown
}

export type Dataset = Entry[]
