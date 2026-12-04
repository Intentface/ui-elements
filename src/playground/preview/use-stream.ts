import * as React from 'react'
import { parsePartialJson } from '../lib/partial-json'

/**
 * How fast a replay writes, in characters a second, by default: a fast
 * model, about 400 tokens a second, so a whole dashboard lands in a few
 * seconds and every stage of it is still visible.
 */
const CHARS_PER_SECOND = 1600
/** The replay never runs longer than this, however big the view. */
const MAX_MS = 6000

interface Pace {
  /** Characters written a second. */
  charsPerSecond?: number
  /** The least time a replay takes, so a small view is seen being written. */
  minMs?: number
}

/**
 * Plays a spec the way a model's tool call arrives: its JSON text written a
 * few characters at a time, read as far as it goes on every frame, so text
 * grows mid-word, lists gain rows and containers name children before they
 * exist. While it plays, `streaming` is true, which is what makes `GenUiView`
 * hold the layout in skeletons and reveal each node as it lands.
 *
 * Put `stage` on the element around the view: a replay starts the view from
 * nothing, and the stage keeps the height the view had until it is whole
 * again, so the page around it (and its scrollbar) stands still meanwhile.
 */
export function useStreamedSpec(
  spec: unknown,
  { charsPerSecond = CHARS_PER_SECOND, minMs = 0 }: Pace = {},
) {
  const text = React.useMemo(() => JSON.stringify(spec), [spec])
  const [frame, setFrame] = React.useState<{ run: number; value: unknown } | null>(null)
  // The last run's number outlives the run, so the view that played keeps
  // its mount when the stream ends instead of redrawing from scratch.
  const [lastRun, setLastRun] = React.useState(0)
  const raf = React.useRef<number | undefined>(undefined)
  React.useEffect(() => () => cancelAnimationFrame(raf.current ?? 0), [])
  const staged = React.useRef<HTMLElement | null>(null)
  const stage = React.useCallback((element: HTMLElement | null) => {
    staged.current = element
  }, [])
  const hold = (held: boolean) => {
    const element = staged.current
    if (!element) return
    // Released first, so a replay over a replay holds the view's own height.
    element.style.minHeight = ''
    if (held) element.style.minHeight = `${element.offsetHeight}px`
  }

  const play = () => {
    cancelAnimationFrame(raf.current ?? 0)
    hold(true)
    const run = lastRun + 1
    setLastRun(run)
    const ms = Math.min(MAX_MS, Math.max(minMs, (text.length / charsPerSecond) * 1000))
    const rate = text.length / (ms / 1000)
    const start = performance.now()
    setFrame({ run, value: undefined })
    const tick = (now: number) => {
      const written = Math.floor(((now - start) / 1000) * rate)
      if (written >= text.length) {
        setFrame(null)
        hold(false)
        return
      }
      setFrame({ run, value: parsePartialJson(text.slice(0, written)) })
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }

  if (!frame) return { spec, streaming: false, play, stage, key: `run-${lastRun}` }
  return {
    spec: frame.value,
    streaming: true,
    play,
    stage,
    // A new mount per run, so each replay starts from nothing.
    key: `run-${frame.run}`,
  }
}
