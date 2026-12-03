import type {
  ThemeDefinition,
  ThemeColors,
  SectionLayoutType,
  ThemeBackgroundDecoration,
} from '@/types/theme'
import {
  DERIVE,
  DEFAULT_DANGER,
  DEFAULT_SUCCESS,
  DEFAULT_WARNING,
} from '@/types/theme'
import { emitTdTokens, emitTdDarkScopedTokens } from '@shared/lib/view-theme'
import { parseHex, relativeLuminance } from '@shared/lib/color'

/**
 * Generates scoped CSS variables from a ThemeDefinition.
 *
 * Emits two namespaces:
 * 1. shadcn-compatible tokens (--primary, --radius, etc.) — consumed by
 *    any shadcn/view component rendered inside the scope
 * 2. document-extended tokens (--td-*) — for typography, spacing, and
 *    other presentation-specific needs
 *
 * This enables a single ThemeDefinition to power both standard shadcn
 * components and custom view components used in decks/pages/views.
 *
 * When `opts.dark` is true, the returned palette uses dark-mode values.
 * Explicit overrides from `theme.colorsDark` take precedence; missing
 * fields fall back to a deterministic derivation from `theme.colors`.
 */
export function themeToScopedTokens(
  theme: ThemeDefinition,
  opts?: { dark?: boolean },
): Record<string, string> {
  const { shape } = theme
  const colors = resolveColors(theme, opts?.dark ?? false)

  const vars: Record<string, string> = {}

  // ── shadcn-compatible tokens ──────────────────────────────────────

  vars['--primary'] = colors.primary
  vars['--primary-foreground'] = autoForeground(colors.primary)
  vars['--secondary'] = colors.secondary
  vars['--secondary-foreground'] = autoForeground(colors.secondary)
  vars['--accent'] = colors.accent
  vars['--accent-foreground'] = autoForeground(colors.accent)
  vars['--background'] = colors.background
  vars['--foreground'] = colors.textPrimary
  vars['--card'] = colors.surface
  vars['--card-foreground'] = colors.textPrimary
  vars['--popover'] = colors.surface
  vars['--popover-foreground'] = colors.textPrimary
  vars['--muted'] = colors.surface
  vars['--muted-foreground'] = colors.textMuted
  vars['--border'] = withAlpha(colors.textPrimary, 0.1)
  vars['--input'] = withAlpha(colors.textPrimary, 0.15)
  vars['--ring'] = colors.accent
  vars['--radius'] = `${shape.cornerRadius / 16}rem`

  // ── document-extended tokens (--td-*) ─────────────────────────────
  // Derived from the single TD_TOKENS table in view-theme.ts so the in-app
  // and iframe token sets can never drift.
  Object.assign(vars, emitTdTokens(theme, colors, opts?.dark ?? false))

  return vars
}

/**
 * Look up the background decoration for a specific layout, honoring the legacy
 * global `backgroundDecoration` field as a fallback for themes that haven't
 * been normalized yet.
 */
export function resolveLayoutBackground(
  theme: ThemeDefinition,
  layoutType: SectionLayoutType,
): ThemeBackgroundDecoration | undefined {
  const perLayout = theme.layoutBackgrounds?.[layoutType]
  if (perLayout) return perLayout
  const legacy = (theme as { backgroundDecoration?: ThemeBackgroundDecoration })
    .backgroundDecoration
  return legacy
}

/**
 * Emit per-layout glow variables for a given layout. Returns an empty object
 * when the layout has no decoration (or style === 'none'), so the caller can
 * toggle the `.td-has-glow` class off.
 */
export function layoutBackgroundVars(
  theme: ThemeDefinition,
  layoutType: SectionLayoutType,
): Record<string, string> {
  const deco = resolveLayoutBackground(theme, layoutType)
  if (!deco || deco.style === 'none') return {}
  return {
    '--td-glow-color': deco.color || theme.colors.accent,
    '--td-glow-opacity': String(deco.opacity ?? 0.15),
  }
}

/**
 * Resolve the effective color palette for a given mode, applying sparse
 * dark-mode overrides and falling back to a deterministic derivation
 * when fields are missing.
 */
export function resolveThemeColors(
  theme: ThemeDefinition,
  dark: boolean,
): ThemeColors {
  return resolveColors(theme, dark)
}

/**
 * CSS variable overrides for a dark-scoped subtree. Injected on the
 * `[data-dark="true"]` wrapper so themed rules resolve against the dark
 * palette without hardcoded colors.
 */
