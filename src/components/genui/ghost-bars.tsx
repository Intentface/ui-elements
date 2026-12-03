import * as React from 'react'

interface Bar {
  left: number
  top: number
  width: number
  height: number
}

/** A bar this much of the text's size reads as the text's weight, not a block. */
const BAR_OF_FONT = 0.58
/** Under this a rect is a clipped label for screen readers, or a stray space. */
const MIN_WIDTH = 3

/**
 * Where each line of text inside `root` sits, as a bar: one per line of each
 * run of text, as wide as the words and centred on them. Measured from the
 * laid-out text itself (a range over each text node gives a rect per line),
 * so a wrapped paragraph gets a bar per line and a right-aligned number a bar
 * at the right.
 */
function measureBars(root: HTMLElement): Bar[] {
  const range = document.createRange()
  // jsdom has no layout: nothing to measure, so no bars.
  if (typeof range.getClientRects !== 'function') return []
  const origin = root.getBoundingClientRect()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const bars: Bar[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement
    if (!parent || !node.textContent?.trim()) continue
    // A chart's labels are part of its drawing, which is faded as a whole.
    if (parent.closest('svg')) continue
    const size = Number.parseFloat(getComputedStyle(parent).fontSize)
    if (!Number.isFinite(size) || size === 0) continue
    const height = Math.max(4, Math.round(size * BAR_OF_FONT))
    range.selectNodeContents(node)
    for (const rect of range.getClientRects()) {
      if (rect.width < MIN_WIDTH) continue
      bars.push({
        left: rect.left - origin.left,
        top: rect.top - origin.top + (rect.height - height) / 2,
        width: rect.width,
        height,
      })
    }
  }
  return bars
}

const same = (a: Bar[], b: Bar[]) =>
  a.length === b.length &&
  a.every(
    (bar, i) =>
      bar.left === b[i].left &&
      bar.top === b[i].top &&
      bar.width === b[i].width &&
      bar.height === b[i].height,
  )

/**
 * A component drawn with stand-in data, shown as its skeleton: its own
 * frames and washes, with a round-ended bar where each line of its text is.
 * The text is laid out but not painted, so the placeholder is exactly the
 * size of what is coming.
 *
 * The bars are measured after layout, which is the one thing here that needs
 * an effect: where a line of text ends is the browser's to say. They are
 * measured again when the box resizes and when fonts finish loading, since a
 * late font changes every width without changing the box.
 */
export function Ghost({ children }: { children: React.ReactNode }) {
  const content = React.useRef<HTMLDivElement>(null)
  const [bars, setBars] = React.useState<Bar[]>([])

  React.useLayoutEffect(() => {
    const root = content.current
    if (!root) return
    let alive = true
    const measure = () => {
      if (!alive) return
      const next = measureBars(root)
      setBars((current) => (same(current, next) ? current : next))
    }
    measure()
    void document.fonts?.ready.then(measure)
    if (typeof ResizeObserver === 'undefined') {
      return () => {
        alive = false
      }
    }
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    return () => {
      alive = false
      observer.disconnect()
    }
  }, [])

  return (
    <div className="td-ghost" aria-hidden="true" inert>
      <div ref={content} className="td-ghost-content">
        {children}
      </div>
      <div className="td-ghost-bars">
        {bars.map((bar, i) => (
          <i key={i} style={bar} />
        ))}
      </div>
    </div>
  )
}
