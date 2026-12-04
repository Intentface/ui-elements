import * as React from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDownRight,
  ArrowUpRight,
  CaretDown,
  CaretRight,
  CheckCircle,
  Info,
  Warning,
  WarningCircle,
} from '@/components/icons'
import type { TreeNode } from '@intentface/ui/generative'
import {
  type DeltaItem,
  DeltaGood,
  DistributionKind,
  type GenUiCatalog,
  Gap,
  isRichRow,
  metricChanges,
  RATING_STARS,
  Size,
  SparkKind,
  SplitSide,
  StackDirection,
  StatementSize,
  Tone,
} from '@shared/lib/genui/catalog'
import { InlineKind, parseInline } from '@shared/lib/genui/inline'
import { cn } from '@/lib/utils'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Progress,
  Rating,
  Separator,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Typography,
  Count,
} from '@/components/view'
import { Alert, AlertDescription, AlertTitle } from '@/components/view/alert'
import { GenUiDataTable } from './data-table'
import { formatNumber } from './format'
import { Heatmap } from './heatmap'
import { BoxPlot } from './box-plot'
import { Funnel } from './funnel'
import {
  CalendarEvent,
  Checklist,
  CodeBlock,
  Comparison,
  LinkCard,
  PageHeader,
  Profile,
  Quote,
  Spark,
} from './objects'
import { ChatMessage, EmailPreview, SocialPost } from './previews'
import { Calendar } from './calendar'
import { GenUiIcon } from './icons'
import { UploadPicture, ViewImage } from './image'
import { AvatarGroup, Chip, InitialsAvatar, RowView } from './row'
import { Prose } from './prose'
import { NewTab, ToneWord } from './said'
import { ToneBadge } from './tone-badge'

type ReadyNode = Extract<TreeNode<GenUiCatalog>, { status: 'ready' }>
export type GenUiType = ReadyNode['type']
type NodeOf<T extends GenUiType> = Extract<ReadyNode, { type: T }>

export interface RendererProps {
  node: ReadyNode
  /** The node's children, already rendered. */
  children?: React.ReactNode
}

type Renderer<T extends GenUiType> = (props: {
  node: NodeOf<T>
  children?: React.ReactNode
}) => React.ReactNode

// recharts is large and only charts need it.
const GenUiChart = React.lazy(() =>
  import('./chart').then((m) => ({ default: m.GenUiChart })),
)
const GenUiScatter = React.lazy(() =>
  import('./chart').then((m) => ({ default: m.GenUiScatter })),
)
const GenUiHistogram = React.lazy(() =>
  import('./analytics-charts').then((m) => ({ default: m.GenUiHistogram })),
)
const GenUiTreemap = React.lazy(() =>
  import('./analytics-charts').then((m) => ({ default: m.GenUiTreemap })),
)
const GenUiFlow = React.lazy(() =>
  import('./analytics-charts').then((m) => ({ default: m.GenUiFlow })),
)

/** What holds a chart's place while the chart library loads. */
const CHART_LOADING = (
  <div className="h-64 animate-pulse rounded-(--td-corner) bg-(--td-surface)" />
)

// One gap between panels, whatever lays them out: a Stack, a Grid, a Split
// and a card's own content all default to PANEL_GAP, so the space beside a
// card is the space under it without the view having to say so.
const PANEL_GAP = 'gap-[calc(var(--td-space)*3)]'
// On every element whose direct children are nodes. The chat's arrival
// motion (src/index.css) is addressed through it, so a node animates in
// without a wrapper of its own getting between it and its layout parent.
const KIDS = 'genui-kids'
const GAP_CLASS: Record<Gap, string> = {
  [Gap.Small]: 'gap-[calc(var(--td-space)*1.5)]',
  [Gap.Medium]: PANEL_GAP,
  [Gap.Large]: 'gap-[calc(var(--td-space)*6)]',
}

// A Grid with a column count is a wrapping row whose children grow: `columns`
// is the most that sit side by side, FILL_MIN the narrowest a child may get
// before the row breaks. Because children grow, a broken row still fills its
// width (three tiles become two and one wide, never two and a hole). Widths
// are the container's, not the window's: a view is often a split pane.
const FILL_MIN: Record<number, string> = { 2: '14rem', 3: '11rem', 4: '10rem' }
const GAP_SIZE: Record<Gap, string> = {
  [Gap.Small]: 'calc(var(--td-space) * 1.5)',
  [Gap.Medium]: 'calc(var(--td-space) * 3)',
  [Gap.Large]: 'calc(var(--td-space) * 6)',
}

