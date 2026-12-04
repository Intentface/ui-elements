import { Tabs as TabsPrimitive, useTabs } from '@intentface/ui/tabs'
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
} from 'react'
import { X } from '@/components/icons'
import { useThemeHost } from '@/components/view/theme-portal'
import { cn } from '@/lib/utils'

export { useTabs }

const StripContext = createContext<{ peek: boolean; host: HTMLElement | undefined }>({
  peek: false,
  host: undefined,
})

/**
 * Open documents across the top of a window: tabs that are added, closed and
 * reordered by the app, with one of them (or none) open. It is a toolbar of
 * disclosures and not an ARIA tablist, which is what lets the last tab close.
 * The collection, selection and keyboard are the headless primitive's; this
 * is its look. For a fixed set of views inside a page, use the `Tabs` widget.
 *
 * With `peek`, hovering a tab floats `TabStrip.Preview` under it and the
 * tabs' selection is only what floats: the page that is open is the app's
 * own state, marked on its tab with `current`.
 */
function TabStripRoot({
  className,
  peek = false,
  ...props
}: ComponentProps<typeof TabsPrimitive.Root> & { peek?: boolean }) {
  const [setOrigin, host] = useThemeHost()
  return (
    <StripContext.Provider value={{ peek, host }}>
      <TabsPrimitive.Root
        ref={setOrigin}
        className={cn('td-tabstrip', className)}
        data-peek={peek ? '' : undefined}
        // With peek a tab floats its preview under the pointer; arrowing
        // onto a tab floats it for a keyboard.
        activateOnFocus={peek || undefined}
        data-td-component="tab-strip"
        {...props}
      />
    </StripContext.Provider>
  )
}

/** The strip's row: the tabs, and whatever follows them (a "new" button). */
const TabStripBar = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cn('td-tabstrip-bar', className)} {...props} />
)

/**
 * The tabs, in a row that scrolls when they outgrow it. Its children are a
 * function of each tab's id. The open tab is kept in view, since one added at
 * the end would otherwise open out of sight.
 */
function TabStripList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  const scroller = useRef<HTMLDivElement>(null)
  const value = useTabs((tabs) => tabs.value)
  // Scrolls the strip itself and never the page, which scrollIntoView would.
  // `value` is the trigger; the tab is read off the DOM.
  useEffect(() => {
    const strip = scroller.current
    const tab = strip?.querySelector<HTMLElement>('[data-tabs-trigger][data-selected]')
    if (!strip || !tab) return
    const start = tab.offsetLeft - strip.offsetLeft
    const end = start + tab.offsetWidth
    if (start < strip.scrollLeft) strip.scrollLeft = start
    else if (end > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = end - strip.clientWidth
  }, [value])
  return (
    <div ref={scroller} className="td-tabstrip-scroll">
      <TabsPrimitive.List className={cn('td-tabstrip-list', className)} {...props} />
    </div>
  )
}

function TabStripTab({
  className,
  icon,
  closable,
  current,
  children,
  ...props
}: ComponentProps<typeof TabsPrimitive.Trigger> & {
  icon?: ReactNode
  /** Draws a close button that removes the tab from the collection. */
  closable?: boolean
  /** With `peek`: this tab is the page that is open. */
  current?: boolean
}) {
  const { peek } = useContext(StripContext)
  return (
    <TabsPrimitive.Trigger
      openOnHover={peek || undefined}
      aria-current={current ? 'page' : undefined}
      className={cn('td-tabstrip-tab', className)}
      {...props}
    >
      {icon && <TabsPrimitive.Icon className="td-tabstrip-icon">{icon}</TabsPrimitive.Icon>}
      <span className="td-tabstrip-label">{children}</span>
      {closable && (
        // Laid over the label's end with a fade, so a squeezed tab keeps a
        // clean edge instead of running into the button.
        <TabsPrimitive.Action className="td-tabstrip-action">
          <TabsPrimitive.Close aria-label="Close tab" className="td-tabstrip-close">
            <X size={12} aria-hidden="true" />
          </TabsPrimitive.Close>
        </TabsPrimitive.Action>
      )}
    </TabsPrimitive.Trigger>
  )
}

/** The open tab's content, in the layout. A function of the tab's id. */
const TabStripViewport = ({ className, ...props }: ComponentProps<typeof TabsPrimitive.Viewport>) => (
  <TabsPrimitive.Viewport className={cn('td-tabstrip-viewport', className)} {...props} />
)

/**
 * The open tab's content floating beside its tab instead of in the layout: a
 * preview on hover (with `peek`), or a dock that opens from a tab. One
 * surface serves every tab and moves between them.
 */
function TabStripPreview({
  className,
  children,
  side = 'bottom',
  align = 'start',
}: {
  className?: string
  children: (id: string) => ReactNode
} & Pick<ComponentProps<typeof TabsPrimitive.Positioner>, 'side' | 'align'>) {
  const { host } = useContext(StripContext)
  return (
    <TabsPrimitive.Portal container={host}>
      <TabsPrimitive.Positioner
        side={side}
        align={align}
        sideOffset={6}
        className="td-float-positioner td-tabstrip-positioner"
      >
        <TabsPrimitive.Popup className={cn('td-float td-tabstrip-popup', className)}>
          <TabsPrimitive.Viewport>{children}</TabsPrimitive.Viewport>
        </TabsPrimitive.Popup>
      </TabsPrimitive.Positioner>
    </TabsPrimitive.Portal>
  )
}

export const TabStrip = Object.assign(TabStripRoot, {
  Bar: TabStripBar,
  List: TabStripList,
  Tab: TabStripTab,
  Viewport: TabStripViewport,
  Preview: TabStripPreview,
})
