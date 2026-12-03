import * as React from 'react'
import { getViewComponentCSS } from '@shared/lib/view-theme'
import { DEFAULT_THEME } from '@shared/lib/default-themes'
import { themeToScopedTokens } from '@/lib/theme-tokens'

function declarations(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([name, value]) => `${name}: ${value};`)
    .join(' ')
}

/**
 * The default theme for a view drawn outside any ThemeScope: `GenUiView`
 * puts `.genui-scope` on its root unless told to inherit, and this gives
 * that scope every `--td-*` token from `DEFAULT_THEME`, in light and, under a
 * `.dark` (or `[data-dark="true"]`) ancestor, in dark.
 */
const SCOPE_DEFAULTS = [
  `.genui-scope { ${declarations(themeToScopedTokens(DEFAULT_THEME))} }`,
  `:is(.dark, [data-dark="true"]) .genui-scope, .genui-scope[data-dark="true"] { ${declarations(
    themeToScopedTokens(DEFAULT_THEME, { dark: true }),
  )} }`,
  '.genui-scope { color: var(--td-text); font-family: var(--td-body-font); font-size: var(--td-body); }',
].join('\n')

/**
 * The layer order, named in full. A cascade layer is ordered where it is
 * FIRST named, so this stylesheet states the whole order itself: whether it
 * lands in <head> before or after Tailwind's, `td-base` sits above
 * Tailwind's layers (preflight never strips a widget's padding) and below a
 * brand's compiled `td-components` / `td-hooks` overrides.
 */
const LAYER_ORDER =
  '@layer theme, base, components, utilities, td-base, td-components, td-hooks;'

export const VIEW_COMPONENT_CSS = `${LAYER_ORDER}\n@layer td-base {\n${SCOPE_DEFAULTS}\n${getViewComponentCSS()}\n}`

const STYLE_ID = 'td-view-component-styles'

/** Put the widget stylesheet in <head>, once per document. */
export function ensureViewComponentStyles(doc: Document = document): void {
  if (doc.getElementById(STYLE_ID)) return
  const style = doc.createElement('style')
  style.id = STYLE_ID
  style.textContent = VIEW_COMPONENT_CSS
  doc.head.appendChild(style)
}

/**
 * The base `.td-*` widget CSS the view components need. ThemeScope carries
 * only token values and a brand's overrides, so anything drawing those
 * components renders this (`GenUiView` does it for you).
 *
 * One shared stylesheet, not one per instance: the CSS is ~110 KB, and a
 * page of views each carrying its own copy makes every restyle (a theme
 * change) match against all of them. Server-rendered pages can inline
 * `VIEW_COMPONENT_CSS` in their document head instead.
 */
export function ViewComponentStyles() {
  React.useInsertionEffect(() => ensureViewComponentStyles(), [])
  return null
}
