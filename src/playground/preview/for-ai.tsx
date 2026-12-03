import * as React from 'react'
import { Check, Copy } from '@phosphor-icons/react'
import {
  SHOW_UI_TOOL,
  showUiInputSchema,
  showUiToolDescription,
} from '@shared/lib/genui/show-ui-tool'
import { DEFAULT_LIMITS } from '@intentface/ui/generative'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import { useCopy } from '@/hooks/use-copy'
import { cn } from '@/lib/utils'
import { Button, Segmented } from '../ui/controls'
import { CATALOG_COUNT } from './component-list'

const SNIPPETS = {
  aisdk: `import { streamText, tool, jsonSchema } from 'ai'
import {
  SHOW_UI_TOOL,
  checkShowUiInput,
  showUiLooseInputSchema,
  showUiToolDescription,
} from '@shared/lib/genui/show-ui-tool'

const result = streamText({
  model,
  messages,
  tools: {
    [SHOW_UI_TOOL]: tool({
      description: showUiToolDescription(),
      inputSchema: jsonSchema(showUiLooseInputSchema),
      // Issues go back to the model, worded so it can fix the call.
      execute: async (input) => {
        const checked = await checkShowUiInput(input)
        return checked.ok ? { shown: true } : { error: checked.error }
      },
    }),
  },
})`,
  render: `import { GenUiView } from '@/components/genui/genui-view'
import { ThemeScope } from '@/components/view'
import theme from './my.theme.json'

// In your message renderer, for a tool-show_ui part:
<ThemeScope theme={theme}>
  <GenUiView
    spec={part.input}                         // partial while streaming
    data={{}}
    streaming={part.state === 'input-streaming'}
    inheritTheme
  />
</ThemeScope>`,
  anthropic: `import Anthropic from '@anthropic-ai/sdk'
import {
  SHOW_UI_TOOL,
  checkShowUiInput,
  showUiLooseInputSchema,
  showUiToolDescription,
} from '@shared/lib/genui/show-ui-tool'

const client = new Anthropic()
const message = await client.messages.create({
  model: 'claude-sonnet-5-5',
  max_tokens: 4096,
  tools: [{
    name: SHOW_UI_TOOL,
    description: showUiToolDescription(),
    input_schema: showUiLooseInputSchema,
  }],
  messages,
})

for (const block of message.content) {
  if (block.type === 'tool_use' && block.name === SHOW_UI_TOOL) {
    const checked = await checkShowUiInput(block.input)
    // checked.ok → render block.input; else send checked.error back
  }
}`,
} as const
type Snippet = keyof typeof SNIPPETS

function CodeBlock({ code, className }: { code: string; className?: string }) {
  const { copy, isCopied } = useCopy()
  return (
    <div className={cn('relative', className)}>
      <Button
        variant="field"
        size="sm"
        onClick={() => copy(code)}
        className="absolute top-2 right-2"
      >
        {isCopied ? <Check size={12} weight="bold" /> : <Copy size={12} />}
        {isCopied ? 'Copied' : 'Copy'}
      </Button>
      <pre className="td-card td-panel pg-scroll max-h-[28rem] overflow-auto! p-4 font-pg-mono text-2xs leading-relaxed text-pg-ink-2">
        {code}
      </pre>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="td-card td-panel px-4 py-3">
      <div className="text-lg font-semibold text-pg-ink tabular-nums">{value}</div>
      <div className="text-2xs text-pg-ink-3">{label}</div>
    </div>
  )
}

const LIMITS = {
  ...DEFAULT_LIMITS,
  ...(genUiCatalog as { limits?: Partial<typeof DEFAULT_LIMITS> }).limits,
}

const kb = (text: string) => `${(new Blob([text]).size / 1024).toFixed(1)} kB`

/**
 * What a model is given: the tool's description and input schema, generated
 * from the catalog, and how to wire them. The point of a closed catalog is
 * that this is all a model needs to compose UI in your theme.
 */
export function ForAi() {
  const [snippet, setSnippet] = React.useState<Snippet>('aisdk')
  const description = React.useMemo(() => showUiToolDescription(), [])
  const schema = React.useMemo(() => JSON.stringify(showUiInputSchema(), null, 2), [])

  return (
    <div className="mx-auto max-w-4xl space-y-10 px-6 py-8">
      <header className="space-y-2">
        <h2 className="text-lg font-semibold text-pg-ink">For AI</h2>
        <p className="max-w-2xl text-sm leading-relaxed text-pg-ink-2">
          A model composes UI by calling one tool, <code className="font-pg-mono text-pg-ink">{SHOW_UI_TOOL}</code>,
          with a tree of components from the closed catalog. It never writes
          colours, classes or code, so whatever it composes draws in your theme,
          in light and dark. The description and schema below are generated
          from the catalog: add a component and they follow.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        <Stat label="Catalog components" value={String(CATALOG_COUNT)} />
        <Stat label="Tool description" value={kb(description)} />
        <Stat label="Strict schema" value={kb(schema)} />
        <Stat label="Limits" value={`${LIMITS.nodes} · ${LIMITS.depth} · ${LIMITS.children}`} />
      </div>
      <p className="-mt-7 text-2xs text-pg-ink-3">
        Limits: elements per tree, levels deep, children per element.
      </p>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-pg-ink">Wire it up</h3>
          <Segmented<Snippet>
            label="Snippet"
            value={snippet}
            onChange={setSnippet}
            options={[
              { value: 'aisdk', label: 'AI SDK' },
              { value: 'anthropic', label: 'Anthropic SDK' },
              { value: 'render', label: 'Render' },
            ]}
          />
        </div>
        <CodeBlock code={SNIPPETS[snippet]} />
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-pg-ink">Tool description</h3>
        <p className="text-xs text-pg-ink-3">
          Documents the common components inline, so most answers need no
          lookup. Pair it with the loose schema (the tree's shape only) and
          let the catalog check send issues back: the model fixes them in one
          retry.
        </p>
        <CodeBlock code={description} />
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-pg-ink">Strict input schema</h3>
        <p className="text-xs text-pg-ink-3">
          <code className="font-pg-mono">tree.schema(genUiCatalog)</code> from{' '}
          <code className="font-pg-mono">@intentface/ui/generative</code>: every
          component and prop as JSON Schema. Precise but large: use it for
          structured-output modes or offline evaluation rather than on every
          chat request.
        </p>
        <CodeBlock code={schema} />
      </section>
    </div>
  )
}
