export type ThemeKind = 'single-pager'

// ── Theme 2.0 enums (const-object convention; Zod schemas live in
//    shared/lib/theme-2-schema.ts as TrustEnum / ThemeStatusEnum) ──

/**
 * Trust marker on visual rules: `core` is a locked, non-negotiable constraint;
 * `flex` is interpretable guidance. Maps onto a binary trust model and
 * tells a generating agent where it has latitude.
 */
export const Trust = {
  Core: 'core',
  Flex: 'flex',
} as const
export type Trust = (typeof Trust)[keyof typeof Trust]

export const ThemeStatus = {
  Draft: 'draft',
  Published: 'published',
} as const
export type ThemeStatus = (typeof ThemeStatus)[keyof typeof ThemeStatus]

/** A core/flex rule carrying authored do/don't text. */
export interface Rule {
  text: string
  trust: Trust
}

/**
 * A dark-mode color value: an explicit color, or the literal `"derive"` to
 * compute it from the light value (derivation wired in M2). Collapses to
 * `string` at the type level; the literal is meaningful at runtime.
 */
export const DERIVE = 'derive'
export type ThemeColorDark = string

export const SpacingDensity = {
  Compact: 'compact',
  Normal: 'normal',
  Spacious: 'spacious',
} as const
export type SpacingDensity =
  (typeof SpacingDensity)[keyof typeof SpacingDensity]

export const ShadowLevel = {
  None: 'none',
  Sm: 'sm',
  Md: 'md',
  Lg: 'lg',
} as const
export type ShadowLevel = (typeof ShadowLevel)[keyof typeof ShadowLevel]

export type CardStyle = 'flat' | 'outlined' | 'elevated' | 'filled'

export type SectionLayoutType =
  | 'cover'
  | 'content'
  | 'center'
  | 'media-left'
  | 'media-right'

export interface ThemeColors {
  primary: string
  secondary: string
  accent: string
  background: string
  surface: string
  textPrimary: string
  textSecondary: string
  textMuted: string
  /** Display-scale text (Cover, Center). Falls back to textPrimary if unset at render time. */
  textEmphasis?: string
  /** Boundary treatment between media and content in Media Left/Right. */
  mediaEdge?: string
  /** Status color for destructive/error states (Button/Badge/Alert destructive). */
  danger?: string
  /** Status color for positive/success states. */
  success?: string
  /** Status color for something to watch: not yet a problem. */
  warning?: string
  // ── Theme 2.0 (additive) ──
  /** Free-named extended colors (canvas, hairline, surface-2…); emitted as `--td-<name>` in M2. */
  extended?: Record<string, string>
  /** Authoring guidance prose for the color section. */
  guidance?: string
  /** Core/flex rules governing color usage. */
  rules?: Rule[]
}

/** Default status colors when a theme doesn't define its own. */
export const DEFAULT_DANGER = '#EF4444'
export const DEFAULT_SUCCESS = '#22C55E'
export const DEFAULT_WARNING = '#F59E0B'

/** Per-role typographic override that breaks the modular scale when needed. */
export interface TypeTokenOverride {
  fontSize?: string
  fontWeight?: number
  lineHeight?: number
  letterSpacing?: string
  fontFamily?: string
}

export interface ThemeTypography {
  headingFont: string
  bodyFont: string
  secondaryFont?: string
  scale: number
  baseSizeRem: number
  headingWeight: number
  bodyWeight: number
  // ── Theme 2.0 (additive) ──
  lineHeight?: { heading: number; body: number }
  letterSpacing?: { heading: string; body: string }
  /** Per-role overrides that leave the modular scale. */
  overrides?: Record<string, TypeTokenOverride>
  guidance?: string
  rules?: Rule[]
}

export interface ThemeSpacing {
  /** Control height; also the negative space, unless `space` is set. */
  density: SpacingDensity
  /**
   * Negative space: a multiple (about 0.75 to 1.5) of the unit every
   * widget's padding, gap and margin is drawn in. Left out, it follows the
   * density.
   */
  space?: number
  sectionGapRem: number
  contentPaddingRem: number
  // ── Theme 2.0 (additive) ──
  guidance?: string
  rules?: Rule[]
}

