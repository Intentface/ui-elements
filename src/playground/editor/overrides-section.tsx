import * as React from 'react'
import { COMPONENT_VOCABULARY } from '@shared/lib/component-vocabulary'
import { COMPONENT_STATES, validateTheme } from '@shared/lib/theme-2-schema'
import type { ComponentTokenMap } from '@/types/theme'
import { playground, usePlayground } from '../state/theme-store'
import { Textarea } from '@/components/view'
import { Button, Section } from '../ui/controls'

const EXAMPLE: ComponentTokenMap = {
  badge: { borderRadius: '999px', fontWeight: 600 },
  'stat-card': {
    borderColor: 'color-mix(in srgb, var(--td-accent) 40%, transparent)',
  },
  'button-default': {
    letterSpacing: '0.02em',
    textTransform: 'uppercase',
    fontSize: 'var(--td-small)',
  },
}

/** Parse the textarea: a JSON object, or the reason it isn't one. */
function parse(text: string): { map: ComponentTokenMap } | { error: string } {
  if (!text.trim()) return { map: {} }
  try {
    const value: unknown = JSON.parse(text)
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { error: 'Write a JSON object: { "component-variant": { … } }' }
    }
    return { map: value as ComponentTokenMap }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Not valid JSON' }
  }
}

/**
 * The theme's `components` map: CSS properties per stamped component, variant
 * and state, compiled into the `td-components` layer so it wins over the base
 * widget CSS. The escape hatch for what tokens alone can't say.
 */
export function OverridesSection() {
  const components = usePlayground((s) => s.theme.components)
  const [text, setText] = React.useState(() =>
    JSON.stringify(components ?? {}, null, 2),
  )
  const [parseError, setParseError] = React.useState<string | null>(null)

  // Adopt outside changes (a preset, undo) unless the textarea holds edits
  // that don't parse yet.
  const lastWritten = React.useRef(components)
  if (components !== lastWritten.current) {
    lastWritten.current = components
    const current = parse(text)
    if (!('map' in current) || JSON.stringify(current.map) !== JSON.stringify(components ?? {})) {
      setText(JSON.stringify(components ?? {}, null, 2))
      setParseError(null)
    }
  }

  // Validated when the map changes, not on every theme edit: the validator
  // walks the whole record and a slider drag shouldn't pay for it.
  const issues = React.useMemo(() => {
    if (!components || Object.keys(components).length === 0) return []
    const result = validateTheme(playground.getState().theme)
    return [...result.errors, ...result.warnings].filter((issue) =>
      issue.path?.startsWith('components'),
    )
  }, [components])

  const apply = (next: string) => {
    setText(next)
    const result = parse(next)
    if ('error' in result) {
      setParseError(result.error)
      return
    }
    setParseError(null)
    lastWritten.current = result.map
    playground.updateTheme(
      (t) => ({ ...t, components: result.map }),
      'components-json',
    )
  }

  const count = Object.keys(components ?? {}).length

  return (
    <Section
      title="Component overrides"
      defaultOpen={false}
      actions={
        count > 0 ? (
          <span className="rounded bg-pg-hover px-1.5 text-2xs text-pg-ink-2">
            {count}
          </span>
        ) : null
      }
    >
      <Textarea
        aria-label="Component overrides JSON"
        aria-invalid={parseError ? true : undefined}
        spellCheck={false}
        value={text}
        onChange={(e) => apply(e.target.value)}
        rows={10}
        className="pg-scroll font-pg-mono! text-2xs! leading-relaxed"
      />
      {parseError && <p className="text-2xs text-pg-danger">{parseError}</p>}
      {issues.length > 0 && (
        <ul className="space-y-1">
          {issues.map((issue, i) => (
            <li key={i} className="text-2xs text-pg-danger">
              <span className="font-pg-mono">{issue.path}</span> {issue.message}
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-2">
        <Button
          variant="field"
          size="sm"
          onClick={() => apply(JSON.stringify(EXAMPLE, null, 2))}
        >
          Insert example
        </Button>
        <Button variant="ghost" size="sm" onClick={() => apply('{}')}>
          Clear
        </Button>
      </div>
      <details className="text-2xs text-pg-ink-3">
        <summary className="cursor-pointer text-pg-ink-2">Vocabulary</summary>
        <ul className="mt-2 space-y-1">
          {Object.entries(COMPONENT_VOCABULARY).map(([name, { variants }]) => (
            <li key={name}>
              <span className="font-pg-mono text-pg-ink">{name}</span>
              {variants.length > 0 && <> · {variants.join(', ')}</>}
            </li>
          ))}
        </ul>
        <p className="mt-2">States: {COMPONENT_STATES.join(', ')}</p>
      </details>
    </Section>
  )
}
