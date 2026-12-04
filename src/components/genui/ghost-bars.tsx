import * as React from 'react'
import { STAND_IN } from './ghost'

/** One piece of a skeleton: a bar for a line of text, or a block. */
interface Mark {
  left: number
  top: number
  width: number
  height: number
  /** A block keeps the corners of what it stands for (a pill, a circle). */
  borderRadius?: string
}

/** A bar this much of the text's size reads as the text's weight, not a block. */
const BAR_OF_FONT = 0.58
/** Under this a rect is a clipped label for screen readers, or a stray space. */
const MIN_WIDTH = 3
/** Marked on what a block stands for, so it is laid out but not painted. */
const BLOCKED = 'data-ghost-block'
/** Marked on what holds a stand-in's text, so the text is not painted. */
const MASKED = 'data-ghost-text'
/** Marked on a large drawing that has not landed, so it is drawn faded. */
const FADED = 'data-ghost-drawing'
const COVERS = [BLOCKED, MASKED, FADED]

/** One thing a skeleton stands in for: a run of text, a block or a drawing. */
interface Source {
  element: Element
  /** What marks it as covered; none where the whole skeleton is masked alike. */
  attribute: string | null
  marks: Mark[]
  /** How much of the writing it is: its characters, where it shows. */
  weight: number
}
/** What a block or a drawing weighs where it has no words: a short word. */
const MIN_WEIGHT = 4

/** Things drawn as one block whatever is in them: pictures and controls. */
const MEDIA = new Set(['IMG', 'PICTURE', 'VIDEO', 'CANVAS', 'IFRAME'])
const CONTROLS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'])
const CONTROL_ROLES = new Set([
  'button',
  'switch',
  'checkbox',
  'radio',
  'slider',
  'progressbar',
  'tab',
  'meter',
])
/** An icon, a spark or an avatar is a block; a chart is drawn, faded, as itself. */
const SMALL_DRAWING = 64
/** A filled thing this short is a chip or a badge, not a panel. */
const CHIP_HEIGHT = 44
const CHIP_WIDTH = 240

/** Whether a box paints a fill: a colour with any opacity, or an image. */
const painted = (style: CSSStyleDeclaration) =>
  style.backgroundImage !== 'none' ||
  !/^transparent$|[,/]\s*0(\.0+)?\)$/.test(style.backgroundColor.trim())

/**
 * Whether `element` is drawn as one block: a picture, a control, a small
 * drawing (an icon), or a small filled box (a chip, a badge, an avatar).
 * `drawing` for a large svg: left as itself, faded, with nothing on it.
 */
function blockOf(
  element: Element,
  rect: DOMRect,
  style: CSSStyleDeclaration,
): 'block' | 'drawing' | null {
  if (element instanceof SVGElement) {
    return rect.width <= SMALL_DRAWING || rect.height <= SMALL_DRAWING ? 'block' : 'drawing'
  }
  if (MEDIA.has(element.tagName) || CONTROLS.has(element.tagName)) return 'block'
  const role = element.getAttribute('role')
  if (role && CONTROL_ROLES.has(role)) return 'block'
  if (rect.height > CHIP_HEIGHT || rect.width > CHIP_WIDTH) return null
  return painted(style) ? 'block' : null
}

interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

/** The part of `rect` inside `clip`, or null where none of it is. */
function within(rect: DOMRect | DOMRectReadOnly, clip: Box): Box | null {
  const box = {
    left: Math.max(rect.left, clip.left),
    top: Math.max(rect.top, clip.top),
    right: Math.min(rect.right, clip.right),
    bottom: Math.min(rect.bottom, clip.bottom),
  }
  return box.right - box.left >= MIN_WIDTH && box.bottom - box.top >= 1 ? box : null
}

const clips = (style: CSSStyleDeclaration) =>
  style.overflowX !== 'visible' || style.overflowY !== 'visible'

/**
 * The skeleton of what is laid out inside `root`: a bar for each line of each
 * run of text, as wide as its words and centred on them, and a block for each
 * picture, control and chip, in its own corners. Measured from the laid-out
 * content itself (a range over each text node gives a rect per line), so a
 * wrapped paragraph gets a bar per line and a right-aligned number a bar at
 * the right. What a block stands for is marked, so it is not painted beneath.
 * What is clipped away (a folded section, a scrolled-off row) or hidden gets
 * no mark: a skeleton shows only what will be seen.
 *
 * `written`, from 0 to 1, is how much of a whole skeleton has been written:
 * its pieces land in the order they are laid down in, each when the share of
 * the text before and in it has been written, and what has landed is neither
 * marked nor covered.
 */