export interface ThemeShape {
  cornerRadius: number
  shadowLevel: ShadowLevel
  /**
   * 0 (flat) to 1 (fully lit): how much edge and lighting the view widgets
   * draw. Left out, a theme is flat, as every theme was before this existed.
   */
  depth?: number
  /**
   * 0 (still) to 2 (lively), 1 when left out: how much content moves as it
   * arrives. One number sets every appear token: how long, how far it
   * rises, how much it blurs, how far apart its pieces start.
   */
  motion?: number
  // ── Theme 2.0 (additive) ──
  guidance?: string
  rules?: Rule[]
}

export interface ThemeCards {
  style: CardStyle
  borderWidth: number
  opacity: number
}

export interface ThemeImages {
  cornerRadius: number
  border: boolean
  shadow: boolean
}

export interface SectionTemplate {
  id: string
  layoutType: SectionLayoutType
  label: string
  description: string
}

export type BackgroundDecorationStyle = 'none' | 'glow'

export interface ThemeLogos {
  light?: string
  dark?: string
  icon?: string
  clearspace?: string
  minSize?: string
}

// ── Theme 2.0 assets (additive; extends the 1.0 `logos`) ──

export interface ThemeImagery {
  style?: string
  antiStock?: string
  rules?: Rule[]
}

export interface ThemeIconography {
  stroke?: string
  corner?: string
  rules?: Rule[]
}

export interface ThemeAssets {
  logos?: ThemeLogos
  imagery?: ThemeImagery
  iconography?: ThemeIconography
  guidance?: string
  rules?: Rule[]
}

// ── Theme 2.0 component token map + hook layer (css-in-js). Stored now;
//    not rendered until M4. ──

export type CssValue = string | number

/** Flat css-in-js property map for one component/variant/state key. */
export type ComponentTokens = Record<string, CssValue>

/** `button-primary`, `card`, `button-primary-hover`, … → property map. */
export type ComponentTokenMap = Record<string, ComponentTokens>

/**
 * One hook definition: a flat css-in-js property map, plus optional `&`-nested
 * blocks for pseudo-elements/states (`&::before`, `&:hover`).
 */
export type HookDefinition = Record<string, CssValue | Record<string, CssValue>>

/** Stamped structural handle name (`header`, `quote`, `cover`…) → hook def. */
export type HookMap = Record<string, HookDefinition>

export interface ThemeBackgroundDecoration {
  style: BackgroundDecorationStyle
  color?: string
  opacity?: number
}

export interface ThemePresentation {
  /** Animate sections in as they scroll into view in fullscreen presentation. Default: true. */
  scrollReveal?: boolean
}

export interface ThemeDefinition {
  id: string
  name: string
  description: string
  kind: ThemeKind
  // ── Theme 2.0 meta (additive) ──
  version?: '2.0'
  slug?: string
  status?: ThemeStatus
  /** Tracked now for export fidelity; unused until M6. */
  designmdSpec?: string
  // ── Theme 2.0 prose sections (markdown strings) ──
  /** The brand: story, positioning, values, personas. */
  strategy?: string
  /** Verbal identity: tone, this-not-that, copy do/don'ts. */
  voice?: string
  /** Visual atmosphere: the "why it looks like this". */
  overview?: string
  colors: ThemeColors
  /**
   * Sparse overrides for dark mode, keyed by color role or extended-color name.
   * A value is an explicit color, or the literal `"derive"` to compute it from
   * the light value. Any field not set falls back to a derivation from `colors`.
   */
  colorsDark?: Record<string, ThemeColorDark>
  typography: ThemeTypography
  spacing: ThemeSpacing
  shape: ThemeShape
  cards: ThemeCards
  images: ThemeImages
  logos?: ThemeLogos
  // ── Theme 2.0 (additive) ──
  assets?: ThemeAssets
  /** Per-component token map. Stored now; rendered in M4. */
  components?: ComponentTokenMap
  /** Hook layer: css-in-js over stamped handles. Stored now; rendered in M4. */
  hooks?: HookMap
  /** Global do/don't rules not owned by a single section. */
  guardrails?: { rules: Rule[] }
  /** Per-layout background decoration (glow). Falls back to none when unset. */
  layoutBackgrounds?: Partial<
    Record<SectionLayoutType, ThemeBackgroundDecoration>
  >
  sectionTemplates: SectionTemplate[]
  /** Per-layout settings, keyed by layoutType. Merged over each layout's `settings.defaults`. */
  templateSettings?: Partial<Record<SectionLayoutType, Record<string, unknown>>>
  /** Presentation-mode behavior (fullscreen view). */
  presentation?: ThemePresentation
}
