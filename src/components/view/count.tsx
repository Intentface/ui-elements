import * as React from 'react'
import { cn } from '@/lib/utils'

/* ──────────────────────────────────────
   A value that changes moves to its new self: a number counts from what is
   shown to what it now is, and text that is not one number becomes another
   by crossfading. It is one motion whether the value arrives (it counts up
   from zero, see genui/arrive.ts) or changes live under a slider: a change
   that lands mid-count carries on from the number on screen, so a value
   dragged back and forth follows the hand without a jump.
   ────────────────────────────────────── */

const COUNT_MS = 600
const FADE_MS = 240
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'
const easeOut = (t: number) => 1 - (1 - t) ** 3

function reducedMotion() {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? true
    : window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** A number as written: "1,234", "1.28", "12 345", "-40", with what is around it. */
const NUMBER = /([-−]?)(\d{1,3}(?:([,   ])\d{3})+|\d+)(?:([.,])(\d+))?/

interface Written {
  before: string
  after: string
  value: number
  sign: string
  grouping: string | undefined
  point: string | undefined
  decimals: number
}

/** The first number in `text` and the words around it, or null if it holds none. */
function read(text: string): Written | null {
  const match = NUMBER.exec(text)
  if (!match) return null
  const [whole, sign, integer, grouping, point, fraction = ''] = match
  const magnitude = Number(`${integer.replace(/\D/g, '')}.${fraction || '0'}`)
  if (!Number.isFinite(magnitude)) return null
  return {
    before: text.slice(0, match.index),
    after: text.slice(match.index + whole.length),
    value: sign ? -magnitude : magnitude,
    sign: sign || '-',
    grouping,
    point,
    decimals: fraction.length,
  }
}

/** `value` written the way `as` is: its grouping, its decimals, its words. */
function write(value: number, as: Written) {
  const [int, frac] = Math.abs(value).toFixed(as.decimals).split('.')
  const grouped = as.grouping ? int.replace(/\B(?=(\d{3})+(?!\d))/g, as.grouping) : int
  const negative = value < 0 && Number(int) + Number(frac ?? 0) > 0
  return `${as.before}${negative ? as.sign : ''}${grouped}${frac ? `${as.point ?? '.'}${frac}` : ''}${as.after}`
}

/** What is counting in a text node: its frame, and the number it shows now. */
const counting = new WeakMap<Text, { frame: number; value: number; to: string }>()

/**
 * Counts the number in `node` to the one in `to`, from `from`, or from the
 * number it shows now if a count is under way. Writes the node React drew
 * and ends on `to` exactly; if React writes the node meanwhile, the count
 * stops and React's text stands. False when `to` holds no number.
 */
export function countText(node: Text, to: string, from?: number): boolean {
  const target = read(to)
  if (!target) return false
  const live = counting.get(node)
  if (live) cancelAnimationFrame(live.frame)
  const start = from ?? live?.value ?? read(node.data)?.value ?? 0
  if (reducedMotion() || start === target.value) {
    counting.delete(node)
    node.data = to
    return true
  }
  const began = performance.now()
  // As long as the theme says a count takes (`--td-appear-count`).
  const holder = node.parentElement
  const themed = holder
    ? Number.parseFloat(getComputedStyle(holder).getPropertyValue('--td-appear-count'))
    : Number.NaN
  const duration = Number.isFinite(themed) && themed > 0 ? themed : COUNT_MS
  let written = write(start, target)
  node.data = written
  const state = { frame: 0, value: start, to }
  counting.set(node, state)
  const tick = (now: number) => {
    // React drew something new here, or a newer count took over.
    if (node.data !== written || counting.get(node) !== state) return
    // A frame's time can be from before the count began: it starts at nought.
    const t = Math.min(1, Math.max(0, (now - began) / duration))
    state.value = start + (target.value - start) * easeOut(t)
    written = t >= 1 ? to : write(state.value, target)
    node.data = written
    if (t < 1) state.frame = requestAnimationFrame(tick)
    else counting.delete(node)
  }
  state.frame = requestAnimationFrame(tick)
  return true
}

/**
 * The text `node` ends on: what a count under way is counting to, else what
 * it shows. A count that starts over (content arriving twice) must aim at
 * this, not at the number it is passing through.
 */
export function restText(node: Text) {
  return counting.get(node)?.to ?? node.data
}

/** The number `node` shows now, counting or not. */
function shownValue(node: Text, text: string) {
  return counting.get(node)?.value ?? read(text)?.value
}

/** Whether `a` can count into `b`: one number in the same words. */
function countable(a: string, b: string) {
  const from = read(a)
  const to = read(b)
  return Boolean(from && to && from.before === to.before && from.after === to.after)
}

/**
 * Text whose value changes in place: a figure, a total, a status. Pass the
 * text as its only child. A change to the number in the same words counts;
 * any other change crossfades. Marked `data-count`, so it also counts up
 * when content arrives.
 */
export function Count({
  children,
  className,
  ...props
}: Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> & { children: string | number }) {
  const text = String(children)
  const root = React.useRef<HTMLSpanElement>(null)
  const face = React.useRef<HTMLSpanElement>(null)
  const last = React.useRef(text)

  React.useLayoutEffect(() => {
    const before = last.current
    last.current = text
    const node = face.current?.firstChild
    if (before === text || !(node instanceof Text)) return
    if (countable(before, text)) {
      countText(node, text, shownValue(node, before))
      return
    }
    counting.delete(node)
    if (reducedMotion() || !root.current || typeof root.current.animate !== 'function') return
    // The old text leaves over the new as the new comes in, in the same place.
    for (const old of root.current.querySelectorAll(':scope > .td-count-out')) old.remove()
    const out = document.createElement('span')
    out.className = 'td-count-out'
    out.setAttribute('aria-hidden', 'true')
    out.textContent = before
    root.current.append(out)
    const timing = { duration: FADE_MS, easing: EASE }
    out.animate([{ opacity: 1 }, { opacity: 0, filter: 'blur(2px)' }], { ...timing, fill: 'forwards' }).onfinish =
      () => out.remove()
    face.current?.animate([{ opacity: 0, filter: 'blur(2px)' }, { opacity: 1, filter: 'blur(0)' }], timing)
  }, [text])

  return (
    <span ref={root} className={cn('td-count', className)} data-count {...props}>
      <span ref={face}>{text}</span>
    </span>
  )
}
