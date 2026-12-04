import * as React from 'react'
import { ArrowRight, ArrowSquareOut, GithubLogo } from '@phosphor-icons/react'
import { markdown } from '@intentface/ui/generative'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import {
  GENUI_EXAMPLE_ORDER,
  GENUI_EXAMPLES,
  type GenUiExample,
} from '@/components/genui/examples'
import { GenUiView } from '@/components/genui/genui-view'
import { SAMPLE_ELEMENTS } from '@/components/genui/sample-view'
import { ThemeScope } from '@/components/view'
import { themeToScopedTokens } from '@/lib/theme-tokens'
import { cn } from '@/lib/utils'
import { familyLabel, loadFont } from '../lib/fonts'
import { parsePartialJson } from '../lib/partial-json'
import { PRESETS } from '../lib/presets'
import { IntentfaceUIMark } from '../ui/intentface-ui-mark'
import type { SurfaceMode } from './surface'
import { useStreamedSpec } from './use-stream'

export const REPO = 'https://github.com/Intentface/ui-elements'
const NO_DATA = {}

/** A view of the sample's elements under `root`, in the order a model writes them. */
function view(root: GenUiExample['elements'][string]): GenUiExample {
  const elements: GenUiExample['elements'] = {}
  const take = (key: string, element = SAMPLE_ELEMENTS[key]) => {
    if (!element || elements[key]) return
    elements[key] = element
    element.children?.forEach((child) => take(child))
  }
  take('root', root)
  return { v: 1, root: 'root', elements }
}

/* ── When a demo plays ─────────────────────────────────────────────────
   Only while it is on screen, and never for a reader who asked for less
   motion: they see each demo's finished state. */

function useReducedMotion(): boolean {
  return React.useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia('(prefers-reduced-motion: reduce)')
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => false,
  )
}

function useOnScreen<T extends HTMLElement>() {
  const ref = React.useRef<T>(null)
  const [seen, setSeen] = React.useState(false)
  React.useEffect(() => {
    const element = ref.current
    if (!element) return
    const io = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), {
      threshold: 0.25,
    })
    io.observe(element)
    return () => io.disconnect()
  }, [])
  return [ref, seen] as const
}

/* ── The gallery, drifting ─────────────────────────────────────────── */

type CatalogType = (typeof GENUI_EXAMPLE_ORDER)[number]

/** Three columns of the catalog's own examples, picked to differ in height. */
const DRIFT: readonly { seconds: number; back?: boolean; types: readonly CatalogType[] }[] = [
  { seconds: 70, types: ['Metric', 'Checklist', 'Quote', 'Spark', 'KeyValue', 'Rating'] },
  { seconds: 90, back: true, types: ['Timeline', 'Statement', 'Progress', 'Profile', 'Funnel'] },
  { seconds: 80, types: ['Callout', 'Badge', 'LinkCard', 'Delta', 'AvatarGroup', 'CalendarEvent'] },
]

function DriftTiles({ types }: { types: readonly CatalogType[] }) {
  return (
    <div>
      {types.map((type) => (
        <div key={type} className="pb-1.5">
          <div className="pg-tile @container bg-pg-panel p-6">
            <GenUiView spec={GENUI_EXAMPLES[type].example} data={NO_DATA} inheritTheme />
          </div>
        </div>
      ))}
    </div>
  )
}

/** The component gallery as the page's picture: real components, slowly passing. */
function Drift() {
  const [ref, seen] = useOnScreen<HTMLDivElement>()
  return (
    <div
      ref={ref}
      aria-hidden
      inert
      data-idle={seen ? undefined : ''}
      className="pg-tile grid h-full grid-cols-2 gap-1.5 @5xl:grid-cols-3"
    >
      {DRIFT.map((column, index) => (
        <div
          key={column.seconds}
          className={cn('min-w-0', index === 2 && 'hidden @5xl:block')}
        >
          <div
            className={cn('pg-drift', column.back && 'pg-drift-back')}
            style={{ '--pg-drift-s': `${column.seconds}s` } as React.CSSProperties}
          >
            {/* Twice over, so the column's end meets its own start. */}
            <DriftTiles types={column.types} />
            <DriftTiles types={column.types} />
          </div>
        </div>
      ))}
    </div>
  )
}

