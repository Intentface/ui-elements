import * as React from 'react'
import { cn } from '@/lib/utils'
import { SCOPE_ATTR } from '../theme-styles'

export type SurfaceMode = 'light' | 'dark'
export type PreviewMode = SurfaceMode | 'split'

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

/** One surface, or light and dark side by side. */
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
  if (mode !== 'split') {
    return (
      <Surface mode={mode} className={cn(surfaceClassName, className)}>
        {children(mode)}
      </Surface>
    )
  }
  return (
    <div className={cn('grid grid-cols-1 @3xl:grid-cols-2', className)}>
      <Surface mode="light" className={surfaceClassName}>
        {children('light')}
      </Surface>
      <Surface mode="dark" className={surfaceClassName}>
        {children('dark')}
      </Surface>
    </div>
  )
}

/**
 * The preview's scrolling element. Lazy mounting observes against it: with
 * the viewport as root, the scroller clips what is below its fold and the
 * look-ahead margin would never apply.
 */
export const ScrollRootContext =
  React.createContext<React.RefObject<HTMLElement | null> | null>(null)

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
