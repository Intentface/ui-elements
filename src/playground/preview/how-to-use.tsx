import * as React from 'react'
import { Check, Copy, GithubLogo } from '@phosphor-icons/react'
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
import { Linked, REPO } from './introduction'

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
        className="absolute top-3 right-3"
      >
        {isCopied ? <Check size={12} weight="bold" /> : <Copy size={12} />}
        {isCopied ? 'Copied' : 'Copy'}
      </Button>
      <pre className="pg-tile-inner pg-scroll m-0 max-h-[30rem] overflow-auto bg-pg-field p-5 pt-12 font-pg-mono text-xs leading-relaxed text-pg-ink-2">
        {code}
      </pre>
    </div>
  )
}

/** What to hand a coding agent so it brings the library into a project. */
const AGENT_PROMPT = `Clone ${REPO} next to this project and read its README.md, AGENTS.md and docs/ (architecture.md, composing-views.md, theme-tokens.md).

Then bring UI Elements into this project the way shadcn/ui is used: copy the code in, do not add it as a dependency.
1. Copy shared/lib (theme tokens, the catalog, the show_ui tool) and src/components (view widgets, genui renderers, icons), and install @intentface/ui.
2. Mount ViewComponentStyles once and wrap the app in ThemeScope with a theme.
3. Give the model the show_ui tool (showUiToolDescription, showUiLooseInputSchema), check each call with checkShowUiInput and send issues back to the model.
4. Render the tool's input with GenUiView, passing streaming while the call is still being written.

Keep the library's rules: colours only through --td-* tokens, spacing through space(n), and a closed catalog.`

/** Copies the prompt to hand a coding agent. */
function AgentPrompt() {
  const { copy, isCopied } = useCopy()
  return (
    <button type="button" onClick={() => copy(AGENT_PROMPT)} className="td-btn td-btn-default td-btn-lg">
      {isCopied ? <Check size={14} weight="bold" /> : <Copy size={14} />}
      {isCopied ? 'Copied' : 'Copy the prompt'}
    </button>
  )
}

/** A part of the guide: what it is in a sentence or two, then the thing itself. */
function Part({
  title,
  children,
  actions,
  code,
}: {
  title: string
  children: React.ReactNode
  actions?: React.ReactNode
  code: string
}) {
  return (
    <section className="pg-tile flex min-w-0 flex-col gap-8 bg-pg-panel p-8 @5xl:p-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="m-0 max-w-2xl text-xl leading-snug text-pretty text-pg-ink-3 @2xl:text-2xl">
          <strong className="font-medium text-pg-ink">{title}</strong> {children}
        </p>
        {actions}
      </div>
      <CodeBlock code={code} />
    </section>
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
 * that this is all a model needs to compose UI in your theme. Laid out as
 * the introduction is: filled blocks on the gallery's ground.
 */
export function HowToUse() {
  const [snippet, setSnippet] = React.useState<Snippet>('aisdk')
  const description = React.useMemo(() => showUiToolDescription(), [])
  const schema = React.useMemo(() => JSON.stringify(showUiInputSchema(), null, 2), [])

  return (
    <div className="pg-gallery grid min-h-full grid-cols-1 content-start gap-1.5 p-1.5">
      <header className="pg-tile bg-pg-panel p-8 pt-24 @2xl:p-12 @2xl:pt-32 @5xl:p-16 @5xl:pt-40">
        <h1 className="m-0 max-w-4xl font-(family-name:--td-heading-font) text-3xl leading-[1.1] font-medium tracking-tight text-pretty text-pg-ink-3 @2xl:text-5xl">
          <span className="text-pg-ink">
            A model composes UI by calling one tool,{' '}
            <code className="font-pg-mono text-[0.85em] tracking-normal">{SHOW_UI_TOOL}</code>.
          </span>{' '}
          It never writes colours, classes or code, so what it composes draws
          in your theme.
        </h1>
        <p className="m-0 mt-6 max-w-2xl text-lg leading-snug text-pretty text-pg-ink-2 @2xl:text-xl">
          The quickest way in: clone the repo and give it to your coding agent.
          The prompt tells it what to copy and how to wire the tool.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <AgentPrompt />
          <a
            href={REPO}
            target="_blank"
            rel="noreferrer"
            className="td-btn td-btn-secondary td-btn-lg no-underline"
          >
            <GithubLogo size={16} weight="fill" />
            GitHub repo
          </a>
        </div>
        <p className="m-0 mt-10 text-sm text-pg-ink-3 tabular-nums">
          {CATALOG_COUNT} components · {kb(description)} tool description · {kb(schema)} strict
          schema · a tree holds up to {LIMITS.nodes} elements, {LIMITS.depth} levels deep,{' '}
          {LIMITS.children} children each
        </p>
      </header>

      <Part
        title="Wire it up."
        code={SNIPPETS[snippet]}
        actions={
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
        }
      >
        Give the model the tool with the{' '}
        <Linked href="https://ai-sdk.dev/">Vercel AI SDK</Linked> or the Anthropic
        SDK, then draw its input with <code className="font-pg-mono text-[0.85em]">GenUiView</code>{' '}
        while it streams.
      </Part>

      <div className="grid grid-cols-1 gap-1.5 @4xl:grid-cols-2">
        <Part title="The tool description." code={description}>
          It documents the common components inline. Pair it with the loose
          schema and send the catalog check&rsquo;s issues back: the model
          fixes them in one retry.
        </Part>
        <Part title="The strict input schema." code={schema}>
          Every component and prop as JSON Schema. It is precise but large, so
          use it for structured output or offline evaluation, not on every
          chat request.
        </Part>
      </div>
    </div>
  )
}
