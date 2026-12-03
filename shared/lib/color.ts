/**
 * Pure color math, shared by the token derivation (`src/lib/theme-tokens.ts`)
 * and the Theme 2.0 validators (`shared/lib/theme-2-schema.ts`). Self-contained
 * (no imports) so it sits cleanly below the shared → src boundary: src may import
 * from shared, never the reverse.
 */

/** Parse `#rgb` / `#rrggbb` to an `[r, g, b]` triple, or null if not a hex color. */
export function parseHex(hex: string): [number, number, number] | null {
  if (!hex.startsWith('#')) return null
  const h = hex.replace('#', '')
  const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h
  // Reject malformed hex up front — parseInt('0g', 16) silently returns 0, so
  // "#0g0000" would otherwise parse as a valid color.
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null
  const r = parseInt(full.slice(0, 2), 16)
  const g = parseInt(full.slice(2, 4), 16)
  const b = parseInt(full.slice(4, 6), 16)
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null
  return [r, g, b]
}

/** WCAG relative luminance of a hex color (0–1). Non-hex falls back to 0.5. */
export function relativeLuminance(hex: string): number {
  const rgb = parseHex(hex)
  if (!rgb) return 0.5
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