export function darkPaletteTokens(
  theme: ThemeDefinition,
): Record<string, string> {
  const dark = resolveColors(theme, true)
  // Mirror every color token emitted by `themeToScopedTokens` so a dark
  // scope fully overrides the light palette. Skipping primary/secondary/
  // accent/ring used to "work" only because `deriveDarkColors` happens to
  // pass those through unchanged — it silently broke the moment a theme
  // declared `colorsDark: { primary: "..." }`, since the override never
  // reached the dark scope. Non-color tokens (radius, typography, spacing,
  // shadows) don't differ between light and dark and are left to inherit.
  return {
    '--primary': dark.primary,
    '--primary-foreground': autoForeground(dark.primary),
    '--secondary': dark.secondary,
    '--secondary-foreground': autoForeground(dark.secondary),
    '--accent': dark.accent,
    '--accent-foreground': autoForeground(dark.accent),
    '--background': dark.background,
    '--foreground': dark.textPrimary,
    '--card': dark.surface,
    '--card-foreground': dark.textPrimary,
    '--popover': dark.surface,
    '--popover-foreground': dark.textPrimary,
    '--muted': dark.surface,
    '--muted-foreground': dark.textMuted,
    '--border': withAlpha(dark.textPrimary, 0.1),
    '--input': withAlpha(dark.textPrimary, 0.15),
    '--ring': dark.accent,
    // --td-* color half driven by the same TD_TOKENS table (dark-scoped subset)
    // so it can never drift from `themeToScopedTokens`.
    ...emitTdDarkScopedTokens(theme, dark),
  }
}

function resolveColors(theme: ThemeDefinition, dark: boolean): ThemeColors {
  const light = withDefaultExtras(theme.colors)
  if (!dark) return light

  const derived = deriveDarkColors(light)
  // A colorsDark value of "derive" means "use the derived value" — strip those
  // so they fall through to `derived` rather than overwriting it with the
  // literal string. Only explicit colors override.
  const explicit: Record<string, string> = {}
  for (const [key, value] of Object.entries(theme.colorsDark ?? {})) {
    if (value !== DERIVE) explicit[key] = value
  }
  return { ...derived, ...explicit } as ThemeColors
}

/** Provide defaults for newly added ThemeColors fields so older themes don't break. */
function withDefaultExtras(c: ThemeColors): ThemeColors {
  return {
    ...c,
    textEmphasis: c.textEmphasis || c.textPrimary,
    mediaEdge: c.mediaEdge || 'transparent',
    danger: c.danger || DEFAULT_DANGER,
    success: c.success || DEFAULT_SUCCESS,
    warning: c.warning || DEFAULT_WARNING,
  }
}

/** Derive a plausible dark palette from the light palette. Fallback only. */
function deriveDarkColors(light: ThemeColors): ThemeColors {
  const darkBg = `color-mix(in srgb, ${light.background} 12%, #09090b)`
  const darkSurface = `color-mix(in srgb, ${light.background} 18%, #18181b)`
  const darkText = '#f8fafc'
  const darkTextSecondary = 'rgba(248,250,252,0.65)'
  const darkTextMuted = 'rgba(248,250,252,0.45)'
  return {
    primary: light.primary,
    secondary: light.secondary,
    accent: light.accent,
    background: darkBg,
    surface: darkSurface,
    textPrimary: darkText,
    textSecondary: darkTextSecondary,
    textMuted: darkTextMuted,
    textEmphasis: darkText,
    mediaEdge: light.mediaEdge || 'transparent',
    // Status colors keep their hue across modes unless explicitly overridden.
    danger: light.danger || DEFAULT_DANGER,
    success: light.success || DEFAULT_SUCCESS,
    warning: light.warning || DEFAULT_WARNING,
  }
}

// ── Color utilities ───────────────────────────────────────────────────
// parseHex / relativeLuminance live in @shared/lib/color so the Theme 2.0
// validators can reuse them without crossing the shared → src boundary.

function autoForeground(color: string): string {
  return relativeLuminance(color) > 0.4 ? '#09090b' : '#fafafa'
}

/** Convert color to rgba() for alpha-blended borders. Passes non-hex through as color-mix. */
function withAlpha(color: string, alpha: number): string {
  const rgb = parseHex(color)
  if (rgb) {
    const [r, g, b] = rgb
    return `rgba(${r},${g},${b},${alpha})`
  }
  return `color-mix(in srgb, ${color} ${Math.round(alpha * 100)}%, transparent)`
}
