import * as React from 'react'
import { cn } from '@/lib/utils'
import { SCOPE_ATTR } from '../theme-styles'

export type SurfaceMode = 'light' | 'dark'
export type PreviewMode = SurfaceMode

/**
 * A piece of the page in the edited theme. The tokens arrive by attribute
 * from `ThemeStyles`; `data-dark` turns on the widgets' dark lighting.
 */
export function Surface({
  mode,
  className,
  children,
  style,
}: {
  mode: SurfaceMode
  className?: string
  children: React.ReactNode
  style?: React.CSSProperties
}) {
  return (
    <div
      {...{ [SCOPE_ATTR]: mode }}
      data-dark={mode === 'dark' ? 'true' : undefined}
      className={cn('min-w-0', className)}
      style={style}
    >
      {children}
    </div>
  )
}

/** The surface a preview draws on, in the mode being previewed. */
export function Surfaces({
  mode,
  className,
  surfaceClassName,
  children,
}: {
  mode: PreviewMode
  className?: string
  surfaceClassName?: string
  children: (mode: SurfaceMode) => React.ReactNode
}) {
  return (
    <Surface mode={mode} className={cn(surfaceClassName, className)}>
      {children(mode)}
    </Surface>
  )
}

/**
 * The preview's scrolling element. Lazy mounting observes against it: with
 * the viewport as root, the scroller clips what is below its fold and the
 * look-ahead margin would never apply.
 */
export const ScrollRootContext =
  React.createContext<React.RefObject<HTMLElement | null> | null>(null)

/** What a person does to scroll on their own; any of it ends a jump's hold. */
const OWN_SCROLL = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
/** A jump holds until the target has stood still this many frames, or this long. */
const SETTLE_FRAMES = 30
const SETTLE_MAX_MS = 3000

/**
 * Scrolls `root` to `target` and holds it there while the page settles. The
 * tiles a jump lands among mount as it lands, and grow from their reserved
 * room to their real height; whatever grows above the target would push it
 * away. Each frame, before paint, the scroll follows the target's shift, so
 * it is seen in place throughout. Scrolling by hand lets go at once.
 */
export function jumpTo(target: HTMLElement, root: HTMLElement) {
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0
  const offset = () => target.getBoundingClientRect().top - root.getBoundingClientRect().top - margin
  const start = performance.now()
  let still = 0
  let frame = 0
  const release = () => {
    cancelAnimationFrame(frame)
    for (const type of OWN_SCROLL) root.removeEventListener(type, release)
  }
  const hold = () => {
    const before = root.scrollTop
    const shift = offset()
    if (Math.abs(shift) >= 1) root.scrollTop += shift
    // Near the page's end the scroll may not reach: that too is standing still.
    still = root.scrollTop === before ? still + 1 : 0
    if (still < SETTLE_FRAMES && performance.now() - start < SETTLE_MAX_MS) {
      frame = requestAnimationFrame(hold)
    } else {
      release()
    }
  }
  for (const type of OWN_SCROLL) root.addEventListener(type, release, { passive: true })
  root.scrollTop += offset()
  frame = requestAnimationFrame(hold)
}

/**
 * Mounts its children once they come near the viewport, and keeps them.
 * A page of sixty live components (charts among them) then opens at once,
 * and offscreen ones skip layout and paint (`content-visibility`), so a
 * theme change restyles only what is on screen.
 */
export function LazyMount({
  id,
  children,
  minHeight = 160,
}: {
  /** On the wrapper, so a link can scroll to it before it has mounted. */
  id?: string
  children: React.ReactNode
  minHeight?: number
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const [shown, setShown] = React.useState(false)
  const scrollRoot = React.useContext(ScrollRootContext)
  React.useEffect(() => {
    const el = ref.current
    if (!el || shown) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true)
          io.disconnect()
        }
      },
      { root: scrollRoot?.current ?? null, rootMargin: '800px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [shown, scrollRoot])
  return (
    <div
      ref={ref}
      id={id}
      className="scroll-mt-4"
      style={{
        contentVisibility: 'auto',
        containIntrinsicSize: `auto ${minHeight}px`,
        minHeight: shown ? undefined : minHeight,
      }}
    >
      {shown ? children : null}
    </div>
  )
}
