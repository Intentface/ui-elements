/**
 * View theme contract — single source of truth for the `--td-*` token set
 * and the component-widget CSS that styles view components.
 *
 * Lives in shared/ (React-free, no `@/` imports) so the Theme 2.0 validator in
 * `theme-2-schema.ts` reads token names straight from `TD_TOKENS` — no codegen.
 * `src/lib/theme-tokens.ts` derives its `--td-*` half from the same table (both
 * the light `themeToScopedTokens` and the dark `darkPaletteTokens`).
 *
 * "Add a token" is one row in `TD_TOKENS`; "add a widget rule" is one block
 * in `getViewComponentCSS()`. Neither should ever be hand-mirrored again.
 */
import type { ThemeColors, ThemeDefinition } from '../../src/types/theme'
import { parseHex, relativeLuminance } from './color'

/**
 * Of two grounds, the one a text colour reads best on (the higher WCAG
 * contrast). A colour that is not hex (a color-mix) cannot be measured here,
 * so the first ground stands.
 */
function readableGround(first: string, second: string, text: string): string {
  if (!parseHex(first) || !parseHex(second) || !parseHex(text)) return first
  const ratio = (a: string) => {
    const [hi, lo] = [relativeLuminance(a), relativeLuminance(text)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }
  return ratio(second) > ratio(first) ? second : first
}
/**
 * The colour a label takes on a filled control. Of the page and the ink, the
 * lighter one wherever it clears 3:1 (the bar for a control's label), since a
 * saturated mid-tone fill reads as a button with a light label and as a
 * warning sign with a dark one; under that, whichever reads best.
 */
function labelOnFill(page: string, ink: string, fill: string): string {
  if (!parseHex(page) || !parseHex(ink) || !parseHex(fill)) return page
  const ratio = (a: string) => {
    const [hi, lo] = [relativeLuminance(a), relativeLuminance(fill)].sort((x, y) => y - x)
    return (hi + 0.05) / (lo + 0.05)
  }
  const [lighter, darker] = relativeLuminance(page) >= relativeLuminance(ink) ? [page, ink] : [ink, page]
  if (ratio(lighter) >= 3) return lighter
  return ratio(darker) > ratio(lighter) ? darker : lighter
}
/**
 * The colour of the focus ring: the accent wherever it stands 3:1 off the
 * page (the bar for a focus indicator), else the ink, which always does. A
 * pale accent makes a ring nobody can find.
 */
function focusInk(page: string, accent: string, ink: string): string {
  if (!parseHex(page) || !parseHex(accent)) return accent
  const [hi, lo] = [relativeLuminance(accent), relativeLuminance(page)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05) >= 3 ? accent : ink
}
import {
  DERIVE,
  DEFAULT_DANGER,
  DEFAULT_SUCCESS,
  DEFAULT_WARNING,
} from '../../src/types/theme'

const SHADOWS: Record<string, string> = {
  none: 'none',
  sm: '0 1px 2px rgba(0,0,0,0.05)',
  md: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)',
  lg: '0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -4px rgba(0,0,0,0.1)',
}

const BG_OVERLAY_DARK =
  'linear-gradient(180deg, rgba(9,9,11,0.55) 0%, rgba(9,9,11,0.75) 100%)'
const BG_OVERLAY_LIGHT =
  'linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.35) 100%)'

/**
 * How far a theme's density moves the widgets. Gentler than the page's own
 * multiplier (0.75 to 1.5): a control at half again its size is a different
 * control, where a section with half again its space is only roomier.
 */
const WIDGET_DENSITY: Record<ThemeDefinition['spacing']['density'], number> = {
  compact: 0.875,
  normal: 1,
  spacious: 1.125,
}

/**
 * How much negative space a theme's widgets have: the multiple of the
 * 0.25rem unit every padding, gap and margin is drawn in, from a chip's to a
 * card's. A theme that has not set it follows its density.
 */
export function themeSpace(theme: Pick<ThemeDefinition, 'spacing'>): number {
  return theme.spacing.space ?? WIDGET_DENSITY[theme.spacing.density]
}
const CONTROL_HEIGHT: Record<ThemeDefinition['spacing']['density'], string> = {
  compact: '1.75rem',
  normal: '2rem',
  spacious: '2.25rem',
}

/**
 * Below body, the scale stops at this ratio. Headings may spread as far as
 * the theme's ratio takes them, but small is what badges, captions and
 * control labels are set in: divided by a steep ratio it is unreadable long
 * before the headings look large.
 */
const SMALL_RATIO_CAP = 1.25

/**
 * The five type sizes, in rem, from the base size and the modular scale's
 * ratio: three steps up for headings, one down for small.
 */
export function typeSizes(base: number, scale: number) {
  return {
    h1: base * scale ** 3,
    h2: base * scale ** 2,
    h3: base * scale,
    body: base,
    small: base / Math.min(scale, SMALL_RATIO_CAP),
  }
}

/** Everything a token derivation may read. Computed once per emit. */
export interface TdTokenContext {
  colors: ThemeColors
  typography: ThemeDefinition['typography']
  spacing: ThemeDefinition['spacing']
  shape: ThemeDefinition['shape']
  cards: ThemeDefinition['cards']
  images: ThemeDefinition['images']
  densityMultiplier: number
  scale: number
  base: number
  dark: boolean
}

interface TdToken {
  name: string
  derive: (ctx: TdTokenContext) => string
  /**
   * Re-emitted on the `[data-dark="true"]` scope. True for tokens whose value
   * differs between light and dark palettes (colors + the background overlay);
   * non-color tokens (typography, spacing, shape, shadows) inherit unchanged.
   */
  darkScoped?: boolean
}

/** How much content moves as it arrives: 0 still, 1 by default, 2 lively. */
const motionOf = (c: TdTokenContext) => Math.min(2, Math.max(0, c.shape.motion ?? 1))
const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * The complete `--td-*` token table — the single source for the emitted CSS
 * variables (light + dark) and the validator's known-token set. Order is
 * significant: it determines key order in the emitted object.
 */
export const TD_TOKENS: readonly TdToken[] = [
  // ── Colors (re-emitted in dark scope) ──
  {
    name: '--td-primary',
    derive: (c) => c.colors.primary,
    darkScoped: true,
  },
  {
    name: '--td-secondary',
    derive: (c) => c.colors.secondary,
    darkScoped: true,
  },
  {
    name: '--td-accent',
    derive: (c) => c.colors.accent,
    darkScoped: true,
  },
  {
    name: '--td-bg',
    derive: (c) => c.colors.background,
    darkScoped: true,
  },
  {
    name: '--td-surface',
    derive: (c) => c.colors.surface,
    darkScoped: true,
  },
  // What a field (an input, a select, a checkbox) is filled with: of the page
  // and the surface, the one the text reads best on. In light that is the
  // brighter (a white card's field stays white); in dark, the deeper, so a
  // field sits into the card.
  // Text on a primary fill (a default button, a default badge): of the page
  // and the ink, the light one wherever it is legible. White on a mid blue
  // or a terracotta, dark on a pale fill, whatever the mode.
  {
    name: '--td-on-primary',
    derive: (c) => labelOnFill(c.colors.background, c.colors.textPrimary, c.colors.primary),
    darkScoped: true,
  },
  {
    name: '--td-field',
    derive: (c) => readableGround(c.colors.background, c.colors.surface, c.colors.textPrimary),
    darkScoped: true,
  },
  {
    name: '--td-text',
    derive: (c) => c.colors.textPrimary,
    darkScoped: true,
  },
  {
    name: '--td-text-secondary',
    derive: (c) => c.colors.textSecondary,
    darkScoped: true,
  },
  {
    name: '--td-text-muted',
    derive: (c) => c.colors.textMuted,
    darkScoped: true,
  },
  // The focus ring: the accent where it can be seen on the page, else the ink.
  {
    name: '--td-focus',
    derive: (c) => focusInk(c.colors.background, c.colors.accent, c.colors.textPrimary),
    darkScoped: true,
  },
  // Internal: consumed by layout CSS, not advertised to authors.
  {
    name: '--td-text-emphasis',
    derive: (c) => c.colors.textEmphasis ?? c.colors.textPrimary,
    darkScoped: true,
  },
  {
    name: '--td-media-edge',
    derive: (c) => c.colors.mediaEdge ?? 'transparent',
    darkScoped: true,
  },
  {
    name: '--td-danger',
    derive: (c) => c.colors.danger ?? DEFAULT_DANGER,
    darkScoped: true,
  },
  {
    name: '--td-success',
    derive: (c) => c.colors.success ?? DEFAULT_SUCCESS,
    darkScoped: true,
  },
  {
    name: '--td-warning',
    derive: (c) => c.colors.warning ?? DEFAULT_WARNING,
    darkScoped: true,
  },

  // ── Typography ──
  {
    name: '--td-heading-font',
    derive: (c) => c.typography.headingFont,
  },
  {
    name: '--td-body-font',
    derive: (c) => c.typography.bodyFont,
  },
  {
    name: '--td-secondary-font',
    derive: (c) => c.typography.secondaryFont || c.typography.bodyFont,
  },
  // Internal: raw scale + base size; authors use the derived --td-h1..small.
  { name: '--td-scale', derive: (c) => String(c.scale) },
  { name: '--td-base-size', derive: (c) => `${c.base}rem` },
  {
    name: '--td-heading-weight',
    derive: (c) => String(c.typography.headingWeight),
  },
  {
    name: '--td-body-weight',
    derive: (c) => String(c.typography.bodyWeight),
  },
  {
    name: '--td-h1',
    derive: (c) => `${typeSizes(c.base, c.scale).h1.toFixed(3)}rem`,
  },
  {
    name: '--td-h2',
    derive: (c) => `${typeSizes(c.base, c.scale).h2.toFixed(3)}rem`,
  },
  {
    name: '--td-h3',
    derive: (c) => `${typeSizes(c.base, c.scale).h3.toFixed(3)}rem`,
  },
  {
    name: '--td-body',
    derive: (c) => `${c.base}rem`,
  },
  {
    name: '--td-small',
    derive: (c) => `${typeSizes(c.base, c.scale).small.toFixed(3)}rem`,
  },

  // ── Spacing ──
  // Internal: section-to-section gap, used by layout CSS.
  {
    name: '--td-section-gap',
    derive: (c) => `${c.spacing.sectionGapRem * c.densityMultiplier}rem`,
  },
  {
    name: '--td-content-padding',
    derive: (c) => `${c.spacing.contentPaddingRem * c.densityMultiplier}rem`,
  },

  // The unit the widgets space themselves in, and the height of a control
  // (a button, a field, a slider). Both follow the theme's density, so a
  // compact theme tightens its widgets and not only its page.
  {
    name: '--td-space',
    derive: (c) => `${0.25 * themeSpace(c)}rem`,
  },
  {
    name: '--td-control-h',
    derive: (c) => CONTROL_HEIGHT[c.spacing.density],
  },

  // ── Shape ──
  {
    name: '--td-corner',
    derive: (c) => `${c.shape.cornerRadius}px`,
  },

  // ── Motion: content arriving ──
  // One setting (`shape.motion`, 0 still to 2 lively, 1 by default) sets
  // them all, on transitions.dev's scale: a reveal of 400ms that rises 8px
  // out of a 2px blur, pieces 40ms apart. At 0 content only fades, quickly.
  {
    name: '--td-appear-duration',
    derive: (c) => `${Math.round(160 + 240 * motionOf(c))}ms`,
  },
  {
    name: '--td-appear-distance',
    derive: (c) => `${round2(8 * motionOf(c))}px`,
  },
  {
    name: '--td-appear-blur',
    derive: (c) => `${round2(2 * motionOf(c))}px`,
  },
  {
    name: '--td-appear-stagger',
    derive: (c) => `${Math.round(40 * Math.min(1, motionOf(c)))}ms`,
  },
  // How long a number takes to count up to its value.
  {
    name: '--td-appear-count',
    derive: (c) => `${Math.round(900 * Math.min(1.2, motionOf(c)))}ms`,
  },
  // 0 flat, 1 fully lit: how much edge and lighting the widgets draw.
  {
    name: '--td-depth',
    derive: (c) => String(Math.min(1, Math.max(0, c.shape.depth ?? 0))),
  },
  {
    name: '--td-card-border-width',
    derive: (c) => `${c.cards.borderWidth}px`,
  },
  // Internal: card fill opacity, consumed by card CSS.
  { name: '--td-card-opacity', derive: (c) => String(c.cards.opacity) },
  {
    name: '--td-img-corner',
    derive: (c) => `${c.images.cornerRadius}px`,
  },

  // ── Shadows ──
  {
    name: '--td-shadow',
    derive: (c) => SHADOWS[c.shape.shadowLevel] ?? 'none',
  },
  {
    name: '--td-img-shadow',
    derive: (c) => (c.images.shadow ? SHADOWS.md : 'none'),
  },

  // ── Grid (internal: consumed by grid-layout CSS) ──
  {
    name: '--td-grid-gap',
    derive: (c) => `${1.5 * c.densityMultiplier}rem`,
  },
  { name: '--td-grid-cell-padding', derive: () => '0' },
  { name: '--td-grid-breakpoint', derive: () => '720px' },

  // ── Background media overlay (internal; re-emitted in dark scope) ──
  {
    name: '--td-bg-overlay',
    derive: (c) => (c.dark ? BG_OVERLAY_DARK : BG_OVERLAY_LIGHT),
    darkScoped: true,
  },
]

/** Build the derivation context from a theme + already-resolved palette. */
function buildContext(
  theme: ThemeDefinition,
  colors: ThemeColors,
  dark: boolean,
): TdTokenContext {
  const { typography, spacing, shape, cards, images } = theme
  const densityMultiplier =
    spacing.density === 'compact'
      ? 0.75
      : spacing.density === 'spacious'
        ? 1.5
        : 1
  return {
    colors,
    typography,
    spacing,
    shape,
    cards,
    images,
    densityMultiplier,
    scale: typography.scale,
    base: typography.baseSizeRem,
    dark,
  }
}

/**
 * Resolve an extended color's value for the given mode. Light reads
 * `colors.extended[name]`; dark reads an explicit `colorsDark[name]`, or — for a
 * missing entry or the literal `"derive"` — falls back to the light value
 * (identity, matching how the accent/primary/secondary roles pass through dark).
 */
function resolveExtendedColor(
  theme: ThemeDefinition,
  name: string,
  dark: boolean,
): string {
  const light = theme.colors.extended?.[name] ?? ''
  if (!dark) return light
  const d = theme.colorsDark?.[name]
  return d && d !== DERIVE ? d : light
}

/** Append `--td-<name>` for each extended color to an emitted token object. */
function emitExtendedColors(
  theme: ThemeDefinition,
  dark: boolean,
  out: Record<string, string>,
): void {
  const extended = theme.colors.extended
  if (!extended) return
  for (const name of Object.keys(extended)) {
    out[`--td-${name}`] = resolveExtendedColor(theme, name, dark)
  }
}

/** The complete ordered list of `--td-*` token names (the `broken-ref` check). */
export const TD_TOKEN_NAMES: readonly string[] = TD_TOKENS.map((t) => t.name)

/** Emit the full `--td-*` token set (light or dark palette). */
export function emitTdTokens(
  theme: ThemeDefinition,
  colors: ThemeColors,
  dark: boolean,
): Record<string, string> {
  const ctx = buildContext(theme, colors, dark)
  const out: Record<string, string> = {}
  for (const token of TD_TOKENS) out[token.name] = token.derive(ctx)
  emitExtendedColors(theme, dark, out)
  return out
}

/**
 * Emit only the `--td-*` tokens that change between palettes, for injection on
 * a `[data-dark="true"]` scope. Driven by the same table so it can never drift
 * from {@link emitTdTokens}.
 */
export function emitTdDarkScopedTokens(
  theme: ThemeDefinition,
  colors: ThemeColors,
): Record<string, string> {
  const ctx = buildContext(theme, colors, true)
  const out: Record<string, string> = {}
  for (const token of TD_TOKENS) {
    if (token.darkScoped) out[token.name] = token.derive(ctx)
  }
  // Extended colors are colors → re-emitted on the dark scope with dark values.
  emitExtendedColors(theme, true, out)
  return out
}

/**
 * The `.td-*` component-widget + document CSS that styles view
 * components. The theme editor's gallery wraps it in `@layer td-base` so a
 * brand's compiled `components` / `hooks` CSS wins over it. The widget half
 * (`.td-btn`, `.td-card`, …) lives ONLY here; the doc/layout half
 * (`.td-section`, `.td-content-inner`, …) is still mirrored in index.css for the
 * in-app theme-renderer; de-duping that overlap is a separate follow-up.
 */
