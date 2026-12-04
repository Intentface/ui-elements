import * as React from 'react'
import { ArrowClockwise, BracketsCurly, Clock, Robot } from '@phosphor-icons/react'
import { Tooltip } from '@/components/view'
import { arrive } from '@/components/genui/arrive'
import { Ghost } from '@/components/genui/ghost-bars'
import { Button } from '../ui/controls'

/* ──────────────────────────────────────
   The App UI's replays: the three ways a widget or a screen comes in, as a
   catalog tile has them. An app's widgets are not written by a model as a
   view; what comes in is their data. So:

   - Streaming in: it stands as its skeleton and its pieces land in the order
     they are laid down in, each in its place over its mark, as a streamed
     view's elements do, at the pace its data's JSON would be written at.
     Then its numbers count.
   - Waiting for its data: it stands as its skeleton, whole, until the data
     lands and its content arrives.
   - Its content arriving: numbers count up, text comes in.
   ────────────────────────────────────── */

/** A model's pace (about 100 tokens a second), the catalog tiles' too. */
const CHARS_PER_SECOND = 400
const MIN_MS = 1600
const MAX_MS = 4000
/** How long a data replay waits before its data lands. */
const DATA_WAIT_MS = 1400
/** How long the last piece written takes to come in before the widget stands. */
const LAND_MS = 450

export const Replay = {
  Still: 'still',
  Written: 'written',
  Data: 'data',
  Enter: 'enter',
} as const
export type Replay = (typeof Replay)[keyof typeof Replay]

export interface ReplayState {
  kind: Replay
  run: number
  /** Still its skeleton: being written, or its data not in. */
  waiting: boolean
  /** How long the writing takes. */
  ms: number
}

const STILL: ReplayState = {
  kind: Replay.Still,
  run: 0,
  waiting: false,
  ms: 0,
}

/** Starts and ends replays; `data` sets the pace a replay writes at. */
export function useReplay(data: unknown) {
  const [state, setState] = React.useState(STILL)
  const timer = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => window.clearTimeout(timer.current), [])
  const start = (kind: Replay) => {
    window.clearTimeout(timer.current)
    const length = data === undefined ? 0 : JSON.stringify(data).length
    const ms = Math.min(MAX_MS, Math.max(MIN_MS, (length / CHARS_PER_SECOND) * 1000))
    const waiting = kind === Replay.Written || kind === Replay.Data
    setState((last) => ({ kind, run: last.run + 1, waiting, ms }))
    if (waiting) {
      timer.current = window.setTimeout(
        () => setState((last) => ({ ...last, waiting: false })),
        kind === Replay.Written ? ms + LAND_MS : DATA_WAIT_MS,
      )
    }
  }
  return { state, start }
}

const arriveOnMount = (element: HTMLElement | null) => {
  if (element) arrive(element)
}
/** Once written, only the numbers count: the text was seen coming in. */
const countOnMount = (element: HTMLElement | null) => {
  if (element) arrive(element, { fade: false })
}

/** What `children` draws, as the replay has it now. */
export function Replayed({ state, children }: { state: ReplayState; children: () => React.ReactNode }) {
  if (state.kind === Replay.Still) return children()
  if (state.waiting && state.kind === Replay.Data) return <Ghost whole>{children()}</Ghost>
  if (state.waiting) {
    return (
      <Written key={`written-${state.run}`} ms={state.ms}>
        {children}
      </Written>
    )
  }
  return (
    <div
      key={`${state.kind}-${state.run}`}
      ref={state.kind === Replay.Written ? countOnMount : arriveOnMount}
      className="grid min-w-0"
    >
      {children()}
    </div>
  )
}

/**
 * `children` being written over `ms`: its whole skeleton, landing piece by
 * piece. It is drawn once and only the skeleton follows the clock, which is
 * the one thing here that needs an effect.
 */
function Written({ ms, children }: { ms: number; children: () => React.ReactNode }) {
  const [written, setWritten] = React.useState(0)
  const [drawn] = React.useState(children)
  React.useEffect(() => {
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const share = Math.min(1, (now - start) / ms)
      setWritten(share)
      if (share < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [ms])
  return (
    <Ghost whole written={written}>
      {drawn}
    </Ghost>
  )
}

/**
 * A tile's action: an icon button whose words show in a tooltip under it,
 * flush with its end so the last one in the corner stays inside the tile.
 */
export function TileAction({
  label,
  onClick,
  className,
  children,
}: {
  label: string
  onClick: () => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <Tooltip content={label} side="bottom" align="end">
      <Button size="icon" className={className} onClick={onClick} aria-label={label}>
        {children}
      </Button>
    </Tooltip>
  )
}

/** The three replays as a tile's actions: written, waiting for data, arriving. */
export function ReplayButtons({
  onReplay,
  waits = true,
  className,
}: {
  onReplay: (kind: Replay) => void
  /** Whether it has data to wait for. */
  waits?: boolean
  className?: string
}) {
  return (
    <>
      <TileAction label="Replay streaming in" className={className} onClick={() => onReplay(Replay.Written)}>
        <Robot size={13} />
      </TileAction>
      {waits && (
        <TileAction
          label="Replay waiting for its data"
          className={className}
          onClick={() => onReplay(Replay.Data)}
        >
          <Clock size={13} />
        </TileAction>
      )}
      <TileAction label="Replay fading in" className={className} onClick={() => onReplay(Replay.Enter)}>
        <ArrowClockwise size={13} />
      </TileAction>
    </>
  )
}

/** A widget's or a screen's actions: its replays, and the data it is drawn from. */
export function ReplayActions({
  onReplay,
  onData,
  className,
}: {
  onReplay: (kind: Replay) => void
  /** Shows the data; left out where there is none to show. */
  onData?: () => void
  className?: string
}) {
  return (
    <>
      <ReplayButtons onReplay={onReplay} className={className} />
      {onData && (
        <TileAction label="The data it is drawn from" className={className} onClick={onData}>
          <BracketsCurly size={13} />
        </TileAction>
      )}
    </>
  )
}
