import * as React from 'react'
import type { ThemeDefinition } from '@/types/theme'
import { themeToScopedTokens } from '@/lib/theme-tokens'
import { compileThemeCss } from '@shared/lib/theme-compile-css'
import { loadFont } from './lib/fonts'
import { playground } from './state/theme-store'

/** Every preview surface carries this attribute, set to its mode. */
export const SCOPE_ATTR = 'data-pg-scope'

function declarations(vars: Record<string, string>): string {
  let out = ''
  for (const name in vars) out += `${name}:${vars[name]};`
  return out
}

/**
 * The CSS that themes the preview: every `--td-*` token for light and for
 * dark, set on the preview surfaces by attribute, plus the theme's compiled
 * component overrides.
 */
export function themeCss(theme: ThemeDefinition): string {
  const light = declarations(themeToScopedTokens(theme))
  const dark = declarations(themeToScopedTokens(theme, { dark: true }))
  return [
    `[${SCOPE_ATTR}="light"]{${light}}`,
    `[${SCOPE_ATTR}="dark"]{${dark}}`,
    compileThemeCss(theme, `[${SCOPE_ATTR}]`),
  ].join('\n')
}

/**
 * Writes the theme into one `<style>` element, outside React's render.
 *
 * The preview components never subscribe to the theme: they read CSS
 * variables, so a change is one stylesheet swap and the browser restyles.
 * Writes are coalesced to one per animation frame, so a colour picker firing
 * hundreds of events a second still costs one style recalculation per frame.
 */
export function ThemeStyles() {
  const ref = React.useRef<HTMLStyleElement>(null)

  React.useLayoutEffect(() => {
    let frame = 0
    let written: ThemeDefinition | null = null
    const write = () => {
      frame = 0
      const { theme } = playground.getState()
      if (theme === written || !ref.current) return
      written = theme
      ref.current.textContent = themeCss(theme)
      loadFont(theme.typography.headingFont)
      loadFont(theme.typography.bodyFont)
    }
    write()
    const unsubscribe = playground.subscribe(() => {
      if (!frame) frame = requestAnimationFrame(write)
    })
    return () => {
      unsubscribe()
      cancelAnimationFrame(frame)
    }
  }, [])

  return <style ref={ref} />
}
