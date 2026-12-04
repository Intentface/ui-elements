/**
 * Theme 2.0 — shared Zod schema + validators.
 *
 * Lives in `shared/` so the server (write gate in `server/routes/themes.ts`)
 * and the client (theme editor, review-before-apply) validate identically.
 *
 * Two layers:
 * 1. `Theme2Schema` — structural validation of the stored 1.0+2.0 record shape.
 *    Tolerant of the 1.0 visual fields (`cards`, `images`, `sectionTemplates`…)
 *    so no existing theme breaks; default `z.object` strips unknown keys without
 *    erroring.
 * 2. `validateTheme()` — the spec §5 semantic checks, returning a structured
 *    `{ errors, warnings }`. Errors block a write; warnings pass.
 *
 * The `--td-*` token vocabulary for `broken-ref` is read from the single
 * `TD_TOKENS` source so it can never drift.
 */
import { z } from 'zod'
import {
  Trust,
  ThemeStatus,
  SpacingDensity,
  ShadowLevel,
} from '../../src/types/theme'
import { parseHex, relativeLuminance } from './color'
import { TD_TOKEN_NAMES } from './view-theme'
import { HOOK_HANDLES } from './hook-registry'
import { COMPONENT_VOCABULARY } from './component-vocabulary'

// ── Enums (Zod halves of the const-objects in src/types/theme.ts) ──
export const TrustEnum = z.enum(Trust)
export const ThemeStatusEnum = z.enum(ThemeStatus)

// ── Structural schema ──────────────────────────────────────────────

const RuleSchema = z.object({
  text: z.string(),
  trust: TrustEnum,
})

const CssValueSchema = z.union([z.string(), z.number()])

const ColorsSchema = z.object({
  primary: z.string(),
  secondary: z.string(),
  accent: z.string(),
  background: z.string(),
  surface: z.string(),
  textPrimary: z.string(),
  textSecondary: z.string(),
  textMuted: z.string(),
  textEmphasis: z.string().optional(),
  mediaEdge: z.string().optional(),
  danger: z.string().optional(),
  success: z.string().optional(),
  warning: z.string().optional(),
  extended: z.record(z.string(), z.string()).optional(),
  guidance: z.string().optional(),
  rules: z.array(RuleSchema).optional(),
})

const TypographySchema = z.object({
  headingFont: z.string(),
  bodyFont: z.string(),
  secondaryFont: z.string().optional(),
  scale: z.number(),
  baseSizeRem: z.number(),
  headingWeight: z.number(),
  bodyWeight: z.number(),
  lineHeight: z.object({ heading: z.number(), body: z.number() }).optional(),
  letterSpacing: z
    .object({ heading: z.string(), body: z.string() })
    .optional(),
  overrides: z
    .record(
      z.string(),
      z.object({
        fontSize: z.string().optional(),
        fontWeight: z.number().optional(),
        lineHeight: z.number().optional(),
        letterSpacing: z.string().optional(),
        fontFamily: z.string().optional(),
      }),
    )
    .optional(),
  guidance: z.string().optional(),
  rules: z.array(RuleSchema).optional(),
})

const SpacingSchema = z.object({
  // Driven by the SpacingDensity const-object so the schema can't drift from the type.
  density: z.enum(SpacingDensity),
  space: z.number().min(0.5).max(2).optional(),
  sectionGapRem: z.number(),
  contentPaddingRem: z.number(),
  guidance: z.string().optional(),
  rules: z.array(RuleSchema).optional(),
})

const ShapeSchema = z.object({
  cornerRadius: z.number(),
  shadowLevel: z.enum(ShadowLevel),
  depth: z.number().min(0).max(1).optional(),
  motion: z.number().min(0).max(2).optional(),
  guidance: z.string().optional(),
  rules: z.array(RuleSchema).optional(),
})

const ComponentTokensSchema = z.record(z.string(), CssValueSchema)
const ComponentTokenMapSchema = z.record(z.string(), ComponentTokensSchema)

const HookDefinitionSchema = z.record(
  z.string(),
  z.union([CssValueSchema, z.record(z.string(), CssValueSchema)]),
)
const HookMapSchema = z.record(z.string(), HookDefinitionSchema)