function measureMarks(root: HTMLElement, whole: boolean, written?: number): Mark[] {
  const range = document.createRange()
  // jsdom has no layout: nothing to measure, so no marks.
  if (typeof range.getClientRects !== 'function') return []
  const share = whole ? written : undefined
  const landing = share !== undefined
  const covered = new Set(root.querySelectorAll(`[${BLOCKED}], [${MASKED}], [${FADED}]`))
  for (const marked of covered) for (const attribute of COVERS) marked.removeAttribute(attribute)
  // Measured, then what a mark covered and no longer does comes in.
  queueMicrotask(() => {
    for (const element of covered) {
      if (element.isConnected && !COVERS.some((attribute) => element.hasAttribute(attribute))) {
        comeIn(element)
      }
    }
  })
  const origin = root.getBoundingClientRect()
  const sources: Source[] = []
  /** The text of one element is one piece, however many nodes it is in. */
  const texts = new Map<Element, Source>()
  /** Whether this text is to be a bar: all of it when whole, else stand-ins. */
  const masks = (text: string) => whole || text.includes(STAND_IN)
  const place = (box: Box) => ({
    left: box.left - origin.left,
    top: box.top - origin.top,
    width: box.right - box.left,
    height: box.bottom - box.top,
  })

  const visit = (parent: Element, clip: Box) => {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent ?? ''
        if (!text.trim() || !masks(text)) continue
        let source = texts.get(parent)
        if (!source) {
          // Whole and still, one rule masks all of it: no flag on each piece.
          source = { element: parent, attribute: whole && !landing ? null : MASKED, marks: [], weight: 0 }
          texts.set(parent, source)
          sources.push(source)
        }
        const style = getComputedStyle(parent)
        if (style.visibility !== 'visible') continue
        const size = Number.parseFloat(style.fontSize)
        if (!Number.isFinite(size) || size === 0) continue
        const height = Math.max(4, Math.round(size * BAR_OF_FONT))
        range.selectNodeContents(node)
        const before = source.marks.length
        for (const rect of range.getClientRects()) {
          const top = rect.top + (rect.height - height) / 2
          const bar = within(new DOMRect(rect.left, top, rect.width, height), clip)
          if (bar) source.marks.push(place(bar))
        }
        if (source.marks.length > before) source.weight += text.trim().length
        continue
      }
      if (!(node instanceof Element)) continue
      // A placeholder or a ghost of its own draws itself.
      if (node.classList.contains('td-wait') || node.classList.contains('td-ghost')) continue
      const style = getComputedStyle(node)
      if (style.display === 'none' || Number.parseFloat(style.opacity) === 0) continue
      const rect = node.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0 && !(node instanceof SVGElement)) {
        // `display: contents` and the like have no box but do have children.
        visit(node, clip)
        continue
      }
      const shown = within(rect, clip)
      // Part-drawn, only what stands in is a block: a chip of a stand-in
      // word. A picture, an icon or a control is the component's own.
      const block =
        whole || (node.textContent ?? '').includes(STAND_IN)
          ? blockOf(node, rect, style)
          : node instanceof SVGElement
            ? 'drawing'
            : null
      if (block === 'drawing') {
        // Whole and still, the skeleton's own rule fades it.
        if (landing && shown) {
          sources.push({ element: node, attribute: FADED, marks: [], weight: MIN_WEIGHT })
        }
        continue
      }
      if (block === 'block') {
        if (!shown || style.visibility !== 'visible') continue
        sources.push({
          element: node,
          attribute: BLOCKED,
          marks: [
            {
              ...place(shown),
              borderRadius:
                node instanceof SVGElement || style.borderRadius === '0px'
                  ? undefined
                  : style.borderRadius,
            },
          ],
          weight: Math.max(MIN_WEIGHT, (node.textContent ?? '').trim().length),
        })
        continue
      }
      if (clips(style)) {
        // Nothing of it shows: nothing inside it can.
        if (!shown) continue
        visit(node, shown)
        continue
      }
      visit(node, clip)
    }
  }
  visit(root, {
    left: origin.left,
    top: origin.top,
    right: origin.right,
    bottom: origin.bottom,
  })

  const total = sources.reduce((sum, source) => sum + source.weight, 0)
  const reached = share === undefined ? -1 : share >= 1 ? Infinity : Math.max(0, share) * total
  const marks: Mark[] = []
  let before = 0
  for (const source of sources) {
    before += source.weight
    // Landed: all of it is written. What does not show has nothing to wait for.
    if (landing && before <= reached) continue
    if (source.attribute) source.element.setAttribute(source.attribute, '')
    marks.push(...source.marks)
  }
  return marks
}

