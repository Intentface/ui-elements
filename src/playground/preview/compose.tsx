import * as React from 'react'
import { CheckCircle, Play, WarningCircle } from '@phosphor-icons/react'
import { type TreeIssue, tree } from '@intentface/ui/generative'
import { cn } from '@/lib/utils'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import { GENUI_EXAMPLE_ORDER, GENUI_EXAMPLES } from '@/components/genui/examples'
import { GenUiView } from '@/components/genui/genui-view'
import { SAMPLES } from '@/components/genui/sample-view'
import { Button, SelectField } from '../ui/controls'
import { type PreviewMode, Surfaces } from './surface'
import { useStreamedSpec } from './use-stream'

const NO_DATA = {}

/** A small answer of the kind a model writes in chat: the default draft. */
export const STARTER = {
  root: 'page',
  elements: {
    page: { type: 'Stack', props: {}, children: ['answer', 'numbers', 'detail'] },
    answer: {
      type: 'Callout',
      props: {
        title: 'Renewals are on track',
        text: 'Two accounts need a call this week; the rest renew on their current terms.',
        tone: 'accent',
      },
    },
    numbers: { type: 'Grid', props: { columns: 3 }, children: ['due', 'value', 'risk'] },
    due: { type: 'Metric', props: { label: 'Due this quarter', value: 14 } },
    value: {
      type: 'Metric',
      props: { label: 'Value', value: 482000, format: 'compact', prefix: '€', delta: '+6%' },
    },
    risk: { type: 'Metric', props: { label: 'At risk', value: 2, tone: 'warning' } },
    detail: {
      type: 'Card',
      props: { title: 'Needs a call', description: 'Renewal in the next 30 days' },
      children: ['table'],
    },
    table: {
      type: 'DataTable',
      props: {
        columns: ['Account', 'Renews', 'Status'],
        rows: [
          { Account: 'Northwind', Renews: '12 Dec', Status: 'At risk' },
          { Account: 'Globex', Renews: '18 Dec', Status: 'At risk' },
          { Account: 'Initech', Renews: '22 Dec', Status: 'On track' },
        ],
        cells: { Status: { as: 'badge', tones: { 'At risk': 'warning', 'On track': 'success' } } },
      },
    },
  },
}

const TEMPLATES = [
  { value: 'starter', label: 'Chat answer', spec: STARTER },
  ...SAMPLES.map((sample) => ({
    value: `sample-${sample.id}`,
    label: `Sample: ${sample.title}`,
    spec: sample.spec,
  })),
  ...GENUI_EXAMPLE_ORDER.map((name) => ({
    value: name,
    label: name,
    spec: GENUI_EXAMPLES[name].example,
  })),
]

type Parsed = { ok: true; value: unknown } | { ok: false; error: string }

function parse(text: string): Parsed {
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Invalid JSON' }
  }
}

/** The issues a model would get back for this input, debounced. */
function useIssues(value: unknown, enabled: boolean) {
  const [issues, setIssues] = React.useState<TreeIssue[] | null>(null)
  React.useEffect(() => {
    if (!enabled) return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      const result = await tree.validate(value, genUiCatalog)
      if (!cancelled) setIssues(result.issues ?? [])
    }, 200)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [value, enabled])
  return issues
}

export function Compose({ mode, width }: { mode: PreviewMode; width: number | null }) {
  const [template, setTemplate] = React.useState('starter')
  const [text, setText] = React.useState(() => JSON.stringify(STARTER, null, 2))
  const parsed = React.useMemo(() => parse(text), [text])
  // The last spec that parsed keeps drawing while the JSON is mid-edit.
  const [lastGood, setLastGood] = React.useState<unknown>(STARTER)
  if (parsed.ok && parsed.value !== lastGood) setLastGood(parsed.value)
  const issues = useIssues(lastGood, parsed.ok)
  const stream = useStreamedSpec(lastGood)

  return (
    <div className="pg-scroll h-full min-h-0 overflow-y-auto @4xl:grid @4xl:grid-cols-[minmax(320px,2fr)_3fr] @4xl:overflow-hidden">
      {/* Narrow: a short editor over the view, the page scrolling. Wide: two panes. */}
      <div className="flex h-72 min-h-0 flex-col border-b @4xl:h-auto border-pg-line bg-pg-panel @4xl:border-r @4xl:border-b-0">
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-pg-line px-3">
          <SelectField
            label="Template"
            className="max-w-56"
            value={template}
            options={TEMPLATES.map(({ value, label }) => ({ value, label }))}
            onChange={(value) => {
              setTemplate(value)
              const next = TEMPLATES.find((t) => t.value === value)
              if (next) setText(JSON.stringify(next.spec, null, 2))
            }}
          />
          <div className="flex-1" />
          <Button variant="field" onClick={stream.play} disabled={!parsed.ok}>
            <Play size={12} weight="fill" />
            Stream
          </Button>
        </div>
        <textarea
          aria-label="View JSON"
          spellCheck={false}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Tab indents instead of leaving the editor.
            if (e.key !== 'Tab') return
            e.preventDefault()
            const el = e.currentTarget
            const { selectionStart: start, selectionEnd: end } = el
            const next = `${text.slice(0, start)}  ${text.slice(end)}`
            setText(next)
            requestAnimationFrame(() => el.setSelectionRange(start + 2, start + 2))
          }}
          className="pg-scroll min-h-0 flex-1 resize-none bg-transparent p-4 font-pg-mono text-2xs leading-relaxed text-pg-ink outline-none"
        />
        <div
          className={cn(
            'max-h-40 shrink-0 overflow-y-auto border-t border-pg-line px-3 py-2 text-2xs pg-scroll',
          )}
          aria-live="polite"
        >
          {!parsed.ok ? (
            <p className="flex items-start gap-1.5 text-pg-danger">
              <WarningCircle size={13} className="mt-px shrink-0" />
              {parsed.error}
            </p>
          ) : issues && issues.length > 0 ? (
            <ul className="space-y-1">
              {issues.map((issue, i) => (
                <li key={i} className="flex items-start gap-1.5 text-pg-danger">
                  <WarningCircle size={13} className="mt-px shrink-0" />
                  <span>
                    <span className="font-pg-mono">{issue.path.join('.') || 'root'}</span>{' '}
                    {issue.message}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex items-center gap-1.5 text-pg-ink-3">
              <CheckCircle size={13} className="shrink-0 text-emerald-500" />
              Valid against the catalog. This is what a model's tool call looks like.
            </p>
          )}
        </div>
      </div>
      <div className="pg-scroll p-3 @4xl:min-h-0 @4xl:overflow-y-auto @4xl:p-6">
        <div className="mx-auto" style={{ maxWidth: width ?? undefined }}>
          <div ref={stream.stage} className="pg-frame grid grid-cols-[minmax(0,1fr)]">
            <Surfaces mode={mode} surfaceClassName="@container p-4 @4xl:p-6">
              {() => (
                <GenUiView
                  key={stream.key}
                  spec={stream.spec}
                  data={NO_DATA}
                  streaming={stream.streaming || undefined}
                  inheritTheme
                />
              )}
            </Surfaces>
          </div>
        </div>
      </div>
    </div>
  )
}