/* ── Streaming ─────────────────────────────────────────────────────── */

const STREAM_VIEW = view({ type: 'Stack', props: {}, children: ['summary', 'metrics'] })
const STREAM_PACE = { charsPerSecond: 240, minMs: 3600 }
const STREAM_REST_MS = 2600
const FADE_MS = 300

/** A view written by a model, over and over: skeletons first, then the content. */
function StreamDemo() {
  const [ref, seen] = useOnScreen<HTMLDivElement>()
  const still = useReducedMotion()
  const stream = useStreamedSpec(STREAM_VIEW, STREAM_PACE)
  const [leaving, setLeaving] = React.useState(false)
  const replay = React.useEffectEvent(() => {
    setLeaving(false)
    stream.play()
  })
  const first = stream.key === 'run-0'
  React.useEffect(() => {
    if (!seen || still || stream.streaming) return
    // The first run starts at once; later ones let the finished view rest.
    const rest = first ? 0 : STREAM_REST_MS
    const leave = window.setTimeout(() => setLeaving(true), rest)
    const start = window.setTimeout(replay, rest + (first ? 0 : FADE_MS))
    return () => {
      window.clearTimeout(leave)
      window.clearTimeout(start)
    }
  }, [seen, still, stream.streaming, first])

  return (
    <div
      ref={ref}
      className="pg-fade-bottom flex h-full w-full max-w-xl flex-col overflow-hidden @lg:justify-center @lg:[mask-image:none]"
    >
      <div
        ref={stream.stage}
        className={cn(
          '@container grid grid-cols-[minmax(0,1fr)] content-start transition-opacity duration-300',
          leaving && !first && 'opacity-0',
        )}
      >
        <GenUiView
          key={stream.key}
          spec={stream.spec}
          data={NO_DATA}
          streaming={stream.streaming || undefined}
          inheritTheme
        />
      </div>
    </div>
  )
}

/* ── Markdown ──────────────────────────────────────────────────────── */

const MARKDOWN_VIEW = view({ type: 'Stack', props: {}, children: ['summary', 'facts', 'todo'] })
const MARKDOWN_TEXT = markdown.tree(MARKDOWN_VIEW as never, genUiCatalog)

/** One tree, drawn and as Markdown, a soft edge passing between the two. */
function MarkdownDemo() {
  const [ref, seen] = useOnScreen<HTMLDivElement>()
  return (
    <div ref={ref} data-idle={seen ? undefined : ''} className="pg-wipe h-full w-full">
      <div className="pg-wipe-drawn flex items-center justify-center p-8 @2xl:p-12">
        <div className="@container w-full max-w-md">
          <GenUiView spec={MARKDOWN_VIEW} data={NO_DATA} inheritTheme />
        </div>
      </div>
      <div className="pg-wipe-text flex items-center justify-center p-8 @2xl:p-12">
        <pre
          aria-label="The same view as Markdown"
          className="m-0 w-full max-w-md font-pg-mono text-xs leading-relaxed whitespace-pre-wrap text-pg-ink-2"
        >
          {MARKDOWN_TEXT}
        </pre>
      </div>
    </div>
  )
}

/* ── JSON to UI ────────────────────────────────────────────────────── */

const JSON_MAX_MS = 4500
const JSON_VIEWS = [
  view(SAMPLE_ELEMENTS.won),
  view(SAMPLE_ELEMENTS.todo),
  view(SAMPLE_ELEMENTS.plan),
  view(SAMPLE_ELEMENTS.facts),
].map((spec) => {
  const text = JSON.stringify(spec, null, 2)
  // A model's pace, but no tree takes longer than this to write.
  return { spec, text, rate: Math.max(150, text.length / (JSON_MAX_MS / 1000)) }
})
const JSON_REST_MS = 2200

