import type { RleMask } from './types'

// Decode a COCO compressed-RLE `counts` string into an array of run lengths.
// Port of cocoapi's rleFrString (LEB128-style, 5 bits/char, delta-from-2-back).
function decodeCounts(s: string): number[] {
  const cnts: number[] = []
  let p = 0
  while (p < s.length) {
    let x = 0
    let k = 0
    let more = 1
    let c = 0
    while (more) {
      c = s.charCodeAt(p) - 48
      x |= (c & 0x1f) << (5 * k)
      more = c & 0x20
      p += 1
      k += 1
      if (!more && c & 0x10) x |= -1 << (5 * k)
    }
    if (cnts.length > 2) x += cnts[cnts.length - 2]
    cnts.push(x)
  }
  return cnts
}

export interface DecodedMask {
  width: number
  height: number
  // 1 where the mask is set, 0 otherwise; row-major (y * width + x)
  data: Uint8Array
}

export function decodeRle(mask: RleMask): DecodedMask {
  const [h, w] = mask.size
  const runs = decodeCounts(mask.counts)
  const out = new Uint8Array(h * w)
  // RLE is column-major (Fortran). Runs alternate starting with 0 (off).
  let idx = 0
  let val = 0
  for (const run of runs) {
    if (val) {
      for (let i = 0; i < run; i++) {
        const lin = idx + i // column-major linear index
        const x = Math.floor(lin / h)
        const y = lin % h
        out[y * w + x] = 1
      }
    }
    idx += run
    val ^= 1
  }
  return { width: w, height: h, data: out }
}

// Paint a decoded mask onto a canvas, tinted with the given RGB colour.
export function maskToImageData(
  decoded: DecodedMask,
  rgb: [number, number, number],
  alpha = 180,
): ImageData {
  const { width, height, data } = decoded
  const img = new ImageData(width, height)
  for (let i = 0; i < data.length; i++) {
    if (data[i]) {
      const o = i * 4
      img.data[o] = rgb[0]
      img.data[o + 1] = rgb[1]
      img.data[o + 2] = rgb[2]
      img.data[o + 3] = alpha
    }
  }
  return img
}

// Convert HSL (h in degrees, s/l in 0..1) to an 8-bit RGB triple.
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const hp = ((h % 360) + 360) % 360 / 60
  const x = c * (1 - Math.abs((hp % 2) - 1))
  let r = 0, g = 0, b = 0
  if (hp < 1) [r, g, b] = [c, x, 0]
  else if (hp < 2) [r, g, b] = [x, c, 0]
  else if (hp < 3) [r, g, b] = [0, c, x]
  else if (hp < 4) [r, g, b] = [0, x, c]
  else if (hp < 5) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  const m = l - c / 2
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ]
}

// Distinct colours for part indices, generated via the golden-angle hue
// sequence so no two part indices collide within a model. Slightly vary
// lightness across triads to separate hues that land close together.
const GOLDEN_ANGLE = 137.508
export const partColor = (i: number): [number, number, number] => {
  const hue = (i * GOLDEN_ANGLE) % 360
  const lightness = 0.55 - (i % 3) * 0.07
  return hslToRgb(hue, 0.65, lightness)
}
