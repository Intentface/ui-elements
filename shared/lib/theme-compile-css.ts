/**
 * Theme 2.0 — compile a brand record's `components` token map + `hooks` layer
 * into CSS, emitted into the declared cascade (resolution #2):
 *
 *   @layer td-base, td-components, td-hooks;
 *
 * Base widget/doc CSS lives in `td-base` (the iframe `<style>` wrap + the
 * index.css themed-document block); this module emits the `td-components` and
 * `td-hooks` layers, injected after the base on each surface (ThemeScope in-app,
 * the iframe `<style>` for `.view` files). Layer order — not selector
 * specificity — decides precedence, so a single-attribute hook selector still
 * beats a double-attribute component selector.
 *
 * Shared + React-free. Component keys are parsed by `parseComponentKey` (the
 * same grammar the validator enforces); an unknown component/hook key is
 * skipped here (the validator already blocks the write), never emitted as a
 * dangling selector.
 */
import type { ThemeDefinition } from '../../src/types/theme'
import {
  parseComponentKey,
  isUnsafeCssValue,
  isUnsafeCssSelector,
} from './theme-2-schema'
import { HOOK_HANDLES } from './hook-registry'

const HOOK_NAMES = new Set<string>(Object.keys(HOOK_HANDLES))

/** `backgroundColor` → `background-color`; custom props (`--td-x`) pass through. */
function cssProp(prop: string): string {
  if (prop.startsWith('--')) return prop
  return prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
}

/** Emit `  prop: value;` lines from a flat property map. */
function declarations(props: Record<string, unknown>): string {
  const lines: string[] = []
  for (const [prop, raw] of Object.entries(props)) {
    if (raw === null || raw === undefined) continue
    if (typeof raw === 'object') continue // nested block, handled by caller
    const value = String(raw)
    // LOAD-BEARING — do not remove as "redundant with the validator". The write
    // gate's unsafe-css check is skipped for any theme that fails structural
    // validation (legacy 1.0 records, or anything stored before that check
    // existed); for those this is the *only* guard against a value breaking out
    // of its rule into the injected (CSP-less) <style>. Keep it even though the
    // validator also checks well-formed themes.
    if (isUnsafeCssValue(value)) continue
    lines.push(`  ${cssProp(prop)}: ${value};`)
  }
  return lines.join('\n')
}

/** A `selector { … }` rule, or '' when the property map yields no declarations. */
function rule(selector: string, props: Record<string, unknown>): string {
  const decls = declarations(props)
  return decls ? `${selector} {\n${decls}\n}` : ''
}

/** Selector for a parsed component key, optionally nested under `scope`. */
function componentSelector(key: string, scope?: string): string | null {
  const parsed = parseComponentKey(key)
  if (!parsed) return null
  let sel = `[data-td-component="${parsed.component}"]`
  if (parsed.variant) sel += `[data-td-variant="${parsed.variant}"]`
  if (parsed.state) sel += `:${parsed.state}`
  return scope ? `${scope} ${sel}` : sel
}

function compileComponents(
  map: ThemeDefinition['components'],
  scope?: string,
): string {
  if (!map) return ''
  const rules: string[] = []
  for (const [key, props] of Object.entries(map)) {
    const sel = componentSelector(key, scope)
    if (!sel || !props) continue
    const r = rule(sel, props as Record<string, unknown>)
    if (r) rules.push(r)
  }
  return rules.join('\n\n')
}

function compileHooks(map: ThemeDefinition['hooks'], scope?: string): string {
  if (!map) return ''
  const rules: string[] = []
  for (const [key, def] of Object.entries(map)) {
    if (!HOOK_NAMES.has(key) || !def) continue
    const hookSel = `[data-td-hook="${key}"]`
    const base = scope ? `${scope} ${hookSel}` : hookSel
    const flat = rule(base, def as Record<string, unknown>)
    if (flat) rules.push(flat)
    // `&`-nested blocks: pseudo-elements / states (one level).
    for (const [prop, raw] of Object.entries(def)) {
      if (!raw || typeof raw !== 'object') continue
      // LOAD-BEARING (see declarations() above): skip a nested key that could
      // break out of the rule. The only active guard for themes that skip the
      // write-gate's semantic validation.
      if (isUnsafeCssSelector(prop)) continue
      const nestedSel = prop.includes('&')
        ? prop.replace(/&/g, base)
        : `${base} ${prop}`
      const nested = rule(nestedSel, raw as Record<string, unknown>)
      if (nested) rules.push(nested)
    }
  }
  return rules.join('\n\n')
}

/**
 * Compile a theme's `components` + `hooks` into the `td-components` / `td-hooks`
 * CSS layers. Returns '' when both maps are empty (so a 1.0 / Stage-1 theme
 * emits nothing new and existing output is byte-identical).
 *
 * `scope` (e.g. `[data-td-scope="…"]`) prefixes every emitted selector so the
 * rules apply only within one wrapper. Pass it when injecting the CSS into a
 * shared document (multiple in-app `ThemeScope`s on one page would otherwise
 * clobber each other's global `data-td-*` rules). Omit it for a dedicated
 * surface like the view iframe, where the CSS owns the whole document.
 */
export function compileThemeCss(theme: ThemeDefinition, scope?: string): string {
  const components = compileComponents(theme.components, scope)
  const hooks = compileHooks(theme.hooks, scope)
  const parts: string[] = []
  if (components) parts.push(`@layer td-components {\n${components}\n}`)
  if (hooks) parts.push(`@layer td-hooks {\n${hooks}\n}`)
  return parts.join('\n\n')
}