/** Keys quiet, values in ink: enough to read a tree by. */
function JsonText({ text }: { text: string }) {
  const parts = text.match(/"(?:[^"\\]|\\.)*"?(?=\s*:)|"(?:[^"\\]|\\.)*"?|[^"]+/g) ?? []
  let offset = 0
  return parts.map((part) => {
    const at = offset
    offset += part.length
    const value = part.startsWith('"') && !/^\s*:/.test(text.slice(offset))
    return (
      <span key={at} className={value ? 'text-pg-ink' : undefined}>
        {part}
      </span>
    )
  })
}

/** A tree typed out on the left, drawn on the right as far as it has been written. */
function JsonDemo() {
  const [ref, seen] = useOnScreen<HTMLDivElement>()
  const still = useReducedMotion()
  const [at, setAt] = React.useState({ index: 0, written: 0, leaving: false })
  React.useEffect(() => {
    if (!seen || still) return
    let frame = 0
    let index = 0
    let start = performance.now()
    const typing = (index: number) =>
      (JSON_VIEWS[index].text.length / JSON_VIEWS[index].rate) * 1000
    const tick = (now: number) => {
      let elapsed = now - start
      if (elapsed > typing(index) + JSON_REST_MS + FADE_MS) {
        index = (index + 1) % JSON_VIEWS.length
        start = now
        elapsed = 0
      }
      const { text, rate } = JSON_VIEWS[index]
      const written = Math.min(text.length, Math.floor((elapsed / 1000) * rate))
      const leaving = elapsed > typing(index) + JSON_REST_MS
      setAt((was) =>
        was.index === index && was.written === written && was.leaving === leaving
          ? was
          : { index, written, leaving },
      )
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [seen, still])

  const { spec, text } = JSON_VIEWS[at.index]
  const whole = still || at.written >= text.length
  const shown = whole ? text : text.slice(0, at.written)
  return (
    <div
      ref={ref}
      className="grid w-full max-w-2xl grid-cols-1 items-center gap-6 @lg:grid-cols-2 @lg:gap-10"
    >
      {/* The tree as text: a block of its own, its newest lines at the foot. */}
      <div className="pg-tile-inner flex h-36 min-w-0 flex-col justify-end overflow-hidden bg-pg-field p-5 @lg:h-80">
        <pre
          className={cn(
            'pg-fade-top m-0 flex max-h-full flex-col justify-end overflow-hidden font-pg-mono text-xs leading-relaxed whitespace-pre text-pg-ink-3 transition-opacity duration-300',
            at.leaving && 'opacity-0',
          )}
        >
          <code>
            <JsonText text={shown} />
            {!whole && <span className="pg-caret" />}
          </code>
        </pre>
      </div>
      <div
        className={cn(
          '@container min-w-0 transition-opacity duration-300',
          at.leaving && 'opacity-0',
        )}
      >
        <GenUiView
          key={at.index}
          spec={whole ? spec : parsePartialJson(shown)}
          data={NO_DATA}
          streaming={!whole || undefined}
          inheritTheme
        />
      </div>
    </div>
  )
}

/* ── Theme tokens ──────────────────────────────────────────────────── */

const TOKEN_VIEW = view({
  type: 'Card',
  props: { title: 'Pipeline', description: 'Sales, Q4 2026' },
  children: ['won', 'progress'],
})
const THEME_MS = 3200
/**
 * The preset themes, all at the first one's type size and spacing: what
 * changes from one to the next is colour, face, corner and depth, so the
 * view keeps its size and only its dress changes.
 */
const DRESSES = PRESETS.map(({ theme }) => ({
  ...theme,
  typography: {
    ...theme.typography,
    scale: PRESETS[0].theme.typography.scale,
    baseSizeRem: PRESETS[0].theme.typography.baseSizeRem,
  },
  spacing: PRESETS[0].theme.spacing,
}))
/** The tokens read out beside the view: the ones a theme is known by. */
const SHOWN_TOKENS = [
  '--td-bg',
  '--td-surface',
  '--td-text',
  '--td-accent',
  '--td-corner',
  '--td-card-border-width',
  '--td-heading-font',
] as const
const isColour = (value: string) => /^(#|rgb|hsl|oklch|color)/.test(value)

/** The view in one preset's theme, filling the frame. */
function ThemedLayer({
  index,
  mode,
  entering,
}: {
  index: number
  mode: SurfaceMode
  entering: boolean
}) {
  return (
    <ThemeScope
      theme={DRESSES[index]}
      mode={mode}
      className={cn(
        'pg-themed @container flex flex-col justify-center overflow-hidden p-5',
        entering && 'pg-themed-in',
      )}
    >
      <GenUiView spec={TOKEN_VIEW} data={NO_DATA} inheritTheme />
    </ThemeScope>
  )
}

/**
 * One view in a neutral frame, re-dressed by each preset theme in turn, and
 * beside it the tokens that changed: nothing else did.
 */
function TokensDemo({ mode }: { mode: SurfaceMode }) {
  const [ref, seen] = useOnScreen<HTMLDivElement>()
  const still = useReducedMotion()
  const [index, setIndex] = React.useState(0)
  React.useEffect(() => {
    if (!seen || still) return
    for (const theme of DRESSES) {
      loadFont(theme.typography.headingFont)
      loadFont(theme.typography.bodyFont)
    }
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % DRESSES.length), THEME_MS)
    return () => window.clearInterval(timer)
  }, [seen, still])
  const before = (index + DRESSES.length - 1) % DRESSES.length
  const theme = DRESSES[index]
  const tokens = React.useMemo(
    () => themeToScopedTokens(theme, { dark: mode === 'dark' }) as Record<string, string>,
    [theme, mode],
  )
  return (
    <div
      ref={ref}
      className="grid w-full max-w-3xl grid-cols-1 items-center justify-center gap-8 @lg:grid-cols-[auto_auto]"
    >
      {/* One size whatever the theme: the frame is fixed, the view centred in it. */}
      <div className="pg-device mx-auto grid h-[22rem] w-full max-w-88 grid-cols-[minmax(0,1fr)] @lg:w-88">
        {/* The theme before stays under the new one while it sweeps in. */}
        <ThemedLayer key={before} index={before} mode={mode} entering={false} />
        <ThemedLayer key={index} index={index} mode={mode} entering />
      </div>
      <dl className="m-0 hidden grid-cols-[auto_6.5rem] items-center gap-x-4 gap-y-2.5 font-pg-mono text-xs @lg:grid">
        {SHOWN_TOKENS.map((name) => {
          const value = tokens[name] ?? ''
          return (
            <React.Fragment key={name}>
              <dt className="whitespace-nowrap text-pg-ink-3">{name}</dt>
              <dd className="m-0 flex items-center gap-1.5 whitespace-nowrap text-pg-ink">
                {isColour(value) && (
                  <span
                    className="size-2.5 shrink-0 rounded-full border border-pg-line-strong"
                    style={{ background: value }}
                  />
                )}
                {name === '--td-heading-font' ? familyLabel(value) : value}
              </dd>
            </React.Fragment>
          )
        })}
      </dl>
    </div>
  )
}

/** A link in running text: the text's own colour, underlined. */
export function Linked({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="rounded-sm text-inherit underline decoration-pg-line-strong decoration-1 underline-offset-4 outline-none hover:text-pg-ink hover:decoration-pg-ink focus-visible:ring-2 focus-visible:ring-pg-accent"
    >
      {children}
    </a>
  )
}

/* ── The page ──────────────────────────────────────────────────────── */

/** A feature: its demo on a stage of fixed height, and what it is below. */
function Feature({
  title,
  children,
  demo,
  flush,
}: {
  title: string
  children: React.ReactNode
  demo: React.ReactNode
  /** The demo fills the stage edge to edge. */
  flush?: boolean
}) {
  return (
    <section className="pg-tile flex flex-col bg-pg-panel">
      <div
        className={cn(
          '@container flex h-[26rem] items-center justify-center overflow-hidden @5xl:h-[34rem]',
          flush ? 'pg-tile-inner m-2 mb-0 h-[25.5rem] @5xl:h-[33.5rem]' : 'p-8 @2xl:p-12 @5xl:p-20',
        )}
      >
        {demo}
      </div>
      <p className="m-0 max-w-2xl px-8 pt-4 pb-8 text-xl text-pretty leading-snug text-pg-ink-3 @2xl:px-12 @2xl:pb-12 @2xl:text-2xl @5xl:px-16 @5xl:pb-16">
        <strong className="font-medium text-pg-ink">{title}</strong> {children}
      </p>
    </section>
  )
}

/**
 * The front page: what the library is, who makes it, and its four ideas,
 * each shown at work. Laid out as the gallery is: filled blocks on a ground
 * a step off the page, no lines drawn.
 */
export function Introduction({
  mode,
  onOpenPlayground,
}: {
  mode: SurfaceMode
  onOpenPlayground: () => void
}) {
  return (
    <div className="pg-gallery grid min-h-full grid-cols-1 content-start gap-1.5 p-1.5">
      <div className="grid grid-cols-1 gap-1.5 @4xl:h-[min(52rem,100cqh)] @4xl:min-h-[36rem] @4xl:grid-cols-[minmax(26rem,2fr)_4fr]">
        <header className="pg-tile flex flex-col justify-end gap-8 bg-pg-panel p-8 pt-24 @2xl:p-12 @2xl:pt-24 @5xl:p-16">
          <IntentfaceUIMark state="draw" size={56} speed={1.2} label="" />
          <h1 className="m-0 font-(family-name:--td-heading-font) text-4xl leading-[1.05] font-medium tracking-tight text-pg-ink-3 @2xl:text-5xl">
            <span className="text-pg-ink">Intentface UI&nbsp;Elements.</span>
            <br />
            Components for generative&nbsp;UI.
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={REPO}
              target="_blank"
              rel="noreferrer"
              className="td-btn td-btn-default td-btn-lg no-underline"
            >
              <GithubLogo size={16} weight="fill" />
              GitHub repo
            </a>
            <button
              type="button"
              onClick={onOpenPlayground}
              className="td-btn td-btn-secondary td-btn-lg"
            >
              Playground
              <ArrowRight size={14} />
            </button>
          </div>
        </header>
        <div className="h-[28rem] min-h-0 @4xl:h-auto">
          <Drift />
        </div>
      </div>

      <section className="pg-tile bg-pg-panel p-8 @2xl:p-12 @5xl:px-16 @5xl:py-28">
        <p className="m-0 max-w-3xl text-xl leading-snug text-pg-ink-3 @2xl:text-2xl">
          <span className="text-pg-ink">
            UI Elements is the opinionated component library we build Intentface
            products with, including everything on{' '}
            <Linked href="https://www.intentface.com/latch">Latch</Linked>, our agentic engine.
          </span>{' '}
          It implements the headless{' '}
          <Linked href="https://ui.intentface.com">Intentface UI</Linked> chat
          components and <Linked href="https://base-ui.com/">Base UI</Linked>{' '}
          as themeable components, and draws tool calls streamed by the{' '}
          <Linked href="https://ai-sdk.dev/">Vercel AI SDK</Linked>. As with{' '}
          <Linked href="https://ui.shadcn.com/">shadcn/ui</Linked>, you copy
          the source into your project and own it. Open source under MIT.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-1.5 @4xl:grid-cols-2">
        <Feature title="It streams without layout shift." demo={<StreamDemo />}>
          Each component holds its place as a skeleton while the model writes it.
        </Feature>
        <Feature title="Every view is also Markdown." demo={<MarkdownDemo />} flush>
          The same tree can be copied, exported or read back by a model as text.
        </Feature>
        <Feature title="A model draws it with one tool call." demo={<JsonDemo />}>
          It sends a JSON tree from a closed catalog of {GENUI_EXAMPLE_ORDER.length}{' '}
          components, and your theme decides how it looks.
        </Feature>
        <Feature title="One theme restyles every component." demo={<TokensDemo mode={mode} />}>
          A small definition compiles to tokens for colour, type, space and
          shape, in light and dark.
        </Feature>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-pg-ink-3">
        <span>MIT. Made by Intentface.</span>
        <span className="flex items-center gap-5">
          <a href={REPO} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-pg-ink-2 no-underline hover:text-pg-ink">
            GitHub
            <ArrowSquareOut size={11} />
          </a>
          <a href="https://ui.intentface.com" target="_blank" rel="noreferrer" className="flex items-center gap-1 text-pg-ink-2 no-underline hover:text-pg-ink">
            Intentface UI
            <ArrowSquareOut size={11} />
          </a>
        </span>
      </footer>
    </div>
  )
}