export function getViewComponentCSS(): string {
  // Structural lines and washes for the view widgets, mixed from the theme's
  // ink so they hold on any surface (canvas, card, brand section) in light
  // and dark. A wash is ink over whatever is behind it, never a surface token:
  // a fixed surface can land on top of an identical one and vanish.
  const LINE =
    'color-mix(in srgb, var(--td-text-muted, #a1a1aa) 25%, transparent)'
  const LINE_SOFT =
    'color-mix(in srgb, var(--td-text-muted, #a1a1aa) 14%, transparent)'
  const WASH_SOFT = 'color-mix(in srgb, var(--td-text, #18181b) 3%, transparent)'
  const WASH = 'color-mix(in srgb, var(--td-text, #18181b) 5%, transparent)'
  const WASH_STRONG =
    'color-mix(in srgb, var(--td-text, #18181b) 9%, transparent)'
  // What a panel (a card, a metric tile, a draft, a callout, code) is filled
  // with. In light it is the surface, set on the ground as the app's own
  // cards are: a wash of dark ink there made every panel darker than the page
  // it sat on. In dark it is the surface too, so the theme's surface step
  // shows. A surface inside a surface steps a wash off it, in both modes
  // (see Panel fill and edge). The dark scope sets --td-panel-bg; a nested
  // rule that clears a background keeps winning, because the mode changes a
  // variable and not a rule.
  const PANEL_BG = 'var(--td-panel-bg, var(--td-surface, #ffffff))'
  // Every surface that can hold another: the Card widget and the panels.
  const LEVELS = '.td-card, .td-metric, .td-preview, .td-object, .td-callout, .td-code'
  const R_FLOOR = 'calc(var(--td-corner, 0px) * 0.5)'
  const SUCCESS_INK =
    'color-mix(in srgb, var(--td-success, #22c55e) 70%, var(--td-text, #18181b))'
  // Amber is the palest of the status hues: as text it needs more of the ink
  // in it than green does to read on a light ground.
  const WARNING_INK =
    'color-mix(in srgb, var(--td-warning, #f59e0b) 60%, var(--td-text, #18181b))'
  // The app's motion tokens (src/index.css), with their values as fallbacks
  // for anything that draws the widgets without that stylesheet.
  const MICRO = 'var(--duration-micro, 80ms)'
  const QUICK = 'var(--duration-quick, 150ms)'
  const FAST = 'var(--duration-fast, 250ms)'
  const SLOW = 'var(--duration-slow, 400ms)'
  const SMOOTH = 'var(--ease-smooth-out, cubic-bezier(0.22, 1, 0.36, 1))'
  const BLUR = 'var(--blur-small, 2px)'
  // What every control shares. A length in the widgets' own unit; a control's
  // height; its radius, which is the theme's corner but never more than half
  // its height (a taller field under a round theme stays a field, not a
  // lozenge); the radius of something set INSIDE a control or a panel, which
  // steps in by the gap around it so the two curves stay concentric; and the
  // one focus ring.
  const space = (n: number) => `calc(var(--td-space, 0.25rem) * ${n})`
  const CONTROL_H = 'var(--td-control-h, 2rem)'
  const R_CONTROL = `min(var(--td-corner, 0px), calc(${CONTROL_H} / 2))`
  const inner = (gap: string) => `max(calc(${R_CONTROL} - ${gap}), 0px)`
  const R_MARK = 'min(calc(var(--td-corner, 0px) * 0.5), 0.3125rem)'
  // A floating card, or a page in a shell: the corner, short of a lozenge.
  const R_FLOAT = 'min(var(--td-corner, 0px), 0.75rem)'
  /* A one-line label trimmed to its ink (see .td-ink) that ends in an ellipsis. */
  const INK_CLIP =
    'overflow-x: clip; overflow-y: visible; text-overflow: ellipsis; text-box: trim-both cap alphabetic;'
  // A chart's bars: the end a bar grows to follows the corner, to a round end
  // on a slim bar; its foot keeps a hint of it.
  const R_BAR = 'min(calc(var(--td-corner, 0px) * 0.75), 0.875rem)'
  const R_FOOT = 'min(var(--td-corner, 0px), 2px)'
  const EDGE =
    'color-mix(in srgb, var(--td-text-muted, #a1a1aa) 32%, transparent)'
  const EDGE_STRONG =
    'color-mix(in srgb, var(--td-text-muted, #a1a1aa) 60%, transparent)'
  // Solid, never a tint of the accent: a ring at 60% of a mid blue is under
  // the 3:1 a focus indicator needs against the page.
  const FOCUS_INK = 'var(--td-focus, var(--td-accent, #2563eb))'
  const FOCUS = `outline: 2px solid ${FOCUS_INK}; outline-offset: 2px;`
  // A field's ring hugs its border instead of standing off it.
  const FIELD_FOCUS =
    'border-color: var(--td-focus, var(--td-accent, #2563eb)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--td-focus, var(--td-accent, #2563eb)) 22%, transparent);'
  const FIELD_INVALID =
    'border-color: var(--td-danger, #ef4444); box-shadow: 0 0 0 3px color-mix(in srgb, var(--td-danger, #ef4444) 18%, transparent);'
  // Depth: one number on the theme (0 flat, 1 fully lit). It lights what is
  // raised from above (a highlight on the top edge, a face a touch lighter at
  // the top, a small drop) and draws edges as rings with box-shadow. Edges
  // are fully in by half-way, since an edge that is nearly there reads as a
  // rendering fault; the lighting grows over the whole range. At 0 every term
  // below is transparent, which is the flat look. Dark has its own lighting:
  // a shadow does not show on a dark ground, so edges become faint light
  // rings and a raised face is a lighter one. The app's own controls follow
  // the same recipes from `--ds-depth` (the "Depth" block in src/index.css).
  const DEPTH = 'var(--td-depth, 0)'
  const EDGES = `clamp(0, calc(${DEPTH} * 2), 1)`
  const LIGHT = `clamp(0, ${DEPTH}, 1)`
  const black = (alpha: number, by: string) => `rgb(0 0 0 / calc(${alpha} * ${by}))`
  const white = (alpha: number, by: string) =>
    `rgb(255 255 255 / calc(${alpha} * ${by}))`
  // Under a brand theme's dark palette, or the app's dark mode in the
  // workspace look.
  const DARK = ':is([data-dark="true"], .dark .genui-scope)'
  /** One box-shadow per mode for a list of selectors. */
  const lit = (selectors: string[], light: string, dark: string) =>
    `${selectors.join(', ')} { box-shadow: ${light}; }\n${selectors
      .map((selector) => `${DARK} ${selector}`)
      .join(', ')} { box-shadow: ${dark}; }`
  // Raised: something to press. `ring` is left out where the control already
  // has a border, or the two would draw a double edge.
  const raised = (ring: boolean) => ({
    light: [
      `inset 0 1px 0 ${white(0.75, LIGHT)}`,
      ring ? `0 0 0 1px ${black(0.08, EDGES)}` : '',
      `0 1px 2px ${black(0.07, LIGHT)}`,
      `0 2px 6px -2px ${black(0.05, LIGHT)}`,
    ]
      .filter(Boolean)
      .join(', '),
    dark: [
      `inset 0 1px 0 ${white(0.1, LIGHT)}`,
      ring ? `inset 0 0 0 1px ${white(0.06, EDGES)}` : '',
      ring ? `0 0 0 1px ${black(0.2, EDGES)}` : '',
      `0 1px 2px ${black(0.12, LIGHT)}`,
    ]
      .filter(Boolean)
      .join(', '),
  })
  // A panel sits on the page: an edge and a lit top, never a drop, which
  // would say it floats.
  const PANEL = {
    light: `inset 0 1px 0 ${white(0.6, LIGHT)}, 0 0 0 1px ${black(0.06, EDGES)}`,
    dark: `inset 0 1px 0 ${white(0.06, LIGHT)}, inset 0 0 0 1px ${white(0.05, EDGES)}`,
  }
  // A track or a tray is cut in: shaded under its top edge.
  const SUNK = {
    light: `inset 0 1px 2px ${black(0.08, LIGHT)}, inset 0 0 0 1px ${black(0.05, EDGES)}`,
    dark: `inset 0 1px 2px ${black(0.3, LIGHT)}, inset 0 0 0 1px ${white(0.04, EDGES)}`,
  }
  // The face of a raised control: lighter at the top, by very little. If it
  // reads as a gradient it is too much.
  const FACE = `linear-gradient(180deg, ${white(0.1, LIGHT)}, ${black(0.04, LIGHT)})`
  // A dragged value is followed closely: longer and the mark lags the pointer.
  const SLIDE = '160ms'

  return `
/* ── Secondary Font ── */
.td-cover-subtitle,
.td-stats-label,
.td-quote-attribution {
  font-family: var(--td-secondary-font, var(--td-body-font));
}

/* ── Section base ── */
.td-section {
  padding: var(--td-content-padding, 3rem) var(--td-content-padding, 3rem);
}

.td-section:nth-child(even) {
  background: var(--td-surface, #f4f4f5);
}

/* ── Dark section override — vars injected by SectionFrame ── */
[data-dark="true"] .td-section {
  background: var(--td-bg);
  color: var(--td-text);
}
[data-dark="true"] .td-section:nth-child(even) {
  background: var(--td-surface);
}

/* Element rules skip a generative UI block's subtree, which styles its
   components by their own classes. :where() adds no specificity. */
[data-dark="true"] .td-cover-title,
[data-dark="true"] .td-content-inner h1:not(:where(.genui-doc-block *)),
[data-dark="true"] .td-content-inner h2:not(:where(.genui-doc-block *)),
[data-dark="true"] .td-content-inner h3:not(:where(.genui-doc-block *)),
[data-dark="true"] .td-section-header-title,
[data-dark="true"] .td-grid-card-title,
[data-dark="true"] .td-stats-value,
[data-dark="true"] .td-quote-text {
  color: var(--td-text);
}

[data-dark="true"] .td-cover-subtitle,
[data-dark="true"] .td-content-inner p:not(:where(.genui-doc-block *)),
[data-dark="true"] .td-content-inner ul:not(:where(.genui-doc-block *)),
[data-dark="true"] .td-content-inner ol:not(:where(.genui-doc-block *)),
[data-dark="true"] .td-section-header-subtitle,
[data-dark="true"] .td-grid-card-desc,
[data-dark="true"] .td-stats-label,
[data-dark="true"] .td-quote-attribution {
  color: var(--td-text-secondary);
}

[data-dark="true"] .td-content-inner code:not(:where(.genui-doc-block *)) {
  color: var(--td-text-muted);
  background: color-mix(in srgb, var(--td-text) 10%, transparent);
}

[data-dark="true"] .td-grid-card {
  background: color-mix(in srgb, var(--td-text) 8%, transparent);
  border-color: color-mix(in srgb, var(--td-text) 15%, transparent);
}

[data-dark="true"] .td-content-inner hr:not(:where(.genui-doc-block *)),
[data-dark="true"] .td-quote-divider {
  border-color: color-mix(in srgb, var(--td-text) 20%, transparent);
}

/* ── Content ── */
.td-content-inner h1:not(:where(.genui-doc-block *)),
.td-content-inner h2:not(:where(.genui-doc-block *)),
.td-content-inner h3:not(:where(.genui-doc-block *)) {
  font-family: var(--td-heading-font, "Inter Variable", sans-serif);
  font-weight: var(--td-heading-weight, 600);
  color: var(--td-text, #18181b);
  letter-spacing: -0.02em;
  line-height: 1.25;
  margin: 0 0 ${space(3)};
}

.td-content-inner h1:not(:where(.genui-doc-block *)) { font-size: var(--td-h1, 1.953rem); }
.td-content-inner h2:not(:where(.genui-doc-block *)) { font-size: var(--td-h2, 1.563rem); }
.td-content-inner h3:not(:where(.genui-doc-block *)) { font-size: var(--td-h3, 1.25rem); }

.td-content-inner p:not(:where(.genui-doc-block *)) {
  margin: 0 0 ${space(3)};
  color: var(--td-text-secondary, #3f3f46);
  line-height: 1.65;
}

.td-content-inner ul:not(:where(.genui-doc-block *)) {
  margin: 0 0 ${space(3)};
  padding-left: 1.5em;
  color: var(--td-text-secondary, #3f3f46);
  list-style: disc;
}

.td-content-inner ol:not(:where(.genui-doc-block *)) {
  margin: 0 0 ${space(3)};
  padding-left: 1.5em;
  color: var(--td-text-secondary, #3f3f46);
  list-style: decimal;
}

.td-content-inner li:not(:where(.genui-doc-block *)) {
  margin-bottom: ${space(1.4)};
}

.td-content-inner strong:not(:where(.genui-doc-block *)) {
  color: var(--td-text, #18181b);
  font-weight: 600;
}

.td-content-inner code:not(:where(.genui-doc-block *)) {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 0.875em;
  background: var(--td-surface, #f4f4f5);
  padding: 0.125em 0.35em;
  border-radius: var(--td-corner, 0);
}

.td-content-inner img:not(:where(.genui-doc-block *)) {
  max-width: 100%;
  height: auto;
  border-radius: var(--td-img-corner, 0);
  box-shadow: var(--td-img-shadow, none);
}

.td-content-inner hr:not(:where(.genui-doc-block *)) {
  border: none;
  border-top: 1px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 30%, transparent);
  margin: ${space(6)} 0;
}

/* ── Quote ── */
.td-quote-inner {
  max-width: 520px;
  margin: 0 auto;
}

.td-quote-text {
  font-family: var(--td-heading-font, "Inter Variable", sans-serif);
  font-size: var(--td-h3, 1.25rem);
  font-style: italic;
  color: var(--td-text, #18181b);
  margin: 0 0 ${space(4)};
  line-height: 1.5;
  border: none;
  padding: 0;
}

.td-quote-text::before {
  content: "\\201C";
  color: var(--td-accent, #2563eb);
  font-size: 2em;
  line-height: 0;
  vertical-align: -0.3em;
  margin-right: 0.1em;
}

.td-quote-attribution {
  font-size: var(--td-small, 0.8rem);
  color: var(--td-text-muted, #a1a1aa);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin: 0;
}

/* ── Stats ── */
.td-stat-item {
  flex: 1;
  min-width: 0;
}

.td-stat-value {
  font-family: var(--td-heading-font, "Inter Variable", sans-serif);
  font-size: var(--td-h1, 1.953rem);
  font-weight: var(--td-heading-weight, 600);
  color: var(--td-accent, #2563eb);
  letter-spacing: -0.03em;
  line-height: 1.1;
}

.td-stat-label {
  font-size: var(--td-body, 1rem);
  color: var(--td-text-muted, #a1a1aa);
  margin-top: ${space(1.4)};
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

/* ── Table ── */
.td-table-inner {
  overflow-x: auto;
}

.td-table-inner table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--td-body, 1rem);
}

.td-table-inner th {
  text-align: left;
  vertical-align: top;
  font-weight: 600;
  color: var(--td-text, #18181b);
  padding: ${space(2)} ${space(3)};
  border-bottom: 2px solid var(--td-primary, #18181b);
}

.td-table-inner td {
  vertical-align: top;
  padding: ${space(2)} ${space(3)};
  border-bottom: 1px solid color-mix(in srgb, var(--td-text, #18181b) 15%, transparent);
  color: var(--td-text-secondary, #3f3f46);
}

.td-table-inner tr:last-child td {
  border-bottom: none;
}

/* ── Grid ── */
.td-grid-card {
  background: var(--td-surface, #ffffff);
  border: 1px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 25%, transparent);
  border-radius: var(--td-corner, 0);
  padding: ${space(5)};
  box-shadow: var(--td-shadow, none);
}

.td-grid-card p {
  margin: 0;
  font-size: var(--td-body, 1rem);
  color: var(--td-text-secondary, #3f3f46);
}

/* ── Card ── */
.td-card {
  background: ${PANEL_BG};
  border: var(--td-card-border-width, 1px) solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 25%, transparent);
  border-radius: var(--td-corner, 0);
  box-shadow: var(--td-shadow, none);
  overflow: hidden;
}
.td-card-header { padding: ${space(5)} ${space(5)} 0; display: flex; flex-direction: column; gap: ${space(1)}; }
.td-card-content { padding: ${space(5)}; }
.td-card-header + .td-card-content { padding-top: ${space(3)}; }
.td-card-footer { padding: 0 ${space(5)} ${space(5)}; display: flex; align-items: center; gap: ${space(2)}; }
/* A picture across the card's head, cut to a shape; the card clips its corner. */
.td-card-media { aspect-ratio: 16 / 9; overflow: hidden; color: var(--td-text-muted, #a1a1aa); background: ${WASH}; }
.td-card-media[data-ratio="banner"] { aspect-ratio: 3 / 1; }
.td-card-media[data-ratio="square"] { aspect-ratio: 1; }
.td-card-media > img, .td-card-media > svg { display: block; width: 100%; height: 100%; object-fit: cover; }
/* What the card is about, as a tile at its head: an icon, or a day. After a
   picture it sits half on the picture and half on the card. */
.td-card-hero {
  --td-card-hero: 3rem;
  position: relative; display: flex; align-items: center; justify-content: center; box-sizing: border-box;
  width: var(--td-card-hero); height: var(--td-card-hero); margin: ${space(5)} ${space(5)} 0;
  color: var(--td-text-secondary, #3f3f46); background: var(--td-bg, #fff);
  border: 1px solid ${LINE}; border-radius: min(var(--td-corner, 0px), 0.75rem);
}
${DARK} .td-card-hero { background: var(--td-surface, #18181b); }
.td-card-media + .td-card-hero { margin-top: calc(var(--td-card-hero) / -2); }
.td-card-hero + .td-card-header { padding-top: ${space(3)}; }
.td-card-hero > time { display: flex; flex-direction: column; align-items: center; gap: ${space(1.5)}; line-height: 1; }
.td-card-hero-label { font-family: var(--td-body-font, sans-serif); font-size: 0.6875rem; font-weight: 500; color: var(--td-accent, #2563eb); }
.td-card-hero-value { font-family: var(--td-heading-font, sans-serif); font-size: 1.25rem; font-weight: var(--td-heading-weight, 600); font-variant-numeric: tabular-nums; color: var(--td-text, #18181b); }
.td-card-content + .td-card-footer { padding-top: 0; }
/* Buttons at the foot belong to what is above them: the content's own gap, not the card's edge. */
.td-card-content:has(+ .td-card-footer) { padding-bottom: ${space(3)}; }

/* ── Ink ── the words of a control, in a box trimmed to their ink: from the
   capitals' top to the baseline. A control centres that box, so the letters
   sit on its middle whatever the font; a line box keeps room for descenders
   a label rarely has and leaves them high or low by the font's metrics. The
   trim applies to a block and not to a flex box, so the words have a box of
   their own (view/ink.tsx). Without the trim it is the line box, as before.
   A label that clips to an ellipsis clips sideways only (INK_CLIP): cut on
   every side, a trimmed box would lose the tails of g and y. */
.td-ink { text-box: trim-both cap alphabetic; }

/* ── Badge ── */
.td-badge {
  display: inline-flex; align-items: center; gap: ${space(1)};
  padding: ${space(0.5)} ${space(2)};
  font-family: var(--td-body-font, sans-serif);
  font-size: var(--td-small, 0.8rem); font-weight: 500; line-height: 1.4;
  border-radius: var(--td-corner, 0); border: 1px solid transparent; white-space: nowrap;
}
/* Its height came from its line box; with the words trimmed to their ink it
   holds the same height itself and centres them in it. */
@supports (text-box: trim-both cap alphabetic) {
  .td-badge:not(.td-tag) { box-sizing: border-box; min-height: calc(var(--td-small, 0.8rem) * 1.4 + ${space(1)} + 2px); padding-top: 0; padding-bottom: 0; }
}
.td-badge-default { background: var(--td-primary, #18181b); color: var(--td-on-primary, var(--td-bg, #fff)); }
/* A tint of the secondary colour with text mixed toward the ink, as the
   status badges are: readable whatever colour the secondary is. */
.td-badge-secondary { background: color-mix(in srgb, var(--td-secondary, #71717a) 16%, transparent); color: color-mix(in srgb, var(--td-secondary, #71717a) 45%, var(--td-text, #18181b)); }
.td-badge-warning { background: color-mix(in srgb, var(--td-warning, #f59e0b) 18%, transparent); color: ${WARNING_INK}; }
.td-badge-destructive { background: color-mix(in srgb, var(--td-danger, #ef4444) 15%, transparent); color: var(--td-danger, #ef4444); }
.td-badge-success { background: color-mix(in srgb, var(--td-success, #22c55e) 15%, transparent); color: color-mix(in srgb, var(--td-success, #22c55e) 70%, var(--td-text, #18181b)); }
.td-badge-outline { background: transparent; border-color: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 30%, transparent); color: var(--td-text, #18181b); }

/* ── Separator ── */
.td-separator-horizontal { width: 100%; height: 1px; background: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 25%, transparent); }
.td-separator-vertical { width: 1px; align-self: stretch; background: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 25%, transparent); }

/* ── Alert ── */
.td-alert {
  display: flex; flex-direction: column; gap: ${space(1)};
  padding: ${space(3)} ${space(4)};
  border: 1px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 25%, transparent);
  border-radius: var(--td-corner, 0);
  background: var(--td-bg, #ffffff); color: var(--td-text, #18181b);
}
.td-alert-warning { border-color: color-mix(in srgb, var(--td-warning, #f59e0b) 45%, transparent); color: ${WARNING_INK}; }
.td-alert-destructive { border-color: color-mix(in srgb, var(--td-danger, #ef4444) 40%, transparent); color: var(--td-danger, #ef4444); }
.td-alert-success { border-color: color-mix(in srgb, var(--td-success, #22c55e) 40%, transparent); color: color-mix(in srgb, var(--td-success, #22c55e) 70%, var(--td-text, #18181b)); }

/* ── Kbd ── */
.td-kbd {
  display: inline-flex; align-items: center; justify-content: center;
  /* A fixed height, and as wide at least: a single key is a square cap. */
  box-sizing: border-box; height: 1.25rem; min-width: 1.25rem; padding: 0 ${space(1.25)};
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  font-size: 0.6875rem; font-weight: 500; line-height: 1;
  border: 1px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 30%, transparent);
  border-radius: var(--td-corner, 0);
  background: var(--td-surface, #f4f4f5); color: var(--td-text, #18181b);
  box-shadow: 0 1px 0 color-mix(in srgb, var(--td-text-muted, #a1a1aa) 20%, transparent);
}
/* Centre the capitals, not the line box: a line box keeps room for descenders
   a key label rarely has, which leaves the letters sitting off the middle.
   The trim applies to a block, not to a flex box, so here the cap is a block
   whose height is the capitals plus the same padding above and below. Where
   the trim is not supported, the rule above centres the line box. */
@supports (text-box: trim-both cap alphabetic) {
  .td-kbd { display: inline-block; height: auto; padding: ${space(1.25)}; text-align: center; vertical-align: middle; text-box: trim-both cap alphabetic; }
}

/* ── Avatar ── */
.td-avatar {
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 9999px; overflow: hidden;
  background: var(--td-surface, #f4f4f5); color: var(--td-text-muted, #a1a1aa);
  font-family: var(--td-body-font, sans-serif); font-weight: 500; flex-shrink: 0;
}
.td-avatar-image { width: 100%; height: 100%; object-fit: cover; }
.td-avatar-fallback { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; }

/* ── Skeleton ── */
.td-skeleton {
  background: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 15%, transparent);
  border-radius: var(--td-corner, 0);
  animation: td-skeleton-pulse 1.5s ease-in-out infinite;
}
@keyframes td-skeleton-pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
/* A skeleton breathes: one slow pulse of the whole skeleton, not of each
   bone. Opacity is the compositor's to animate, so a page of skeletons costs
   no repaint per frame (an animated or fixed background repaints them all). */
@keyframes td-breathe { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }

/* ── Spinner ── */
.td-spinner {
  border-radius: 9999px;
  border-color: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 20%, transparent);
  border-top-color: var(--td-accent, #2563eb);
  border-style: solid;
  animation: td-spin 0.6s linear infinite;
}
@keyframes td-spin { to{transform:rotate(360deg)} }

/* ── Empty ── */
.td-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: ${space(2)}; padding: ${space(8)}; text-align: center;
}
.td-empty-icon { color: var(--td-text-muted, #a1a1aa); margin-bottom: ${space(1)}; }

/* ── Button ── */
.td-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: ${space(1.5)};
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); font-weight: 500; line-height: 1; white-space: nowrap;
  border: 1px solid transparent; border-radius: ${R_CONTROL};
  cursor: pointer; outline: none; user-select: none;
  transition: background ${QUICK} ease-out, color ${QUICK} ease-out, border-color ${QUICK} ease-out, scale ${QUICK} ease-out;
}
.td-btn:focus-visible { ${FOCUS} }
/* A press answers within the frame; a link has nothing to press in. */
.td-btn:active:not(.td-btn-link) { scale: 0.98; }
.td-btn:disabled { opacity: 0.5; pointer-events: none; }
.td-btn-md { height: ${CONTROL_H}; padding: 0 ${space(3)}; }
.td-btn-sm { height: calc(${CONTROL_H} - 0.25rem); padding: 0 ${space(2.5)}; }
.td-btn-lg { height: calc(${CONTROL_H} + 0.375rem); padding: 0 ${space(4)}; font-size: var(--td-body, 1rem); }
.td-btn-icon { width: ${CONTROL_H}; height: ${CONTROL_H}; padding: 0; }
/* Hover and press mix the face with the ink behind it, never fade it: a
   faded button lets the surface show through and reads as disabled. */
.td-btn-default { background: var(--td-primary, #18181b); color: var(--td-on-primary, var(--td-bg, #fff)); }
.td-btn-default:hover { background: color-mix(in srgb, var(--td-primary, #18181b) 88%, var(--td-bg, #fff)); }
.td-btn-secondary { background: ${WASH_STRONG}; color: var(--td-text, #18181b); }
.td-btn-secondary:hover { background: color-mix(in srgb, var(--td-text, #18181b) 14%, transparent); }
.td-btn-outline { background: transparent; border-color: ${EDGE}; color: var(--td-text, #18181b); }
.td-btn-outline:hover { background: ${WASH}; border-color: ${EDGE_STRONG}; }
.td-btn-ghost { background: transparent; color: var(--td-text, #18181b); }
.td-btn-ghost:hover { background: ${WASH_STRONG}; }
.td-btn-destructive { background: color-mix(in srgb, var(--td-danger, #ef4444) 12%, transparent); color: var(--td-danger, #ef4444); }
.td-btn-destructive:hover { background: color-mix(in srgb, var(--td-danger, #ef4444) 20%, transparent); }
.td-btn-link { height: auto; padding: 0; background: transparent; color: var(--td-accent, #2563eb); text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--td-accent, #2563eb) 35%, transparent); text-underline-offset: 3px; }
.td-btn-link:hover { text-decoration-color: currentColor; }

/* ── Fields ── an input, a textarea and a select are one family: the same
   height, edge and ring, so a form reads as one thing. */
.td-input, .td-textarea, .td-select {
  width: 100%; font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem);
  color: var(--td-text, #18181b); background: var(--td-field, var(--td-bg, #ffffff));
  border: 1px solid ${EDGE}; border-radius: ${R_CONTROL}; outline: none;
  transition: border-color ${QUICK} ease-out, box-shadow ${QUICK} ease-out;
}
.td-input, .td-select { height: ${CONTROL_H}; padding: 0 ${space(2.5)}; }
.td-input::placeholder, .td-textarea::placeholder { color: var(--td-text-muted, #a1a1aa); }
.td-input:hover, .td-textarea:hover, .td-select:hover { border-color: ${EDGE_STRONG}; }
.td-input:focus-visible, .td-textarea:focus-visible, .td-select:focus-visible { ${FIELD_FOCUS} }
.td-input[aria-invalid="true"], .td-textarea[aria-invalid="true"], .td-select[aria-invalid="true"] { ${FIELD_INVALID} }
.td-input:disabled, .td-textarea:disabled, .td-select:disabled { opacity: 0.5; cursor: not-allowed; }
/* Several lines tall, so the corner stops at a size that still reads as a box. */
.td-textarea { display: block; min-height: 4.5rem; padding: ${space(2)} ${space(2.5)}; line-height: 1.5; border-radius: min(var(--td-corner, 0px), 0.75rem); resize: vertical; }

/* ── Checkbox ── */
.td-checkbox-label, .td-switch-label, .td-radio-label {
  display: inline-flex; align-items: center; gap: ${space(2)}; cursor: pointer;
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); line-height: 1.3; color: var(--td-text, #18181b);
}
.td-checkbox, .td-radio {
  width: 1rem; height: 1rem; display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid ${EDGE_STRONG}; background: var(--td-field, var(--td-bg, #ffffff));
  cursor: pointer; padding: 0; flex-shrink: 0; outline: none;
  transition: background ${QUICK} ease-out, border-color ${QUICK} ease-out, scale ${QUICK} ease-out;
}
.td-checkbox { border-radius: ${R_MARK}; color: #fff; }
/* The mark is 16px and the switch 18px tall; a pointer gets 24px. The larger
   area is the control's own, laid over it, so nothing moves. */
.td-checkbox, .td-radio, .td-switch { position: relative; }
.td-checkbox::before, .td-radio::before, .td-switch::before { content: ""; position: absolute; inset: -0.25rem; }
/* The tick is never the target of a press: it is removed as the box unticks,
   and a label re-sends a click whose target has left the page, which would
   tick the box again. */
.td-checkbox svg { pointer-events: none; }
.td-checkbox:focus-visible, .td-radio:focus-visible, .td-switch:focus-visible { ${FOCUS} }
.td-checkbox:active, .td-radio:active { scale: 0.92; }
.td-checkbox:disabled, .td-radio:disabled, .td-switch:disabled { cursor: not-allowed; }
.td-checkbox-checked { background: var(--td-accent, #2563eb); border-color: var(--td-accent, #2563eb); }
/* The tick is drawn, stroke first, when the reader ticks it; one that was
   ticked when the view opened is simply there. */
.td-checkbox[data-touched] path { stroke-dasharray: 10; animation: td-tick ${FAST} ${SMOOTH} both; }
@keyframes td-tick { from { stroke-dashoffset: 10; } to { stroke-dashoffset: 0; } }

/* ── Switch ── the thumb leans into a press before it travels. */
.td-switch {
  --td-switch-w: 2rem; --td-switch-h: 1.125rem; --td-switch-thumb: calc(var(--td-switch-h) - 4px);
  position: relative; width: var(--td-switch-w); height: var(--td-switch-h); border: none; border-radius: 9999px;
  background: ${EDGE_STRONG}; cursor: pointer; padding: 0; flex-shrink: 0; outline: none;
  transition: background ${FAST} ease-out;
}
.td-switch-checked { background: var(--td-accent, #2563eb); }
.td-switch-thumb {
  position: absolute; top: 2px; left: 2px; width: var(--td-switch-thumb); height: var(--td-switch-thumb);
  border-radius: 9999px; background: #fff; pointer-events: none;
  transition: translate ${FAST} ${SMOOTH}, width ${QUICK} ease-out;
}
.td-switch:active:not(:disabled) .td-switch-thumb { width: calc(var(--td-switch-thumb) + 3px); }
.td-switch-checked .td-switch-thumb { translate: calc(var(--td-switch-w) - var(--td-switch-h)) 0; }
.td-switch-checked:active:not(:disabled) .td-switch-thumb { translate: calc(var(--td-switch-w) - var(--td-switch-h) - 3px) 0; }

/* ── Colour input ── a field of the same family: a swatch that opens the
   platform's picker (a native colour input lies invisibly over it) and the
   hex code beside it. The swatch steps in from the field's corner by its gap
   so the two curves stay concentric. */
.td-color-input {
  --td-color-gap: 0.3125rem;
  display: flex; align-items: center; gap: ${space(2)}; width: 100%; min-width: 0;
  height: ${CONTROL_H}; padding: 0 ${space(2.5)} 0 var(--td-color-gap);
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem);
  color: var(--td-text, #18181b); background: var(--td-field, var(--td-bg, #ffffff));
  border: 1px solid ${EDGE}; border-radius: ${R_CONTROL};
  transition: border-color ${QUICK} ease-out, box-shadow ${QUICK} ease-out;
}
.td-color-input:hover { border-color: ${EDGE_STRONG}; }
.td-color-input:focus-within { ${FIELD_FOCUS} }
.td-color-input[data-disabled] { opacity: 0.5; pointer-events: none; }
.td-color-swatch {
  position: relative; flex-shrink: 0; overflow: hidden;
  width: calc(${CONTROL_H} - 2 * var(--td-color-gap) - 2px); aspect-ratio: 1;
  border-radius: ${inner('var(--td-color-gap)')};
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--td-text, #18181b) 14%, transparent);
}
.td-color-swatch-fill { position: absolute; inset: 0; }
.td-color-native { position: absolute; inset: 0; width: 100%; height: 100%; padding: 0; border: 0; opacity: 0; cursor: pointer; }
.td-color-hex {
  flex: 1; width: 0; min-width: 0; padding: 0; border: 0; outline: none; background: transparent;
  font: inherit; color: inherit; text-transform: uppercase; font-variant-numeric: tabular-nums; letter-spacing: 0.02em;
}
.td-color-hex::placeholder { color: var(--td-text-muted, #a1a1aa); text-transform: none; }
.td-color-part { display: flex; flex: 1; align-items: center; gap: ${space(2)}; min-width: 0; height: 100%; }
.td-color-part[data-derived] .td-color-hex { color: var(--td-text-muted, #a1a1aa); }
/* A pair: two parts in one field, split by a hairline. */
.td-color-pair { gap: 0; }
.td-color-pair > .td-color-part:first-child { padding-right: var(--td-color-gap); }
.td-color-pair > .td-color-part + .td-color-part { padding-left: var(--td-color-gap); border-left: 1px solid ${EDGE}; }

/* ── Toggle ── on its own, an outlined button that stays down. */
.td-toggle {
  display: inline-flex; align-items: center; justify-content: center; gap: ${space(1.5)};
  height: ${CONTROL_H}; padding: 0 ${space(3)};
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); line-height: 1; white-space: nowrap;
  color: var(--td-text-secondary, #3f3f46); background: transparent;
  border: 1px solid ${EDGE}; border-radius: ${R_CONTROL}; cursor: pointer; outline: none;
  transition: background ${QUICK} ease-out, color ${QUICK} ease-out, border-color ${QUICK} ease-out, scale ${QUICK} ease-out;
}
.td-toggle:hover { background: ${WASH}; color: var(--td-text, #18181b); }
.td-toggle:focus-visible { ${FOCUS} }
.td-toggle:active { scale: 0.98; }
.td-toggle:disabled { opacity: 0.5; pointer-events: none; }
.td-toggle-pressed { background: ${WASH_STRONG}; border-color: transparent; color: var(--td-text, #18181b); }
/* In a group, the choices sit in one tray and the picked ones are raised out
   of it. The tray's corner is the control's; a choice's steps in by the gap
   between them, so the two curves share a centre. */
.td-toggle-group { --td-tray-gap: 2px; position: relative; display: inline-flex; gap: var(--td-tray-gap); padding: var(--td-tray-gap); background: ${WASH}; border-radius: ${R_CONTROL}; }
.td-toggle-group .td-toggle {
  height: calc(${CONTROL_H} - 2 * var(--td-tray-gap)); padding: 0 ${space(2.5)};
  border: none; border-radius: ${inner('var(--td-tray-gap)')};
}
.td-toggle-group .td-toggle:hover { background: ${WASH}; }
.td-toggle-group .td-toggle-pressed, .td-toggle-group .td-toggle-pressed:hover {
  background: var(--td-bg, #ffffff); color: var(--td-text, #18181b);
}
/* Where one is picked of several (data-slide), the raised face is one element
   that slides to the next pick, as a tab's does (view/slide-indicator.ts
   writes --td-tab-left / --td-tab-width); the choices change ink only. */
.td-toggle-indicator {
  position: absolute; top: var(--td-tray-gap); bottom: var(--td-tray-gap); left: 0;
  width: var(--td-tab-width, 0); transform: translateX(var(--td-tab-left, 0));
  border-radius: ${inner('var(--td-tray-gap)')}; background: var(--td-bg, #ffffff);
  transition: transform ${FAST} ${SMOOTH}, width ${FAST} ${SMOOTH};
  pointer-events: none;
}
.td-toggle-group[data-slide] .td-toggle { position: relative; }
.td-toggle-group[data-slide] .td-toggle.td-toggle-pressed, .td-toggle-group[data-slide] .td-toggle.td-toggle-pressed:hover { background: transparent; }

/* ── Radio Group ── */
.td-radio-group { display: flex; flex-direction: column; gap: ${space(2)}; }
.td-radio { border-radius: 9999px; }
.td-radio-checked { border-color: var(--td-accent, #2563eb); }
.td-radio-indicator { width: 0.5rem; height: 0.5rem; border-radius: 9999px; background: var(--td-accent, #2563eb); }
.td-radio-group[data-touched] .td-radio-indicator { animation: td-dot ${FAST} ${SMOOTH} both; }
@keyframes td-dot { from { scale: 0.4; opacity: 0; } to { scale: 1; opacity: 1; } }

/* ── Slider ── one bar: the label inside on the left, the live value on the
   right, a thin mark for the position over a fill one step stronger than the
   track. Ink and alpha only, so it holds on any surface and under any brand.
   The bar takes the theme's corner: a pill under a round theme. The native
   range input lies over the whole bar; everything else only follows it.
   --td-slider-at (0 to 1) comes from the component; the inset keeps the mark
   off the bar's rounded ends.
   The fill and the rail (which carries the mark) are both the bar's size and
   move by translate alone, so a drag costs no layout. They ease to a click or
   a key press, and follow a drag ([data-dragging]) one to one: an ease
   restarted on every move leaves the mark trailing the pointer. */
.td-slider {
  --td-slider-inset: 0.875rem; --td-slider-foot: 2.25rem;
  display: flex; flex-direction: column; gap: ${space(1.5)}; width: 100%;
  font-family: var(--td-body-font, sans-serif);
}
.td-slider[data-disabled] { opacity: 0.5; }
.td-slider-bar {
  --td-slider-pos: calc(var(--td-slider-inset) + (100% - 2 * var(--td-slider-inset)) * var(--td-slider-at, 0));
  position: relative; height: ${CONTROL_H}; overflow: hidden;
  border-radius: ${R_CONTROL}; background: ${WASH};
}
.td-slider-bar:has(:focus-visible) { ${FOCUS} }
.td-slider-fill {
  position: absolute; inset: 0; translate: calc(var(--td-slider-pos) - 100%) 0;
  background: color-mix(in srgb, var(--td-text, #18181b) 7%, transparent);
  transition: translate ${SLIDE} ${SMOOTH};
}
.td-slider-rail {
  position: absolute; inset: 0; translate: var(--td-slider-pos) 0; pointer-events: none;
  transition: translate ${SLIDE} ${SMOOTH};
}
.td-slider-bar[data-dragging] :is(.td-slider-fill, .td-slider-rail) { transition: none; }
.td-slider-tick {
  position: absolute; top: 50%; width: 1px; height: 0.5rem; translate: -50% -50%; pointer-events: none;
  left: calc(var(--td-slider-inset) + (100% - 2 * var(--td-slider-inset)) * var(--td-slider-tick, 0));
  background: color-mix(in srgb, var(--td-text, #18181b) 12%, transparent);
}
.td-slider-tick[data-zero] { height: 0.75rem; background: color-mix(in srgb, var(--td-text, #18181b) 25%, transparent); }
.td-slider-label, .td-slider-readout {
  position: absolute; top: 0; bottom: 0; display: flex; align-items: center;
  font-size: var(--td-small, 0.8rem); pointer-events: none;
}
/* Set in from the mark's travel (the inset), so at either end the mark sits
   beside the words rather than on them. */
.td-slider-label { left: calc(var(--td-slider-inset) + 0.5rem); color: var(--td-text-secondary, #3f3f46); }
.td-slider-readout { right: calc(var(--td-slider-inset) + 0.5rem); color: var(--td-text, #18181b); font-variant-numeric: tabular-nums; }
.td-slider-thumb {
  position: absolute; top: 50%; left: 0; width: 3px; height: 0.875rem; translate: -50% -50%;
  border-radius: 9999px; background: var(--td-text, #18181b);
  /* A ring of the bar's own colour cuts the mark out of the label it passes
     over, so "Corner" never reads as "C|orner". The bar sits on the page by
     default; a slider on a panel can set --td-slider-ground to that panel. */
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--td-text, #18181b) 8%, var(--td-slider-ground, var(--td-bg, #ffffff)));
  transition: scale ${FAST} ${SMOOTH};
}
.td-slider-bar:hover .td-slider-thumb, .td-slider-bar:has(:active) .td-slider-thumb { scale: 1 1.25; }
.td-slider[data-disabled] .td-slider-thumb { scale: 1; }
.td-slider-input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; appearance: none; cursor: ew-resize; }
.td-slider-input:disabled { cursor: default; }
.td-slider-ends { display: flex; justify-content: space-between; padding: 0 calc(var(--td-slider-inset) + 0.5rem); font-size: var(--td-small, 0.8rem); color: var(--td-text-muted, #a1a1aa); }
/* Standing up: the readout sits in the foot, so the mark's travel starts above it. */
.td-slider[data-orientation="vertical"] { width: ${CONTROL_H}; height: 100%; }
.td-slider[data-orientation="vertical"] .td-slider-bar {
  --td-slider-pos: calc(var(--td-slider-foot) + (100% - var(--td-slider-foot) - var(--td-slider-inset)) * var(--td-slider-at, 0));
  width: ${CONTROL_H}; height: 100%;
}
.td-slider[data-orientation="vertical"] .td-slider-fill { translate: 0 calc(100% - var(--td-slider-pos)); }
.td-slider[data-orientation="vertical"] .td-slider-rail { translate: 0 calc(-1 * var(--td-slider-pos)); }
.td-slider[data-orientation="vertical"] .td-slider-tick {
  top: auto; left: 50%; width: 0.5rem; height: 1px; translate: -50% 50%;
  bottom: calc(var(--td-slider-foot) + (100% - var(--td-slider-foot) - var(--td-slider-inset)) * var(--td-slider-tick, 0));
}
.td-slider[data-orientation="vertical"] .td-slider-tick[data-zero] { width: 0.75rem; }
.td-slider[data-orientation="vertical"] .td-slider-thumb {
  top: auto; left: 50%; bottom: 0; width: 0.875rem; height: 3px; translate: -50% 50%;
}
.td-slider[data-orientation="vertical"] .td-slider-thumb[data-icon] {
  display: flex; width: auto; height: auto; border-radius: 0; background: none; color: var(--td-text, #18181b);
}
.td-slider[data-orientation="vertical"] .td-slider-bar:hover .td-slider-thumb,
.td-slider[data-orientation="vertical"] .td-slider-bar:has(:active) .td-slider-thumb { scale: 1.25; }
.td-slider[data-orientation="vertical"] .td-slider-readout { top: auto; bottom: 0.625rem; left: 0; right: 0; justify-content: center; font-size: 0.6875rem; line-height: 1; }
.td-slider[data-orientation="vertical"] .td-slider-input { writing-mode: vertical-lr; direction: rtl; cursor: ns-resize; }
/* A changed character slides in from below; the value never blinks out, so it
   stays readable mid-drag. Only characters mounted after the first change
   carry the class: a slider that has just been drawn is still. Mid-drag the
   blur is dropped: it repaints every changed character on every frame. */
.td-digits { display: inline-flex; align-items: baseline; }
.td-digit { display: inline-block; }
.td-digit-in { animation: td-digit-in 280ms cubic-bezier(0.34, 1.45, 0.64, 1) both; }
@keyframes td-digit-in {
  from { transform: translateY(5px); filter: blur(${BLUR}); }
  to { transform: none; filter: none; }
}
.td-slider-bar[data-dragging] .td-digit-in { animation-name: td-digit-rise; }
@keyframes td-digit-rise { from { transform: translateY(5px); } to { transform: none; } }

/* ── Select ── */
/* The native select, for its keyboard, its menu and its place in a form, with
   our own caret drawn beside it (a select takes no pseudo-element). */
.td-select-wrap { position: relative; display: inline-flex; width: 100%; }
.td-select { appearance: none; padding-right: ${space(8)}; cursor: pointer; }
.td-select:has(option[value=""]:checked) { color: var(--td-text-muted, #a1a1aa); }
.td-select-caret { position: absolute; top: 50%; right: ${space(2.5)}; translate: 0 -50%; color: var(--td-text-muted, #a1a1aa); pointer-events: none; transition: color ${QUICK} ease-out; }
.td-select-wrap:hover .td-select-caret { color: var(--td-text, #18181b); }

/* ── Progress ── */
.td-progress { width: 100%; height: 6px; background: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 15%, transparent); border-radius: 9999px; overflow: hidden; }
.td-progress-fill { height: 100%; background: var(--td-accent, #2563eb); border-radius: 9999px; transition: width ${SLOW} ${SMOOTH}; }

/* ── Tabs ──
   A row of labels; the selected one sits on a wash that slides to the next
   pick (tabs.tsx writes --td-tab-left / --td-tab-width, this owns the tween).
   The wash is the only surface that moves: triggers change ink only. */
.td-tabs { display: flex; flex-direction: column; gap: ${space(3)}; min-width: 0; }
.td-tabs-list {
  position: relative; display: flex; align-self: flex-start;
  /* The cap counts the bleed below: without it a list that is as wide as its
     container is two bleeds too narrow, and its last tab is cut. */
  max-width: calc(100% + 2 * var(--td-tabs-bleed));
  gap: ${space(0.5)}; overflow-x: auto; scrollbar-width: none;
  /* The list scrolls sideways, so it clips. Room around the tabs, taken back
     by the margin, lets the indicator's edge and drop show when it is lit. */
  padding: var(--td-tabs-bleed); margin: calc(var(--td-tabs-bleed) * -1); --td-tabs-bleed: 4px;
  /* As tall with no tab as with one: a list whose tabs are still being
     written holds its row, so the first label does not push the panel down.
     --td-tab-pad is a tab's padding above and below its label; set it, not
     the padding, to make the tabs lower, so the list stays their height. */
  --td-tab-pad: ${space(1.5)};
  box-sizing: border-box;
  min-height: calc(var(--td-small, 0.8rem) * 1.4 + 2 * var(--td-tab-pad) + 2 * var(--td-tabs-bleed));
}
.td-tabs-indicator {
  position: absolute; top: var(--td-tabs-bleed); bottom: var(--td-tabs-bleed); left: 0;
  width: var(--td-tab-width, 0); transform: translateX(var(--td-tab-left, 0));
  border-radius: var(--td-corner, 0); background: ${WASH_STRONG};
  transition: transform ${FAST} ${SMOOTH}, width ${FAST} ${SMOOTH};
  pointer-events: none;
}
.td-tabs-trigger {
  position: relative; z-index: 1; padding: var(--td-tab-pad) ${space(3)};
  font-family: var(--td-body-font, sans-serif);
  font-size: var(--td-small, 0.8rem); font-weight: 500; line-height: 1.4; white-space: nowrap;
  color: var(--td-text-secondary, #3f3f46); background: transparent;
  border: none; border-radius: var(--td-corner, 0); cursor: pointer; outline: none;
  transition: color ${FAST} ${SMOOTH};
}
.td-tabs-trigger:hover { color: var(--td-text, #18181b); }
.td-tabs-trigger:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
.td-tabs-trigger-active { color: var(--td-text, #18181b); }
/* Only once the reader has picked a tab: a view opening draws still. */
.td-tabs-content[data-switched] { animation: td-settle-in ${FAST} ${SMOOTH} both; }
@keyframes td-settle-in { from { opacity: 0; filter: blur(${BLUR}); } }

/* ── Collapsible / Disclosure ──
   The body stays mounted and its grid row tweens 0fr ↔ 1fr, so content of
   any height opens and closes without measuring. Open and close share one
   duration: the reader may reverse it mid-way. Padding lives on the body,
   never on the grid track (a padded 0fr track never closes). */
.td-collapsible-panel { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: 0fr; transition: grid-template-rows ${FAST} ${SMOOTH}; }
.td-collapsible[data-state="open"] > .td-collapsible-panel { grid-template-rows: 1fr; }
.td-collapsible-inner {
  min-height: 0; overflow: hidden; opacity: 0; filter: blur(${BLUR}); visibility: hidden;
  transition: opacity ${FAST} ${SMOOTH}, filter ${FAST} ${SMOOTH}, visibility 0s linear ${FAST};
}
.td-collapsible[data-state="open"] > .td-collapsible-panel > .td-collapsible-inner {
  opacity: 1; filter: none; visibility: visible;
  transition: opacity ${FAST} ${SMOOTH}, filter ${FAST} ${SMOOTH}, visibility 0s;
}
.td-disclosure > .td-collapsible-trigger {
  display: flex; align-items: center; gap: ${space(2)}; width: 100%; padding: ${space(1.5)} ${space(2)};
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-body, 1rem);
  color: var(--td-text, #18181b); text-align: left;
  background: transparent; border: none; border-radius: var(--td-corner, 0); cursor: pointer;
  transition: background ${QUICK} ease-out;
}
.td-disclosure > .td-collapsible-trigger:hover { background: ${WASH}; }
.td-disclosure-caret { flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); transition: transform ${FAST} ${SMOOTH}; }
.td-disclosure[data-state="open"] > .td-collapsible-trigger .td-disclosure-caret { transform: rotate(90deg); }
/* Indented to the title's text edge: trigger padding + caret + gap. */
.td-disclosure-body { display: flex; flex-direction: column; gap: ${space(4)}; padding: ${space(2)} 0 ${space(1)} ${space(6.5)}; }

/* ── Statement ── a point and its explanation as one paragraph: the lead in
   full ink, the rest a step quieter, in the same face, size and weight, so
   the two read as one sentence that fades. The rest's ink is the muted one,
   mixed toward the secondary so it still reads at body size. */
.td-statement {
  margin: 0; max-width: 46rem; text-wrap: pretty;
  font-family: var(--td-heading-font, sans-serif); font-weight: var(--td-heading-weight, 600);
  font-size: var(--td-h2, 1.5625rem); line-height: 1.25; letter-spacing: -0.012em;
  color: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 70%, var(--td-text-secondary, #52525b));
}
.td-statement[data-size="display"] { font-size: var(--td-h1, 1.953rem); line-height: 1.15; letter-spacing: -0.02em; }
.td-statement[data-size="body"] {
  font-family: var(--td-body-font, sans-serif); font-weight: 500;
  font-size: var(--td-body, 1rem); line-height: 1.5; letter-spacing: 0;
  color: var(--td-text-secondary, #52525b);
}
.td-statement-lead { color: var(--td-text, #18181b); }

/* ── Metric ── */
.td-metric {
  display: flex; flex-direction: column; gap: ${space(1.5)}; min-width: 0;
  padding: ${space(3.5)} ${space(4)}; border-radius: var(--td-corner, 0); background: ${PANEL_BG};
  font-family: var(--td-body-font, sans-serif);
}
.td-metric-label { font-size: var(--td-body, 1rem); line-height: 1.4; color: var(--td-text-secondary, #3f3f46); }
.td-metric-value {
  font-family: var(--td-heading-font, "Inter Variable", sans-serif);
  font-size: var(--td-h1, 1.953rem); font-weight: var(--td-heading-weight, 600);
  line-height: 1.15; letter-spacing: -0.02em; font-variant-numeric: tabular-nums;
  color: var(--td-text, #18181b); overflow-wrap: anywhere;
}
.td-metric[data-tone="accent"] .td-metric-value { color: var(--td-accent, #2563eb); }
.td-metric[data-tone="success"] .td-metric-value { color: ${SUCCESS_INK}; }
.td-metric[data-tone="warning"] .td-metric-value { color: ${WARNING_INK}; }
.td-metric[data-tone="danger"] .td-metric-value { color: var(--td-danger, #ef4444); }
.td-metric-foot {
  display: flex; flex-wrap: wrap; align-items: center; gap: ${space(0.5)} ${space(2)};
  font-size: var(--td-body, 1rem); line-height: 1.4; color: var(--td-text-secondary, #3f3f46);
}
.td-metric > .td-spark { margin-top: ${space(1)}; }

/* ── Delta ── a change: the amount in the colour of its news, what it is
   against in the ink of a note. A rise is the good news unless the view says
   a fall is (data-good="down"), which turns the two colours round; the arrow
   keeps saying which way the number went. */
/* Centred, not on the baseline: the amount starts with its arrow, and an
   arrow's "baseline" is its bottom edge, which drops the words beside it. */
.td-delta { display: inline-flex; align-items: center; gap: ${space(1)}; min-width: 0; }
.td-delta-amount { display: inline-flex; align-items: center; gap: ${space(0.5)}; font-variant-numeric: tabular-nums; }
.td-delta-amount[data-direction="up"],
.td-delta-amount[data-good="down"][data-direction="down"] { color: ${SUCCESS_INK}; }
.td-delta-amount[data-direction="down"],
.td-delta-amount[data-good="down"][data-direction="up"] { color: var(--td-danger, #ef4444); }
.td-delta-label { color: var(--td-text-secondary, #3f3f46); }
/* A table's change cells turn their colours round the same way. */
.td-data-table-delta[data-good="down"][data-direction="down"] { color: ${SUCCESS_INK}; }
.td-data-table-delta[data-good="down"][data-direction="up"] { color: var(--td-danger, #ef4444); }
.td-delta-line {
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-body, 1rem); line-height: 1.4;
  color: var(--td-text-secondary, #3f3f46);
}

/* ── Chip ── a thing referred to. A neutral pill whatever its tone: the tone
   is on its icon, or on a dot. A chip with an address answers the pointer. */
.td-chip {
  display: inline-flex; align-items: center; gap: ${space(1.5)}; max-width: 100%; height: 1.625rem; padding: 0 ${space(2.5)};
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text, #18181b);
  text-decoration: none; background: ${WASH}; border-radius: 9999px; transition: background ${QUICK} ease-out;
}
.td-chip-text { min-width: 0; white-space: nowrap; ${INK_CLIP} }
.td-chip > .td-icon, .td-chip > .td-initials { flex-shrink: 0; }
/* An icon is lighter than a word and has air inside its own box: with the
   same padding on both sides it looks pushed in from the round end. */
.td-chip:has(> .td-icon) { padding-left: ${space(1.75)}; }
/* A mark (a badge, a chip) placed as a node of its own. A flex box, not a
   line of text: in a line the mark hangs from the line's baseline, which a
   trimmed or a clipped label moves, so marks side by side sat at different
   heights. Here it keeps its own width and its box is the mark's. */
.td-mark-box { display: flex; min-width: 0; }
.td-mark-box > * { flex: none; max-width: 100%; }
/* Initials sit into the pill's round end with the same gap on the left as
   above and below: (1.625rem - 1rem) / 2, less the pill's own padding. The
   chip asks for the small avatar, whose own size rule comes later in this
   sheet at the same weight, so this one names the attribute to outrank it. */
.td-chip > .td-initials[data-size] { --td-initials: 1rem; margin-left: ${space(-1.25)}; font-size: 0.4375rem; }
.td-chip-dot { flex-shrink: 0; width: 0.375rem; height: 0.375rem; border-radius: 9999px; background: var(--td-accent, #2563eb); }
.td-chip-dot[data-tone="success"] { background: var(--td-success, #22c55e); }
.td-chip-dot[data-tone="warning"] { background: var(--td-warning, #f59e0b); }
.td-chip-dot[data-tone="danger"] { background: var(--td-danger, #ef4444); }
a.td-chip:hover { background: ${WASH_STRONG}; }
a.td-chip:focus-visible { ${FOCUS} }

/* ── Image ── a picture from the workspace, in its own shape or cropped to a
   frame. Where it cannot be shown, its description stands in the frame. */
.td-image { display: flex; flex-direction: column; gap: ${space(2)}; min-width: 0; margin: 0; font-family: var(--td-body-font, sans-serif); }
.td-image-frame { overflow: hidden; border-radius: var(--td-corner, 0); background: ${WASH}; }
.td-image-frame img, .td-panel-media img { display: block; max-width: 100%; height: auto; }
.td-image[data-ratio] .td-image-frame { aspect-ratio: 16 / 9; }
.td-image[data-ratio="square"] .td-image-frame { aspect-ratio: 1; }
.td-image[data-ratio="portrait"] .td-image-frame { aspect-ratio: 3 / 4; }
.td-image[data-ratio] img { width: 100%; height: 100%; object-fit: cover; }
.td-image-missing {
  display: flex; align-items: center; justify-content: center; gap: ${space(2)}; min-height: 6rem; height: 100%; padding: ${space(4)};
  font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text-secondary, #3f3f46); text-align: center;
}
.td-image-missing svg { flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); }
.td-image-caption { font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text-secondary, #3f3f46); }

/* ── Card, the optional parts ── a picture across its head, a status on the
   title's line, one quiet line at its foot. */
.td-panel-media { overflow: hidden; border-radius: var(--td-corner, 0) var(--td-corner, 0) 0 0; background: ${WASH}; }
.td-panel-media img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; }
.td-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: ${space(3)}; }
.td-panel-head > .td-panel-title { min-width: 0; }
.td-panel-head > :not(.td-panel-title) { flex-shrink: 0; }
/* A card's tabs on its title line, at the end; a narrow card puts them under it. */
.td-panel-head:has(> .td-panel-tabs) { flex-wrap: wrap; align-items: center; }
.td-panel-tabs { margin-left: auto; }
.td-panel-tabs:empty { display: none; }
.td-panel-foot { padding: 0 ${space(4)} ${space(4)}; font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text-secondary, #3f3f46); }
/* A card with only a head and a foot: the foot keeps its distance. */
.td-panel > .td-card-header + .td-panel-foot { padding-top: ${space(3)}; }
/* A card held to a height (maxHeight): its content, padded as it is without
   the cap, fades out at the cap above the button that shows the rest. A mask
   reads only alpha, so it fades to whatever ground the card sits on. */
.td-panel > .td-panel-fold > .td-card-content { padding: ${space(4)}; }
.td-panel > .td-card-header + .td-panel-fold > .td-card-content { padding-top: ${space(3)}; }
.td-panel-fold { max-height: var(--td-panel-max, 20rem); overflow: hidden; }
.td-panel-fold[data-open] { max-height: none; }
.td-panel-fold[data-folded] {
  -webkit-mask-image: linear-gradient(to bottom, rgb(0 0 0) calc(100% - 4rem), transparent);
  mask-image: linear-gradient(to bottom, rgb(0 0 0) calc(100% - 4rem), transparent);
}
.td-panel-more {
  display: flex; align-items: center; gap: ${space(1)}; width: fit-content; margin: 0 ${space(4)} ${space(4)}; padding: 0;
  font: inherit; font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text-secondary, #3f3f46);
  background: none; border: none; border-radius: ${R_MARK}; cursor: pointer; transition: color ${QUICK} ease-out;
}
.td-panel-more:hover { color: var(--td-text, #18181b); }
.td-panel-more:focus-visible { ${FOCUS} }
.td-panel-more-caret { transition: rotate ${FAST} ${SMOOTH}; }
.td-panel-more[aria-expanded="true"] .td-panel-more-caret { rotate: 180deg; }
.td-panel-more + .td-panel-foot { padding-top: 0; }

/* ── Markdown ── a view's own prose, in the chat's prose styles at the
   body size of a panel. */
.td-view-prose { font-family: var(--td-body-font, sans-serif); font-size: var(--td-body, 1rem); line-height: 1.55; color: var(--td-text, #18181b); }
.td-view-prose li { margin: ${space(0.5)} 0; }

/* ── Rating ── marks (stars, hearts, circles) filled to the score. Each mark
   is two: a faint one, and the filled one over it cut to the fraction, so 4.4
   fills most of a fifth. The filled one is the theme's ink: no hue of its
   own, so it holds on any surface and under any brand. */
.td-rating { --td-star: 1.125rem; display: inline-flex; align-items: center; gap: ${space(0.5)}; vertical-align: middle; }
.td-rating[data-size="sm"] { --td-star: 0.875rem; }
.td-rating[data-size="lg"] { --td-star: 1.5rem; }
.td-rating-star { position: relative; display: inline-block; flex-shrink: 0; width: var(--td-star); height: var(--td-star); }
.td-rating-star svg { position: absolute; inset: 0; width: 100%; height: 100%; }
.td-rating-empty { color: ${EDGE}; }
.td-rating-full {
  color: var(--td-text, #18181b);
  clip-path: inset(0 calc(100% - var(--td-star-fill, 0%)) 0 0);
}
.td-rating-full:dir(rtl) { clip-path: inset(0 0 0 calc(100% - var(--td-star-fill, 0%))); }
.td-rating-input { gap: 0; }
.td-rating-choice { position: relative; display: inline-flex; padding: 0.1875rem; border-radius: ${R_MARK}; cursor: pointer; }
.td-rating-choice:has(:focus-visible) { ${FOCUS} }
.td-rating-choice:has(:disabled) { cursor: not-allowed; opacity: 0.5; }
.td-rating-input .td-rating-full { transition: clip-path ${QUICK} ease-out; }
.td-rating-choice:active .td-rating-star { scale: 0.88; }
.td-rating-line { display: flex; flex-wrap: wrap; align-items: center; gap: ${space(2)}; font-family: var(--td-body-font, sans-serif); font-size: var(--td-body, 1rem); line-height: 1.4; color: var(--td-text, #18181b); }
.td-rating-label { color: var(--td-text-secondary, #3f3f46); }
.td-rating-value { font-weight: 600; font-variant-numeric: tabular-nums; }
.td-rating-count { font-size: var(--td-small, 0.8rem); color: var(--td-text-secondary, #3f3f46); font-variant-numeric: tabular-nums; }

/* ── Inline formatting ── what a Text may carry inside its words. A link is
   always underlined: in a sentence, colour alone does not say "this opens". */
.td-inline-code {
  padding: ${space(0.25)} ${space(1.25)}; font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 0.9em;
  background: ${WASH_STRONG}; border-radius: min(var(--td-corner, 0px), 0.3125rem);
}
.td-inline-link {
  color: inherit; text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor 40%, transparent);
  text-underline-offset: 3px; border-radius: 2px; transition: text-decoration-color ${QUICK} ease-out;
}
.td-inline-link:hover { text-decoration-color: currentColor; }
.td-inline-link:focus-visible { ${FOCUS} }

/* ── Code ── one panel of the family, its words in the interface's
   monospace. Lines never wrap; the block scrolls, sideways for a long line
   and down past a screenful. */
.td-code {
  /* Not clipped: the copy button's tooltip opens above the panel's edge. */
  display: flex; flex-direction: column; min-width: 0; margin: 0;
  font-family: var(--td-body-font, sans-serif); color: var(--td-text, #18181b);
  background: ${PANEL_BG}; border-radius: var(--td-corner, 0);
}
.td-code-head {
  display: flex; align-items: center; gap: ${space(2)}; min-height: 2.25rem; padding: ${space(1)} ${space(2)} 0 ${space(4)};
  font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text-secondary, #3f3f46);
}
.td-code-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.td-code-language { color: var(--td-text-muted, #a1a1aa); }
.td-code-head .td-preview-actions { margin: 0; }
.td-code-body {
  max-height: 26rem; margin: 0; padding: ${space(1)} ${space(4)} ${space(3.5)}; overflow: auto;
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: var(--td-small, 0.8rem);
  line-height: 1.6; white-space: pre; tab-size: 2; color: var(--td-text, #18181b);
  /* The panel's lower corners, so a scrollbar or the focus ring follows them. */
  border-radius: 0 0 var(--td-corner, 0) var(--td-corner, 0);
}
.td-code-body code { font: inherit; }
.td-code-body:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }

/* ── Callout ── an Alert drawn as a tinted note: the tone is in the wash
   and the icon, the words stay ink so a long note still reads. */
.td-callout {
  flex-direction: row; align-items: flex-start; gap: ${space(2.5)}; padding: ${space(3)} ${space(3.5)};
  border-color: transparent; background: ${PANEL_BG}; color: var(--td-text, #18181b);
}
/* The icon's box is as tall as the first line beside it, the title's or the
   text's, and centres the icon in it: an offset in the theme's space would
   only suit one type size. */
.td-callout { --td-callout-line: calc(var(--td-small, 0.8rem) * 1.625); }
.td-callout:has(.td-callout-title) { --td-callout-line: calc(var(--td-body, 1rem) * 1.4); }
.td-callout-icon { display: flex; align-items: center; flex-shrink: 0; height: var(--td-callout-line); color: var(--td-callout-ink); }
.td-callout-title { line-height: 1.4; color: var(--td-callout-ink); }
.td-callout-text { margin-top: 0; line-height: 1.625; color: var(--td-text, #18181b); }
.td-callout-text:not(:first-child) { margin-top: ${space(0.5)}; color: var(--td-text-secondary, #3f3f46); }
/* Every callout is the same neutral panel; its tone is carried by the icon
   and the title. A tinted panel on a neutral ground reads as a stain, and
   three of them in a column as a traffic light. */
.td-callout, .td-callout.td-alert-success, .td-callout.td-alert-warning, .td-callout.td-alert-destructive {
  --td-callout-ink: var(--td-text-secondary, #3f3f46);
  border-color: transparent; background: ${PANEL_BG}; color: var(--td-text, #18181b);
}
.td-callout.td-callout-accent { --td-callout-ink: var(--td-accent, #2563eb); }
.td-callout.td-alert-success { --td-callout-ink: ${SUCCESS_INK}; }
.td-callout.td-alert-warning { --td-callout-ink: ${WARNING_INK}; }
.td-callout.td-alert-destructive { --td-callout-ink: var(--td-danger, #ef4444); }

/* ── Data table ──
   Text left, numbers right in tabular figures, headers aligned with their
   column. Lines only between rows; a group heading is a wash, not a border. */
.td-data-table { display: flex; flex-direction: column; gap: ${space(3)}; min-width: 0; font-family: var(--td-body-font, sans-serif); }
.td-data-table-toolbar { display: flex; align-items: center; justify-content: space-between; gap: ${space(3)}; }
.td-data-table-count, .td-data-table-empty { margin: 0; font-size: var(--td-small, 0.8rem); line-height: 1; color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums; }
/* A thin bar in the theme's ink, clear of the last row, instead of the
   platform's wide grey one. */
.td-data-table-scroll {
  overflow-x: auto; padding-bottom: ${space(1)};
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 45%, transparent) transparent;
}
.td-data-table table { width: 100%; border-collapse: collapse; font-size: var(--td-body, 1rem); }
.td-data-table th, .td-data-table td { padding: ${space(2)} ${space(3)}; text-align: left; vertical-align: top; line-height: 1.4; }
.td-data-table thead th {
  font-weight: 400; white-space: nowrap;
  color: var(--td-text-secondary, #3f3f46); border-bottom: 1px solid ${LINE};
}
.td-data-table td { color: var(--td-text, #18181b); border-bottom: 1px solid ${LINE_SOFT}; transition: background ${QUICK} ease-out; }
.td-data-table tbody tr:last-child td { border-bottom: none; }
.td-data-table tbody tr:hover td { background: ${WASH_SOFT}; }
.td-data-table [data-numeric] { text-align: right; font-variant-numeric: tabular-nums; }
.td-data-table-sort {
  display: inline-flex; align-items: center; gap: ${space(1)}; padding: 0;
  font: inherit; color: inherit; background: none; border: none; cursor: pointer;
  transition: color ${QUICK} ease-out;
}
.td-data-table-sort:hover { color: var(--td-text, #18181b); }
/* The mark keeps its place when hidden, so sorting never shifts a header. */
.td-data-table [data-numeric] .td-data-table-sort { flex-direction: row-reverse; }
.td-data-table-sort-mark { display: inline-flex; opacity: 0; transition: opacity ${QUICK} ease-out; }
.td-data-table-sort:hover .td-data-table-sort-mark { opacity: 0.45; }
.td-data-table-sort-mark[data-sorted] { opacity: 1; }
.td-data-table .td-data-table-group th { padding: ${space(2)} 0 ${space(1)}; }
.td-data-table-group button {
  display: flex; align-items: center; gap: ${space(2)}; width: 100%; padding: ${space(1.5)} ${space(3)};
  font: inherit; font-weight: 500; color: var(--td-text, #18181b); text-align: left;
  background: ${WASH}; border: none; border-radius: var(--td-corner, 0); cursor: pointer;
  transition: background ${QUICK} ease-out;
}
.td-data-table-group button:hover { background: ${WASH_STRONG}; }
.td-data-table-group-caret { flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); transition: transform ${FAST} ${SMOOTH}; }
.td-data-table tbody[data-open="true"] .td-data-table-group-caret { transform: rotate(90deg); }
.td-data-table-group-count { font-weight: 400; color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums; }
/* Rows of a group the reader reopened settle in; a table opening draws still. */
.td-data-table tbody[data-touched] tr:not(.td-data-table-group) { animation: td-settle-in ${FAST} ${SMOOTH} both; }

/* ── Timeline ── */
.td-timeline { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; font-family: var(--td-body-font, sans-serif); }
.td-timeline-item { position: relative; display: grid; grid-template-columns: 0.5rem minmax(0, 1fr); column-gap: ${space(3)}; padding-bottom: ${space(4)}; }
.td-timeline-item:last-child { padding-bottom: 0; }
/* The rail runs from under this dot to the next one. */
.td-timeline-item:not(:last-child)::before {
  content: ""; position: absolute; left: calc(0.25rem - 0.5px); top: 1.125rem; bottom: -0.25rem;
  width: 1px; background: ${LINE};
}
.td-timeline-dot { width: 0.5rem; height: 0.5rem; margin-top: ${space(1.5)}; border-radius: 9999px; background: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 70%, transparent); }
.td-timeline-item[data-tone="accent"] .td-timeline-dot { background: var(--td-accent, #2563eb); }
.td-timeline-item[data-tone="success"] .td-timeline-dot { background: var(--td-success, #22c55e); }
.td-timeline-item[data-tone="warning"] .td-timeline-dot { background: var(--td-warning, #f59e0b); }
.td-timeline-item[data-tone="danger"] .td-timeline-dot { background: var(--td-danger, #ef4444); }
.td-timeline-date { font-size: var(--td-small, 0.8rem); line-height: 1.5; color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums; }
.td-timeline-title { font-size: var(--td-body, 1rem); line-height: 1.4; color: var(--td-text, #18181b); }
.td-timeline-detail { margin-top: ${space(0.5)}; font-size: var(--td-small, 0.8rem); line-height: 1.5; color: var(--td-text-secondary, #3f3f46); }

/* ── Previews (email, social post) ──
   One panel at the width a feed or a mail column gives the text, so line
   breaks land about where the reader will see them. The same wash as a card
   and a metric tile: every panel in a view is one family. */
.td-preview {
  display: flex; flex-direction: column; gap: ${space(3.5)}; max-width: 36rem; padding: ${space(4)};
  font-family: var(--td-body-font, sans-serif); color: var(--td-text, #18181b);
  background: ${PANEL_BG}; border-radius: var(--td-corner, 0);
}
.td-preview-head { display: flex; align-items: flex-start; gap: ${space(3)}; color: var(--td-text-muted, #a1a1aa); }
.td-preview-avatar { width: 2.25rem; height: 2.25rem; font-size: var(--td-small, 0.8rem); background: ${WASH_STRONG}; color: var(--td-text-secondary, #3f3f46); }
.td-preview-title { font-size: var(--td-body, 1rem); font-weight: 600; line-height: 1.35; color: var(--td-text, #18181b); overflow-wrap: anywhere; }
.td-preview-byline { font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text-muted, #a1a1aa); overflow-wrap: anywhere; }
.td-email-lines, .td-object-facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: ${space(0.5)} ${space(2)}; margin: ${space(1)} 0 0; font-size: var(--td-small, 0.8rem); line-height: 1.4; }
.td-email-lines dt, .td-object-facts dt { color: var(--td-text-muted, #a1a1aa); }
.td-email-lines dd, .td-object-facts dd { margin: 0; color: var(--td-text-secondary, #3f3f46); overflow-wrap: anywhere; }
.td-preview-body { font-size: var(--td-body, 1rem); line-height: 1.6; color: var(--td-text, #18181b); white-space: pre-line; overflow-wrap: anywhere; }
.td-email > .td-preview-body { padding-top: ${space(3.5)}; border-top: 1px solid ${LINE}; }
.td-preview-body[data-folded] { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
.td-post-more {
  align-self: flex-start; margin-top: ${space(-2)}; padding: 0;
  font: inherit; font-size: var(--td-small, 0.8rem); color: var(--td-text-muted, #a1a1aa);
  background: none; border: none; cursor: pointer; transition: color ${QUICK} ease-out;
}
.td-post-more:hover { color: var(--td-text, #18181b); }
.td-post-name { display: flex; align-items: center; gap: ${space(1.5)}; }
.td-post-name svg { flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); }
.td-post-count { font-size: var(--td-small, 0.8rem); color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums; }
.td-post-count[data-over] { color: var(--td-danger, #ef4444); }
.td-message-top { display: flex; align-items: flex-start; justify-content: space-between; gap: ${space(3)}; }
/* A draft's actions: icons in its top corner, pulled into the panel's padding
   so the icons, not their hit areas, line up with the text's edge. Quiet until
   pointed at: the draft is the content. Each is named by a tooltip. */
.td-preview-actions { display: flex; flex-shrink: 0; gap: ${space(0.5)}; margin: ${space(-1)} ${space(-1.5)} 0 0; }
.td-action {
  display: inline-flex; align-items: center; justify-content: center; width: 1.75rem; height: 1.75rem; padding: 0;
  color: var(--td-text-muted, #a1a1aa); background: transparent;
  border: none; border-radius: calc(var(--td-corner, 0) * 0.6); cursor: pointer;
  transition: background ${QUICK} ease-out, color ${QUICK} ease-out, scale ${QUICK} ease-out;
}
.td-action:hover { background: ${WASH_STRONG}; color: var(--td-text, #18181b); }
.td-action:active { scale: 0.94; }
.td-action:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: 2px; }
/* Copy ↔ check swap in one cell: the outgoing icon shrinks and blurs out as
   the incoming one settles. */
.td-swap { display: inline-grid; place-items: center; }
.td-swap svg { grid-area: 1 / 1; transition: opacity ${FAST} ease-in-out, filter ${FAST} ease-in-out, transform ${FAST} ease-in-out; }
.td-swap [data-icon="copied"],
[data-copied] > .td-swap [data-icon="copy"] { opacity: 0; filter: blur(${BLUR}); transform: scale(0.25); }
[data-copied] > .td-swap [data-icon="copied"] { opacity: 1; filter: none; transform: none; color: ${SUCCESS_INK}; }
.td-message-meta { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 ${space(2)}; }
.td-message-meta svg { flex-shrink: 0; align-self: center; color: var(--td-text-muted, #a1a1aa); }
.td-message-words { margin-top: ${space(0.5)}; }
.td-message-subject { margin-bottom: ${space(0.5)}; font-size: var(--td-body, 1rem); font-weight: 600; line-height: 1.35; color: var(--td-text, #18181b); overflow-wrap: anywhere; }
/* Slack draws a person as a rounded square; Teams as a circle, with the
   words in a bubble whose corner by the avatar is the tight one. */
.td-message[data-platform="slack"] .td-preview-avatar { border-radius: min(var(--td-corner, 0px), 0.5rem); }
.td-message[data-platform="teams"] .td-message-words {
  width: fit-content; max-width: 100%; margin-top: ${space(1.5)}; padding: ${space(2)} ${space(3)};
  background: ${WASH_STRONG}; border-radius: 0.125rem 0.5rem 0.5rem 0.5rem;
}

/* ── Tag ── a Badge as views draw it: every tone is a tint, so an accent
   status does not outweigh the ones beside it. */
/* Centred on its capitals, not on the line box: a line box holds room for
   descenders a short label rarely has, which leaves the word sitting high.
   Where the browser cannot trim a text box, equal padding is the fallback. */
.td-tag { display: inline-block; padding: ${space(1.25)} ${space(2)}; line-height: 1; text-box: trim-both cap alphabetic; vertical-align: middle; }
@supports not (text-box: trim-both cap alphabetic) { .td-tag { padding: ${space(1)} ${space(2)}; } }
.td-tag.td-badge-default { background: color-mix(in srgb, var(--td-accent, #2563eb) 12%, transparent); color: var(--td-accent, #2563eb); }
.td-tag.td-badge-secondary { background: ${WASH_STRONG}; color: var(--td-text-secondary, #3f3f46); }

/* ── Data table cells ── a change reads by its sign, a status by its tone. */
.td-data-table-delta[data-direction="up"], .td-data-table td [data-tone="success"] { color: ${SUCCESS_INK}; }
.td-data-table td [data-tone="warning"] { color: ${WARNING_INK}; }
.td-data-table-delta[data-direction="down"], .td-data-table td [data-tone="danger"] { color: var(--td-danger, #ef4444); }
.td-data-table td [data-tone="accent"] { color: var(--td-accent, #2563eb); }

/* ── Panel ── a Card as views draw it: a wash with no border and no shadow,
   the same surface as a metric tile and a draft, so a page of them is one
   family and nothing is a box inside a line inside a box. A tone tints it. */
.td-card.td-panel { background: ${PANEL_BG}; border: none; box-shadow: none; }
.td-panel > .td-card-header { padding: ${space(4)} ${space(4)} 0; }
.td-panel > .td-card-content { padding: ${space(4)}; }
.td-panel > .td-card-header + .td-card-content { padding-top: ${space(3)}; }
/* A toned card keeps the neutral ground: its tone is the icon before its
   title, as a callout's is, or a hairline in its colour where it has none.
   The icon is the first item of a flex row, so it sits on the title's first
   line whatever the title's size, and a long title wraps beside it. */
.td-card.td-panel-accent { --td-panel-ink: var(--td-accent, #2563eb); }
.td-card.td-panel-success { --td-panel-ink: ${SUCCESS_INK}; }
.td-card.td-panel-warning { --td-panel-ink: ${WARNING_INK}; }
.td-card.td-panel-danger { --td-panel-ink: var(--td-danger, #ef4444); }
.td-panel-title:has(.td-panel-icon) { display: flex; align-items: flex-start; gap: ${space(2)}; }
/* As tall as one line of the title, so the icon centres on that line. */
.td-panel-icon { flex-shrink: 0; height: 1.25em; color: var(--td-panel-ink); }
.td-card[class*="td-panel-"]:not(:has(.td-panel-title)) { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--td-panel-ink) 40%, transparent); }
/* A metric inside a card is that card's number, not a tile in a tile. */
.td-panel .td-metric, .td-panel .td-metric[data-tone] { padding: 0; background: none; outline: none; }

/* ── Page header ── */
.td-page-header { display: flex; align-items: center; gap: ${space(3)}; font-family: var(--td-body-font, sans-serif); }
.td-page-header-row { display: flex; align-items: center; gap: ${space(3)}; }
.td-page-header-title {
  flex: 1; min-width: 0; margin: 0; font-family: var(--td-heading-font, "Inter Variable", sans-serif);
  font-size: var(--td-h1, 1.953rem); font-weight: var(--td-heading-weight, 600);
  line-height: 1.1; letter-spacing: -0.02em; color: var(--td-text, #18181b); overflow-wrap: anywhere;
  /* Wrapped, it breaks into lines of a size, not a long one and a word. */
  text-wrap: balance;
}
.td-page-header .td-preview-byline { font-size: var(--td-body, 1rem); line-height: 1.5; color: var(--td-text-secondary, #3f3f46); }

/* ── Type roles ──
   A view has four sizes and each has one job: h1 for the page title and a
   metric's number, h2 for a statement, h3 for a card title, and body for
   everything a person reads: a sentence, a cell, a column header, a group,
   a label, a description, a subtitle. Small is for marks about the thing,
   not the thing: a badge, a chip, a count, a date stamp, an axis, a caption,
   a footnote. A label is told from its value by ink (secondary), never by a
   second size, so a panel reads at one size with its title above it. */
.td-panel-description { color: var(--td-text-secondary, #3f3f46); }
.td-metric .td-metric-foot { color: var(--td-text-secondary, #3f3f46); }

/* ── Spark ── a shape, not a chart: muted marks, the highlighted ones in the
   tone (the accent unless the view says otherwise). */
.td-spark {
  position: relative; width: min(100%, calc(var(--td-spark-n, 24) * 1rem)); height: 2.5rem;
  /* The ink of the unmarked parts, and of the marks: the tone, or the accent. */
  --td-spark-rest: color-mix(in srgb, var(--td-text, #18181b) 14%, transparent);
  --td-spark-mark: var(--td-accent, #2563eb);
  color: var(--td-spark-mark);
}
.td-spark[data-tone="success"] { --td-spark-mark: var(--td-success, #22c55e); }
.td-spark[data-tone="warning"] { --td-spark-mark: var(--td-warning, #f59e0b); }
.td-spark[data-tone="danger"] { --td-spark-mark: var(--td-danger, #ef4444); }
/* Bars: slim and quiet, the corners only eased; the marked ones carry the
   colour. A fully round end turns a short bar into a dot or an oval, which
   reads as a different mark. With no bar marked, the last one carries the
   colour: where things stand now. */
.td-spark-bars { display: flex; align-items: flex-end; justify-content: space-between; gap: 3px; }
.td-spark-bars span { flex: 1 1 0; min-width: 2px; border-radius: ${R_FOOT}; background: var(--td-spark-rest); }
.td-spark-bars span[data-marked],
.td-spark-bars:not(:has([data-marked])) span:last-child { background: var(--td-spark-mark); }
/* Dots sit on a scale line; the box is inset by half a marked dot so the
   lowest and highest values are not cut. */
.td-spark-dots { width: auto; height: 1.25rem; margin: 0 ${space(1.25)}; }
.td-spark-dots::before { content: ""; position: absolute; left: -0.3125rem; right: -0.3125rem; top: 50%; border-top: 1px solid ${LINE}; }
.td-spark-dots span, .td-spark-line span {
  position: absolute; top: 50%; width: 0.375rem; height: 0.375rem; border-radius: 9999px;
  background: color-mix(in srgb, var(--td-text, #18181b) 30%, transparent); transform: translate(-50%, -50%);
}
.td-spark-dots span[data-marked], .td-spark-line span[data-marked], .td-spark-line span[data-end] {
  z-index: 1; width: 0.5rem; height: 0.5rem; background: var(--td-spark-mark);
  /* Ringed in the ground it sits on, so it reads as a point on the line. */
  box-shadow: 0 0 0 2px var(--td-bg, #fff);
}
.td-spark-line { margin-right: ${space(1.25)}; width: auto; }
.td-spark-line svg { display: block; width: 100%; height: 100%; overflow: visible; }

/* ── Grid ── a wrapping row whose children grow. A child is as wide as its
   share of the columns, or its minimum if that is wider, so the row breaks
   when a child would get too narrow and the broken row still fills. */
.td-fill { display: flex; flex-wrap: wrap; }
.td-fill > * {
  flex: 1 1 max(var(--td-fill-min, 11rem), calc((100% - (var(--td-fill-columns, 1) - 1) * var(--td-fill-gap, 0.75rem)) / var(--td-fill-columns, 1) - 0.5px));
  min-width: 0;
}

/* ── Data table: filters, links, the row's name ── */
.td-data-table-toolbar .td-tabs { gap: 0; }
/* A table has two sizes: small for the column headers, body for everything
   in a row, the group heading included. Only the group heading is heavier, so
   it reads as the heading of its rows instead of as a caption under them. */
.td-data-table-link {
  display: inline-flex; align-items: center; gap: ${space(1)}; color: inherit; white-space: nowrap;
  text-decoration: underline; text-decoration-color: ${LINE}; text-underline-offset: 3px;
  transition: text-decoration-color ${QUICK} ease-out;
}
.td-data-table-link:hover { text-decoration-color: currentColor; }
.td-data-table-link svg { flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); }
/* A cell with a note (where the value comes from): a dotted underline says
   there is more, and the popup holds it. No shadow: a line and the surface. */
.td-data-table-note {
  cursor: help; border-radius: 2px; outline-offset: 2px;
  text-decoration: underline dotted; text-decoration-color: var(--td-text-muted, #a1a1aa); text-underline-offset: 3px;
  transition: text-decoration-color ${QUICK} ease-out;
}
.td-data-table-note:hover, .td-data-table-note[data-popup-open] { text-decoration-color: currentColor; }
/* The layer notes are portalled into: out of the table's flex column, so it
   adds no row and no gap, and of no size, so it covers nothing. */
.td-data-table-notes { position: absolute; width: 0; height: 0; }
.td-data-table-note-positioner { z-index: 50; }
/* width: max-content, or the popup takes its width from the layer it is
   positioned in, which has none: with overflow-wrap: anywhere that is one
   character per line. */
.td-data-table-note-popup {
  width: max-content; max-width: min(22rem, calc(100vw - 2rem)); padding: ${space(2)} ${space(3)};
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); line-height: 1.45;
  font-variant-numeric: normal; text-align: left; white-space: pre-line; overflow-wrap: anywhere;
  color: var(--td-text, #18181b); background: var(--td-surface, #ffffff);
  border: 1px solid ${LINE}; border-radius: var(--td-corner, 0); outline: none;
}

/* ── Objects (profile, link, event) ──
   One panel per thing, the same one the previews use, so a row of them reads
   as a set. */
.td-object {
  display: flex; flex-direction: column; gap: ${space(3)}; max-width: 36rem; padding: ${space(4)};
  font-family: var(--td-body-font, sans-serif); color: var(--td-text, #18181b);
  background: ${PANEL_BG}; border-radius: var(--td-corner, 0);
}
.td-object-head { display: flex; align-items: flex-start; gap: ${space(3)}; }
.td-object-tile {
  display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
  width: 2.25rem; height: 2.25rem; border-radius: var(--td-corner, 0);
  font-size: var(--td-small, 0.8rem); font-weight: 500;
  background: ${WASH_STRONG}; color: var(--td-text-secondary, #3f3f46);
}
.td-object-text { margin: 0; font-size: var(--td-body, 1rem); line-height: 1.5; color: var(--td-text-secondary, #3f3f46); overflow-wrap: anywhere; }
.td-profile > .td-object-facts { margin-top: 0; padding-top: ${space(3)}; border-top: 1px solid ${LINE}; }
.td-link { flex-direction: row; align-items: flex-start; text-decoration: none; transition: background ${QUICK} ease-out; }
a.td-link:hover { background: ${WASH_STRONG}; }
a.td-link:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: 2px; }
.td-link .td-object-text { margin-top: ${space(0.5)}; }
.td-link .td-preview-byline { margin-top: ${space(1)}; }
.td-link-arrow { flex-shrink: 0; margin-top: ${space(1)}; color: var(--td-text-muted, #a1a1aa); transition: color ${QUICK} ease-out; }
a.td-link:hover .td-link-arrow { color: var(--td-text, #18181b); }
.td-event { flex-direction: row; align-items: flex-start; gap: ${space(3.5)}; }
.td-event-date {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${space(0.5)}; flex-shrink: 0;
  width: 3rem; height: 3rem; border-radius: var(--td-corner, 0); background: ${WASH_STRONG}; line-height: 1;
}
.td-event-month { font-size: var(--td-small, 0.8rem); color: var(--td-text-secondary, #3f3f46); }
.td-event-day {
  font-family: var(--td-heading-font, "Inter Variable", sans-serif);
  font-size: var(--td-h3, 1.25rem); font-weight: var(--td-heading-weight, 600);
  font-variant-numeric: tabular-nums; color: var(--td-text, #18181b);
}
.td-event-lines { display: flex; flex-direction: column; gap: ${space(1)}; margin-top: ${space(1.5)}; }
.td-event-line { display: flex; align-items: flex-start; gap: ${space(2)}; font-size: var(--td-small, 0.8rem); line-height: 1.5; color: var(--td-text-secondary, #3f3f46); overflow-wrap: anywhere; }
.td-event-line svg { flex-shrink: 0; margin-top: ${space(0.75)}; color: var(--td-text-muted, #a1a1aa); }
.td-event-note { margin-top: ${space(2.5)}; padding-top: ${space(2.5)}; border-top: 1px solid ${LINE}; }

/* ── Quote ── a rule and the words; no box, so it sits in running content.
   (.td-quote-* is the presentation quote slide's.) */
.td-cite { max-width: 40rem; margin: 0; padding-left: ${space(4)}; border-left: 2px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 45%, transparent); font-family: var(--td-body-font, sans-serif); }
.td-cite-text { margin: 0; font-size: var(--td-h3, 1.25rem); line-height: 1.5; color: var(--td-text, #18181b); white-space: pre-line; overflow-wrap: anywhere; }
.td-cite-from { margin-top: ${space(2)}; font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text-muted, #a1a1aa); }
.td-cite-source { color: var(--td-text-secondary, #3f3f46); }

/* ── Checklist ── */
.td-checklist { display: flex; flex-direction: column; gap: ${space(2)}; margin: 0; padding: 0; list-style: none; font-family: var(--td-body-font, sans-serif); font-size: var(--td-body, 1rem); line-height: 1.45; color: var(--td-text, #18181b); }
.td-checklist li { display: grid; grid-template-columns: 1rem minmax(0, 1fr); column-gap: ${space(2.5)}; align-items: start; }
.td-checklist-box {
  display: inline-flex; align-items: center; justify-content: center; width: 1rem; height: 1rem; margin-top: 0.2em;
  border: 1px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 55%, transparent);
  border-radius: calc(var(--td-corner, 0) * 0.5); color: var(--td-bg, #ffffff);
}
.td-checklist li[data-done] .td-checklist-box { background: var(--td-accent, #2563eb); border-color: var(--td-accent, #2563eb); }
.td-checklist li[data-done] .td-checklist-text { color: var(--td-text-muted, #a1a1aa); }

/* ── Comparison ──
   Criteria down the side, an option per column. The recommended column is
   one wash from its name to its last row. Separate borders, not collapsed:
   a collapsed table ignores the radius that rounds that column's ends. */
.td-compare { overflow-x: auto; font-family: var(--td-body-font, sans-serif); }
.td-compare table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: var(--td-body, 1rem); }
.td-compare th, .td-compare td { padding: ${space(2)} ${space(3)}; text-align: left; vertical-align: top; line-height: 1.4; }
.td-compare thead th { padding-top: ${space(3)}; font-weight: 600; color: var(--td-text, #18181b); vertical-align: bottom; border-bottom: 1px solid ${LINE}; }
.td-compare thead td { border-bottom: 1px solid ${LINE}; }
.td-compare-name { display: flex; flex-wrap: wrap; align-items: center; gap: ${space(1)} ${space(2)}; }
.td-compare tbody th { font-weight: 400; color: var(--td-text-secondary, #3f3f46); border-bottom: 1px solid ${LINE_SOFT}; }
.td-compare tbody td { color: var(--td-text, #18181b); border-bottom: 1px solid ${LINE_SOFT}; font-variant-numeric: tabular-nums; }
.td-compare tbody tr:last-child th, .td-compare tbody tr:last-child td { border-bottom: none; }
.td-compare tbody tr:last-child td { padding-bottom: ${space(3)}; }
.td-compare [data-recommended] { background: ${WASH}; }
.td-compare thead th[data-recommended] { border-radius: var(--td-corner, 0) var(--td-corner, 0) 0 0; }
.td-compare tbody tr:last-child td[data-recommended] { border-radius: 0 0 var(--td-corner, 0) var(--td-corner, 0); }
.td-compare td svg { vertical-align: -0.125em; }
.td-compare-none { color: var(--td-text-muted, #a1a1aa); }

/* Reduced motion keeps the fades and drops everything that travels, grows
   or blurs. */
/* ── Icon ── takes the ink of what it marks; a tone colours it. */
.td-icon { flex-shrink: 0; }
.td-icon-box { display: inline-flex; color: var(--td-text-secondary, #3f3f46); }
.td-icon[data-tone="accent"] { color: var(--td-accent, #2563eb); }
.td-icon[data-tone="success"] { color: ${SUCCESS_INK}; }
.td-icon[data-tone="warning"] { color: ${WARNING_INK}; }
.td-icon[data-tone="danger"] { color: var(--td-danger, #ef4444); }

/* ── Initials ── who, at a glance: a circle for a person, a rounded square
   for a company. In a group they overlap, each cut clear of the next by a
   ring of the ground it sits on. */
.td-initials {
  --td-initials: 2rem;
  display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
  width: var(--td-initials); height: var(--td-initials); border-radius: 9999px;
  font-family: var(--td-body-font, sans-serif); font-size: calc(var(--td-initials) * 0.38); font-weight: 500; line-height: 1; letter-spacing: 0.01em;
  color: var(--td-text-secondary, #3f3f46); background: ${WASH_STRONG}; user-select: none;
}
.td-initials[data-size="sm"] { --td-initials: 1.5rem; }
.td-initials[data-size="lg"] { --td-initials: 2.75rem; }
.td-initials[data-kind="company"] { border-radius: min(var(--td-corner, 0px), calc(var(--td-initials) * 0.28)); }
.td-initials[data-more] { color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums; }
.td-avatar-group { display: inline-flex; align-items: center; }
.td-avatar-group > .td-initials {
  /* Opaque, or the one underneath shows through the overlap. */
  background: color-mix(in srgb, var(--td-text, #18181b) 9%, var(--td-bg, #fff));
  box-shadow: 0 0 0 2px var(--td-bg, #fff);
}
.td-avatar-group > .td-initials + .td-initials { margin-left: calc(var(--td-initials) * -0.28); }

/* ── Row ── one line about one thing: what leads it, what it says, what
   trails it. In a list the rows share hairlines; alone it has none. */
.td-rows { display: flex; flex-direction: column; margin: 0; padding: 0; list-style: none; }
.td-rows > li + li { border-top: 1px solid ${LINE_SOFT}; }
.td-row { display: flex; align-items: center; gap: ${space(3)}; min-width: 0; padding: ${space(2.5)} 0; font-family: var(--td-body-font, sans-serif); }
.td-rows > li:first-child > .td-row { padding-top: 0; }
.td-rows > li:last-child > .td-row { padding-bottom: 0; }
.td-row-lead { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
.td-row-lead[data-kind="icon"] {
  width: 2rem; height: 2rem; border-radius: min(var(--td-corner, 0px), 0.5rem);
  color: var(--td-text-secondary, #3f3f46); background: ${WASH};
}
.td-row-lead[data-kind="text"] {
  justify-content: flex-start; min-width: 2.5rem;
  font-size: var(--td-small, 0.8rem); font-variant-numeric: tabular-nums; color: var(--td-text-muted, #a1a1aa);
}
.td-row-body { display: flex; flex: 1; flex-direction: column; gap: ${space(0.25)}; min-width: 0; }
.td-row-title { font-size: var(--td-body, 1rem); line-height: 1.35; color: var(--td-text, #18181b); overflow-wrap: anywhere; }
.td-row-title a { color: inherit; text-decoration: underline; text-decoration-color: transparent; text-underline-offset: 3px; border-radius: 2px; transition: text-decoration-color ${QUICK} ease-out; }
.td-row-title a:hover { text-decoration-color: color-mix(in srgb, currentColor 45%, transparent); }
.td-row-title a:focus-visible { ${FOCUS} }
.td-row-detail { font-size: var(--td-body, 1rem); line-height: 1.4; color: var(--td-text-secondary, #3f3f46); overflow-wrap: anywhere; }
.td-row-trail { display: flex; align-items: center; flex-shrink: 0; gap: ${space(2)}; }
/* Only the title is at body size: what leads and trails it is a size down,
   so a row has two sizes and the eye lands on what it is about. */
.td-row-value { font-size: var(--td-body, 1rem); font-variant-numeric: tabular-nums; color: var(--td-text-secondary, #3f3f46); }

/* ── Ghost ── a component drawn before it is whole: what a model has
   written so far shows as itself, and stand-ins hold the place of what is
   missing (genui/ghost.ts). A stand-in's text is laid out and not painted; a
   round-ended bar sits where each line of it is, and a block where a chip of
   it is, measured from the laid-out content (genui/ghost-bars.tsx). Drawn
   whole (made-up content throughout), all of its text is masked and its
   pictures and controls are blocks; its frames and washes stay, in the
   theme's colours, the structure the reader recognises. */
/* A number that counts as it arrives keeps its width while it counts. */
[data-count] { font-variant-numeric: tabular-nums; }

.td-ghost { position: relative; display: grid; min-width: 0; overflow: hidden; pointer-events: none; user-select: none; }
/* A value that changes in place (view/count.tsx): a number counts, other
   text leaves over the new as the new comes in, in the same place. Digits
   keep one width, so a count does not shake what is beside it. */
.td-count { position: relative; font-variant-numeric: tabular-nums; }
.td-count-out { position: absolute; inset: 0; white-space: nowrap; pointer-events: none; }
.td-ghost-content { display: grid; min-width: 0; }
.td-ghost[data-whole] .td-ghost-content, .td-ghost[data-whole] .td-ghost-content *, .td-ghost-content [data-ghost-text] { color: transparent !important; caret-color: transparent !important; text-shadow: none !important; }
.td-ghost-content ::placeholder { color: transparent !important; }
.td-ghost[data-whole] .td-ghost-content svg, .td-ghost[data-whole] .td-ghost-content img { opacity: 0.25; color: var(--td-text-muted) !important; }
.td-ghost-content [data-ghost-drawing] { opacity: 0.25; color: var(--td-text-muted) !important; }
.td-ghost-content [data-ghost-block] { visibility: hidden !important; }
.td-ghost-content *, .td-ghost-content *::before, .td-ghost-content *::after { animation: none !important; transition: none !important; }
/* ── Shimmer ── one highlight sweeps across every skeleton on the page, at
   one slant and in one phase, as skullet's does: each mark's gradient is
   fixed to the viewport, and its position is one animated property
   (--td-shimmer) that every skeleton runs from the document's clock
   (breatheTogether), so a page of them reads as one surface catching the
   light, not many blinking. The highlight is lighter than the mark in both
   modes. */
@property --td-shimmer { syntax: '<length>'; inherits: true; initial-value: 0px; }
@keyframes td-shimmer { from { --td-shimmer: 100vw; } to { --td-shimmer: -100vw; } }
.td-ghost-bars, .td-wait { --td-shimmer-high: color-mix(in srgb, var(--td-surface, #ffffff) 55%, transparent); animation: td-shimmer 2.2s linear infinite; }
${DARK} .td-ghost-bars, ${DARK} .td-wait { --td-shimmer-high: color-mix(in srgb, var(--td-text, #fafafa) 7%, transparent); }
.td-ghost-bars i, .td-wait i, .td-wait[data-shape="block"] {
  background-image: linear-gradient(105deg, transparent 38%, var(--td-shimmer-high) 50%, transparent 62%);
  background-size: 200vw 100%;
  background-position: var(--td-shimmer) 0;
  background-repeat: no-repeat;
  background-attachment: fixed;
}
.td-ghost-bars { position: absolute; inset: 0; pointer-events: none; }
/* Round-ended at text size; a large number gets a softly rounded block. */
.td-ghost-bars i { position: absolute; border-radius: ${R_MARK}; background-color: ${WASH_STRONG}; }
/* A mark whose content has come: it fades as the content comes in under it. */
@keyframes td-mark-leave { to { opacity: 0; } }
.td-ghost-bars i[data-leaving] { animation: td-mark-leave var(--td-appear-duration, 400ms) ease-out both; }

/* ── Waiting ── a placeholder in the shape of what is coming, so nothing
   jumps when it lands. Each mark is a wash, in the shimmer. A mark that
   stands for a line of text is as tall as that line (a bar centred in the
   line's own box, by its margin), so a skeleton of n lines is as tall as the
   n lines will be, in any theme's type size and spacing. */
.td-wait { --td-wait-line: calc(var(--td-body, 1rem) * 1.5); display: flex; flex-direction: column; min-width: 0; overflow: hidden; }
.td-wait i { display: block; flex-shrink: 0; height: 0.625rem; margin: calc((var(--td-wait-line) - 0.625rem) / 2) 0; border-radius: 9999px; background-color: ${WASH_STRONG}; }
/* Its kind not known yet: at least a few lines tall, and as tall as the row
   of a grid it stands in. Filled as a panel is, since what comes is most
   often one: a card coming is the theme's card colour from the first frame. */
.td-wait[data-shape="block"] { min-height: 4rem; border-radius: var(--td-corner, 0); background-color: ${PANEL_BG}; }
/* A layout waiting before its children: room, drawn by nothing. */
.td-wait[data-shape="space"] { min-height: 4rem; }
/* The metric tile: its label, its number, its change. */
.td-wait[data-shape="metric"] { --td-wait-line: calc(var(--td-body, 1rem) * 1.4); gap: ${space(1)}; padding: ${space(3.5)} ${space(4)}; border-radius: var(--td-corner, 0); background: ${WASH}; }
.td-wait [data-big] { height: calc(var(--td-h1, 2rem) * 0.8); margin: calc(var(--td-h1, 2rem) * 0.15) 0; border-radius: min(var(--td-corner, 0px), 0.375rem); }
/* A table's rows: a line and the cell's padding above and below it. */
.td-wait[data-shape="table"] { --td-wait-line: calc(var(--td-body, 1rem) * 1.4 + ${space(4)} + 1px); }
.td-wait[data-shape="table"] i:first-child { opacity: 0.7; }
.td-wait[data-shape="chart"] { flex-direction: row; align-items: flex-end; justify-content: space-around; gap: 6%; height: 16rem; padding: ${space(2)} 4% ${space(7)}; }
.td-wait[data-shape="chart"] i { flex: 1 1 0; max-width: 1.75rem; margin: 0; border-radius: ${R_BAR} ${R_BAR} ${R_FOOT} ${R_FOOT}; }
.td-wait[data-shape="spark"] { height: 2.5rem; border-radius: 9999px; background: ${WASH_STRONG}; }
.td-wait[data-shape="row"] { flex-direction: row; align-items: center; gap: ${space(3)}; padding: ${space(2.5)} 0; }
.td-wait [data-dot] { flex-shrink: 0; width: 2rem; height: 2rem; margin: 0; }

/* ── Chart ── the plot at a fixed height, and the pieces the chart library
   lets us draw ourselves: the hover card and the total in a donut's hole. */
.td-chart { position: relative; width: 100%; min-width: 0; height: 16rem; font-family: var(--td-body-font, sans-serif); }
.td-chart-pie { height: 15rem; }
.td-chart :focus { outline: none; }
.td-chart-tip {
  display: flex; flex-direction: column; gap: ${space(1)}; min-width: 8rem; padding: ${space(2)} ${space(2.5)};
  font-size: var(--td-small, 0.8rem); line-height: 1.3; color: var(--td-text, #18181b);
  background: var(--td-bg, #fff); border-radius: min(var(--td-corner, 0px), 0.5rem);
  box-shadow: 0 0 0 1px ${LINE}, 0 6px 16px -6px rgb(0 0 0 / 0.18);
}
.td-chart-tip-label { color: var(--td-text-muted, #a1a1aa); }
.td-chart-tip-row { display: flex; align-items: center; gap: ${space(2)}; }
.td-chart-tip-row i { flex-shrink: 0; width: 0.5rem; height: 0.5rem; border-radius: 9999px; }
.td-chart-tip-row span { flex: 1; color: var(--td-text-secondary, #3f3f46); }
.td-chart-tip-row b { font-weight: 500; font-variant-numeric: tabular-nums; }
/* Centred on the ring, not the box: the legend takes the box's last 28px. */
.td-chart-total {
  position: absolute; inset: 0 0 28px 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${space(0.5)};
  pointer-events: none; text-align: center;
}
.td-chart-total b { font-family: var(--td-heading-font, sans-serif); font-size: var(--td-h2, 1.5rem); font-weight: var(--td-heading-weight, 600); line-height: 1; font-variant-numeric: tabular-nums; color: var(--td-text, #18181b); }
.td-chart-total span { font-size: var(--td-small, 0.8rem); color: var(--td-text-muted, #a1a1aa); }
/* A scatter names its axes in words, above and below the plot, which takes
   what height is left. */
.td-chart-scatter { display: flex; flex-direction: column; gap: ${space(1)}; height: 18rem; }
.td-chart-plot { flex: 1 1 0; min-height: 0; }
.td-chart-axis { font-size: var(--td-small, 0.8rem); line-height: 1.3; color: var(--td-text-secondary, #3f3f46); }
.td-chart-axis[data-axis="x"] { text-align: right; }

/* A key the chart draws itself, where the library's legend cannot name the
   marks: a dumbbell's two ends, a treemap's groups. */
.td-chart-key { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: ${space(1)} ${space(3.5)}; font-size: 12px; line-height: 1; color: var(--td-text-secondary, #3f3f46); }
.td-chart-key span { display: inline-flex; align-items: center; gap: ${space(1.5)}; }
.td-chart-key i { flex-shrink: 0; width: 7px; height: 7px; border-radius: 9999px; }
/* A treemap and a flow take the height a scatter does; a treemap's key sits
   under the plot, in the box's last line. */
.td-chart-treemap, .td-chart-flow { height: 18rem; }
.td-chart-treemap { display: flex; flex-direction: column; gap: ${space(2)}; }
.td-chart-treemap > .recharts-responsive-container { flex: 1 1 0; min-height: 0; }
/* SVG marks take their corners from the theme. A path cannot read a CSS
   variable and a rect's rx is not everywhere a CSS property, so the corners
   are a clip, which can. */
.td-chart-bar-top { clip-path: inset(0 round ${R_BAR} ${R_BAR} 0 0); }
.td-chart-bar-right { clip-path: inset(0 round 0 ${R_BAR} ${R_BAR} 0); }
.td-chart-bar-top.td-chart-bar-foot { clip-path: inset(0 round ${R_BAR} ${R_BAR} ${R_FOOT} ${R_FOOT}); }
.td-chart-bar-right.td-chart-bar-foot { clip-path: inset(0 round ${R_FOOT} ${R_BAR} ${R_BAR} ${R_FOOT}); }
.td-chart-bar-even, .td-flow-node { clip-path: inset(0 round ${R_FOOT}); }
.td-chart-cursor, .td-treemap-tile { clip-path: inset(0 round ${R_MARK}); }
.td-treemap-name { font-size: 12px; fill: var(--td-text, #18181b); }
.td-treemap-value { font-size: 11px; fill: var(--td-text-secondary, #3f3f46); font-variant-numeric: tabular-nums; }
.td-flow-name { font-size: 12px; fill: var(--td-text, #18181b); }

/* ── Funnel ── a table of stages; the bar is the picture of a stage's share,
   centred so the narrowing reads from both sides. */
.td-funnel { min-width: 0; overflow-x: auto; font-family: var(--td-body-font, sans-serif); }
.td-funnel table { width: 100%; border-collapse: collapse; }
.td-funnel th, .td-funnel td {
  padding: ${space(1)} 0 ${space(1)} ${space(3)}; font-size: var(--td-small, 0.8rem); font-weight: 400; line-height: 1.3;
  text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; color: var(--td-text, #18181b);
}
.td-funnel thead th { color: var(--td-text-secondary, #3f3f46); }
.td-funnel th:first-child { padding-left: 0; text-align: left; }
.td-funnel td[data-bar] { width: 50%; }
.td-funnel td[data-bar] i {
  display: block; min-width: 2px; height: 1.5rem; margin-inline: auto;
  background: var(--td-accent, #2563eb); border-radius: min(var(--td-corner, 0px), 0.375rem);
}
.td-funnel td[data-share] { color: var(--td-text-secondary, #3f3f46); }

/* ── Box plot ── one row per group on a shared scale. Every mark is placed
   by a percentage of the track, so nothing is measured. */
.td-box {
  display: grid; grid-template-columns: fit-content(40%) minmax(0, 1fr); align-items: center; gap: ${space(2)} ${space(3)};
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); line-height: 1.3; color: var(--td-text, #18181b);
}
.td-box[data-single] { grid-template-columns: minmax(0, 1fr); }
.td-box-row { display: contents; }
/* A short name takes its own width; a long one wraps at 40%, so the track
   always keeps the rest. */
.td-box-name { min-width: 0; overflow-wrap: anywhere; color: var(--td-text-secondary, #3f3f46); }
/* Inset by half an outlier, so a dot at either end of the scale is whole. */
.td-box-track { position: relative; height: 1.75rem; margin-inline: ${space(1)}; }
/* Every line is one weight, and each is drawn as a border: a browser rounds a
   border to whole device pixels the same way wherever it sits, while a thin
   filled box at a fractional offset comes out a pixel wider in some places. */
.td-box-track { --td-box-line: 1.5px; }
.td-box-track i { position: absolute; }
.td-box-track [data-part="whisker"] { top: 50%; height: 0; margin-top: calc(var(--td-box-line) / -2); border-top: var(--td-box-line) solid var(--td-text-muted, #a1a1aa); }
.td-box-track [data-part="cap"] { top: 0.5rem; bottom: 0.5rem; width: 0; margin-left: calc(var(--td-box-line) / -2); border-left: var(--td-box-line) solid var(--td-text-muted, #a1a1aa); }
.td-box-track [data-part="box"] {
  top: 0.25rem; bottom: 0.25rem; box-sizing: border-box; min-width: 3px;
  background: color-mix(in srgb, var(--td-accent, #2563eb) 22%, var(--td-bg, #fff)); border: var(--td-box-line) solid var(--td-accent, #2563eb); border-radius: min(var(--td-corner, 0px), 3px);
}
.td-box-track [data-part="median"] { top: 0.25rem; bottom: 0.25rem; width: 0; margin-left: calc(var(--td-box-line) / -2); border-left: var(--td-box-line) solid var(--td-accent, #2563eb); }
.td-box-track [data-part="outlier"] { top: 50%; width: 6px; height: 6px; margin: -3px 0 0 -3px; background: var(--td-text-muted, #a1a1aa); border-radius: 9999px; }
.td-box-scale {
  grid-column: -2 / -1; display: flex; justify-content: space-between; margin-inline: ${space(1)}; padding-top: ${space(1)};
  border-top: 1px solid ${LINE}; color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums;
}

/* ── Heatmap ── a table whose cells are tinted by their number: the accent
   at the share --td-heat gives, over the ground. The tint stops short of
   solid, so the number stays ink in light and in dark. */
.td-heatmap { display: flex; flex-direction: column; gap: ${space(2)}; min-width: 0; font-family: var(--td-body-font, sans-serif); }
.td-heatmap-scroll { overflow-x: auto; }
.td-heatmap-note { margin: 0; font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text-secondary, #3f3f46); }
.td-heatmap table { width: 100%; border-collapse: separate; border-spacing: 2px; }
.td-heatmap th {
  padding: ${space(1)} ${space(1.5)}; font-size: var(--td-small, 0.8rem); font-weight: 400; line-height: 1.3;
  color: var(--td-text-secondary, #3f3f46); white-space: nowrap;
}
.td-heatmap thead th { text-align: center; }
.td-heatmap tbody th { padding-left: 0; text-align: left; }
.td-heatmap td {
  min-width: 2.25rem; height: 2rem; padding: 0 ${space(1.5)}; text-align: center;
  font-size: var(--td-small, 0.8rem); font-variant-numeric: tabular-nums; color: var(--td-text, #18181b);
  background: color-mix(in srgb, var(--td-accent, #2563eb) var(--td-heat, 0%), transparent);
  border-radius: min(var(--td-corner, 0px), 0.375rem);
}
/* No number here: a faint cell, so the gap reads as a gap and not as zero. */
.td-heatmap td[data-empty] { background: ${WASH_SOFT}; }
.td-heatmap-range {
  display: flex; align-items: center; align-self: flex-end; gap: ${space(2)};
  font-size: var(--td-small, 0.8rem); line-height: 1.3; color: var(--td-text-secondary, #3f3f46); font-variant-numeric: tabular-nums;
}
.td-heatmap-range i {
  width: 6rem; height: 0.5rem; border-radius: 9999px;
  background: linear-gradient(to right, color-mix(in srgb, var(--td-accent, #2563eb) 6%, transparent), color-mix(in srgb, var(--td-accent, #2563eb) 58%, transparent));
}

/* ── Calendar ── a month as a table of days. Quiet lines, so the events are
   what the eye lands on; today is the one filled mark. In a narrow container
   seven columns leave no room for a title, so the same days draw as a list. */
.td-calendar { container-type: inline-size; display: flex; flex-direction: column; gap: ${space(3)}; font-family: var(--td-body-font, sans-serif); color: var(--td-text, #18181b); }
.td-calendar-head { display: flex; align-items: center; justify-content: space-between; gap: ${space(3)}; }
.td-calendar-title { margin: 0; font-family: var(--td-heading-font, sans-serif); font-size: var(--td-h3, 1.125rem); font-weight: var(--td-heading-weight, 600); line-height: 1.3; }
.td-calendar-nav { display: flex; align-items: center; gap: ${space(1)}; }
.td-calendar-today {
  height: calc(${CONTROL_H} - 0.25rem); margin-right: ${space(1)}; padding: 0 ${space(2.5)};
  font-family: inherit; font-size: var(--td-small, 0.8rem); line-height: 1; color: var(--td-text-secondary, #3f3f46);
  background: transparent; border: 1px solid ${EDGE}; border-radius: ${R_CONTROL}; cursor: pointer; outline: none;
  transition: background ${QUICK} ease-out, color ${QUICK} ease-out, scale ${QUICK} ease-out;
}
.td-calendar-today:hover { background: ${WASH}; color: var(--td-text, #18181b); }
.td-calendar-today:focus-visible { ${FOCUS} }
.td-calendar-today:active { scale: 0.98; }
.td-calendar-grid { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; border: 1px solid ${LINE}; border-radius: var(--td-corner, 0); overflow: hidden; }
.td-calendar-grid th { padding: ${space(2)} ${space(2.5)}; text-align: left; font-size: var(--td-small, 0.8rem); font-weight: 400; color: var(--td-text-muted, #a1a1aa); border-bottom: 1px solid ${LINE}; }
.td-calendar-grid th abbr { text-decoration: none; }
.td-calendar-grid td { height: 6.5rem; padding: ${space(1.5)}; vertical-align: top; border-top: 1px solid ${LINE_SOFT}; border-left: 1px solid ${LINE_SOFT}; }
.td-calendar-grid tr:first-child td { border-top: none; }
.td-calendar-grid td:first-child { border-left: none; }
/* Days of the months either side complete the weeks; they stand back. */
.td-calendar-grid td[data-outside] { background: ${WASH_SOFT}; }
.td-calendar-grid td[data-outside] > * { opacity: 0.55; }
.td-calendar-grid tbody[data-paged] { animation: td-fade-in ${FAST} ease-out both; }
.td-calendar-day {
  display: inline-flex; align-items: center; justify-content: center; min-width: 1.5rem; height: 1.5rem; padding: 0 ${space(1)}; margin-bottom: ${space(1)};
  font-size: var(--td-small, 0.8rem); font-variant-numeric: tabular-nums; line-height: 1; color: var(--td-text-secondary, #3f3f46); border-radius: 9999px;
}
.td-calendar-grid td[data-today] .td-calendar-day { background: var(--td-accent, #2563eb); color: #fff; font-weight: 500; }
.td-calendar-events { display: flex; flex-direction: column; gap: 2px; margin: 0; padding: 0; list-style: none; }
/* An event: a tint and a bar in its kind's tone, its kind and time above its
   title. The bar is a mark of its own set inside the card, clear of the edge,
   so it stays straight: drawn on the edge it bent round the card's corners. */
.td-calendar-event {
  --td-event-ink: var(--td-text-muted, #a1a1aa); --td-event-bar: ${EDGE_STRONG};
  position: relative; display: flex; flex-direction: column; gap: 1px; min-width: 0; padding: ${space(1)} ${space(1.5)} ${space(1)} calc(${space(2)} + 5px);
  border-radius: min(var(--td-corner, 0px), 0.375rem); background: ${WASH};
}
.td-calendar-event::before {
  content: ""; position: absolute; top: 5px; bottom: 5px; left: 4px; width: 3px;
  border-radius: 9999px; background: var(--td-event-bar);
}
.td-calendar-event[data-tone="accent"] { --td-event-ink: var(--td-accent, #2563eb); --td-event-bar: var(--td-accent, #2563eb); background: color-mix(in srgb, var(--td-accent, #2563eb) 10%, transparent); }
.td-calendar-event[data-tone="success"] { --td-event-ink: ${SUCCESS_INK}; --td-event-bar: var(--td-success, #22c55e); background: color-mix(in srgb, var(--td-success, #22c55e) 12%, transparent); }
.td-calendar-event[data-tone="warning"] { --td-event-ink: ${WARNING_INK}; --td-event-bar: var(--td-warning, #f59e0b); background: color-mix(in srgb, var(--td-warning, #f59e0b) 14%, transparent); }
.td-calendar-event[data-tone="danger"] { --td-event-ink: var(--td-danger, #ef4444); --td-event-bar: var(--td-danger, #ef4444); background: color-mix(in srgb, var(--td-danger, #ef4444) 10%, transparent); }
.td-calendar-event[data-continues] { opacity: 0.7; }
.td-calendar-event-meta { display: flex; align-items: center; gap: ${space(1)}; overflow: hidden; font-size: 0.6875rem; line-height: 1.3; white-space: nowrap; color: var(--td-event-ink); font-variant-numeric: tabular-nums; }
.td-calendar-event-meta:empty { display: none; }
.td-calendar-event-meta > * { flex-shrink: 0; }
.td-calendar-event-title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; font-size: var(--td-small, 0.8rem); line-height: 1.3; color: var(--td-text, #18181b); overflow-wrap: anywhere; }
.td-calendar-more {
  margin-top: 2px; padding: 0 ${space(2)}; font-family: inherit; font-size: 0.6875rem; line-height: 1.6; color: var(--td-text-muted, #a1a1aa);
  background: none; border: none; border-radius: 2px; cursor: pointer; outline: none; transition: color ${QUICK} ease-out;
}
.td-calendar-more:hover { color: var(--td-text, #18181b); }
.td-calendar-more:focus-visible { ${FOCUS} }
.td-calendar-agenda { display: none; flex-direction: column; gap: ${space(4)}; margin: 0; padding: 0; list-style: none; }
.td-calendar-agenda-day { display: block; margin-bottom: ${space(1.5)}; font-size: var(--td-small, 0.8rem); color: var(--td-text-secondary, #3f3f46); }
.td-calendar-agenda li[data-today] > .td-calendar-agenda-day { color: var(--td-accent, #2563eb); }
.td-calendar-empty, .td-calendar-note { margin: 0; font-size: var(--td-small, 0.8rem); color: var(--td-text-muted, #a1a1aa); }
/* The switch between month, week and day: the tray the other pickers use,
   a step smaller so it sits beside the paging arrows without leading them. */
.td-calendar-views { margin-left: ${space(1)}; }
.td-calendar-views .td-toggle { height: calc(${CONTROL_H} - 0.5rem); padding: 0 ${space(2.5)}; font-size: var(--td-small, 0.8rem); }

/* ── Calendar, week and day ── days side by side, hours down a rail. Every
   row (day headings, the all-day band, the hours) is the same grid of a rail
   and one column a day, so a day is one straight column from top to bottom. */
.td-calendar-time {
  --td-cal-rail: 3.25rem; --td-cal-hour: 3rem;
  border: 1px solid ${LINE}; border-radius: var(--td-corner, 0); overflow: hidden;
}
.td-calendar-time[data-paged] { animation: td-fade-in ${FAST} ease-out both; }
.td-calendar-time-row { display: grid; grid-template-columns: var(--td-cal-rail) repeat(var(--td-cal-days, 1), minmax(0, 1fr)); }
.td-calendar-time-row > * + * { border-left: 1px solid ${LINE_SOFT}; }
.td-calendar-time-head, .td-calendar-allday { border-bottom: 1px solid ${LINE}; }
.td-calendar-dayhead {
  display: flex; align-items: center; gap: ${space(1.5)}; min-width: 0; padding: ${space(1.5)} ${space(2.5)};
  font-family: inherit; font-size: var(--td-small, 0.8rem); line-height: 1; color: var(--td-text-muted, #a1a1aa); text-align: left;
  background: transparent; border: none; cursor: pointer; outline: none; transition: background ${QUICK} ease-out;
}
.td-calendar-dayhead:hover { background: ${WASH}; }
.td-calendar-dayhead:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
.td-calendar-dayhead .td-calendar-day { margin: 0; }
.td-calendar-dayhead[data-today] .td-calendar-day { background: var(--td-accent, #2563eb); color: #fff; font-weight: 500; }
.td-calendar-allday > .td-calendar-events { min-width: 0; padding: ${space(1.5)}; }
.td-calendar-rail-label { padding: ${space(2)} ${space(2)} 0 0; font-size: 0.6875rem; line-height: 1.3; text-align: right; color: var(--td-text-muted, #a1a1aa); }
/* An hour's label sits on its line, as on a ruler; the first would be cut by
   the grid's top edge, so it drops below its line instead. */
.td-calendar-rail { display: flex; flex-direction: column; }
.td-calendar-rail span {
  height: var(--td-cal-hour); padding-right: ${space(2)}; font-size: 0.6875rem; line-height: 1; text-align: right;
  color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums; white-space: nowrap; transform: translateY(-0.5em);
}
.td-calendar-rail span:first-child { transform: translateY(${space(1.5)}); }
.td-calendar-column {
  position: relative; height: calc(var(--td-cal-hours, 10) * var(--td-cal-hour)); min-width: 0; margin: 0; padding: 0; list-style: none;
  /* A hairline at each hour, drawn by the column so it needs no elements. */
  background-image: linear-gradient(to bottom, ${LINE_SOFT} 1px, transparent 1px);
  background-size: 100% var(--td-cal-hour); background-position: 0 -1px;
}
.td-calendar-column[data-today] { background-color: ${WASH_SOFT}; }
/* Placed by its start and its length; a hair of ground shows between two
   that touch, so back-to-back meetings read as two. */
.td-calendar-block { position: absolute; box-sizing: border-box; overflow: hidden; border: 1px solid transparent; background-clip: padding-box; }
.td-calendar-block .td-calendar-event-meta { flex-shrink: 0; }
.td-calendar-now { position: absolute; left: 0; right: 0; height: 0; border-top: 1.5px solid var(--td-danger, #ef4444); pointer-events: none; }
.td-calendar-now::before { content: ""; position: absolute; left: -3px; top: -4px; width: 6px; height: 6px; border-radius: 9999px; background: var(--td-danger, #ef4444); }

@container (max-width: 34rem) {
  .td-calendar-grid { display: none; }
  /* A week needs seven columns; a single day is one and keeps its hours. */
  .td-calendar[data-view="week"] .td-calendar-time { display: none; }
  .td-calendar-agenda { display: flex; }
  /* The title takes its own line, so the controls are not squeezed. */
  .td-calendar-head { flex-direction: column; align-items: stretch; }
  .td-calendar-nav { justify-content: flex-end; }
}

/* ── Panel fill and edge ── see PANEL_BG. A light panel is a surface on the
   ground, so it has a hairline to be seen by: a surface on a surface (a card
   in a card, a view on a white page) has nothing else. An outline, drawn
   inside the box, so it takes no room and needs no rule of its own per
   panel. Its width is the theme's card border, so a borderless theme has
   none. A dark panel steps up from the page, which shows without one. */
.td-card.td-panel, .td-metric, .td-preview, .td-object, .td-callout, .td-code {
  outline: var(--td-card-border-width, 1px) solid var(--td-panel-edge, ${LINE}); outline-offset: calc(-1 * var(--td-card-border-width, 1px));
}
/* A dark panel is the surface, so the theme's surface step shows. */
${DARK} { --td-panel-bg: var(--td-surface, #18181b); --td-panel-edge: transparent; }
/* A surface in a surface steps a wash of ink off the one it sits in, and
   again a level deeper, in both modes: the same fill on the same fill has
   only its hairline to be seen by, and a theme with no card border has not
   even that. Mixed into the surface, not laid over it, so the step is the
   same whatever is behind. Dark needs a little more to read as a step. */
:is(${LEVELS}) :is(${LEVELS}) { --td-panel-bg: color-mix(in srgb, var(--td-text, #18181b) 5%, var(--td-surface, #ffffff)); }
:is(${LEVELS}) :is(${LEVELS}) :is(${LEVELS}) { --td-panel-bg: color-mix(in srgb, var(--td-text, #18181b) 9%, var(--td-surface, #ffffff)); }
${DARK} :is(${LEVELS}) :is(${LEVELS}) { --td-panel-bg: color-mix(in srgb, var(--td-text, #fafafa) 6%, var(--td-surface, #18181b)); }
${DARK} :is(${LEVELS}) :is(${LEVELS}) :is(${LEVELS}) { --td-panel-bg: color-mix(in srgb, var(--td-text, #fafafa) 11%, var(--td-surface, #18181b)); }

/* ── Depth ── see DEPTH above. Every rule here is invisible at depth 0. */
${lit(['.td-btn-secondary', '.td-pagination-btn-active'], raised(true).light, raised(true).dark)}
/* The selected tab's wash becomes a raised chip that still slides: its face
   lifts to the surface as it is lit, as the secondary button's does. */
${lit(['.td-tabs-indicator'], raised(true).light, raised(true).dark)}
.td-tabs-indicator { background-color: color-mix(in srgb, var(--td-bg, #fff) calc(100% * ${LIGHT}), ${WASH_STRONG}); background-image: ${FACE}; }
/* On a dark ground the surface is the darker colour, so lifting a face to it
   would sink it. There a raised face is the wash, a step lighter as it is lit. */
${DARK} .td-tabs-indicator, ${DARK} .td-btn-secondary { background-color: color-mix(in srgb, var(--td-text, #fafafa) calc(9% + 6% * ${LIGHT}), transparent); }
${DARK} .td-btn-secondary:hover { background-color: color-mix(in srgb, var(--td-text, #fafafa) calc(14% + 6% * ${LIGHT}), transparent); }
${lit(['.td-btn-outline', '.td-toggle', '.td-kbd'], raised(false).light, raised(false).dark)}
${lit(
  ['.td-toggle-group .td-toggle-pressed', '.td-toggle-indicator'],
  `0 0 0 1px ${LINE_SOFT}, ${raised(false).light}`,
  `0 0 0 1px ${LINE_SOFT}, ${raised(false).dark}`,
)}
.td-toggle-group .td-toggle:not(.td-toggle-pressed) { box-shadow: none; background-image: none; }
.td-toggle-group[data-slide] .td-toggle.td-toggle-pressed, ${DARK} .td-toggle-group[data-slide] .td-toggle.td-toggle-pressed { box-shadow: none; background-image: none; }
.td-toggle-indicator { background-image: ${FACE}; }
.td-btn-secondary, .td-btn-outline, .td-toggle, .td-kbd, .td-pagination-btn-active { background-image: ${FACE}; }
/* The secondary button's face lifts from a wash to the surface as it is lit. */
.td-btn-secondary { background-color: color-mix(in srgb, var(--td-bg, #fff) calc(100% * ${LIGHT}), ${WASH_STRONG}); }
.td-btn-secondary:hover { background-color: color-mix(in srgb, var(--td-bg, #fff) calc(100% * ${LIGHT}), color-mix(in srgb, var(--td-text, #18181b) 14%, transparent)); }
/* The one filled button gets the bevel: a highlight on top, a shade along
   the bottom, a ring a step darker than its face, a drop in its own colour. */
.td-btn-default {
  background-image: linear-gradient(180deg, ${white(0.14, LIGHT)}, ${black(0.06, LIGHT)});
  box-shadow: inset 0 1px 0 ${white(0.28, LIGHT)}, inset 0 -2px 3px ${black(0.14, LIGHT)}, 0 0 0 1px ${black(0.16, EDGES)}, 0 1px 2px color-mix(in srgb, var(--td-primary, #18181b) calc(35% * ${LIGHT}), transparent);
}
.td-switch-thumb { box-shadow: 0 1px 2px ${black(0.3, LIGHT)}, 0 0 0 0.5px ${black(0.08, EDGES)}; }
${lit(['.td-card.td-panel', '.td-metric', '.td-preview', '.td-object', '.td-callout', '.td-code'], PANEL.light, PANEL.dark)}

/* The calendar: its frame has a border already, so it gains only the lit top;
   an event is a small card, raised;
   "Today" is a button like any other outlined one. */
${lit(['.td-calendar-grid'], `inset 0 1px 0 ${white(0.6, LIGHT)}`, `inset 0 1px 0 ${white(0.06, LIGHT)}`)}
${lit(['.td-calendar-event', '.td-agenda-event', '.td-card-hero'], raised(false).light, raised(false).dark)}
${lit(['.td-calendar-today'], raised(false).light, raised(false).dark)}
.td-calendar-today { background-image: ${FACE}; }
/* A metric in a card is that card's number: no tile, so no edge either. */
.td-panel .td-metric, .td-panel .td-metric[data-tone],
${DARK} .td-panel .td-metric, ${DARK} .td-panel .td-metric[data-tone] { box-shadow: none; }
${lit(['.td-slider-bar', '.td-toggle-group', '.td-progress', '.td-switch'], SUNK.light, SUNK.dark)}

/* ── Levels ── a surface inside a surface is concentric with it: its corner
   is its container's less the padding between them, so the gap between the
   two curves stays even where the padding is small. Where it is larger than
   the corner, strict concentric would leave a nearly square card in a round
   one, so a level keeps at least half the theme's corner: rounded themes stay
   rounded, and an inner corner is never rounder than its container's. Each depth writes its own variable, since one
   cannot read its parent's value of itself; 'inherit' resets what a shallower
   rule wrote on a deeper level. Controls keep their own shape (a pill is a
   shape, not a container's corner). */
:is(${LEVELS}) { --td-level-pad: ${space(4)}; }
.td-card:not(.td-panel) { --td-level-pad: ${space(5)}; }
:is(${LEVELS}):not(:is(${LEVELS}) *) { --td-r1: max(calc(var(--td-corner, 0px) - var(--td-level-pad)), ${R_FLOOR}); }
:is(${LEVELS}) :is(${LEVELS}) { border-radius: var(--td-r1); --td-r2: max(calc(var(--td-r1) - var(--td-level-pad)), ${R_FLOOR}); }
:is(${LEVELS}) :is(${LEVELS}) :is(${LEVELS}) { --td-r2: inherit; border-radius: var(--td-r2); }

@media (prefers-reduced-motion: reduce) {
  .td-tabs-indicator, .td-toggle-indicator, .td-collapsible-panel, .td-disclosure-caret,
  .td-data-table-group-caret, .td-progress-fill,
  .td-slider-fill, .td-slider-rail, .td-slider-thumb, .td-panel-more-caret, .td-rating-full { transition: none; }
  .td-rating-star { scale: none !important; }
  .td-wait, .td-wait i, .td-ghost, .td-ghost-bars { animation: none !important; }
  .td-ghost-bars i, .td-wait i, .td-wait[data-shape="block"] { background-image: none; }
  .td-digit-in, .td-checkbox[data-touched] path, .td-radio-group[data-touched] .td-radio-indicator { animation: none; }
  .td-btn, .td-toggle, .td-checkbox, .td-radio, .td-pagination-btn, .td-action, .td-calendar-today { scale: none !important; }
  .td-switch-thumb { transition: none; }
  .td-collapsible-inner, .td-swap svg { filter: none !important; transform: none !important; }
  .td-tabs-content[data-switched],
  .td-data-table tbody[data-touched] tr:not(.td-data-table-group) { animation-name: td-fade-in; }
}

/* ── Chat UI ── the thread, its messages, the model's steps and the composer
   (src/components/chat), styled over the headless @intentface/ui primitives.
   The primitives own behaviour and write the data attributes and the
   --thread-* variables read here. One reading column, --td-chat-width wide. */
.td-chat-thread {
  --thread-inset-top: ${space(8)}; --thread-composer-gap: ${space(8)}; --thread-scroll: 400ms cubic-bezier(0.2, 0.8, 0.2, 1);
  position: relative; display: flex; width: 100%; height: 100%; overflow: hidden;
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-body, 1rem); font-weight: var(--td-body-weight, 400); line-height: 1.5; color: var(--td-text, #18181b);
}
.td-chat-scroll {
  width: 100%; height: 100%; overflow-x: hidden; overflow-y: auto; overflow-anchor: auto; outline: none;
  scroll-padding-top: var(--thread-inset-top); scroll-padding-bottom: var(--thread-inset-bottom, 0px);
  scrollbar-width: thin; scrollbar-gutter: stable; scrollbar-color: ${LINE} transparent;
}
.td-chat-scroll:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
.td-chat-viewport { position: relative; display: flex; flex-direction: column; align-items: center; width: 100%; min-height: 100%; }
.td-chat-viewport:has([data-thread-placeholder]) { height: 100%; }
.td-chat-content {
  display: flex; flex-direction: column; gap: ${space(4)}; width: 100%; max-width: var(--td-chat-width, 46rem); min-height: 100%; margin: 0 auto;
  padding: var(--thread-inset-top) ${space(4)} var(--thread-inset-bottom, 0px);
}
.td-chat-content > :last-child { min-height: var(--thread-turn-min-height, 0px); }
.td-chat-placeholder { display: flex; flex: 1; flex-direction: column; align-items: center; justify-content: center; gap: ${space(1)}; text-align: center; }
.td-chat-placeholder-title { font-family: var(--td-heading-font, sans-serif); font-size: var(--td-h3, 1.25rem); font-weight: var(--td-heading-weight, 600); line-height: 1.3; }
.td-chat-placeholder-text { color: var(--td-text-secondary, #3f3f46); }
/* The thread fades out under its two edges, so a reply scrolls away under
   the composer instead of being cut by it. */
.td-chat-overlay { position: absolute; left: 0; right: 0; z-index: 1; width: 100%; max-width: var(--td-chat-width, 46rem); margin: 0 auto; pointer-events: none; }
.td-chat-overlay[data-direction="top"] { top: 0; height: var(--thread-inset-top); background: linear-gradient(to bottom, var(--td-bg, #fff), transparent); }
.td-chat-overlay[data-direction="bottom"] { bottom: 0; height: var(--thread-inset-bottom, 0px); background: linear-gradient(to top, var(--td-bg, #fff) 35%, transparent); }
.td-chat-dock { position: absolute; left: 0; right: 0; bottom: 0; z-index: 2; width: 100%; max-width: var(--td-chat-width, 46rem); margin: 0 auto; }
.td-chat-dock-inner { position: relative; display: flex; flex-direction: column; align-items: center; width: 100%; padding: 0 ${space(4)} ${space(4)}; }
.td-chat-latest { position: absolute; left: 0; right: 0; bottom: calc(100% + ${space(3)}); display: flex; justify-content: center; height: 0; align-items: flex-end; pointer-events: none; }
.td-chat-latest > * { pointer-events: auto; animation: td-chat-rise ${FAST} ${SMOOTH} both; }
.td-chat-latest .td-btn { gap: ${space(1.5)}; border-radius: 9999px; box-shadow: 0 0 0 1px ${LINE}, 0 4px 12px -4px rgb(0 0 0 / 0.2); }
@keyframes td-chat-rise { from { opacity: 0; translate: 0 0.5rem; scale: 0.94; } }
@keyframes td-chat-roll { from { opacity: 0; translate: 0 100%; filter: blur(${BLUR}); } }
@keyframes td-chat-shimmer { from { background-position: 100% 0; } to { background-position: -100% 0; } }

/* ── Message ── a user turn is a bubble on the right; the model's answer is
   the page itself, full width, with no box around it. */
.td-chat-turn { display: flex; flex-direction: column; gap: ${space(4)}; width: 100%; overflow-anchor: none; }
.td-chat-turn[data-sticky] > [data-role="user"] { position: sticky; top: ${space(4)}; z-index: 2; align-items: stretch; }
.td-chat-msg { display: flex; flex-direction: column; gap: ${space(2)}; width: 100%; animation: td-fade-in ${FAST} ease-out both; }
.td-chat-msg[data-role="user"] { align-items: flex-end; }
.td-chat-msg[data-role="assistant"] { align-items: flex-start; }
.td-chat-msg-content { display: flex; flex-direction: column; gap: ${space(4)}; min-width: 0; overflow: hidden; }
.td-chat-msg[data-role="assistant"] > .td-chat-msg-content { width: 100%; }
.td-chat-msg[data-role="user"] > .td-chat-msg-content {
  max-width: 80%; padding: ${space(2)} ${space(3.5)}; border-radius: min(var(--td-corner, 0px), 1.25rem);
  background: ${PANEL_BG}; box-shadow: 0 0 0 1px ${LINE_SOFT};
}
.td-chat-turn[data-sticky] > [data-role="user"] > .td-chat-msg-content { max-width: none; box-shadow: 0 0 0 1px ${LINE}, 0 6px 16px -8px rgb(0 0 0 / 0.2); }
.td-chat-msg[data-error] > .td-chat-msg-content { padding: ${space(2.5)} ${space(3.5)}; border-radius: min(var(--td-corner, 0px), 1rem); background: color-mix(in srgb, var(--td-danger, #ef4444) 8%, transparent); }
.td-chat-text { white-space: pre-wrap; overflow-wrap: anywhere; }
.td-chat-error { display: flex; align-items: flex-start; gap: ${space(2)}; color: var(--td-danger, #ef4444); }
.td-chat-error > svg { flex-shrink: 0; margin-top: 0.2em; color: var(--td-text-muted, #a1a1aa); }
.td-chat-stopped { display: flex; justify-content: center; width: 100%; }
.td-chat-pill {
  display: inline-flex; align-items: center; gap: ${space(1.5)}; height: 1.5rem; padding: 0 ${space(2.5)}; border-radius: 9999px;
  font-size: var(--td-small, 0.8rem); font-weight: 500; line-height: 1; color: var(--td-text-secondary, #3f3f46); text-decoration: none;
  background: ${WASH}; box-shadow: 0 0 0 1px ${LINE_SOFT}; transition: background ${QUICK} ease-out;
}
a.td-chat-pill:hover { background: ${WASH_STRONG}; }
a.td-chat-pill:focus-visible { ${FOCUS} }
.td-chat-pill > img { width: 0.75rem; height: 0.75rem; border-radius: 9999px; }
.td-chat-sources, .td-chat-files { display: flex; flex-wrap: wrap; gap: ${space(1.5)}; }
/* Actions wait until the message is pointed at or holds focus; the last
   answer keeps them, since that is the one a reader acts on. */
.td-chat-actions { display: inline-flex; align-items: center; gap: ${space(0.5)}; opacity: 0; pointer-events: none; transition: opacity ${QUICK} ease-out; }
.td-chat-msg:hover > .td-chat-actions, .td-chat-msg:focus-within > .td-chat-actions, .td-chat-msg[data-last] > .td-chat-actions { opacity: 1; pointer-events: auto; }
.td-chat-action.td-btn { width: calc(${CONTROL_H} - 0.25rem); height: calc(${CONTROL_H} - 0.25rem); color: var(--td-text-secondary, #3f3f46); }
.td-chat-action.td-btn:hover { color: var(--td-text, #18181b); }
.td-chat-selection {
  display: flex; align-items: center; padding: ${space(0.5)}; border-radius: 9999px; outline: none;
  background: var(--td-bg, #fff); box-shadow: 0 0 0 1px ${LINE}, 0 8px 24px -8px rgb(0 0 0 / 0.3); animation: td-chat-rise ${QUICK} ${SMOOTH} both;
}
.td-chat-selection .td-btn { gap: ${space(1.5)}; border-radius: 9999px; }
/* A file on a sent message, and one waiting in the composer. */
.td-chat-file {
  position: relative; display: inline-flex; align-items: center; gap: ${space(1.5)}; max-width: 14rem; height: 1.75rem; padding: 0 ${space(2)} 0 ${space(1.5)};
  border-radius: min(var(--td-corner, 0px), 0.4375rem); font-size: var(--td-small, 0.8rem); font-weight: 500; line-height: 1;
  background: ${WASH}; box-shadow: 0 0 0 1px ${LINE_SOFT}; animation: td-chat-rise ${QUICK} ${SMOOTH} both;
}
.td-chat-file > svg { flex-shrink: 0; color: var(--td-text-secondary, #3f3f46); }
.td-chat-file img { flex-shrink: 0; width: 1.125rem; height: 1.125rem; border-radius: 0.25rem; object-fit: cover; }
.td-chat-file-name { display: flex; min-width: 0; }
.td-chat-file-name > :first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.td-chat-file-name > :last-child { flex-shrink: 0; white-space: nowrap; }
.td-chat-file-size { flex-shrink: 0; font-family: ui-monospace, monospace; font-size: 0.6875rem; font-weight: 400; color: var(--td-text-muted, #a1a1aa); }
.td-chat-file-remove {
  position: absolute; top: -0.375rem; right: -0.375rem; display: grid; place-items: center; width: 1rem; height: 1rem; padding: 0; border: 0; border-radius: 9999px; cursor: pointer;
  color: var(--td-bg, #fff); background: var(--td-text, #18181b); opacity: 0; transition: opacity ${QUICK} ease-out;
}
.td-chat-file:hover .td-chat-file-remove, .td-chat-file-remove:focus-visible { opacity: 1; }
/* Nothing hovers on a touch screen: the button is simply there. */
@media (hover: none) { .td-chat-file-remove { opacity: 1; } }
.td-chat-file-remove::before { content: ""; position: absolute; inset: -0.25rem; }
.td-chat-file-thumb { display: flex; flex-shrink: 0; border-radius: 0.25rem; outline: none; }
.td-chat-file-thumb:focus-visible { ${FOCUS} }
.td-chat-file-remove:focus-visible { ${FOCUS} }
.td-chat-file-preview img { display: block; width: auto; max-height: 16rem; border-radius: min(var(--td-corner, 0px), 0.375rem); object-fit: contain; }
.td-chat-file-error { padding: 0 ${space(2.5)}; font-size: var(--td-small, 0.8rem); color: var(--td-danger, #ef4444); }
.td-chat-dropzone {
  position: absolute; inset: 0; z-index: 1; display: flex; align-items: center; justify-content: center; margin: ${space(1)};
  border: 1px dashed color-mix(in srgb, var(--td-accent, #2563eb) 50%, transparent); border-radius: inherit;
  font-weight: 500; color: var(--td-accent, #2563eb); background: ${PANEL_BG}; animation: td-fade-in ${QUICK} ease-out both;
}

/* ── Mention ── something named in running text (a file, a person, a
   command): it flows as text, on the line's own baseline, in the composer
   and in the sent message alike, so committing one never moves the line. */
.td-chat-mention, .td-chat-editor [data-command-badge] {
  display: inline; padding: 0.125em 0.375em; border-radius: min(var(--td-corner, 0px), 0.25rem); box-decoration-break: clone; -webkit-box-decoration-break: clone;
  vertical-align: baseline; line-height: inherit; white-space: nowrap; color: var(--td-text, #18181b); background: ${WASH_STRONG};
}
.td-chat-mention-icon { display: inline-block; width: 0.875em; height: 0.875em; margin-right: 0.125em; vertical-align: -0.15em; opacity: 0.7; }
.td-chat-mention-icon > svg { display: block; width: 100%; height: 100%; }

/* ── Prose ── the model's answer, from Markdown. */
.td-chat-prose { min-width: 0; overflow-wrap: anywhere; }
.td-chat-prose > :first-child { margin-top: 0; }
.td-chat-prose > :last-child { margin-bottom: 0; }
.td-chat-prose p, .td-chat-prose ul, .td-chat-prose ol, .td-chat-prose pre, .td-chat-prose blockquote, .td-chat-prose table { margin: 0 0 ${space(3)}; }
.td-chat-prose h1, .td-chat-prose h2, .td-chat-prose h3, .td-chat-prose h4 {
  margin: ${space(5)} 0 ${space(2)}; font-family: var(--td-heading-font, sans-serif); font-weight: var(--td-heading-weight, 600); line-height: 1.25; color: var(--td-text, #18181b);
}
.td-chat-prose h1 { font-size: var(--td-h2, 1.5rem); }
.td-chat-prose h2 { font-size: var(--td-h3, 1.25rem); }
.td-chat-prose h3, .td-chat-prose h4 { font-size: var(--td-body, 1rem); }
.td-chat-prose ul, .td-chat-prose ol { padding-left: 1.25em; }
/* Tailwind's preflight takes list markers off; prose wants them back. */
.td-chat-prose ul { list-style: disc; }
.td-chat-prose ol { list-style: decimal; }
.td-chat-prose ul ul { list-style: circle; }
.td-chat-prose li { margin: ${space(1)} 0; }
.td-chat-prose li::marker { color: var(--td-text-muted, #a1a1aa); }
.td-chat-prose strong { font-weight: 600; color: var(--td-text, #18181b); }
.td-chat-prose a { color: var(--td-accent, #2563eb); text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--td-accent, #2563eb) 35%, transparent); text-underline-offset: 3px; }
.td-chat-prose a:hover { text-decoration-color: currentColor; }
.td-chat-prose a.td-chat-cite { display: inline-flex; align-items: center; gap: ${space(1)}; height: 1.25em; padding: 0 ${space(1.5)}; vertical-align: baseline; border-radius: 9999px; font-size: var(--td-small, 0.8rem); line-height: 1; color: var(--td-text-secondary, #3f3f46); text-decoration: none; background: ${WASH_STRONG}; transition: background ${QUICK} ease-out, color ${QUICK} ease-out; }
.td-chat-prose a.td-chat-cite:hover { color: var(--td-text, #18181b); background: color-mix(in srgb, var(--td-text, #18181b) 14%, transparent); }
.td-chat-prose code { padding: 0.1em 0.3em; border-radius: min(var(--td-corner, 0px), 0.25rem); font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 0.875em; background: ${WASH_STRONG}; }
.td-chat-prose pre { padding: ${space(3)} ${space(3.5)}; overflow-x: auto; border-radius: min(var(--td-corner, 0px), 0.75rem); font-size: 0.875em; line-height: 1.5; background: ${WASH}; }
.td-chat-prose pre code { padding: 0; background: none; font-size: inherit; }
.td-chat-prose blockquote { padding-left: ${space(3)}; border-left: 2px solid ${LINE}; color: var(--td-text-secondary, #3f3f46); }
.td-chat-prose hr { margin: ${space(4)} 0; border: 0; border-top: 1px solid ${LINE}; }
.td-chat-prose table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.td-chat-prose th, .td-chat-prose td { padding: ${space(2)} ${space(3)}; text-align: left; border-bottom: 1px solid ${LINE_SOFT}; }
.td-chat-prose th { font-weight: 500; color: var(--td-text-secondary, #3f3f46); border-bottom-color: ${LINE}; }
.td-chat-prose[data-quiet] { font-size: var(--td-small, 0.8rem); line-height: 1.45; color: var(--td-text-secondary, #3f3f46); }
.td-chat-prose[data-quiet] p { margin-bottom: ${space(1.5)}; }

/* ── Steps ── what the model did before it answered: a header that says what
   it is doing now, and under it a timeline of thoughts and tool calls. A
   label rolls in from below when it changes and shimmers while it is live. */
.td-chat-steps { width: 100%; }
.td-chat-steps-trigger {
  display: flex; align-items: center; gap: ${space(2)}; max-width: 100%; padding: ${space(1)} 0; border: 0; border-radius: min(var(--td-corner, 0px), 0.375rem); cursor: pointer;
  font: inherit; font-size: var(--td-small, 0.8rem); text-align: left; color: var(--td-text-secondary, #3f3f46); background: none; transition: color ${QUICK} ease-out;
}
.td-chat-steps-trigger:hover { color: var(--td-text, #18181b); }
.td-chat-steps-trigger:focus-visible { ${FOCUS} }
.td-chat-steps-trigger > svg:last-child { flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); transition: rotate ${FAST} ${SMOOTH}; }
.td-chat-steps-trigger[data-open] > svg:last-child, .td-chat-steps-trigger[aria-expanded="true"] > svg:last-child { rotate: 180deg; }
/* Opening and closing: the primitive publishes the panel's measured height as
   --panel-height while it moves and releases it once open, so the height
   tweens from a number and then follows content that grows inside. The room
   above the rows is the first row's margin, so it folds away with them (a
   panel's own padding would hold it open at nothing); the room at the sides
   and below, taken back by the margin, keeps a row's focus ring in the clip. */
.td-chat-steps-panel, .td-chat-reasoning [data-reasoning-content] {
  box-sizing: border-box; height: var(--panel-height); overflow: hidden;
  transition: height ${FAST} ${SMOOTH}, opacity ${FAST} ease-out;
}
.td-chat-steps-panel[data-starting-style], .td-chat-steps-panel[data-ending-style],
.td-chat-reasoning [data-reasoning-content][data-starting-style], .td-chat-reasoning [data-reasoning-content][data-ending-style] { height: 0; opacity: 0; }
.td-chat-steps-panel { display: flex; flex-direction: column; gap: ${space(1)}; padding: 0 4px; margin: 0 -4px -4px; }
.td-chat-steps-panel > :first-child { margin-top: ${space(2)}; }
.td-chat-steps-panel > :last-child { margin-bottom: 4px; }
[data-nested] > .td-chat-steps-panel, [data-nested] .td-chat-steps-panel[data-nested-panel] { margin-left: ${space(2)}; padding-left: ${space(4)}; border-left: 1px solid ${LINE}; }
.td-chat-step-row { display: flex; align-items: center; gap: ${space(2)}; padding: ${space(0.5)} 0; font-size: var(--td-small, 0.8rem); color: var(--td-text-secondary, #3f3f46); }
.td-chat-step-icon { position: relative; display: flex; flex-shrink: 0; align-items: center; justify-content: center; width: 1rem; height: 1rem; }
.td-chat-step-icon > * { transition: opacity ${QUICK} ease-out; }
.td-chat-step-icon > [data-caret] { position: absolute; opacity: 0; transition: opacity ${QUICK} ease-out, rotate ${FAST} ${SMOOTH}; }
.td-chat-steps-trigger:is(:hover, :focus-visible) .td-chat-step-icon > [data-caret], .td-chat-steps-trigger[aria-expanded="true"] .td-chat-step-icon > [data-caret] { opacity: 1; }
.td-chat-steps-trigger:is(:hover, :focus-visible) .td-chat-step-icon > :not([data-caret]), .td-chat-steps-trigger[aria-expanded="true"] .td-chat-step-icon > :not([data-caret]) { opacity: 0; }
.td-chat-steps-trigger[aria-expanded="true"] .td-chat-step-icon > [data-caret] { rotate: 180deg; }
[data-status="active"] > .td-chat-step-row, [data-status="active"] > .td-chat-steps-trigger { font-weight: 500; color: var(--td-text, #18181b); }
[data-status="active"] .td-chat-step-icon > :not([data-caret]) { animation: td-breathe 1.6s ease-in-out infinite; }
[data-status="pending"] > .td-chat-step-row, [data-status="pending"] > .td-chat-steps-trigger { color: var(--td-text-muted, #a1a1aa); }
[data-status="error"] > .td-chat-step-row, [data-status="error"] > .td-chat-steps-trigger { color: var(--td-danger, #ef4444); }
.td-chat-step-detail { display: flex; flex-direction: column; gap: ${space(1.5)}; padding-bottom: ${space(1)}; font-size: var(--td-small, 0.8rem); line-height: 1.45; color: var(--td-text-secondary, #3f3f46); }
.td-chat-roll { display: block; overflow: hidden; }
.td-chat-roll > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; animation: td-chat-roll 300ms ease-out both; }
.td-chat-shimmer {
  font-weight: 500; color: transparent; -webkit-background-clip: text; background-clip: text; background-size: 200% auto;
  background-image: linear-gradient(to right, var(--td-text-secondary, #3f3f46) 30%, var(--td-text, #18181b) 50%, var(--td-text-secondary, #3f3f46) 70%);
  animation: td-chat-shimmer 2.4s linear infinite;
}
.td-chat-reasoning { width: 100%; }
.td-chat-reasoning-body { display: flex; flex-direction: column; gap: ${space(3)}; padding: ${space(2)}; font-size: var(--td-small, 0.8rem); }
.td-chat-reasoning-section { display: flex; flex-direction: column; gap: ${space(1)}; }
.td-chat-reasoning-section > b { font-weight: 500; color: var(--td-text, #18181b); }

/* ── Composer ── one field: what is being attached, the text, and the row of
   actions under it. A list of commands or a question from the model opens
   as a card above it. */
.td-chat-composer { position: relative; display: flex; flex-direction: column; width: 100%; border-radius: min(var(--td-corner, 0px), 1.5rem); font-family: var(--td-body-font, sans-serif); font-size: var(--td-body, 1rem); color: var(--td-text, #18181b); transition: padding ${FAST} ${SMOOTH}, background ${FAST} ease-out; }
/* With context showing, the composer sits in a tray, its context on top. */
.td-chat-composer:has(> [data-composer-context-window][data-open]) { padding: ${space(1)}; background: ${WASH}; }
.td-chat-context { display: flex; align-items: center; gap: ${space(3)}; height: 0; padding: 0 ${space(3)}; overflow: hidden; font-size: var(--td-small, 0.8rem); font-weight: 500; color: var(--td-text-secondary, #3f3f46); opacity: 0; transition: height ${FAST} ${SMOOTH}, opacity ${FAST} ease-out; }
.td-chat-context[data-open] { height: 2.125rem; opacity: 1; }
.td-chat-context-item { display: inline-flex; align-items: center; gap: ${space(1.5)}; }
.td-chat-context-clear { display: grid; place-items: center; min-width: 1.5rem; min-height: 1.5rem; padding: ${space(0.5)}; border: 0; border-radius: 9999px; cursor: pointer; color: inherit; background: none; }
.td-chat-context-clear:hover { color: var(--td-text, #18181b); background: ${WASH_STRONG}; }
.td-chat-composer-box {
  position: relative; padding: ${space(1)}; cursor: text; border-radius: min(var(--td-corner, 0px), 1.25rem);
  background: ${PANEL_BG}; box-shadow: 0 0 0 1px ${LINE}, 0 8px 24px -12px rgb(0 0 0 / 0.18); transition: box-shadow ${QUICK} ease-out;
}
.td-chat-composer-box:focus-within { box-shadow: 0 0 0 1px ${EDGE_STRONG}, 0 8px 24px -12px rgb(0 0 0 / 0.18); }
${DARK} .td-chat-composer-box { box-shadow: 0 0 0 1px ${LINE}, inset 0 1px 0 rgb(255 255 255 / 0.04); }
${DARK} .td-chat-composer-box:focus-within { box-shadow: 0 0 0 1px ${EDGE_STRONG}, inset 0 1px 0 rgb(255 255 255 / 0.04); }
.td-chat-composer-files { position: relative; display: flex; flex-wrap: wrap; gap: ${space(2)}; min-height: 3.5rem; padding: ${space(2)}; border-radius: inherit; }
.td-chat-editor { position: relative; min-height: 3rem; max-height: 8rem; padding: ${space(2.5)} ${space(2.5)} ${space(1)}; overflow-y: auto; line-height: 1.5; }
.td-chat-editor[data-disabled] { opacity: 0.5; cursor: not-allowed; }
.td-chat-editor [data-composer-editor] { width: 100%; max-width: none; line-height: 1.5; outline: none; }
.td-chat-editor [data-command-hint] { pointer-events: none; white-space: nowrap; color: var(--td-text-muted, #a1a1aa); }
.td-chat-placeholder-line { min-height: 1lh; pointer-events: none; color: var(--td-text-muted, #a1a1aa); }
.td-chat-composer-actions { display: flex; align-items: center; justify-content: space-between; gap: ${space(1)}; min-height: 2.75rem; padding: ${space(1)} ${space(1.5)}; }
.td-chat-composer-actions[data-align="end"] { justify-content: flex-end; gap: ${space(2)}; }
.td-chat-composer-tools { display: flex; align-items: center; gap: ${space(1)}; min-width: 0; }
.td-chat-tool.td-btn { gap: ${space(1.5)}; border-radius: 9999px; color: var(--td-text-secondary, #3f3f46); }
/* A tool that is on is a pill of its own, there only while it is on, so its
   dot never widens a button that was already standing. Pointed at, its icon
   gives way to the cross that turns it off. */
.td-chat-tool.td-btn:has(> .td-chat-tool-dot) { color: var(--td-text, #18181b); }
.td-chat-tool-icon { position: relative; display: flex; flex-shrink: 0; }
.td-chat-tool-icon > svg { transition: opacity ${QUICK} ease-out; }
.td-chat-tool-icon > [data-off] { position: absolute; inset: 0; opacity: 0; }
.td-chat-tool:is(:hover, :focus-visible) .td-chat-tool-icon > [data-off] { opacity: 1; }
.td-chat-tool:is(:hover, :focus-visible) .td-chat-tool-icon > :not([data-off]) { opacity: 0; }
.td-chat-tool-dot { width: 0.375rem; height: 0.375rem; border-radius: 9999px; background: var(--td-accent, #2563eb); box-shadow: 0 0 0 2px color-mix(in srgb, var(--td-accent, #2563eb) 18%, transparent); }
.td-chat-send.td-btn { width: calc(${CONTROL_H} - 0.125rem); height: calc(${CONTROL_H} - 0.125rem); border-radius: 9999px; }
.td-chat-send > span { display: flex; animation: td-chat-pop ${QUICK} ease-out both; }
@keyframes td-chat-pop { from { opacity: 0; scale: 0.8; filter: blur(${BLUR}); } }
/* The card above the field. In the composer's own box, not a portal, so it
   wears the theme of whatever scope the composer is in. */
.td-chat-panel {
  position: absolute; left: 0; right: 0; bottom: calc(100% + ${space(2)}); z-index: 5; overflow: hidden; border-radius: min(var(--td-corner, 0px), 1rem);
  background: var(--td-bg, #fff); box-shadow: 0 0 0 1px ${LINE}, 0 12px 32px -12px rgb(0 0 0 / 0.28);
  transition: opacity ${QUICK} ease-out, translate ${QUICK} ease-out;
}
.td-chat-panel[data-starting-style], .td-chat-panel[data-ending-style] { opacity: 0; translate: 0 0.375rem; }
.td-chat-commands { display: flex; flex-direction: column; max-height: 16rem; padding: ${space(1)}; overflow-y: auto; scroll-padding: ${space(1)} 0; }
.td-chat-commands[data-empty] .td-chat-command-list, .td-chat-command-empty, .td-chat-command-loading { display: none; }
.td-chat-command-list { display: flex; flex-direction: column; }
.td-chat-commands[data-empty] .td-chat-command-empty, .td-chat-commands[data-loading] .td-chat-command-loading { display: flex; }
.td-chat-command-item, .td-chat-command-empty, .td-chat-command-loading {
  align-items: center; gap: ${space(2.5)}; width: 100%; height: ${CONTROL_H}; padding: 0 ${space(2.5)}; border-radius: min(var(--td-corner, 0px), 0.625rem); font-size: var(--td-body, 1rem);
}
.td-chat-command-item { display: flex; cursor: pointer; }
.td-chat-command-item[data-highlighted], .td-chat-command-empty { background: ${WASH}; }
.td-chat-command-loading { color: var(--td-text-muted, #a1a1aa); }
.td-chat-command-icon { display: inline-flex; flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); }
.td-chat-command-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.td-chat-command-desc { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--td-small, 0.8rem); color: var(--td-text-muted, #a1a1aa); }
.td-chat-command-group { padding: ${space(2)} ${space(2.5)} ${space(1)}; font-size: var(--td-small, 0.8rem); font-weight: 500; color: var(--td-text-secondary, #3f3f46); }

/* ── Ask ── a question from the model, answered in the composer: options
   to pick by pointer, arrow keys or number, or an answer typed instead. */
.td-chat-ask { display: flex; flex-direction: column; gap: ${space(2)}; padding: ${space(2)}; }
.td-chat-ask-header { display: flex; align-items: center; gap: ${space(2)}; min-height: 1.75rem; }
.td-chat-ask-label { flex: 1; min-width: 0; padding: 0 ${space(2)}; font-weight: 500; line-height: 1.3; }
.td-chat-ask-nav { display: flex; flex-shrink: 0; align-items: center; gap: ${space(1)}; }
.td-chat-ask-nav button { display: grid; place-items: center; width: 1.5rem; height: 1.5rem; padding: 0; border: 0; border-radius: 9999px; cursor: pointer; color: var(--td-text-secondary, #3f3f46); background: none; transition: background ${QUICK} ease-out, color ${QUICK} ease-out; }
.td-chat-ask-nav button:hover { color: var(--td-text, #18181b); background: ${WASH}; }
.td-chat-ask-nav button:focus-visible { ${FOCUS} }
.td-chat-ask-nav button:disabled { opacity: 0.3; pointer-events: none; }
.td-chat-ask-step { font-size: 0.6875rem; font-variant-numeric: tabular-nums; color: var(--td-text-muted, #a1a1aa); }
.td-chat-ask-options { display: flex; flex-direction: column; gap: ${space(1.5)}; margin: 0; padding: 0; border: 0; }
.td-chat-ask-option { display: flex; align-items: flex-start; gap: ${space(2)}; padding: ${space(2)}; border-radius: min(var(--td-corner, 0px), 0.625rem); line-height: 1.3; cursor: pointer; outline: none; transition: background ${QUICK} ease-out; }
.td-chat-ask-option[data-highlighted] { background: ${WASH}; }
.td-chat-ask-option:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
.td-chat-ask-mark {
  display: flex; flex-shrink: 0; align-items: center; justify-content: center; width: 1.125rem; height: 1.125rem; border-radius: 0.3125rem;
  font-size: 0.625rem; font-weight: 500; font-variant-numeric: tabular-nums; color: var(--td-text-secondary, #3f3f46); background: ${WASH_STRONG};
}
.td-chat-ask-mark[data-selected] { color: var(--td-on-primary, var(--td-bg, #fff)); background: var(--td-primary, #18181b); }
.td-chat-ask-option-content { display: flex; flex: 1; flex-direction: column; gap: ${space(1)}; min-width: 0; }
.td-chat-ask-option-desc { font-size: var(--td-small, 0.8rem); color: var(--td-text-secondary, #3f3f46); }
.td-chat-ask-hints { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: ${space(1)} ${space(3)}; font-size: 0.6875rem; color: var(--td-text-muted, #a1a1aa); }
.td-chat-ask-hints > span { display: inline-flex; align-items: center; gap: ${space(1)}; }
.td-chat-ask-hints .td-kbd { min-width: 1.125rem; height: 1.125rem; padding: 0 ${space(1)}; font-size: 0.625rem; }
.td-chat-answered { display: flex; gap: ${space(2)}; line-height: 1.3; }
.td-chat-answered > svg { flex-shrink: 0; margin-top: 0.1em; }
.td-chat-answered > div { display: flex; flex-direction: column; gap: ${space(0.5)}; }
.td-chat-answered b { font-weight: 500; color: var(--td-text, #18181b); }
@media (prefers-reduced-motion: reduce) {
  .td-chat-msg, .td-chat-latest > *, .td-chat-file, .td-chat-selection, .td-chat-send > span, .td-chat-dropzone { animation: none; }
  .td-chat-roll > span { animation-name: td-fade-in; }
  .td-chat-shimmer { animation: none; color: inherit; background: none; }
  .td-chat-panel { transition: opacity ${QUICK} ease-out; translate: none !important; }
  .td-chat-steps-panel, .td-chat-reasoning [data-reasoning-content] { transition: none; }
}

/* ── Floating surfaces ── a menu, a combobox list, a popover, a tab's
   preview: one card that leaves the layout. It is drawn in a host on the body
   that mirrors the theme scope it was opened from (view/theme-portal.ts), so
   it is never clipped and always in the right mode. Placement and the
   open/close attributes are the headless primitives'.
   A menu is opened many times a session, so it moves little and briefly: it
   grows a hair out of the edge nearest its trigger and is most of the way
   there at once (the curve is front-loaded), and it leaves in half the time,
   since what was picked should not wait on it. Opened from the keyboard it
   is simply there. These are transitions, so closing one that is still
   opening reverses it from where it is. */
.td-float-positioner { z-index: 110; outline: none; }
.td-float {
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); line-height: 1.3; color: var(--td-text, #18181b);
  background: var(--td-bg, #fff); border-radius: ${R_FLOAT}; outline: none;
  box-shadow: 0 0 0 1px ${LINE}, 0 12px 32px -12px rgb(0 0 0 / 0.28);
  transform-origin: var(--transform-origin, center);
  transition: opacity ${QUICK} ${SMOOTH}, scale ${QUICK} ${SMOOTH}, translate ${QUICK} ${SMOOTH};
}
.td-float[data-starting-style], .td-float[data-ending-style] { opacity: 0; scale: 0.97; }
/* From the trigger's side, toward its place. */
.td-float[data-side="bottom"]:is([data-starting-style], [data-ending-style]) { translate: 0 -4px; }
.td-float[data-side="top"]:is([data-starting-style], [data-ending-style]) { translate: 0 4px; }
.td-float[data-side="right"]:is([data-starting-style], [data-ending-style]), .td-float[data-side="inline-end"]:is([data-starting-style], [data-ending-style]) { translate: -4px 0; }
.td-float[data-side="left"]:is([data-starting-style], [data-ending-style]), .td-float[data-side="inline-start"]:is([data-starting-style], [data-ending-style]) { translate: 4px 0; }
.td-float[data-ending-style] { transition-duration: ${MICRO}; transition-timing-function: ease-out; }
.td-float[data-instant] { transition: none; }
/* On a dark ground a floating card is the surface, a step up from the page. */
${DARK} .td-float { background: var(--td-surface, #18181b); box-shadow: 0 0 0 1px ${LINE}, 0 12px 32px -12px rgb(0 0 0 / 0.6); }

/* ── Menu ── rows of actions; the row under the pointer or the arrow keys is
   the highlighted one. A combobox draws its options as the same rows. */
.td-menu { min-width: 11rem; max-width: 20rem; max-height: min(24rem, var(--available-height, 24rem)); padding: ${space(1)}; overflow-y: auto; }
.td-menu-item {
  display: flex; align-items: center; gap: ${space(2)}; min-height: calc(${CONTROL_H} - 0.125rem); padding: ${space(1)} ${space(2)};
  border-radius: max(calc(${R_FLOAT} - ${space(1)}), 0px); cursor: default; user-select: none; outline: none;
}
.td-menu-item[data-highlighted] { background: ${WASH_STRONG}; }
/* The row the arrow keys are on is the focused one: a wash alone is too
   faint to find, so it also takes an edge. */
.td-menu-item[data-highlighted]:focus-visible, .td-combobox .td-menu-item[data-highlighted] { outline: 1px solid ${EDGE_STRONG}; outline-offset: -1px; }
.td-menu-item[data-disabled] { opacity: 0.5; }
.td-menu-item[data-tone="danger"] { color: var(--td-danger, #ef4444); }
.td-menu-icon { display: inline-flex; flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); }
.td-menu-item[data-tone="danger"] .td-menu-icon { color: inherit; }
.td-menu-label { flex: 1; min-width: 0; white-space: nowrap; ${INK_CLIP} }
/* Two lines, the second clipped on every side: they keep their line boxes. */
.td-menu-label:has(.td-menu-desc) { text-box: normal; }
.td-menu-desc { display: block; overflow: hidden; text-overflow: ellipsis; color: var(--td-text-muted, #a1a1aa); }
.td-menu-hint { display: inline-flex; flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums; }
.td-menu-check { display: inline-flex; flex-shrink: 0; color: var(--td-accent, #2563eb); }
.td-menu-heading { padding: ${space(1.5)} ${space(2)} ${space(1)}; font-weight: 500; color: var(--td-text-secondary, #3f3f46); }
.td-menu-separator { height: 1px; margin: ${space(1)} calc(${space(1)} * -1); background: ${LINE_SOFT}; }

/* ── Combobox ── a field-shaped trigger, and a card with a search line over
   the options. */
.td-combobox-trigger { display: block; overflow: hidden; text-align: left; text-overflow: ellipsis; white-space: nowrap; }
.td-combobox-trigger [data-placeholder] { color: var(--td-text-muted, #a1a1aa); }
.td-combobox { display: flex; flex-direction: column; width: max(var(--anchor-width, 0px), 13rem); max-width: var(--available-width, 100vw); max-height: min(22rem, var(--available-height, 22rem)); overflow: hidden; }
.td-combobox-search { display: flex; align-items: center; gap: ${space(2)}; flex-shrink: 0; height: ${CONTROL_H}; padding: 0 ${space(3)}; color: var(--td-text-muted, #a1a1aa); border-bottom: 1px solid ${LINE_SOFT}; }
.td-combobox-input { flex: 1; min-width: 0; height: 100%; padding: 0; font: inherit; color: var(--td-text, #18181b); background: transparent; border: 0; outline: 0; }
.td-combobox-input::placeholder { color: var(--td-text-muted, #a1a1aa); }
.td-combobox-list { padding: ${space(1)}; overflow-y: auto; scroll-padding: ${space(1)} 0; }
.td-combobox-list:empty, .td-combobox-empty:empty { display: none; }
.td-combobox-empty { padding: ${space(3)}; color: var(--td-text-muted, #a1a1aa); }

/* ── Popover ── */
.td-popover-content { min-width: 12rem; max-width: min(24rem, var(--available-width, 24rem)); padding: ${space(3)}; }
.td-popover-title { margin: 0 0 ${space(2)}; font-size: var(--td-small, 0.8rem); font-weight: 600; }

/* ── Shell ── the frame of an app (src/components/app/shell.tsx), over the
   headless @intentface/ui shell. The sidebar is out of flow and a gutter
   holds its place, which is what lets it be one element in three positions:
   flush while expanded, off the edge while collapsed, and floating in as a
   card while the pointer holds it out. Its ground is opaque, since the page
   slides under it. The width and its drag range are CSS: the primitive
   measures the sidebar's width, min-width and max-width. */
.td-shell {
  --shell-sidebar-width: 14rem;
  --td-shell-ground: color-mix(in srgb, var(--td-text, #18181b) 4%, var(--td-bg, #fff));
  --td-shell-gap: ${space(2)};
  position: relative; display: flex; width: 100%; height: 100%; min-height: 0; overflow: hidden;
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); color: var(--td-text, #18181b);
  background: var(--td-shell-ground);
}
.td-shell-gutter { flex-shrink: 0; width: var(--shell-sidebar-width); transition: width ${QUICK} linear; }
.td-shell[data-state="collapsed"] > .td-shell-gutter { width: 0; }
.td-shell-sidebar {
  position: absolute; top: 0; bottom: 0; left: 0; z-index: 10; display: flex; flex-direction: column; overflow: hidden;
  width: var(--shell-sidebar-width); min-width: 11.5rem; max-width: 20rem; padding-top: var(--td-shell-gap);
  background: var(--td-shell-ground);
  transition: left ${QUICK} linear, top ${QUICK} linear, bottom ${QUICK} linear, padding-top ${QUICK} linear, background-color ${QUICK} linear, border-radius ${QUICK} linear, box-shadow ${QUICK} linear;
}
/* Collapsed it is already the card it floats in as, so only its place moves. */
.td-shell-sidebar[data-state="collapsed"] {
  top: var(--td-shell-gap); bottom: var(--td-shell-gap); left: calc(var(--shell-sidebar-width) * -1 - 1rem); padding-top: 0;
  border-radius: ${R_FLOAT}; background: var(--td-bg, #fff);
}
.td-shell-sidebar[data-state="collapsed"]:not([data-hotspot]) { visibility: hidden; }
.td-shell-sidebar[data-state="collapsed"][data-hotspot] { left: var(--td-shell-gap); box-shadow: 0 0 0 1px ${LINE}, 0 12px 32px -8px rgb(0 0 0 / 0.2); }
${DARK} .td-shell-sidebar[data-state="collapsed"] { background: var(--td-surface, #18181b); }
.td-shell[data-resizing] > .td-shell-gutter, .td-shell-sidebar[data-resizing] { transition: none; }
.td-shell-hotspot { position: absolute; top: 0; bottom: 0; left: 0; z-index: 20; display: none; width: 1.25rem; }
.td-shell-hotspot[data-state="collapsed"] { display: block; }
/* Astride the page's edge: the line it shows lands on the one drawn there. */
.td-shell-grip { position: absolute; top: 0; bottom: 0; left: calc(var(--shell-sidebar-width) + var(--td-shell-gap)); z-index: 20; width: 0.375rem; translate: -50% 0; cursor: col-resize; user-select: none; touch-action: none; outline: none; }
.td-shell-grip::before { content: ""; position: absolute; top: 1rem; bottom: 1rem; left: 50%; width: 1px; translate: -50% 0; background: transparent; transition: background ${QUICK} ease-out; }
.td-shell-grip:hover::before, .td-shell-grip[data-resizing]::before, .td-shell-grip:focus-visible::before { background: var(--td-accent, #2563eb); }
/* Under the keyboard the line is thicker: a hairline is how it looks hovered. */
.td-shell-grip:focus-visible::before { width: 3px; background: ${FOCUS_INK}; }
.td-shell-grip[data-state="collapsed"] { display: none; }
.td-shell-sidebar-header { display: flex; align-items: center; gap: ${space(2)}; flex-shrink: 0; height: 2.75rem; padding: 0 ${space(2)} 0 ${space(4)}; }
.td-shell-brand { display: flex; align-items: center; gap: ${space(2)}; flex: 1; min-width: 0; overflow: hidden; font-weight: 600; white-space: nowrap; }
.td-shell-trigger.td-btn { flex-shrink: 0; width: 1.75rem; height: 1.75rem; color: var(--td-text-muted, #a1a1aa); }
.td-shell-trigger.td-btn:hover { color: var(--td-text, #18181b); }
.td-shell-trigger[data-when="collapsed"][data-state="expanded"], .td-shell-trigger[data-when="expanded"][data-state="collapsed"] { display: none; }
.td-shell-viewport { display: flex; flex-direction: column; flex: 1; min-width: 0; padding: var(--td-shell-gap); }
.td-shell-page { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: hidden; background: var(--td-bg, #fff); border-radius: ${R_FLOAT}; box-shadow: 0 0 0 1px ${LINE_SOFT}, 0 1px 2px rgb(0 0 0 / 0.05); }
.td-shell-header { display: flex; align-items: center; gap: ${space(2)}; flex-shrink: 0; height: 2.75rem; padding: 0 ${space(3)}; border-bottom: 1px solid ${LINE_SOFT}; }

/* ── Nav ── a sidebar's rows and the groups they nest in
   (src/components/app/nav.tsx), over the headless @intentface/ui nav. One row
   style for a leaf and a group's heading: the caret is the only difference.
   A row has a fixed height, so the rail's geometry is exact. */
.td-nav {
  --td-nav-row: 1.875rem;
  /* Opaque: the rail's pieces overlap, and a translucent line would double. */
  --td-nav-rail: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 35%, var(--td-shell-ground, var(--td-bg, #fff)));
  display: flex; flex-direction: column; gap: ${space(0.5)}; min-height: 0; padding: 0 ${space(2)} ${space(2)}; overflow-y: auto;
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem);
}
.td-shell-sidebar > .td-nav { flex: 1; }
.td-nav-list { display: flex; flex-direction: column; gap: ${space(0.5)}; }
/* A closing list squeezes to nothing: its rows slide under the clip, not shrink. */
.td-nav-list > * { flex-shrink: 0; }
.td-nav-row {
  display: flex; align-items: center; gap: ${space(2)}; height: var(--td-nav-row); padding: 0 ${space(2)};
  border-radius: min(var(--td-corner, 0px), 0.5rem); font-weight: 500; color: var(--td-text-secondary, #3f3f46); text-decoration: none;
  cursor: pointer; user-select: none; outline: none; transition: background ${QUICK} ease-out, color ${QUICK} ease-out;
}
.td-nav-row:hover { background: ${WASH}; color: var(--td-text, #18181b); }
/* Inset: the collapsing lists clip, so a ring outside the row would be cut. */
.td-nav-row:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
/* The open row is raised off the sidebar. */
.td-nav-row[data-active] { background: var(--td-bg, #fff); color: var(--td-text, #18181b); box-shadow: inset 0 0 0 1px ${LINE_SOFT}, 0 1px 2px rgb(0 0 0 / 0.06); }
${DARK} .td-nav-row[data-active] { background: ${WASH_STRONG}; box-shadow: inset 0 0 0 1px ${LINE_SOFT}; }
.td-nav-row[data-disabled] { opacity: 0.4; pointer-events: none; }
.td-nav-icon { display: inline-flex; flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); }
.td-nav-icon svg { width: 1rem; height: 1rem; }
.td-nav-row:hover .td-nav-icon, .td-nav-row[data-active] .td-nav-icon { color: inherit; }
.td-nav-label { flex: 1; min-width: 0; white-space: nowrap; ${INK_CLIP} }
.td-nav-count { flex-shrink: 0; font-size: 0.6875rem; font-weight: 400; color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums; }
.td-nav-caret { flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); transition: rotate ${FAST} ${SMOOTH}; }
.td-nav-row[data-closed] .td-nav-caret { rotate: -90deg; }
.td-nav-section { padding: ${space(3)} ${space(2)} ${space(1)}; font-size: 0.6875rem; font-weight: 500; color: var(--td-text-muted, #a1a1aa); }
.td-nav-group > .td-nav-list { height: var(--nav-list-height); overflow: hidden; opacity: 1; transition: height ${FAST} ${SMOOTH}, opacity ${FAST} ease-out; }
.td-nav-list[data-starting-style], .td-nav-list[data-ending-style] { height: 0; opacity: 0; }
/* The lane a nested list hangs in: under the centre of its parent's icon.
   It is the list's padding and not the row's, because the open row paints a
   background that would cover a line drawn inside its own box. */
.td-nav-list[data-indent] { margin-top: ${space(0.5)}; margin-left: calc(${space(2)} + 0.4375rem); padding-left: ${space(1.75)}; }
.td-nav-list[data-rail] > * { position: relative; overflow: visible; }
.td-nav-list[data-rail] > *::before, .td-nav-list[data-rail] > *::after {
  content: ""; position: absolute; left: calc(${space(1.75)} * -1); border: 0 solid var(--td-nav-rail); border-left-width: 1px; pointer-events: none;
}
/* Down to the row's middle, bridging the gap above it. */
.td-nav-list[data-rail] > *::before { top: calc(${space(0.5)} * -1); width: calc(${space(1.75)} - 1px); height: calc(var(--td-nav-row) / 2 + ${space(0.5)}); }
/* On to the next sibling; the curve of an elbow starts 6px early. */
.td-nav-list[data-rail] > *::after { top: calc(var(--td-nav-row) / 2 - 6px); bottom: calc(${space(0.5)} * -1); }
.td-nav-list[data-rail] > *:last-child::after { display: none; }
/* Elbows on groups only: one at every leaf turns the rail into a comb. */
.td-nav-list[data-branches] > [data-nav-group]::before { border-bottom-width: 1px; border-bottom-left-radius: 6px; }

/* ── Tab strip ── open documents across a window's top
   (src/components/app/tab-strip.tsx), over the headless @intentface/ui tabs.
   A tab's hover and selected faces are opaque: the close button's cover
   inherits them, and a wash painted twice would show as a band. */
.td-tabstrip {
  --td-tab-ground: var(--td-shell-ground, var(--td-bg, #fff));
  --td-tab-hover: color-mix(in srgb, var(--td-text, #18181b) 7%, var(--td-tab-ground));
  display: flex; flex-direction: column; min-width: 0; min-height: 0;
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); color: var(--td-text, #18181b);
}
.td-tabstrip-bar { display: flex; align-items: center; gap: ${space(1)}; flex-shrink: 0; min-width: 0; }
/* Room around the tabs, taken back by the margin, so the scroller does not
   clip the selected tab's edge or a focus ring. */
.td-tabstrip-scroll { min-width: 0; padding: 3px; margin: -3px; overflow-x: auto; scrollbar-width: none; }
.td-tabstrip-list { display: flex; align-items: center; gap: ${space(1)}; }
.td-tabstrip-tab {
  position: relative; display: flex; align-items: center; gap: ${space(1.5)}; flex-shrink: 0; height: 1.875rem; max-width: 14rem; padding: 0 ${space(2.5)}; overflow: hidden;
  border-radius: min(var(--td-corner, 0px), 0.5rem); font-weight: 500; color: var(--td-text-secondary, #3f3f46); white-space: nowrap;
  cursor: pointer; user-select: none; outline: none; transition: background-color ${FAST} ease-out, color ${FAST} ease-out;
}
/* A tab that closes keeps room for its button; the cover below only matters
   once the tab is squeezed. */
.td-tabstrip-tab:has(.td-tabstrip-action) { padding-right: calc(1.5rem + ${space(4)}); }
.td-tabstrip-tab:hover { background-color: var(--td-tab-hover); color: var(--td-text, #18181b); }
.td-tabstrip-tab:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
/* The open tab is lifted onto a card. */
.td-tabstrip-tab[data-selected], .td-tabstrip-tab[aria-current="page"] { background-color: var(--td-bg, #fff); color: var(--td-text, #18181b); box-shadow: 0 0 0 1px ${LINE_SOFT}, 0 1px 2px rgb(0 0 0 / 0.06); }
${DARK} .td-tabstrip-tab[data-selected], ${DARK} .td-tabstrip-tab[aria-current="page"] { background-color: color-mix(in srgb, var(--td-text, #fafafa) 11%, var(--td-tab-ground)); }
/* With peek, the tabs' selection is only what floats: it keeps its hover face. */
.td-tabstrip[data-peek] .td-tabstrip-tab[data-selected]:not([aria-current="page"]) { background-color: var(--td-tab-hover); box-shadow: none; }
.td-tabstrip-icon { display: inline-flex; flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); }
.td-tabstrip-label { min-width: 0; ${INK_CLIP} }
/* Over the label's end, fading in from the left, so the label runs under it. */
.td-tabstrip-action {
  position: absolute; top: 1px; right: 1px; bottom: 1px; display: flex; align-items: center; padding: 0 ${space(1)} 0 ${space(3)};
  border-radius: inherit; background: inherit; mask-image: linear-gradient(to right, transparent, var(--td-text, #18181b) 0.5rem);
  opacity: 0; transition: opacity ${QUICK} ease-out;
}
.td-tabstrip-tab:hover .td-tabstrip-action, .td-tabstrip-tab[data-selected] .td-tabstrip-action, .td-tabstrip-tab:focus-within .td-tabstrip-action { opacity: 1; }
.td-tabstrip-close { display: grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 9999px; color: var(--td-text-muted, #a1a1aa); cursor: pointer; outline: none; transition: background ${QUICK} ease-out, color ${QUICK} ease-out; }
.td-tabstrip-close:hover { background: ${WASH_STRONG}; color: var(--td-text, #18181b); }
.td-tabstrip-close:focus-visible { ${FOCUS} }
.td-tabstrip-viewport { flex: 1; min-height: 0; overflow: auto; }
.td-tabstrip-viewport[data-empty] { visibility: hidden; }
/* Between tabs the one surface moves; opening and closing it is .td-float's. */
.td-tabstrip-positioner { transition: top ${QUICK} ease-out, left ${QUICK} ease-out; }
.td-tabstrip-popup { width: 20rem; max-width: var(--anchor-available-width, 20rem); padding: ${space(3)}; overflow: hidden; }

/* ── Data grid ── a table to work in (src/components/app/data-grid.tsx),
   over TanStack Table. Column widths are the model's, written on the cols;
   the header stays while the rows scroll, so its ground is opaque. */
.td-grid {
  --td-grid-ground: var(--td-bg, #fff);
  min-width: 0; overflow: auto; font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); color: var(--td-text, #18181b);
  scrollbar-width: thin; scrollbar-color: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 45%, transparent) transparent;
}
.td-card .td-grid { --td-grid-ground: ${PANEL_BG}; }
.td-grid table { min-width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; }
.td-grid th, .td-grid td { padding: 0 ${space(3)}; overflow: hidden; text-align: left; text-overflow: ellipsis; vertical-align: middle; white-space: nowrap; border-bottom: 1px solid ${LINE_SOFT}; }
.td-grid th { position: sticky; top: 0; z-index: 1; height: 2.25rem; font-weight: 500; color: var(--td-text-secondary, #3f3f46); background: var(--td-grid-ground); border-bottom-color: ${LINE}; }
.td-grid td { height: 2.75rem; transition: background ${QUICK} ease-out; }
.td-grid tbody tr:last-child td { border-bottom: 0; }
.td-grid tbody tr:hover td { background: ${WASH_SOFT}; }
.td-grid tr[data-pressable] { cursor: pointer; outline: none; }
.td-grid tr[data-pressable]:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
.td-grid tr[data-selected] td { background: color-mix(in srgb, var(--td-accent, #2563eb) 7%, transparent); }
.td-grid tr[data-active] td { background: color-mix(in srgb, var(--td-accent, #2563eb) 11%, transparent); }
.td-grid tr[data-active] td:first-child { box-shadow: inset 2px 0 0 var(--td-accent, #2563eb); }
.td-grid [data-align="end"] { text-align: right; font-variant-numeric: tabular-nums; }
.td-grid .td-grid-select { padding-right: 0; text-overflow: clip; }
.td-grid-select .td-checkbox-label { display: flex; }
.td-grid-sort { display: inline-flex; align-items: center; gap: ${space(1)}; max-width: 100%; padding: 0; font: inherit; color: inherit; background: none; border: 0; cursor: pointer; outline: none; transition: color ${QUICK} ease-out; }
.td-grid-sort:hover { color: var(--td-text, #18181b); }
.td-grid-sort:focus-visible { ${FOCUS} }
.td-grid [data-align="end"] .td-grid-sort { flex-direction: row-reverse; }
.td-grid-head { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
/* The mark keeps its place when hidden, so sorting never shifts a header. */
.td-grid-sort-mark { display: inline-flex; flex-shrink: 0; opacity: 0; transition: opacity ${QUICK} ease-out; }
.td-grid-sort:is(:hover, :focus-visible) .td-grid-sort-mark { opacity: 0.45; }
.td-grid-sort-mark[data-sorted] { opacity: 1; }
.td-grid-resizer { position: absolute; top: 0; right: 0; bottom: 0; width: 0.5rem; cursor: col-resize; user-select: none; touch-action: none; }
.td-grid-resizer::after { content: ""; position: absolute; top: 25%; right: 0; bottom: 25%; width: 1px; background: ${LINE}; transition: background ${QUICK} ease-out; }
.td-grid-resizer { outline: none; }
.td-grid-resizer:hover::after, .td-grid-resizer:focus-visible::after, .td-grid-resizer[data-resizing]::after { top: 0; bottom: 0; width: 2px; background: var(--td-accent, #2563eb); }
.td-grid .td-grid-empty td { height: auto; padding: ${space(8)} ${space(3)}; text-align: center; white-space: normal; color: var(--td-text-muted, #a1a1aa); background: none; }

/* ── Filter bar ── a chip per condition (src/components/app/filter-bar.tsx):
   the field, the operator, the value and a cross, each its own press. */
.td-filter-bar { display: flex; flex-wrap: wrap; align-items: center; gap: ${space(1.5)}; min-width: 0; font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); }
.td-filter-bar-end { display: flex; align-items: center; gap: ${space(2)}; margin-left: auto; }
.td-filter-chip {
  display: inline-flex; align-items: stretch; max-width: 100%; height: calc(${CONTROL_H} - 0.25rem); overflow: hidden;
  color: var(--td-text, #18181b); background: var(--td-field, var(--td-bg, #fff)); border-radius: ${R_CONTROL}; box-shadow: inset 0 0 0 1px ${EDGE};
}
.td-filter-part { display: inline-flex; align-items: center; gap: ${space(1.5)}; padding: 0 ${space(2)}; font: inherit; line-height: 1; color: inherit; white-space: nowrap; background: none; border: 0; outline: none; }
.td-filter-part + .td-filter-part { box-shadow: inset 1px 0 0 ${LINE_SOFT}; }
button.td-filter-part { cursor: pointer; transition: background ${QUICK} ease-out, color ${QUICK} ease-out; }
button.td-filter-part:hover, button.td-filter-part[data-popup-open] { background: ${WASH}; }
/* Inset: the chip clips. */
button.td-filter-part:focus-visible { background: ${WASH_STRONG}; outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
.td-filter-field { color: var(--td-text-secondary, #3f3f46); }
.td-filter-field svg { color: var(--td-text-muted, #a1a1aa); }
.td-filter-operator { color: var(--td-text-muted, #a1a1aa); }
.td-filter-value { max-width: 14rem; overflow: hidden; font-weight: 500; }
.td-filter-value[data-unset] { font-weight: 400; color: var(--td-text-muted, #a1a1aa); }
.td-filter-remove { padding: 0 ${space(1.5)}; color: var(--td-text-muted, #a1a1aa); }
.td-filter-remove:hover { color: var(--td-text, #18181b); }
.td-filter-add, .td-filter-clear { color: var(--td-text-secondary, #3f3f46); }
.td-filter-text { min-width: 14rem; padding: ${space(2)}; }

/* ── Agenda ── a small calendar (src/components/app/agenda.tsx): the day, a
   strip of the week's days, and that day's events as rows in their kind's
   colour. A row's face is opaque, mixed with the ground it sits on, so the
   avatars on it can be cut clear of each other by a ring of the same face. */
.td-agenda {
  --td-agenda-ground: var(--td-bg, #fff);
  display: flex; flex-direction: column; gap: ${space(4)}; min-width: 0;
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); color: var(--td-text, #18181b);
}
.td-card .td-agenda { --td-agenda-ground: ${PANEL_BG}; }
.td-agenda-head { display: flex; align-items: flex-start; justify-content: space-between; gap: ${space(3)}; }
.td-agenda-title { margin: 0; font-family: var(--td-heading-font, sans-serif); font-size: var(--td-h3, 1.25rem); font-weight: var(--td-heading-weight, 600); line-height: 1.2; }
.td-agenda-sub { margin: ${space(1)} 0 0; line-height: 1.4; color: var(--td-text-secondary, #3f3f46); }
.td-agenda-nav { display: flex; flex-shrink: 0; gap: ${space(0.5)}; }
.td-agenda-nav .td-btn { width: 1.75rem; height: 1.75rem; color: var(--td-text-muted, #a1a1aa); }
.td-agenda-nav .td-btn:hover { color: var(--td-text, #18181b); }
/* The days are a toggle group (one pick, so its face slides and is lit with
   the theme's depth); only a day's shape is the agenda's: two lines, and as
   wide as its share of the strip. */
.td-agenda-week.td-toggle-group { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); border-radius: ${R_FLOAT}; }
.td-agenda-week .td-toggle-indicator { border-radius: max(calc(${R_FLOAT} - var(--td-tray-gap)), 0px); }
.td-agenda-week .td-toggle.td-agenda-day {
  flex-direction: column; gap: ${space(2)}; height: auto; padding: ${space(2.5)} 0;
  border-radius: max(calc(${R_FLOAT} - var(--td-tray-gap)), 0px);
}
.td-agenda-weekday { font-size: 0.6875rem; color: var(--td-text-muted, #a1a1aa); }
.td-agenda-daynum { font-size: var(--td-body, 1rem); font-weight: 500; font-variant-numeric: tabular-nums; }
.td-agenda-day[data-today] .td-agenda-daynum { color: var(--td-accent, #2563eb); }
.td-agenda-events { display: flex; flex-direction: column; gap: ${space(1.5)}; margin: 0; padding: 0; list-style: none; }
.td-agenda-event {
  --td-agenda-tone: var(--td-text-muted, #a1a1aa);
  --td-agenda-face: color-mix(in srgb, var(--td-text, #18181b) 5%, var(--td-agenda-ground));
  --td-agenda-bar: 0.4375rem;
  position: relative; display: flex; align-items: center; gap: ${space(3)}; box-sizing: border-box; width: 100%; min-height: 3rem;
  padding: ${space(2)} ${space(3)} ${space(2)} calc(${space(3)} + var(--td-agenda-bar));
  font: inherit; text-align: left; color: inherit; background: var(--td-agenda-face); border: 0; outline: none;
  border-radius: min(var(--td-corner, 0px), 0.625rem);
}
/* The bar is a mark set inside the row, clear of its edge, so it stays
   straight: drawn on the edge it would bend round the corner. */
.td-agenda-event::before { content: ""; position: absolute; top: 0.5rem; bottom: 0.5rem; left: 0.375rem; width: 3px; border-radius: 9999px; background: var(--td-agenda-tone); }
.td-agenda-event[data-tone="accent"] { --td-agenda-tone: var(--td-accent, #2563eb); }
.td-agenda-event[data-tone="secondary"] { --td-agenda-tone: var(--td-secondary, #71717a); }
.td-agenda-event[data-tone="success"] { --td-agenda-tone: var(--td-success, #22c55e); }
.td-agenda-event[data-tone="warning"] { --td-agenda-tone: var(--td-warning, #f59e0b); }
.td-agenda-event[data-tone="danger"] { --td-agenda-tone: var(--td-danger, #ef4444); }
.td-agenda-event:not([data-tone="neutral"]) { --td-agenda-face: color-mix(in srgb, var(--td-agenda-tone) 13%, var(--td-agenda-ground)); }
/* The edge of a pressed or open row is an outline: its shadow is the depth's. */
button.td-agenda-event { cursor: pointer; }
button.td-agenda-event:hover, button.td-agenda-event[data-popup-open], .td-agenda-event[data-active] { outline: 1px solid color-mix(in srgb, var(--td-agenda-tone) 45%, transparent); outline-offset: -1px; }
button.td-agenda-event:focus-visible { ${FOCUS} }
.td-agenda-event-text { display: flex; flex-direction: column; gap: ${space(0.5)}; flex: 1; min-width: 0; }
.td-agenda-event-title { overflow: hidden; font-weight: 500; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
.td-agenda-event-meta { overflow: hidden; font-size: 0.75rem; line-height: 1.3; color: var(--td-text-secondary, #3f3f46); text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
.td-agenda-event .td-avatar-group > .td-initials { background: color-mix(in srgb, var(--td-text, #18181b) 12%, var(--td-agenda-face)); box-shadow: 0 0 0 2px var(--td-agenda-face); }
.td-agenda-empty { margin: 0; padding: ${space(4)} 0; text-align: center; color: var(--td-text-muted, #a1a1aa); }
/* What opens beside a pressed event holds a card that is its whole content. */
.td-agenda-detail.td-popover-content { width: 20rem; max-width: var(--available-width, 20rem); padding: 0; overflow: hidden; }

/* ── Kanban ── columns of cards moved by the pointer (src/components/app/kanban.tsx).
   A column is a wash a step off its ground; a card is a raised face a step
   off its column, the surface in light and a lighter wash in dark, with an
   edge that holds at depth 0. Depth lights a card as it does any raised
   thing, by its top edge and a small drop; a card is too tall for the
   control's face, which reads as a gradient over that height. Corners are
   concentric, as the levels are: a column's is the corner of what holds the
   board less the board's padding, a card's the column's less the list's,
   and neither is under half the outer one. The card in the hand lifts as it
   leaves the board and lies back down as it settles. */
.td-kanban, .td-kanban-lifted {
  --td-kanban-ground: var(--td-bg, #fff);
  --td-kanban-card: var(--td-surface, #fff);
  --td-kanban-outer: var(--td-corner, 0px);
  --td-kanban-column-r: max(calc(var(--td-kanban-outer) - ${space(2.5)}), calc(var(--td-kanban-outer) * 0.5));
  --td-kanban-r: max(calc(var(--td-kanban-column-r) - ${space(1.5)}), calc(var(--td-kanban-outer) * 0.5));
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.875rem); line-height: 1.4; color: var(--td-text, #18181b);
}
.td-card .td-kanban { --td-kanban-ground: ${PANEL_BG}; }
.td-shell-page .td-kanban { --td-kanban-outer: ${R_FLOAT}; }
${DARK} :is(.td-kanban, .td-kanban-lifted) { --td-kanban-card: color-mix(in srgb, var(--td-text, #fafafa) 10%, var(--td-kanban-ground)); }
.td-kanban { display: flex; gap: ${space(2.5)}; min-height: 0; padding: ${space(2.5)}; overflow-x: auto; }
.td-kanban-column {
  display: flex; flex-direction: column; flex-shrink: 0; width: 16rem; min-height: 0;
  border-radius: var(--td-kanban-column-r); background: color-mix(in srgb, var(--td-text, #18181b) 4%, var(--td-kanban-ground));
  transition: background ${FAST} ease-out;
}
.td-kanban-column[data-target] { background: color-mix(in srgb, var(--td-text, #18181b) 7%, var(--td-kanban-ground)); }
.td-kanban-head { display: flex; flex-shrink: 0; align-items: center; gap: ${space(2)}; height: 2.5rem; padding: 0 ${space(1.5)} 0 ${space(3)}; }
.td-kanban-title { margin: 0; font: inherit; font-weight: 500; white-space: nowrap; }
.td-kanban-count { color: var(--td-text-muted, #a1a1aa); font-variant-numeric: tabular-nums; transition: color ${QUICK} ease-out; }
.td-kanban-count[data-over] { font-weight: 500; color: ${WARNING_INK}; }
.td-kanban-actions { display: flex; gap: ${space(0.5)}; margin-left: auto; }
.td-kanban-actions .td-btn { width: 1.5rem; height: 1.5rem; color: var(--td-text-muted, #a1a1aa); }
.td-kanban-actions .td-btn:hover { color: var(--td-text, #18181b); }
.td-kanban-list {
  position: relative; display: flex; flex: 1; flex-direction: column; gap: ${space(1.5)}; min-height: 0;
  padding: 0 ${space(1.5)} ${space(1.5)}; overflow-y: auto; scrollbar-width: thin;
}
.td-kanban-card {
  display: flex; flex-direction: column; flex-shrink: 0; gap: ${space(2)}; padding: ${space(3)};
  border-radius: var(--td-kanban-r); background-color: var(--td-kanban-card);
  cursor: grab; touch-action: pan-y; user-select: none; outline: none;
  transition: background-color ${QUICK} ease-out, box-shadow ${QUICK} ease-out, scale ${QUICK} ease-out;
}
${lit(['.td-kanban-card'], `0 0 0 1px ${LINE_SOFT}, ${raised(false).light}`, `0 0 0 1px ${LINE_SOFT}, ${raised(false).dark}`)}
.td-kanban-list > .td-kanban-card:hover { background-color: color-mix(in srgb, var(--td-text, #18181b) 3%, var(--td-kanban-card)); }
.td-kanban-list > .td-kanban-card:active { scale: 0.985; }
.td-kanban-card:focus-visible { ${FOCUS} }
.td-kanban-card[aria-current] { outline: 1.5px solid var(--td-text, #18181b); outline-offset: -1.5px; }
.td-kanban-card[data-landing] { visibility: hidden; }
.td-kanban-gap { flex-shrink: 0; border-radius: var(--td-kanban-r); background: ${WASH_STRONG}; }
.td-kanban-empty { margin: 0; padding: ${space(2)} ${space(1.5)}; color: var(--td-text-muted, #a1a1aa); }
.td-kanban-lifted { position: fixed; top: 0; left: 0; z-index: 200; pointer-events: none; }
@keyframes td-kanban-lift { from { scale: 1; rotate: 0deg; } }
.td-kanban-lifted > .td-kanban-card {
  scale: 1.02; rotate: 0.6deg; cursor: grabbing;
  box-shadow: 0 0 0 1px ${LINE_SOFT}, 0 4px 20px ${black(0.16, '1')};
  animation: td-kanban-lift 180ms ${SMOOTH};
  transition: scale 260ms ${SMOOTH}, rotate 260ms ${SMOOTH}, box-shadow 260ms ${SMOOTH};
}
${DARK} .td-kanban-lifted > .td-kanban-card { box-shadow: 0 0 0 1px ${LINE_SOFT}, 0 6px 24px ${black(0.45, '1')}; }
.td-kanban-lifted[data-settling] > .td-kanban-card { scale: 1; rotate: 0deg; box-shadow: 0 0 0 1px ${LINE_SOFT}; }
@media (prefers-reduced-motion: reduce) {
  .td-kanban-column, .td-kanban-card, .td-kanban-lifted > .td-kanban-card { transition: none; animation: none; }
}

/* A card that is the whole content of a floating surface is that surface,
   not a card in it. */
.td-float > .td-card { background: transparent; border: 0; border-radius: 0; box-shadow: none; }

/* Reduced motion keeps the fade, which says the surface came and went, and
   drops the movement. */
@media (prefers-reduced-motion: reduce) {
  .td-float[data-starting-style], .td-float[data-ending-style] { scale: none; translate: none; }
  .td-shell-gutter, .td-shell-sidebar, .td-nav-group > .td-nav-list, .td-nav-caret, .td-tabstrip-positioner { transition: none; }
}

/* ── Accordion ── */
.td-accordion { display: flex; flex-direction: column; }
.td-accordion-item { border-bottom: 1px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 20%, transparent); }
.td-accordion-trigger {
  display: flex; align-items: center; justify-content: space-between; width: 100%;
  padding: ${space(2.5)} 0; font-family: var(--td-body-font, sans-serif);
  font-size: var(--td-body, 1rem); font-weight: 500; color: var(--td-text, #18181b);
  background: transparent; border: none; cursor: pointer; text-align: left;
}
.td-accordion-chevron { transition: transform 0.2s; flex-shrink: 0; color: var(--td-text-muted, #a1a1aa); }
.td-accordion-chevron-open { transform: rotate(180deg); }
.td-accordion-content { padding: 0 0 ${space(2.5)}; font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); color: var(--td-text-secondary, #3f3f46); }

/* ── ScrollArea ── */
.td-scroll-area { overflow: auto; -webkit-overflow-scrolling: touch; }

/* ── Breadcrumb ── */
.td-breadcrumb-list { display: flex; align-items: center; gap: ${space(1)}; list-style: none; margin: 0; padding: 0; font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); }
.td-breadcrumb-item { color: var(--td-text-muted, #a1a1aa); }
.td-breadcrumb-item-active { color: var(--td-text, #18181b); font-weight: 500; }
.td-breadcrumb-sep { color: var(--td-text-muted, #a1a1aa); user-select: none; }

/* ── Pagination ── */
.td-pagination { display: flex; align-items: center; gap: ${space(1)}; font-family: var(--td-body-font, sans-serif); }
.td-pagination-btn {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: calc(${CONTROL_H} - 0.25rem); height: calc(${CONTROL_H} - 0.25rem); padding: 0 ${space(1.5)};
  font-family: inherit; font-size: var(--td-small, 0.8rem); font-variant-numeric: tabular-nums; color: var(--td-text-secondary, #3f3f46);
  background: transparent; border: none; border-radius: ${R_CONTROL}; cursor: pointer; outline: none;
  transition: background ${QUICK} ease-out, color ${QUICK} ease-out, scale ${QUICK} ease-out;
}
.td-pagination-btn:hover { background: ${WASH}; color: var(--td-text, #18181b); }
.td-pagination-btn:focus-visible { ${FOCUS} }
.td-pagination-btn:active { scale: 0.96; }
.td-pagination-btn:disabled { opacity: 0.4; pointer-events: none; }
/* The page you are on is marked, not shouted: the accent is for what to press. */
.td-pagination-btn-active, .td-pagination-btn-active:hover { background: ${WASH_STRONG}; color: var(--td-text, #18181b); font-weight: 500; }
.td-pagination-ellipsis { padding: 0 ${space(1)}; color: var(--td-text-muted, #a1a1aa); font-size: var(--td-small, 0.8rem); }

/* ── ButtonGroup ── */
.td-btn-group { display: inline-flex; }
.td-btn-group .td-btn { border-radius: 0; }
.td-btn-group .td-btn:first-child { border-radius: ${R_CONTROL} 0 0 ${R_CONTROL}; }
.td-btn-group .td-btn:last-child { border-radius: 0 ${R_CONTROL} ${R_CONTROL} 0; }
.td-btn-group .td-btn + .td-btn { border-left: none; }

/* ── Field ── */
.td-field { display: flex; flex-direction: column; gap: ${space(1.5)}; font-family: var(--td-body-font, sans-serif); }
.td-field-label { font-size: var(--td-small, 0.8rem); line-height: 1.3; color: var(--td-text-secondary, #3f3f46); }
.td-field-note { margin: 0; font-size: var(--td-small, 0.8rem); line-height: 1.4; color: var(--td-text-muted, #a1a1aa); }
.td-field-note[data-error] { color: var(--td-danger, #ef4444); }

/* ── Tooltip (CSS-only) ── */
.td-tooltip-wrapper { position: relative; display: inline-flex; }
.td-tooltip-wrapper::after {
  content: attr(data-tooltip); position: absolute; left: 50%; transform: translateX(-50%);
  padding: ${space(1)} ${space(2)}; font-family: var(--td-body-font, sans-serif); font-size: 0.7rem;
  line-height: 1.3; white-space: nowrap; color: var(--td-bg, #fff); background: var(--td-text, #18181b);
  border-radius: var(--td-corner, 0); pointer-events: none; opacity: 0; transition: opacity 0.15s; z-index: 50;
}
.td-tooltip-wrapper[data-tooltip-side="top"]::after, .td-tooltip-wrapper:not([data-tooltip-side])::after { bottom: calc(100% + 4px); }
.td-tooltip-wrapper[data-tooltip-side="bottom"]::after { top: calc(100% + 4px); }
.td-tooltip-wrapper[data-tooltip-align="end"]::after { left: auto; right: 0; transform: none; }
.td-tooltip-wrapper:hover::after, .td-tooltip-wrapper:has(:focus-visible)::after { opacity: 1; }

/* ── HoverCard ── */
.td-hover-card-root { position: relative; display: inline-flex; }
.td-hover-card-content {
  position: absolute; top: calc(100% + 4px); left: 0; z-index: 50;
  padding: ${space(3)}; background: var(--td-bg, #ffffff);
  border: 1px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 25%, transparent);
  border-radius: var(--td-corner, 0); box-shadow: 0 4px 12px rgba(0,0,0,0.08); min-width: 200px;
}

/* ── Dialog ── centred by its margins, never by a translate of half its own
   size: that lands it on a fraction of a pixel wherever its height is one,
   and the letters in its buttons then round a different way from the
   buttons' edges and sit low in them. */
.td-dialog-overlay {
  position: fixed; inset: 0; z-index: 100;
  background: rgba(0,0,0,0.4); backdrop-filter: blur(2px);
  transition: opacity ${QUICK} ease-out;
}
.td-dialog-overlay[data-starting-style], .td-dialog-overlay[data-ending-style] { opacity: 0; }
.td-dialog-content {
  position: fixed; inset: 0; z-index: 101; box-sizing: border-box;
  width: calc(100% - 2rem); max-width: 28rem; height: fit-content; max-height: 85vh; margin: auto; overflow-y: auto; outline: none;
  font-family: var(--td-body-font, sans-serif);
  transition: opacity ${QUICK} ease-out, scale ${QUICK} ease-out;
  background: var(--td-bg, #ffffff); color: var(--td-text, #18181b);
  border: 1px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 20%, transparent);
  border-radius: var(--td-corner, 0.5rem); box-shadow: 0 16px 48px rgba(0,0,0,0.15);
  padding: ${space(5)}; display: flex; flex-direction: column; gap: ${space(4)};
}
.td-dialog-content[data-starting-style], .td-dialog-content[data-ending-style] { opacity: 0; scale: 0.96; }
.td-dialog-header { display: flex; flex-direction: column; gap: ${space(1)}; }
.td-dialog-title {
  font-family: var(--td-heading-font, sans-serif); font-weight: var(--td-heading-weight, 600);
  font-size: var(--td-body, 1rem); line-height: round(1.35em, 1px); color: var(--td-text, #18181b); margin: 0;
}
.td-dialog-description {
  font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); line-height: round(1.5em, 1px);
  color: var(--td-text-secondary, #3f3f46); margin: 0;
}
.td-dialog-footer { display: flex; gap: ${space(2)}; justify-content: flex-end; }
.td-dialog-close-btn {
  position: absolute; top: 0.75rem; right: 0.75rem; background: none; border: none; cursor: pointer;
  color: var(--td-text-muted, #a1a1aa); padding: ${space(1)}; border-radius: var(--td-corner, 0.25rem);
  display: flex; align-items: center; justify-content: center;
}
.td-dialog-close-btn { min-width: 1.5rem; min-height: 1.5rem; outline: none; }
.td-dialog-close-btn:focus-visible { ${FOCUS} }
.td-dialog-close-btn:hover { color: var(--td-text, #18181b); background: color-mix(in srgb, var(--td-text-muted, #a1a1aa) 10%, transparent); }
@keyframes td-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes td-scale-in { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }

/* ── Carousel ── */
.td-carousel { display: flex; flex-direction: column; gap: ${space(2)}; }
.td-carousel-viewport { overflow: hidden; border-radius: var(--td-corner, 0); }
.td-carousel-item { width: 100%; }
.td-carousel-controls { display: flex; align-items: center; justify-content: center; gap: ${space(2)}; }
.td-carousel-btn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 1.75rem; height: 1.75rem;
  border: 1px solid color-mix(in srgb, var(--td-text-muted, #a1a1aa) 25%, transparent);
  border-radius: 9999px; background: var(--td-bg, #ffffff); color: var(--td-text, #18181b); cursor: pointer;
}
.td-carousel-btn:hover { background: var(--td-surface, #f4f4f5); }
.td-carousel-indicator { font-family: var(--td-body-font, sans-serif); font-size: var(--td-small, 0.8rem); color: var(--td-text-muted, #a1a1aa); }

/* ── Item ── */
.td-item { display: flex; align-items: center; gap: ${space(3)}; padding: ${space(2)} 0; }
.td-item-media { flex-shrink: 0; }
.td-item-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: ${space(0.5)}; }
.td-item-actions { flex-shrink: 0; display: flex; align-items: center; gap: ${space(1)}; }

/* ── Media ── */
.td-media-full-img {
  width: 100%;
  height: auto;
  display: block;
}

.td-media-full-caption {
  font-size: var(--td-small, 0.8rem);
  color: var(--td-text-muted, #a1a1aa);
  margin: ${space(2)} 0 0;
  text-align: center;
}

/* ── Focus ── every control that takes the keyboard shows where it is. These
   had the browser's ring, or none. */
.td-accordion-trigger, .td-carousel-btn, .td-collapsible-trigger, .td-data-table-sort,
.td-data-table-group button, .td-post-more { outline: none; }
.td-accordion-trigger:focus-visible, .td-carousel-btn:focus-visible, .td-collapsible-trigger:focus-visible,
.td-data-table-sort:focus-visible, .td-post-more:focus-visible { ${FOCUS} }
.td-data-table-sort, .td-post-more { border-radius: ${R_MARK}; }
.td-data-table-group button:focus-visible, .td-disclosure > .td-collapsible-trigger:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
/* A box that scrolls is a stop while it has something to scroll
   (view/scroll-region.ts), and a tab's panel is one always. Inset: these clip. */
.td-table-inner:focus-visible, .td-data-table-scroll:focus-visible, .td-heatmap-scroll:focus-visible,
.td-compare:focus-visible, .td-funnel:focus-visible, .td-grid:focus-visible, .td-chat-prose pre:focus-visible,
.td-tabs-content:focus-visible { outline: 2px solid ${FOCUS_INK}; outline-offset: -2px; }
.td-tabs-content { border-radius: ${R_MARK}; }
.td-tabs-content:focus-visible { outline-offset: 2px; }

@media (prefers-reduced-motion: reduce) {
  .td-skeleton { animation: none; }
  .td-accordion-chevron, .td-chat-steps-trigger svg, .td-chat-context, .td-chat-composer { transition: none; }
  .td-dialog-content[data-starting-style], .td-dialog-content[data-ending-style] { scale: none; }
  [data-status="active"] .td-chat-step-icon > * { animation: none; }
}

/* ── Forced colours ── a system high-contrast mode drops backgrounds and
   shadows, and most of what a control says here it says with one: which
   choice is picked, where a bar has got to, where a panel ends. Each gets a
   line or a system colour instead, so the state is still there to read. */
@media (forced-colors: active) {
  .td-card, .td-metric, .td-preview, .td-object, .td-callout, .td-code, .td-chip, .td-badge,
  .td-toggle-group, .td-progress, .td-slider-bar, .td-float, .td-dialog-content,
  .td-chat-composer { border: 1px solid CanvasText; }
  .td-checkbox, .td-radio, .td-switch { border: 1px solid ButtonText; }
  .td-checkbox-checked, .td-switch-checked { background: Highlight; color: HighlightText; forced-color-adjust: none; border-color: Highlight; }
  .td-radio-indicator, .td-switch-thumb { background: ButtonText; forced-color-adjust: none; }
  .td-switch-checked .td-switch-thumb { background: HighlightText; }
  .td-progress-fill, .td-slider-fill { background: Highlight; forced-color-adjust: none; }
  .td-slider-thumb { background: CanvasText; forced-color-adjust: none; }
  .td-toggle-pressed, .td-tabs-trigger-active, .td-pagination-btn-active,
  .td-nav-row[aria-current], .td-tabstrip-tab[aria-current], .td-agenda-event[aria-current],
  .td-menu-item[data-highlighted], .td-chat-command-item[data-highlighted], .td-chat-ask-option[data-highlighted] {
    outline: 2px solid Highlight; outline-offset: -2px;
  }
  .td-grid tr[aria-current] td, .td-grid tr[data-selected] td { border-block: 1px solid Highlight; }
  .td-tabs-indicator, .td-toggle-indicator { display: none; }
  /* Marks whose colour is the data keep it. */
  .td-chip-dot, .td-timeline-dot, .td-spark, .td-heatmap td, .td-funnel [data-bar] i, .td-box-track,
  .td-rating-star, .td-chart, .td-initials, .td-avatar { forced-color-adjust: none; }
}
`
}
