import type {
  ThemeDefinition,
  ThemeKind,
  ThemeBackgroundDecoration,
  SectionLayoutType,
  Rule,
} from '@/types/theme'
import {
  Trust,
  DEFAULT_DANGER,
  DEFAULT_SUCCESS,
  DEFAULT_WARNING,
} from '@/types/theme'
import { themeToScopedTokens } from './theme-tokens'
import {
  DEFAULT_SECTION_TEMPLATES,
  DEFAULT_THEMES,
  DEFAULT_THEME,
} from '@shared/lib/default-themes'

// Re-export so existing consumers keep working
export { DEFAULT_SECTION_TEMPLATES, DEFAULT_THEMES, DEFAULT_THEME }

const LAYOUT_TYPES: SectionLayoutType[] = [
  'cover',
  'content',
  'center',
  'media-left',
  'media-right',
]

/**
 * Normalize a ThemeDefinition read from storage: migrate legacy shapes into the
 * current schema so the rest of the app only deals with one representation.
 *
 * Migrations:
 * - `backgroundDecoration` (global) → `layoutBackgrounds[layout]` for every layout
 *   that doesn't already have an entry.
 * - `kind` ∉ `'single-pager'` → coerced to `'single-pager'` (deck / paged kinds
 *   were removed in favor of a single format).
 * - Theme 2.0: stamp `version: '2.0'`, default prose to `''`, default any
 *   `rules[].trust` to `'flex'`, and materialize empty `extended` / `components`
 *   / `hooks` / `assets.imagery` so every theme is a valid, editable 2.0 record.
 *   Applied per-theme on load ⇒ upgrades the whole registry lazily; additive,
 *   so no 1.0 theme breaks.
 */

/** Default any rule missing a trust marker to `flex` (the interpretable sandbox). */
function withFlexTrust(rules: Rule[] | undefined): Rule[] | undefined {
  if (!rules) return rules
  return rules.map((r) => (r.trust ? r : { ...r, trust: Trust.Flex }))
}

export function normalizeTheme(theme: ThemeDefinition): ThemeDefinition {
  const legacy = theme as ThemeDefinition & {
    backgroundDecoration?: ThemeBackgroundDecoration
  }

  let next = theme
  let changed = false

  if (legacy.backgroundDecoration) {
    const existing = next.layoutBackgrounds ?? {}
    const filled: Partial<
      Record<SectionLayoutType, ThemeBackgroundDecoration>
    > = {
      ...existing,
    }
    for (const layout of LAYOUT_TYPES) {
      if (!filled[layout]) filled[layout] = { ...legacy.backgroundDecoration }
    }
    next = { ...next, layoutBackgrounds: filled }
    changed = true
  }

  if ((next as { kind?: string }).kind !== 'single-pager') {
    next = { ...next, kind: 'single-pager' as ThemeKind }
    changed = true
  }

  if (changed && 'backgroundDecoration' in next) {
    const copy = { ...next } as ThemeDefinition & {
      backgroundDecoration?: ThemeBackgroundDecoration
    }
    delete copy.backgroundDecoration
    next = copy
  }

  // ── Theme 2.0 stamping (additive, idempotent) ──
  next = {
    ...next,
    version: '2.0',
    strategy: next.strategy ?? '',
    voice: next.voice ?? '',
    overview: next.overview ?? '',
    colors: {
      ...next.colors,
      danger: next.colors.danger ?? DEFAULT_DANGER,
      success: next.colors.success ?? DEFAULT_SUCCESS,
      warning: next.colors.warning ?? DEFAULT_WARNING,
      extended: next.colors.extended ?? {},
      rules: withFlexTrust(next.colors.rules),
    },
    typography: {
      ...next.typography,
      rules: withFlexTrust(next.typography.rules),
    },
    spacing: { ...next.spacing, rules: withFlexTrust(next.spacing.rules) },
    shape: { ...next.shape, rules: withFlexTrust(next.shape.rules) },
    components: next.components ?? {},
    hooks: next.hooks ?? {},
    assets: {
      ...(next.assets ?? {}),
      imagery: next.assets?.imagery ?? {},
    },
    guardrails: next.guardrails
      ? { rules: withFlexTrust(next.guardrails.rules) ?? [] }
      : next.guardrails,
  }

  return next
}

export function createDefaultTheme(
  name: string,
  kind: ThemeKind,
): ThemeDefinition {
  return {
    ...DEFAULT_THEME,
    id: `theme-${Date.now()}`,
    name,
    kind,
    sectionTemplates: [...DEFAULT_SECTION_TEMPLATES],
  }
}

/**
 * Generate CSS variables from a ThemeDefinition.
 *
 * Delegates to `themeToScopedTokens()` which emits both shadcn-compatible
 * tokens (--primary, --radius, etc.) and document-extended tokens (--td-*).
 */
export function themeToCSSVariables(
  theme: ThemeDefinition,
  opts?: { dark?: boolean },
): Record<string, string> {
  return themeToScopedTokens(theme, opts)
}

export function themeToFileContent(theme: ThemeDefinition): string {
  return JSON.stringify(theme, null, 2)
}

export function parseThemeContent(content: string): ThemeDefinition | null {
  try {
    const parsed = JSON.parse(content)
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.id &&
      parsed.name &&
      parsed.colors
    ) {
      return parsed as ThemeDefinition
    }
    return null
  } catch {
    return null
  }
}
