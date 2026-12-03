import * as React from 'react'
import type { ThemeDefinition } from '@/types/theme'
import { themeToScopedTokens } from '@/lib/theme-tokens'
import { compileThemeCss } from '@shared/lib/theme-compile-css'
import { cn } from '@/lib/utils'

interface ThemeScopeProps {
  theme: ThemeDefinition
  /**
   * Which palette to emit. `dark` also sets `data-dark="true"`, which turns
   * on the widgets' dark lighting. Default `light`.
   */
  mode?: 'light' | 'dark'
  children: React.ReactNode
  className?: string
}

/**
 * Scoping wrapper that injects CSS variables from a ThemeDefinition.
 *
 * Within this scope:
 * - shadcn tokens (--primary, --radius, etc.) resolve to theme values,
 *   so any shadcn component automatically picks up the theme
 * - document tokens (--td-*) are available for view components and layouts
 * - the theme's `components`/`hooks` CSS (M4) is emitted into the
 *   td-components / td-hooks layers declared in index.css, so it overrides the
 *   td-base themed-document rules. Empty for a Stage-1 theme (renders nothing).
 *
 * Usage:
 *   <ThemeScope theme={theme} mode={isDark ? 'dark' : 'light'}>
 *     <GenUiView spec={spec} data={{}} inheritTheme />
 *   </ThemeScope>
 */
export function ThemeScope({
  theme,
  mode = 'light',
  children,
  className,
}: ThemeScopeProps) {
  // Unique per instance so the injected td-* rules stay isolated to this
  // wrapper — two ThemeScopes on one page (e.g. two open documents) would
  // otherwise clobber each other's global selectors.
  const scopeId = React.useId()
  const scopeSelector = `[data-td-scope="${scopeId}"]`
  const cssVars = React.useMemo(
    () => themeToScopedTokens(theme, { dark: mode === 'dark' }),
    [theme, mode],
  )
  const themeCss = React.useMemo(
    () => compileThemeCss(theme, scopeSelector),
    [theme, scopeSelector],
  )

  return (
    <div
      className={cn(className)}
      data-td-scope={scopeId}
      data-dark={mode === 'dark' ? 'true' : undefined}
      style={cssVars as React.CSSProperties}
    >
      {/* Compiled theme CSS (not user HTML) into the td-* layers. */}
      {themeCss && <style dangerouslySetInnerHTML={{ __html: themeCss }} />}
      {children}
    </div>
  )
}
