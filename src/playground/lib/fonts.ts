/**
 * The typefaces the playground offers, and loading them on demand from
 * Google Fonts or, for a self-hosted face, from `public/fonts`. A theme stores the CSS `font-family` value; this list only
 * maps that value back to a name and a stylesheet.
 */

export const FontCategory = {
  Sans: 'Sans',
  Serif: 'Serif',
  Mono: 'Mono',
} as const
export type FontCategory = (typeof FontCategory)[keyof typeof FontCategory]

export interface FontOption {
  name: string
  /** The `font-family` value a theme stores. */
  family: string
  category: FontCategory
  /** The Google Fonts `family=` spec, or null for a system or self-hosted face. */
  google: string | null
  /** A self-hosted variable face: its file under `public/` and its weight range. */
  local?: { url: string; weight: string }
}

const SANS_FALLBACK = 'ui-sans-serif, system-ui, sans-serif'
const SERIF_FALLBACK = 'ui-serif, Georgia, serif'
const MONO_FALLBACK = 'ui-monospace, SFMono-Regular, Menlo, monospace'

const sans = (name: string, axes = 'wght@300..800'): FontOption => ({
  name,
  family: `"${name}", ${SANS_FALLBACK}`,
  category: FontCategory.Sans,
  google: `${name.replaceAll(' ', '+')}:${axes}`,
})
const serif = (name: string, axes = 'wght@300..800'): FontOption => ({
  name,
  family: `"${name}", ${SERIF_FALLBACK}`,
  category: FontCategory.Serif,
  google: `${name.replaceAll(' ', '+')}:${axes}`,
})
const mono = (name: string, axes = 'wght@300..700'): FontOption => ({
  name,
  family: `"${name}", ${MONO_FALLBACK}`,
  category: FontCategory.Mono,
  google: `${name.replaceAll(' ', '+')}:${axes}`,
})

export const FONTS: readonly FontOption[] = [
  {
    name: 'System',
    family: SANS_FALLBACK,
    category: FontCategory.Sans,
    google: null,
  },
  // Intentface's own face (a derivative of TASA Orbiter, SIL OFL 1.1; the
  // licence and notice sit next to the file).
  {
    name: 'Intent Sans',
    family: `"Intent Sans", "Helvetica Neue", Arial, ${SANS_FALLBACK}`,
    category: FontCategory.Sans,
    google: null,
    local: { url: '/fonts/IntentSans-VF.woff2', weight: '300 900' },
  },
  // The grotesk every Mac and iPhone has, Arial elsewhere: the nearest to
  // Söhne and the other Akzidenz-like brand faces without a download.
  {
    name: 'Helvetica',
    family: `"Helvetica Neue", Helvetica, Arial, ${SANS_FALLBACK}`,
    category: FontCategory.Sans,
    google: null,
  },
  sans('Inter', 'wght@300..800'),
  sans('Geist', 'wght@300..800'),
  sans('DM Sans', 'wght@300..800'),
  sans('Manrope', 'wght@300..800'),
  sans('Plus Jakarta Sans', 'wght@300..800'),
  sans('IBM Plex Sans', 'wght@300..700'),
  sans('Work Sans', 'wght@300..800'),
  sans('Outfit', 'wght@300..800'),
  sans('Space Grotesk', 'wght@300..700'),
  sans('Bricolage Grotesque', 'wght@300..800'),
  sans('Nunito', 'wght@300..800'),
  sans('Figtree', 'wght@300..800'),
  serif('Fraunces', 'wght@300..800'),
  serif('Newsreader', 'wght@300..800'),
  serif('Source Serif 4', 'wght@300..800'),
  serif('Lora', 'wght@400..700'),
  serif('Playfair Display', 'wght@400..800'),
  serif('Instrument Serif', 'wght@400'),
  mono('JetBrains Mono'),
  mono('IBM Plex Mono'),
  mono('Geist Mono', 'wght@300..800'),
]

export function fontByFamily(family: string): FontOption | undefined {
  return FONTS.find((font) => font.family === family)
}

/** The first family name in a stack, for showing a stack nobody picked here. */
export function familyLabel(family: string): string {
  const known = fontByFamily(family)
  if (known) return known.name
  return family.split(',')[0]?.replaceAll('"', '').trim() || family
}

const requested = new Set<string>()

function appendStylesheet(href: string) {
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = href
  document.head.appendChild(link)
}

/** Load a typeface's stylesheet once. Safe to call on every change. */
export function loadFont(family: string): void {
  const font = fontByFamily(family)
  if (font?.local) return loadLocalFont(font)
  if (!font?.google || requested.has(font.google)) return
  requested.add(font.google)
  appendStylesheet(
    `https://fonts.googleapis.com/css2?family=${font.google}&display=swap`,
  )
}

function loadLocalFont(font: FontOption) {
  if (!font.local || requested.has(font.local.url)) return
  requested.add(font.local.url)
  const style = document.createElement('style')
  style.textContent = `@font-face { font-family: "${font.name}"; src: url("${font.local.url}") format("woff2"); font-weight: ${font.local.weight}; font-display: swap; }`
  document.head.appendChild(style)
}

let namesLoaded = false

/** The family a font menu draws an option's name in (see below). */
export function previewFamily(font: FontOption): string {
  return font.google ? `"${font.name} Preview", ${font.family}` : font.family
}

/**
 * Every typeface, but only the letters of its own name: a few kilobytes that
 * let a font menu show each option in itself before anything is picked.
 *
 * The subsets are renamed `"<name> Preview"`. Under the real name, a subset
 * holding a dozen letters would sit in the same family as the full face and
 * could win for text it has no glyphs for.
 */
export function loadFontNamePreviews(extraText = ''): void {
  if (namesLoaded) return
  namesLoaded = true
  // A self-hosted face has no subset service: it loads whole, once.
  for (const font of FONTS) if (font.local) loadLocalFont(font)
  const google = FONTS.filter((font) => font.google)
  const letters = [
    ...new Set(google.map((font) => font.name).join('') + extraText),
  ].join('')
  const families = google
    .map((font) => `family=${font.name.replaceAll(' ', '+')}`)
    .join('&')
  fetch(
    `https://fonts.googleapis.com/css2?${families}&text=${encodeURIComponent(letters)}&display=swap`,
  )
    .then((response) => (response.ok ? response.text() : ''))
    .then((css) => {
      if (!css) return
      const style = document.createElement('style')
      style.textContent = css.replace(
        /font-family:\s*'([^']+)'/g,
        "font-family: '$1 Preview'",
      )
      document.head.appendChild(style)
    })
    .catch(() => {
      // Offline: the menu shows names in the fallback face.
    })
}
