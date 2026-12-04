/**
 * Content arriving in a component that already stands: its numbers count up
 * to their value and its text comes in, piece by piece, in reading order.
 * Played where content answers something: data landing in a skeleton, a
 * streamed element landing, a view opened on purpose. Never on a view that
 * merely opens.
 *
 * It works on the drawn DOM, so every component gets it without code of its
 * own: a renderer only marks the numbers worth counting (`data-count`, a
 * headline number, not every cell of a table). A count writes the text node
 * React drew and puts its exact text back at the end; if React redraws it in
 * the meantime, the count stops and React's text stands.
 */

import { countText, restText } from '@/components/view/count'

/** No piece waits longer than this many steps, however much there is. */
const LAST_STEP = 9
/** Overshoots its place a touch and settles: a number landing. */
const SPRING = 'cubic-bezier(0.34, 1.36, 0.64, 1)'
const SMOOTH_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'

/**
 * The theme's appear tokens (`--td-appear-*`), read where the content is, in
 * milliseconds and pixels, with transitions.dev's defaults.
 */
function appearTokens(element: Element) {
  const style = getComputedStyle(element)
  const read = (name: string, fallback: number) => {
    const value = Number.parseFloat(style.getPropertyValue(name))
    return Number.isFinite(value) ? value : fallback
  }
  return {
    duration: read('--td-appear-duration', 400),
    distance: read('--td-appear-distance', 8),
    blur: read('--td-appear-blur', 2),
    stagger: read('--td-appear-stagger', 40),
  }
}
type Appear = ReturnType<typeof appearTokens>

function reducedMotion() {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? true
    : window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** The first text node under `element` that holds a digit. */
function numberText(element: Element): Text | null {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (/\d/.test(node.textContent ?? '')) return node as Text
  }
  return null
}

/**
 * Counts the first number in `element` up from zero, in its own format: the
 * same count a `Count` plays when its value changes live.
 */
function countUp(element: Element, appear: Appear) {
  const node = numberText(element)
  if (!node) return
  countText(node, restText(node), 0)
  // And it lands: it rises a little out of a blur, a touch small, and
  // springs into place (transitions.dev's number pop-in). Its figures are
  // tabular, so it keeps its width while its digits change.
  if (!(element instanceof HTMLElement) || appear.distance === 0) return
  element.animate(
    [
      {
        opacity: 0,
        transform: 'translateY(0.3em) scale(0.92)',
        filter: `blur(${appear.blur * 1.5}px)`,
      },
      { opacity: 1, transform: 'none', filter: 'blur(0)' },
    ],
    { duration: appear.duration * 1.5, easing: SPRING },
  )
}

/**
 * The pieces content comes in by, in reading order: each element that holds
 * text of its own, each picture, each drawing. A piece's insides come in
 * with it.
 */
function pieces(root: Element) {
  const found: Element[] = []
  const visit = (element: Element) => {
    for (const child of element.children) {
      const own = [...child.childNodes].some(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
      )
      if (own || child instanceof SVGElement || child.tagName === 'IMG') found.push(child)
      else visit(child)
    }
  }
  visit(root)
  return found
}

/**
 * Plays content arriving in `root`. `fade` false counts the numbers only:
 * for a streamed element, whose text the reader watched being written.
 */
export function arrive(root: HTMLElement, { fade = true }: { fade?: boolean } = {}) {
  if (typeof root.animate !== 'function') return
  const appear = appearTokens(root)
  // Still (the theme's motion at 0, or the reader's setting): it only fades.
  const still = reducedMotion() || appear.distance === 0
  const numbers = [...root.querySelectorAll('[data-count]')]
  if (!still) for (const number of numbers) countUp(number, appear)
  if (!fade) return
  pieces(root).forEach((piece, i) => {
    // A number has its own landing.
    if (!still && numbers.some((number) => number.contains(piece) || piece.contains(number))) return
    piece.animate(
      still
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [
            {
              opacity: 0,
              transform: `translateY(${appear.distance}px)`,
              filter: `blur(${appear.blur}px)`,
            },
            { opacity: 1, transform: 'none', filter: 'blur(0)' },
          ],
      {
        duration: appear.duration,
        delay: Math.min(i, LAST_STEP) * appear.stagger,
        easing: SMOOTH_OUT,
        fill: 'backwards',
      },
    )
  })
}