const ALERT_VARIANT = {
  [Tone.Neutral]: 'default',
  [Tone.Accent]: 'default',
  [Tone.Success]: 'success',
  [Tone.Warning]: 'warning',
  [Tone.Danger]: 'destructive',
} as const

const CALLOUT_ICON = {
  [Tone.Neutral]: Info,
  [Tone.Accent]: Info,
  [Tone.Success]: CheckCircle,
  [Tone.Warning]: Warning,
  [Tone.Danger]: WarningCircle,
} as const

const text = (value: unknown) =>
  value === null || value === undefined ? '' : String(value)

/** Whether a row leads with something: 0 and false are leads, '' is not. */
const hasLead = (lead: unknown) =>
  lead !== undefined && lead !== null && lead !== ''

const PANEL_TONE_CLASS: Record<Tone, string> = {
  [Tone.Neutral]: '',
  [Tone.Accent]: 'td-panel-accent',
  [Tone.Success]: 'td-panel-success',
  [Tone.Warning]: 'td-panel-warning',
  [Tone.Danger]: 'td-panel-danger',
}

/**
 * A metric's change as shown: which way the arrow points, and the words
 * without their sign (the arrow carries it). A number is shown as it is,
 * never in the value's `format`: a change of -2.1 beside a percent value is
 * 2.1 points, and as a percent it would read 210%.
 */
export function metricDelta(delta: number | string): {
  direction?: 'up' | 'down'
  label: string
} {
  if (typeof delta === 'number') {
    return {
      direction: delta > 0 ? 'up' : delta < 0 ? 'down' : undefined,
      label: formatNumber(Math.abs(delta)),
    }
  }
  const sign = delta.trim()[0]
  const direction =
    sign === '+' ? 'up' : sign === '-' || sign === '−' ? 'down' : undefined
  return {
    direction,
    label: direction ? delta.trim().slice(1).trim() : delta,
  }
}

function Split({ node, children }: Parameters<Renderer<'Split'>>[0]) {
  // Container width, not the window: a view is often a split pane itself.
  return (
    <div className="@container">
      <div
        className={cn(
          // The columns stand as tall as each other: a card in the main
          // column fills down to the foot of the rail beside it.
          'grid grid-cols-1',
          KIDS,
          PANEL_GAP,
          node.props.side === SplitSide.Start
            ? '@3xl:grid-cols-[18rem_minmax(0,1fr)]'
            : '@3xl:grid-cols-[minmax(0,1fr)_18rem]',
        )}
      >
        {children}
      </div>
    </div>
  )
}

function Stack({ node, children }: Parameters<Renderer<'Stack'>>[0]) {
  const { direction, gap } = node.props
  return (
    <div
      className={cn(
        'flex min-w-0',
        KIDS,
        direction === StackDirection.Horizontal
          ? 'flex-row flex-wrap items-start'
          : 'flex-col',
        GAP_CLASS[gap ?? Gap.Medium],
      )}
    >
      {children}
    </div>
  )
}