const AssetsSchema = z.object({
  logos: z.unknown().optional(),
  imagery: z
    .object({
      style: z.string().optional(),
      antiStock: z.string().optional(),
      rules: z.array(RuleSchema).optional(),
    })
    .optional(),
  iconography: z
    .object({
      stroke: z.string().optional(),
      corner: z.string().optional(),
      rules: z.array(RuleSchema).optional(),
    })
    .optional(),
  guidance: z.string().optional(),
  rules: z.array(RuleSchema).optional(),
})

/**
 * The validated theme record. `id` is optional because POST assigns it; the 1.0
 * visual fields are accepted but not semantically validated here.
 */
export const Theme2Schema = z.object({
  id: z.string().optional(),
  name: z.string(),
  description: z.string().optional(),
  kind: z.string().optional(),
  version: z.literal('2.0').optional(),
  slug: z.string().optional(),
  status: ThemeStatusEnum.optional(),
  designmdSpec: z.string().optional(),
  strategy: z.string().optional(),
  voice: z.string().optional(),
  overview: z.string().optional(),
  colors: ColorsSchema,
  colorsDark: z.record(z.string(), z.string()).optional(),
  typography: TypographySchema,
  spacing: SpacingSchema,
  shape: ShapeSchema,
  assets: AssetsSchema.optional(),
  components: ComponentTokenMapSchema.optional(),
  hooks: HookMapSchema.optional(),
  guardrails: z.object({ rules: z.array(RuleSchema) }).optional(),
})

export type Theme2 = z.infer<typeof Theme2Schema>

// ── Validation result ──────────────────────────────────────────────

export interface ValidationIssue {
  code: string
  message: string
  path?: string
}

export interface ValidationResult {
  errors: ValidationIssue[]
  warnings: ValidationIssue[]
}

// ── no-color-literal helpers (resolution #3) ───────────────────────

/** Values allowed for a color-valued property besides a `var(--td-*)` ref. */
const COLOR_LITERAL_ALLOWLIST = new Set([
  'transparent',
  'currentcolor',
  'inherit',
  'initial',
  'unset',
  'none',
])

/**
 * CSS named colors that must be rejected as raw literals (they escape the token
 * system and break dark mode). Excludes the allowlist keywords above.
 */
const NAMED_COLORS = new Set([
  'aliceblue', 'antiquewhite', 'aqua', 'aquamarine', 'azure', 'beige',
  'bisque', 'black', 'blanchedalmond', 'blue', 'blueviolet', 'brown',
  'burlywood', 'cadetblue', 'chartreuse', 'chocolate', 'coral',
  'cornflowerblue', 'cornsilk', 'crimson', 'cyan', 'darkblue', 'darkcyan',
  'darkgoldenrod', 'darkgray', 'darkgreen', 'darkgrey', 'darkkhaki',
  'darkmagenta', 'darkolivegreen', 'darkorange', 'darkorchid', 'darkred',
  'darksalmon', 'darkseagreen', 'darkslateblue', 'darkslategray',
  'darkslategrey', 'darkturquoise', 'darkviolet', 'deeppink', 'deepskyblue',
  'dimgray', 'dimgrey', 'dodgerblue', 'firebrick', 'floralwhite',
  'forestgreen', 'fuchsia', 'gainsboro', 'ghostwhite', 'gold', 'goldenrod',
  'gray', 'green', 'greenyellow', 'grey', 'honeydew', 'hotpink', 'indianred',
  'indigo', 'ivory', 'khaki', 'lavender', 'lavenderblush', 'lawngreen',
  'lemonchiffon', 'lightblue', 'lightcoral', 'lightcyan',
  'lightgoldenrodyellow', 'lightgray', 'lightgreen', 'lightgrey', 'lightpink',
  'lightsalmon', 'lightseagreen', 'lightskyblue', 'lightslategray',
  'lightslategrey', 'lightsteelblue', 'lightyellow', 'lime', 'limegreen',
  'linen', 'magenta', 'maroon', 'mediumaquamarine', 'mediumblue',
  'mediumorchid', 'mediumpurple', 'mediumseagreen', 'mediumslateblue',
  'mediumspringgreen', 'mediumturquoise', 'mediumvioletred', 'midnightblue',
  'mintcream', 'mistyrose', 'moccasin', 'navajowhite', 'navy', 'oldlace',
  'olive', 'olivedrab', 'orange', 'orangered', 'orchid', 'palegoldenrod',
  'palegreen', 'paleturquoise', 'palevioletred', 'papayawhip', 'peachpuff',
  'peru', 'pink', 'plum', 'powderblue', 'purple', 'rebeccapurple', 'red',
  'rosybrown', 'royalblue', 'saddlebrown', 'salmon', 'sandybrown', 'seagreen',
  'seashell', 'sienna', 'silver', 'skyblue', 'slateblue', 'slategray',
  'slategrey', 'snow', 'springgreen', 'steelblue', 'tan', 'teal', 'thistle',
  'tomato', 'turquoise', 'violet', 'wheat', 'white', 'whitesmoke', 'yellow',
  'yellowgreen',
])