/**
 * Content that was a mark coming in: out of a slight blur, over the time the
 * mark takes to fade (`--td-appear-duration`), so the two cross instead of
 * the one snapping to the other.
 */
function comeIn(element: Element) {
  if (typeof element.animate !== 'function') return
  const duration =
    Number.parseFloat(getComputedStyle(element).getPropertyValue('--td-appear-duration')) || 400
  element.animate(
    [
      { opacity: 0, filter: `blur(var(--td-appear-blur, 2px))` },
      { opacity: 1, filter: 'blur(0)' },
    ],
    { duration, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  )
}

/** Whether two marks cover the same place, mostly: one is the other, moved a little. */
function overlaps(a: Mark, b: Mark) {
  const width = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)
  const height = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top)
  return width > 0 && height > 0 && width * height >= 0.5 * a.width * a.height
}

const same = (a: Mark[], b: Mark[]) =>
  a.length === b.length &&
  a.every(
    (mark, i) =>
      mark.left === b[i].left &&
      mark.top === b[i].top &&
      mark.width === b[i].width &&
      mark.height === b[i].height &&
      mark.borderRadius === b[i].borderRadius,
  )

/**
 * Starts a skeleton's breathing from the document's clock instead of its own
 * mount, so every skeleton on the page breathes together. Out of step, a
 * page of them shimmers.
 */
export function breatheTogether(element: HTMLElement | null) {
  if (!element || typeof element.getAnimations !== 'function') return
  for (const animation of element.getAnimations()) animation.startTime = 0
}

/**
 * A component drawn with stand-in props, shown as its skeleton: its own
 * frames and washes, a round-ended bar where each line of its text is, and a
 * block where each picture, icon, control and chip is. The content is laid
 * out but not painted, so the placeholder is exactly the size of what is
 * coming.
 *
 * The marks are measured after layout, which is the one thing here that
 * needs an effect: where a line of text ends is the browser's to say. They
 * are measured after every render (a stream grows the content each frame),
 * and again when the content changes on its own, the box resizes or fonts
 * finish loading, since a late font changes every width without changing the
 * box.
 */
export function Ghost({
  whole = false,
  written,
  children,
}: {
  /**
   * Mask all of it, not only the stand-ins: for something drawn with made-up
   * content throughout, such as a widget outside the catalog.
   */
  whole?: boolean
  /**
   * With `whole`: how much of it has been written, from 0 to 1. Its pieces
   * land in order as that grows, each coming in over its mark as a streamed
   * element's content does, so something with no view to stream (a widget
   * drawn from data) is written the way a view is.
   */
  written?: number
  children: React.ReactNode
}) {
  const content = React.useRef<HTMLDivElement>(null)
  const [marks, setMarks] = React.useState<Mark[]>([])
  /** Marks whose content has come, fading out over it. */
  const [leaving, setLeaving] = React.useState<(Mark & { key: number })[]>([])
  const leaves = React.useRef(0)
  const shown = React.useRef<Mark[]>([])
  const measure = React.useCallback(() => {
    const root = content.current
    if (!root) return
    const next = measureMarks(root, whole, written)
    const current = shown.current
    if (same(current, next)) return
    shown.current = next
    const gone = current.filter((mark) => !next.some((now) => overlaps(mark, now)))
    if (gone.length > 0) {
      const fading = gone.map((mark) => ({ ...mark, key: (leaves.current += 1) }))
      setLeaving((before) => [...before, ...fading])
    }
    setMarks(next)
  }, [whole, written])

  React.useLayoutEffect(measure)

  React.useEffect(() => {
    const root = content.current
    if (!root) return
    let alive = true
    let frame = 0
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (alive) measure()
      })
    }
    void document.fonts?.ready.then(later)
    const resized = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(later)
    resized?.observe(root)
    // Attributes are left out: the marks' own flag on what they cover is one.
    const changed =
      typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(later)
    changed?.observe(root, { childList: true, subtree: true, characterData: true })
    return () => {
      alive = false
      cancelAnimationFrame(frame)
      resized?.disconnect()
      changed?.disconnect()
    }
  }, [measure])

  return (
    <div
      className="td-ghost"
      data-whole={whole && written === undefined ? '' : undefined}
      aria-hidden="true"
      inert
    >
      <div ref={content} className="td-ghost-content">
        {children}
      </div>
      <div ref={breatheTogether} className="td-ghost-bars">
        {marks.map((mark, i) => (
          <i key={i} style={mark} />
        ))}
        {leaving.map(({ key, ...mark }) => (
          <i
            key={`leaving-${key}`}
            style={mark}
            data-leaving=""
            onAnimationEnd={() => setLeaving((fading) => fading.filter((f) => f.key !== key))}
          />
        ))}
      </div>
    </div>
  )
}