function Grid({ node, children }: Parameters<Renderer<'Grid'>>[0]) {
  const { columns, gap } = node.props
  const count = columns === undefined ? undefined : Math.round(columns)
  const size = gap ?? Gap.Medium
  if (count === undefined) {
    return (
      <div
        className={cn('grid', KIDS, GAP_CLASS[size])}
        style={{
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 12rem), 1fr))',
        }}
      >
        {children}
      </div>
    )
  }
  return (
    <div
      className={cn('td-fill', KIDS, GAP_CLASS[size])}
      style={
        {
          '--td-fill-columns': count,
          '--td-fill-gap': GAP_SIZE[size],
          '--td-fill-min': FILL_MIN[count] ?? '100%',
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  )
}

/** How tall a card's content may grow under `maxHeight`, before it folds. */
const CARD_MAX_HEIGHT: Record<Size, string> = {
  [Size.Small]: '12rem',
  [Size.Medium]: '20rem',
  [Size.Large]: '32rem',
}

/**
 * A card's content held to a height. Past it the content fades out above a
 * button that shows the rest; content that fits draws as it would without
 * the cap, with no button. Whether it fits is measured, since the same card
 * holds three lines one day and thirty the next, and it is measured again as
 * the content or the card's width changes (a view streams in; a pane is
 * dragged wider).
 */
function CardFold({
  size,
  children,
}: {
  size: Size
  children: React.ReactNode
}) {
  const [overflows, setOverflows] = React.useState(false)
  const [open, setOpen] = React.useState(false)
  // Read by the observer, which outlives a render: open, the content has no
  // cap to overflow, and the button must stay to fold it again.
  const openRef = React.useRef(false)
  const id = React.useId()
  const measure = React.useCallback((body: HTMLDivElement | null) => {
    if (!body || typeof ResizeObserver === 'undefined') return
    const check = () => {
      if (!openRef.current) {
        setOverflows(body.scrollHeight > body.clientHeight + 1)
      }
    }
    const observer = new ResizeObserver(check)
    // The box, for its width; what is in it, for content that grows while
    // the box stays at its cap.
    observer.observe(body)
    if (body.firstElementChild) observer.observe(body.firstElementChild)
    check()
    return () => observer.disconnect()
  }, [])
  const toggle = (next: boolean) => {
    openRef.current = next
    setOpen(next)
  }
  const folded = overflows && !open
  return (
    <>
      <div
        ref={measure}
        id={id}
        className="td-panel-fold"
        data-folded={folded || undefined}
        data-open={open || undefined}
        style={{ '--td-panel-max': CARD_MAX_HEIGHT[size] } as React.CSSProperties}
        // A link the reader tabs to under the fold opens it, rather than
        // taking focus where it cannot be seen.
        onFocus={(event) => {
          if (!folded) return
          const fold = event.currentTarget.getBoundingClientRect()
          const target = event.target.getBoundingClientRect()
          if (target.bottom > fold.bottom) toggle(true)
        }}
      >
        {children}
      </div>
      {overflows && (
        <button
          type="button"
          className="td-panel-more"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => toggle(!open)}
        >
          {open ? 'Show less' : 'Show more'}
          <CaretDown
            size={12}
            weight="bold"
            aria-hidden="true"
            className="td-panel-more-caret"
          />
        </button>
      )}
    </>
  )
}

/**
 * Where a card's tabs go when a Tabs is the first thing in a titled card: on
 * the title's line, at its end, so the card reads as one panel with views to
 * switch between, not a panel with a second header inside it.
 */
const CardTabsContext = React.createContext<{ tabs: string; slot: HTMLElement | null } | null>(
  null,
)

function GenUiCard({ node, children }: Parameters<Renderer<'Card'>>[0]) {
  const { title, description, tone, badge, badgeTone, footer, image, maxHeight } =
    node.props
  const first = node.children[0]
  const tabsFirst = Boolean(title) && first?.type === 'Tabs'
  const [tabSlot, setTabSlot] = React.useState<HTMLElement | null>(null)
  const content = node.children.length > 0 && (
    <CardContent className={cn('flex flex-col', KIDS, PANEL_GAP)}>
      {children}
    </CardContent>
  )
  const ToneIcon =
    tone && tone !== Tone.Neutral ? CALLOUT_ICON[tone] : undefined
  const heading = title && (
    <CardTitle className="td-panel-title">
      {/* A toned card says its tone as a callout does: the icon. */}
      {ToneIcon && (
        <ToneIcon
          size={16}
          weight="fill"
          className="td-panel-icon"
          aria-hidden="true"
        />
      )}
      {/* One box for the words, or the flex row would set them apart. */}
      <span>
        <ToneWord tone={tone} />
        {title}
      </span>
    </CardTitle>
  )
  return (
    <Card className={cn('td-panel', PANEL_TONE_CLASS[tone ?? Tone.Neutral])}>
      {image && (
        <div className="td-panel-media">
          <UploadPicture src={image} alt={node.props.imageAlt ?? ''} />
        </div>
      )}
      {(title || description || badge) && (
        <CardHeader>
          {/* The status sits on the title's line, as a page header's does. */}
          {badge || tabsFirst ? (
            <div className="td-panel-head">
              {heading}
              {badge && <ToneBadge tone={badgeTone}>{badge}</ToneBadge>}
              {tabsFirst && <div ref={setTabSlot} className="td-panel-tabs" />}
            </div>
          ) : (
            heading
          )}
          {description && (
            <CardDescription className="td-panel-description">
              {description}
            </CardDescription>
          )}
        </CardHeader>
      )}
      <CardTabsContext.Provider value={tabsFirst ? { tabs: first.id, slot: tabSlot } : null}>
        {content && maxHeight ? <CardFold size={maxHeight}>{content}</CardFold> : content}
      </CardTabsContext.Provider>
      {footer && <div className="td-panel-foot">{footer}</div>}
    </Card>
  )
}