const VAR_REF = /var\(\s*--[\w-]+\s*(?:,[^)]*)?\)/g
const HEX_LITERAL = /#[0-9a-fA-F]{3,8}\b/g
const COLOR_FN = /\b(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\s*\(/g
const WORD = /[a-zA-Z][a-zA-Z-]*/g

/**
 * Color-valued shorthand/paint properties that don't end in `color` but can
 * still carry a named-color literal (e.g. `border: 1px solid red`). The
 * `*color` suffix (background-color, borderColor, caretColor, …) is matched
 * separately, so this set only needs the non-`color`-suffixed ones. Normalized
 * form: lowercased, hyphens stripped (so `box-shadow` and `boxShadow` both map
 * to `boxshadow`).
 */
const COLOR_VALUED_PROPS = new Set([
  'background',
  'border',
  'bordertop',
  'borderright',
  'borderbottom',
  'borderleft',
  'outline',
  'boxshadow',
  'textshadow',
  'columnrule',
  'textdecoration',
  'fill',
  'stroke',
])

/**
 * Whether a property's value is color-valued — the only place a bare named-color
 * word (`red`, `lime`) is unambiguously a literal. On a non-color property such
 * as `font-family`, a brand font named `"Lime Grotesk"` / `"Tomato Sans"` is
 * legitimate and must not be flagged. `prop` may arrive as a nested form like
 * `&:hover color`, so we test the trailing CSS-property token.
 */
function isColorValuedProp(prop: string): boolean {
  const tokens = prop.trim().split(/\s+/)
  const norm = tokens[tokens.length - 1].toLowerCase().replace(/-/g, '')
  return norm.endsWith('color') || COLOR_VALUED_PROPS.has(norm)
}

/**
 * Raw color literals in a CSS value, ignoring `var(...)` segments and the
 * allowlist keywords. Used by `no-color-literal`. Hex and color-function
 * literals (`#fff`, `rgb(...)`) are flagged on any property — they're never a
 * legitimate non-color value — but bare named-color words are only flagged on a
 * color-valued property (so a font family named after a color isn't a false
 * positive).
 */
function findColorLiterals(value: string, prop: string): string[] {
  const stripped = value.replace(VAR_REF, ' ')
  const hits: string[] = []
  for (const m of stripped.matchAll(HEX_LITERAL)) hits.push(m[0])
  for (const m of stripped.matchAll(COLOR_FN)) hits.push(`${m[1]}()`)
  if (isColorValuedProp(prop)) {
    for (const m of stripped.matchAll(WORD)) {
      const w = m[0].toLowerCase()
      if (COLOR_LITERAL_ALLOWLIST.has(w)) continue
      if (NAMED_COLORS.has(w)) hits.push(m[0])
    }
  }
  return hits
}

// ── unsafe-css (security) ──────────────────────────────────────────
//
// `compileThemeCss` emits every component/hook property value — and every nested
// hook block key (used as a selector fragment) — verbatim into a <style> that
// ThemeScope injects into the (CSP-less) parent document. A value or key
// containing `{`/`}` can close its rule and open a new one, `;` can append extra
// declarations, `@` can start an at-rule (e.g. `@import`), `<`/`>` are never
// valid in a declaration value, and `url()` can beacon to an external host. None
// are legitimate in the `var(--td-*)`-based token system, so a stored theme that
// smuggled them in would inject arbitrary CSS into every viewer's page. Reject
// them at the write gate (and skip them in the compiler as defense-in-depth).
const UNSAFE_CSS_VALUE = /[;{}<>@\\]|url\s*\(/i
// Selector fragments legitimately use combinators (`>`, `+`, `~`), `&`, and `:`;
// only the rule-breakout and at-rule characters are unsafe there.
const UNSAFE_CSS_SELECTOR = /[;{}@\\<]/

/** True if a declaration value would break out of / escape its CSS rule. */
export function isUnsafeCssValue(value: string): boolean {
  return UNSAFE_CSS_VALUE.test(value)
}

/** True if a nested hook block key (selector fragment) would break out. */
export function isUnsafeCssSelector(key: string): boolean {
  return UNSAFE_CSS_SELECTOR.test(key)
}

/** All string values in a component/hook property map, flattened one level. */
function* iterStyleValues(
  map: Record<string, Record<string, unknown>> | undefined,
): Generator<{ key: string; prop: string; value: string }> {
  if (!map) return
  for (const [key, props] of Object.entries(map)) {
    if (!props || typeof props !== 'object') continue
    for (const [prop, raw] of Object.entries(props)) {
      if (typeof raw === 'string') {
        yield { key, prop, value: raw }
      } else if (raw && typeof raw === 'object') {
        // `&`-nested block (hooks): one level of pseudo/state rules.
        for (const [nestedProp, nestedRaw] of Object.entries(raw)) {
          if (typeof nestedRaw === 'string') {
            yield { key, prop: `${prop} ${nestedProp}`, value: nestedRaw }
          }
        }
      }
    }
  }
}

// ── Token vocabulary (broken-ref) ──────────────────────────────────

const KNOWN_TOKENS = new Set<string>(TD_TOKEN_NAMES)

/** `--td-*` references inside a CSS value. */
function findVarRefs(value: string): string[] {
  const refs: string[] = []
  for (const m of value.matchAll(/var\(\s*(--td-[\w-]+)/g)) refs.push(m[1])
  return refs
}

/**
 * Hook vocabulary (M4). The stamped `data-td-hook` handles from the
 * hand-maintained registry in shared/lib/hook-registry.ts. A `hooks`
 * key that isn't in this set is a `hook-vocab` error.
 */
const HOOK_VOCABULARY_NAMES = new Set<string>(Object.keys(HOOK_HANDLES))

// ── Component-map key grammar (component[-variant][-state], resolution #2) ──

/** The closed set of component states. Reserved from the variant namespace. */
export const COMPONENT_STATES = [
  'focus-visible',
  'hover',
  'focus',
  'active',
  'disabled',
] as const
// Longest-first so the two-sided suffix match strips `focus-visible`, not `focus`.
const STATES_BY_LENGTH = [...COMPONENT_STATES].sort((a, b) => b.length - a.length)
// Longest-first so `button-icon` resolves to component `button-icon` (if declared)
// rather than `button` + variant `icon`.
const COMPONENT_HANDLES_BY_LENGTH = Object.keys(COMPONENT_VOCABULARY).sort(
  (a, b) => b.length - a.length,
)

export interface ParsedComponentKey {
  component: string
  /** null when the key targets the bare component (no variant segment). */
  variant: string | null
  /** null when the key targets no `:state` pseudo. */
  state: string | null
}

/**
 * Parse a `components` map key with two-sided longest match (resolution #2):
 * longest-suffix `state`, longest-prefix `component`, remainder is `variant`
 * (validated against the component's declared set). Returns null when the key
 * doesn't resolve to a known component/variant — the caller reports it as a
 * `component-vocab` error. Exported for reuse by `compileThemeCss` (M4.3).
 */
export function parseComponentKey(key: string): ParsedComponentKey | null {
  let rest = key
  let state: string | null = null
  for (const s of STATES_BY_LENGTH) {
    if (rest.endsWith(`-${s}`)) {
      state = s
      rest = rest.slice(0, -(s.length + 1))
      break
    }
  }
  let component: string | null = null
  for (const h of COMPONENT_HANDLES_BY_LENGTH) {
    if (rest === h || rest.startsWith(`${h}-`)) {
      component = h
      break
    }
  }
  if (!component) return null
  let variant: string | null = null
  if (rest.length > component.length) {
    variant = rest.slice(component.length + 1)
    if (!COMPONENT_VOCABULARY[component].variants.includes(variant)) return null
  }
  return { component, variant, state }
}

// ── Color roles (dark-coverage) ────────────────────────────────────

const COLOR_ROLE_KEYS = new Set([
  'primary',
  'secondary',
  'accent',
  'background',
  'surface',
  'textPrimary',
  'textSecondary',
  'textMuted',
  'textEmphasis',
  'mediaEdge',
])

/** WCAG contrast ratio between two hex colors, or null if either isn't hex. */
function contrastRatio(a: string, b: string): number | null {
  if (!parseHex(a) || !parseHex(b)) return null
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la]
  return (hi + 0.05) / (lo + 0.05)
}

const AA_NORMAL = 4.5

/**
 * Validate a theme record against the spec §5 checks. Run on every write; a
 * non-empty `errors` array blocks the write (the theme is global, so
 * review-before-apply is mandatory).
 *
 * A *structural* schema mismatch is a **warning, not an error**, by design: the
 * pre-2.0 write path accepted any record with `name` + `colors`, so blocking on
 * the full structural schema could lock a user out of saving a legacy theme that
 * doesn't match the tightened shape. The 2.0 *semantic* errors below only fire
 * when 2.0 fields are present (extended colors, components, hooks, colorsDark),
 * so they can never reject pre-existing 1.0 data — only new authoring mistakes.
 */
export function validateTheme(record: unknown): ValidationResult {
  const errors: ValidationIssue[] = []
  const warnings: ValidationIssue[] = []

  const parsed = Theme2Schema.safeParse(record)
  if (!parsed.success) {
    // A structural mismatch means the semantic checks below — including the
    // `unsafe-css` security gate — can't run (they need the typed shape). For a
    // *legacy* record that's a warning, not an error: the pre-2.0 write path
    // accepted any { name, colors }, so blocking on the tightened shape could
    // lock a user out of saving an old theme. But a record that *declares*
    // `version: '2.0'` has no such legacy excuse, and letting it through would
    // store unvalidated `components`/`hooks` that `compileThemeCss` then emits —
    // so a declared-2.0 parse failure is a hard error. (Themes that skip
    // semantic validation either way are still caught at render time by the
    // compiler's own unsafe-CSS skip, which is the real enforcement boundary for
    // them — see theme-compile-css.ts.)
    const declared2_0 =
      typeof record === 'object' &&
      record !== null &&
      (record as { version?: unknown }).version === '2.0'
    const issue = { code: 'schema', message: z.prettifyError(parsed.error) }
    if (declared2_0) errors.push(issue)
    else warnings.push(issue)
    return { errors, warnings }
  }
  const theme = parsed.data

  const extended = theme.colors.extended ?? {}
  const extendedNames = Object.keys(extended)
  const validTokens = new Set([
    ...KNOWN_TOKENS,
    ...extendedNames.map((n) => `--td-${n}`),
  ])

  // ── broken-ref (error): every `var(--td-*)` in components/hooks resolves ──
  for (const map of [theme.components, theme.hooks]) {
    for (const { key, prop, value } of iterStyleValues(
      map as Record<string, Record<string, unknown>> | undefined,
    )) {
      for (const ref of findVarRefs(value)) {
        if (!validTokens.has(ref)) {
          errors.push({
            code: 'broken-ref',
            message: `${key}.${prop} references unknown token ${ref}`,
            path: `${key}.${prop}`,
          })
        }
      }
    }
  }

  // ── dark-coverage (error): every extended color declares dark behavior ──
  // isCovered(name) = isRole(name) || hasDarkEntry(name); a real value OR the
  // literal "derive" both count. Roles short-circuit (absent ⇒ derived).
  const dark = theme.colorsDark ?? {}
  for (const name of extendedNames) {
    if (COLOR_ROLE_KEYS.has(name)) continue
    const entry = dark[name]
    if (entry === undefined || entry === '') {
      errors.push({
        code: 'dark-coverage',
        message: `extended color "${name}" has no dark behavior (add a colorsDark entry or "derive")`,
        path: `colorsDark.${name}`,
      })
    }
  }

  // ── no-color-literal (error): color-valued props use var(--td-*) ──
  for (const map of [theme.components, theme.hooks]) {
    for (const { key, prop, value } of iterStyleValues(
      map as Record<string, Record<string, unknown>> | undefined,
    )) {
      const literals = findColorLiterals(value, prop)
      if (literals.length > 0) {
        errors.push({
          code: 'no-color-literal',
          message: `${key}.${prop} uses raw color literal(s) ${literals.join(
            ', ',
          )} — use var(--td-*) instead`,
          path: `${key}.${prop}`,
        })
      }
    }
  }

  // ── unsafe-css (error): no value can break out of its CSS rule ──
  for (const map of [theme.components, theme.hooks]) {
    for (const { key, prop, value } of iterStyleValues(
      map as Record<string, Record<string, unknown>> | undefined,
    )) {
      if (isUnsafeCssValue(value)) {
        errors.push({
          code: 'unsafe-css',
          message: `${key}.${prop} contains unsafe CSS — no ; { } < > @ \\ or url()`,
          path: `${key}.${prop}`,
        })
      }
    }
  }
  // Nested hook block keys are emitted verbatim as selector fragments.
  if (theme.hooks) {
    for (const [key, def] of Object.entries(theme.hooks)) {
      if (!def || typeof def !== 'object') continue
      for (const [prop, raw] of Object.entries(def)) {
        if (raw && typeof raw === 'object' && isUnsafeCssSelector(prop)) {
          errors.push({
            code: 'unsafe-css',
            message: `hooks.${key} nested selector "${prop}" contains unsafe characters`,
            path: `hooks.${key}.${prop}`,
          })
        }
      }
    }
  }

  // ── hook-vocab (error): every hooks key is a known stamped handle ──
  if (theme.hooks) {
    for (const key of Object.keys(theme.hooks)) {
      if (!HOOK_VOCABULARY_NAMES.has(key)) {
        errors.push({
          code: 'hook-vocab',
          message: `hook "${key}" is not in the stamped vocabulary`,
          path: `hooks.${key}`,
        })
      }
    }
  }

  // ── component-vocab (error): every components key parses to a known
  //    component[-variant][-state] (resolution #2 key grammar) ──
  if (theme.components) {
    for (const key of Object.keys(theme.components)) {
      if (parseComponentKey(key) === null) {
        errors.push({
          code: 'component-vocab',
          message: `component key "${key}" does not resolve to a known component/variant`,
          path: `components.${key}`,
        })
      }
    }
  }

  // ── missing-primary / missing-typography (warnings) ──
  if (!theme.colors.primary) {
    warnings.push({ code: 'missing-primary', message: 'no primary color set' })
  }
  if (!theme.typography?.bodyFont || !theme.typography?.headingFont) {
    warnings.push({
      code: 'missing-typography',
      message: 'heading or body font is unset',
    })
  }

  // ── contrast-ratio (warning): role text/background pairs meet AA (light) ──
  for (const [fg, bg, label] of [
    [theme.colors.textPrimary, theme.colors.background, 'text/background'],
    [theme.colors.textPrimary, theme.colors.surface, 'text/surface'],
  ] as const) {
    const ratio = contrastRatio(fg, bg)
    if (ratio !== null && ratio < AA_NORMAL) {
      warnings.push({
        code: 'contrast-ratio',
        message: `${label} contrast ${ratio.toFixed(2)}:1 is below AA (${AA_NORMAL}:1)`,
      })
    }
  }

  // ── orphaned-tokens (warning): extended color referenced by nothing ──
  // Conservative: only flagged when components/hooks exist to reference them,
  // since generated views may consume an extended color via its --td-var
  // outside the token map.
  const hasStyleMaps =
    (theme.components && Object.keys(theme.components).length > 0) ||
    (theme.hooks && Object.keys(theme.hooks).length > 0)
  if (hasStyleMaps && extendedNames.length > 0) {
    const referenced = new Set<string>()
    for (const map of [theme.components, theme.hooks]) {
      for (const { value } of iterStyleValues(
        map as Record<string, Record<string, unknown>> | undefined,
      )) {
        for (const ref of findVarRefs(value)) referenced.add(ref)
      }
    }
    for (const name of extendedNames) {
      if (!referenced.has(`--td-${name}`)) {
        warnings.push({
          code: 'orphaned-tokens',
          message: `extended color "${name}" is defined but never referenced`,
          path: `colors.extended.${name}`,
        })
      }
    }
  }

  return { errors, warnings }
}

/** Compact one-line summary of validation errors, for API error responses. */
export function formatValidationErrors(result: ValidationResult): string {
  return result.errors.map((e) => `[${e.code}] ${e.message}`).join('; ')
}
