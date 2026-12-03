/**
 * Just enough OKLCH to derive a palette from three seed colours: hex in,
 * hex out, so every derived value is an ordinary colour a native picker and
 * an exported theme can both hold.
 */

export interface Oklch {
  l: number
  c: number
  h: number
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

export function normalizeHex(value: string): string | null {
  const v = value.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{3}$/.test(v)) {
    return `#${v[0]}${v[0]}${v[1]}${v[1]}${v[2]}${v[2]}`
  }
  if (/^[0-9a-f]{6}$/.test(v)) return `#${v}`
  return null
}

function hexToRgb(hex: string): [number, number, number] {
  const h = normalizeHex(hex) ?? '#000000'
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ]
}

const toLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
const toGamma = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055

export function hexToOklch(hex: string): Oklch {
  const [r, g, b] = hexToRgb(hex).map(toLinear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  const c = Math.sqrt(A * A + B * B)
  const h = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360
  return { l: L, c, h }
}

function oklchToLinearRgb({ l, c, h }: Oklch): [number, number, number] {
  const a = c * Math.cos((h * Math.PI) / 180)
  const b = c * Math.sin((h * Math.PI) / 180)
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ]
}

/** Back to hex, pulling chroma in until the colour fits sRGB. */
export function oklchToHex(color: Oklch): string {
  let c = color.c
  let rgb = oklchToLinearRgb({ ...color, l: clamp01(color.l), c })
  for (let i = 0; i < 24 && rgb.some((v) => v < -1e-4 || v > 1 + 1e-4); i++) {
    c *= 0.9
    rgb = oklchToLinearRgb({ ...color, l: clamp01(color.l), c })
  }
  return `#${rgb
    .map((v) =>
      Math.round(clamp01(toGamma(clamp01(v))) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

/** Shift a colour's lightness, keeping its hue and chroma. */
export function shiftLightness(hex: string, delta: number): string {
  const c = hexToOklch(hex)
  return oklchToHex({ ...c, l: c.l + delta })
}

/** Mix two colours in OKLab, `t` of the way from `a` to `b`. */
export function mix(a: string, b: string, t: number): string {
  const ca = hexToOklch(a)
  const cb = hexToOklch(b)
  // Interpolate in Lab (not LCh) so a mix toward grey never swings hue.
  const toLab = (x: Oklch) => [
    x.l,
    x.c * Math.cos((x.h * Math.PI) / 180),
    x.c * Math.sin((x.h * Math.PI) / 180),
  ]
  const [la, aa, ba] = toLab(ca)
  const [lb, ab, bb] = toLab(cb)
  const L = la + (lb - la) * t
  const A = aa + (ab - aa) * t
  const B = ba + (bb - ba) * t
  return oklchToHex({
    l: L,
    c: Math.sqrt(A * A + B * B),
    h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360,
  })
}

/** WCAG contrast ratio between two hex colours. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, b] = hexToRgb(hex).map(toLinear)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