function GenUiTabs({ node, children }: Parameters<Renderer<'Tabs'>>[0]) {
  const tabs = node.children.flatMap((child) =>
    child.type === 'Tab' && child.status === 'ready'
      ? [{ id: child.id, label: child.props.label }]
      : [],
  )
  // The reader's pick holds while that tab exists; until then, and when it
  // goes, the first tab shows. Derived each render rather than captured once,
  // so a view whose tabs arrive one by one opens on the first of them.
  const [picked, setPicked] = React.useState<string>()
  const active = tabs.some((tab) => tab.id === picked) ? picked : tabs[0]?.id
  const list = (
    <TabsList>
      {tabs.map((tab) => (
        <TabsTrigger key={tab.id} value={tab.id}>
          {tab.label}
        </TabsTrigger>
      ))}
    </TabsList>
  )
  // First in a titled card, its tabs sit on the card's title line.
  const card = React.useContext(CardTabsContext)
  const slot = card?.tabs === node.id ? card.slot : null
  return (
    <Tabs value={active ?? ''} onValueChange={setPicked}>
      {slot ? createPortal(list, slot) : list}
      {/* Whatever is inside these tabs is not the card's to place. */}
      <CardTabsContext.Provider value={null}>{children}</CardTabsContext.Provider>
    </Tabs>
  )
}

function Tab({ node, children }: Parameters<Renderer<'Tab'>>[0]) {
  return (
    <TabsContent
      value={node.id}
      className={cn('flex flex-col', KIDS, PANEL_GAP)}
    >
      {children}
    </TabsContent>
  )
}

function Disclosure({ node, children }: Parameters<Renderer<'Disclosure'>>[0]) {
  const { title, defaultOpen } = node.props
  return (
    <Collapsible defaultOpen={defaultOpen} className="td-disclosure">
      <CollapsibleTrigger>
        <CaretRight
          size={10}
          weight="bold"
          aria-hidden="true"
          className="td-disclosure-caret"
        />
        {title}
      </CollapsibleTrigger>
      <CollapsibleContent className={cn('td-disclosure-body', KIDS)}>
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}

function Heading({ node }: Parameters<Renderer<'Heading'>>[0]) {
  const level = node.props.level ?? 2
  return (
    <Typography variant={`h${level}`} className="m-0">
      {node.props.text}
    </Typography>
  )
}

/**
 * A paragraph's words with the formatting they carry: bold, italic, code and
 * web links, and nothing else. The spans come from the same parser the
 * Markdown export reads, so what is bold here is bold in a copy.
 */
function Inline({ source }: { source: string }) {
  return parseInline(source).map((span, i) => {
    switch (span.kind) {
      case InlineKind.Bold:
        return <strong key={i}>{span.text}</strong>
      case InlineKind.Italic:
        return <em key={i}>{span.text}</em>
      case InlineKind.Code:
        return (
          <code key={i} className="td-inline-code">
            {span.text}
          </code>
        )
      // The parser reads only http and https addresses as links.
      case InlineKind.Link:
        return (
          <a
            key={i}
            className="td-inline-link"
            href={span.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {span.text}
            <NewTab />
          </a>
        )
      default:
        return span.text
    }
  })
}

function Text({ node }: Parameters<Renderer<'Text'>>[0]) {
  return (
    // Muted is a step down in ink, not in size: a note at the small size in
    // the faintest grey is two steps at once, and too faint to read.
    <Typography
      variant={node.props.muted ? 'secondary' : 'body'}
      className="m-0 whitespace-pre-line"
    >
      <Inline source={text(node.props.text)} />
    </Typography>
  )
}

function Statement({ node }: Parameters<Renderer<'Statement'>>[0]) {
  const { lead, text: rest, size } = node.props
  return (
    <p className="td-statement" data-size={size ?? StatementSize.Large}>
      <span className="td-statement-lead">{lead}</span>
      {rest ? <> {rest}</> : null}
    </p>
  )
}

function Callout({ node }: Parameters<Renderer<'Callout'>>[0]) {
  const { title } = node.props
  const tone = node.props.tone ?? Tone.Neutral
  const Icon = CALLOUT_ICON[tone]
  return (
    <Alert
      variant={ALERT_VARIANT[tone]}
      // Part of the view as it opens, not news that interrupts: an alert
      // would be spoken over whatever the reader was hearing, once per
      // callout, every time a view drew.
      role="note"
      className={cn('td-callout', tone === Tone.Accent && 'td-callout-accent')}
    >
      {/* In a box as tall as the first line beside it, so the icon sits on
          that line's middle whatever the type size. */}
      <span className="td-callout-icon">
        <Icon size={16} weight="fill" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        {title && (
          <AlertTitle className="td-callout-title">
            <ToneWord tone={tone} />
            {title}
          </AlertTitle>
        )}
        <AlertDescription className="td-callout-text">
          {!title && <ToneWord tone={tone} />}
          {node.props.text}
        </AlertDescription>
      </div>
    </Alert>
  )
}

function GenUiBadge({ node }: Parameters<Renderer<'Badge'>>[0]) {
  return (
    <span className="td-mark-box">
      <ToneBadge tone={node.props.tone}>{node.props.text}</ToneBadge>
    </span>
  )
}

/**
 * One change: an arrow by its sign, the amount, and what it is against. The
 * colour says whether it is good news, which is a rise unless the view says a
 * fall is (`good: "down"`); the arrow and the spoken direction always say
 * which way it went.
 */
function DeltaMark({ delta }: { delta: DeltaItem }) {
  const change = metricDelta(delta.value)
  return (
    <span className="td-delta">
      <span
        className="td-delta-amount"
        data-count
        data-direction={change.direction}
        data-good={delta.good === DeltaGood.Down ? DeltaGood.Down : undefined}
      >
        {change.direction && (
          <span className="sr-only">
            {change.direction === 'up' ? 'Increase: ' : 'Decrease: '}
          </span>
        )}
        {change.direction === 'up' && (
          <ArrowUpRight size={12} weight="bold" aria-hidden="true" />
        )}
        {change.direction === 'down' && (
          <ArrowDownRight size={12} weight="bold" aria-hidden="true" />
        )}
        <Count>{change.label}</Count>
      </span>
      {delta.label && <span className="td-delta-label">{delta.label}</span>}
    </span>
  )
}

function Metric({ node }: Parameters<Renderer<'Metric'>>[0]) {
  const {
    label,
    value,
    delta,
    deltas,
    spark,
    format,
    prefix,
    suffix,
    note,
    tone,
  } = node.props
  const changes = metricChanges({ delta, deltas })
  return (
    <div
      className="td-metric"
      data-td-component="stat-card"
      data-tone={tone && tone !== Tone.Neutral ? tone : undefined}
    >
      {label && <div className="td-metric-label">{label}</div>}
      <div className="td-metric-value">
        <Count>{`${prefix ?? ''}${formatNumber(value, format)}${suffix ?? ''}`}</Count>
      </div>
      {(changes.length > 0 || note) && (
        <div className="td-metric-foot">
          {changes.map((change, i) => (
            <DeltaMark key={i} delta={change} />
          ))}
          {note && <span>{note}</span>}
        </div>
      )}
      {/* One point is not a history: a line needs two to have a direction. */}
      {spark && spark.length > 1 && (
        <Spark
          kind={SparkKind.Line}
          values={spark}
          tone={tone}
          label={`${label ?? 'Value'} over the last ${spark.length} points`}
        />
      )}
    </div>
  )
}

function KeyValue({ node }: Parameters<Renderer<'KeyValue'>>[0]) {
  return (
    <dl className="grid grid-cols-[minmax(0,max-content)_1fr] gap-x-6 gap-y-1.5 text-(length:--td-body)">
      {node.props.items.map((item, i) => {
        const [label, value] = Array.isArray(item)
          ? item
          : [item.label, item.value]
        return (
          <React.Fragment key={i}>
            <dt className="text-(--td-text-muted)">{text(label)}</dt>
            <dd className="m-0 min-w-0 wrap-break-word text-(--td-text)">
              {text(value)}
            </dd>
          </React.Fragment>
        )
      })}
    </dl>
  )
}

function List({ node }: Parameters<Renderer<'List'>>[0]) {
  const { rows, ordered } = node.props
  const ListTag = ordered ? 'ol' : 'ul'
  // Rows that carry an icon, a value or a status draw as rows; a list of
  // plain words stays a bulleted list. One list, one form.
  if (rows.some(isRichRow)) {
    return (
      // Named a list again: a list drawn without markers is not announced as
      // one by every screen reader.
      <ListTag className="td-rows" role="list">
        {rows.map((row, i) => (
          <li key={i}>
            <RowView
              row={
                row && typeof row === 'object'
                  ? // A numbered list of rows counts in the lead, where a row
                    // has nothing of its own there. A lead of 0 is a lead.
                    ordered && !row.icon && !row.avatar && !hasLead(row.lead)
                    ? { ...row, lead: i + 1 }
                    : row
                  : { title: row, lead: ordered ? i + 1 : undefined }
              }
            />
          </li>
        ))}
      </ListTag>
    )
  }
  return (
    <ListTag
      className={cn(
        'm-0 flex flex-col gap-[calc(var(--td-space)*1.5)] pl-5 text-(length:--td-body) text-(--td-text)',
        ordered ? 'list-decimal' : 'list-disc',
      )}
    >
      {rows.map((row, i) =>
        row && typeof row === 'object' ? (
          <li key={i}>
            {text(row.title)}
            {row.detail !== undefined && row.detail !== null && (
              <span className="text-(--td-text-muted)">
                {' — '}
                {text(row.detail)}
              </span>
            )}
          </li>
        ) : (
          <li key={i}>{text(row)}</li>
        ),
      )}
    </ListTag>
  )
}

function GenUiProgress({ node }: Parameters<Renderer<'Progress'>>[0]) {
  const { label, value, max = 100 } = node.props
  const id = React.useId()
  // Said as it is written beside the bar, not as a bare percentage.
  const said = `${formatNumber(value)} of ${formatNumber(max)}`
  // Without a label the bar stands alone under whatever names it (a metric
  // in the same card): bare numbers there would be one more line to read.
  if (!label) return <Progress value={value} max={max} aria-valuetext={said} />
  return (
    <div className="flex flex-col gap-[calc(var(--td-space)*1.5)]">
      <div className="flex items-baseline justify-between gap-[calc(var(--td-space)*4)] text-(length:--td-small)">
        <span id={id} className="text-(--td-text)">
          {label}
        </span>
        {/* The bar says it: read here too, the numbers would come twice. */}
        <span
          className="text-(--td-text-secondary) tabular-nums"
          aria-hidden="true"
        >
          <Count>{`${formatNumber(value)} / ${formatNumber(max)}`}</Count>
        </span>
      </div>
      <Progress
        value={value}
        max={max}
        aria-labelledby={id}
        aria-valuetext={said}
      />
    </div>
  )
}

function GenUiRating({ node }: Parameters<Renderer<'Rating'>>[0]) {
  const { value, max = RATING_STARS, shape, label, count } = node.props
  const many = text(count)
  return (
    <div className="td-rating-line">
      {label && <span className="td-rating-label">{label}</span>}
      <Rating value={value} max={max} shape={shape} label={label} readOnly />
      {/* The number is the score; the marks are its picture. */}
      <span className="td-rating-value" aria-hidden="true">
        <Count>{formatNumber(value)}</Count>
      </span>
      {many && (
        <span className="td-rating-count">
          ({typeof count === 'number' ? formatNumber(count) : many})
        </span>
      )}
    </div>
  )
}

function Timeline({ node }: Parameters<Renderer<'Timeline'>>[0]) {
  return (
    <ol className="td-timeline" role="list">
      {node.props.items.map((item, i) => (
        <li
          key={i}
          className="td-timeline-item"
          data-tone={
            item.tone && item.tone !== Tone.Neutral ? item.tone : undefined
          }
        >
          <span aria-hidden="true" className="td-timeline-dot" />
          <div className="min-w-0">
            {text(item.date) && (
              <div className="td-timeline-date">{text(item.date)}</div>
            )}
            <div className="td-timeline-title">
              <ToneWord tone={item.tone} />
              {text(item.title)}
            </div>
            {text(item.detail) && (
              <div className="td-timeline-detail">{text(item.detail)}</div>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}

export const RENDERERS: { [T in GenUiType]: Renderer<T> } = {
  Card: GenUiCard,
  Stack,
  Grid,
  Split,
  PageHeader: ({ node }) => <PageHeader {...node.props} />,
  Spark: ({ node }) => <Spark {...node.props} />,
  Tabs: GenUiTabs,
  Tab,
  Disclosure,
  Divider: () => <Separator />,
  Heading,
  Text,
  Markdown: ({ node }) => <Prose text={text(node.props.text)} />,
  Statement,
  Callout,
  Badge: GenUiBadge,
  Chip: ({ node }) => (
    <span className="td-mark-box">
      <Chip {...node.props} />
    </span>
  ),
  Image: ({ node }) => <ViewImage {...node.props} />,
  Metric,
  KeyValue,
  DataTable: ({ node }) => <GenUiDataTable {...node.props} />,
  Chart: ({ node }) => (
    <React.Suspense fallback={CHART_LOADING}>
      <GenUiChart {...node.props} />
    </React.Suspense>
  ),
  Scatter: ({ node }) => (
    <React.Suspense fallback={CHART_LOADING}>
      <GenUiScatter {...node.props} />
    </React.Suspense>
  ),
  Heatmap: ({ node }) => <Heatmap {...node.props} />,
  // A box plot is laid out in CSS and needs no chart library; a histogram is
  // a bar chart and waits for it.
  Distribution: ({ node }) =>
    node.props.kind === DistributionKind.Box ? (
      <BoxPlot {...node.props} />
    ) : (
      <React.Suspense fallback={CHART_LOADING}>
        <GenUiHistogram {...node.props} />
      </React.Suspense>
    ),
  Funnel: ({ node }) => <Funnel {...node.props} />,
  Treemap: ({ node }) => (
    <React.Suspense fallback={CHART_LOADING}>
      <GenUiTreemap {...node.props} />
    </React.Suspense>
  ),
  Flow: ({ node }) => (
    <React.Suspense fallback={CHART_LOADING}>
      <GenUiFlow {...node.props} />
    </React.Suspense>
  ),
  Code: ({ node }) => <CodeBlock {...node.props} />,
  Delta: ({ node }) => (
    <div className="td-delta-line">
      <DeltaMark delta={node.props} />
    </div>
  ),
  List,
  Row: ({ node }) => <RowView row={node.props} />,
  Icon: ({ node }) => (
    <span className="td-icon-box">
      <GenUiIcon {...node.props} />
    </span>
  ),
  Avatar: ({ node }) => (
    <InitialsAvatar
      name={text(node.props.name)}
      kind={node.props.kind}
      size={node.props.size}
    />
  ),
  AvatarGroup: ({ node }) => <AvatarGroup {...node.props} />,
  Progress: GenUiProgress,
  Rating: GenUiRating,
  Timeline,
  EmailPreview: ({ node }) => <EmailPreview {...node.props} />,
  SocialPost: ({ node }) => <SocialPost {...node.props} />,
  ChatMessage: ({ node }) => <ChatMessage {...node.props} />,
  Quote: ({ node }) => <Quote {...node.props} />,
  Checklist: ({ node }) => <Checklist {...node.props} />,
  Comparison: ({ node }) => <Comparison {...node.props} />,
  Profile: ({ node }) => <Profile {...node.props} />,
  LinkCard: ({ node }) => <LinkCard {...node.props} />,
  Calendar: ({ node }) => <Calendar {...node.props} />,
  CalendarEvent: ({ node }) => <CalendarEvent {...node.props} />,
}
