import { Shell as ShellPrimitive } from '@intentface/ui/shell'
import type { ComponentProps, ReactNode } from 'react'
import { SidebarSimple } from '@/components/icons'
import { cn } from '@/lib/utils'

/**
 * The frame of an app: a sidebar that collapses, floats back out when the
 * pointer rests on the edge, and drags wider, beside the page it shares the
 * window with. Open state, the drag and the keyboard are the headless
 * primitive's; this is its look and its layout.
 *
 * The root fills its container. Give it a height, or `position: fixed;
 * inset: 0` for a whole window.
 *
 *   <Shell>
 *     <Shell.Sidebar>
 *       <Shell.SidebarHeader>Acme</Shell.SidebarHeader>
 *       <Nav>…</Nav>
 *     </Shell.Sidebar>
 *     <Shell.Viewport>
 *       <Shell.Page>
 *         <Shell.Header>Leads</Shell.Header>
 *         …
 *       </Shell.Page>
 *     </Shell.Viewport>
 *   </Shell>
 */
const ShellRoot = ({ className, defaultOpen = true, ...props }: ComponentProps<typeof ShellPrimitive.Root>) => (
  <ShellPrimitive.Root
    defaultOpen={props.open === undefined ? defaultOpen : undefined}
    className={cn('td-shell', className)}
    data-td-component="shell"
    {...props}
  />
)

/**
 * The sidebar with what stands around it: the strip that floats it out
 * while collapsed, the gutter that holds its place in the layout, and the
 * grip that resizes it. Its width range is CSS: `min-width` and `max-width`.
 */
function ShellSidebar({
  className,
  children,
  resizable = true,
  peek = true,
  ...props
}: ComponentProps<typeof ShellPrimitive.Sidebar> & {
  /** Drag the edge, or focus it and use the arrow keys. */
  resizable?: boolean
  /** While collapsed, resting the pointer on the window's edge floats it out. */
  peek?: boolean
}) {
  return (
    <>
      {peek && <ShellPrimitive.Hotspot className="td-shell-hotspot" />}
      <div className="td-shell-gutter" />
      <ShellPrimitive.Sidebar
        // A landmark, so a screen reader can jump to it and past it.
        render={<aside aria-label="Sidebar" />}
        className={cn('td-shell-sidebar', className)}
        {...props}
      >
        {children}
      </ShellPrimitive.Sidebar>
      {resizable && <ShellPrimitive.Grip aria-label="Resize sidebar" className="td-shell-grip" />}
    </>
  )
}

/** Collapses or expands the sidebar. `when` shows it in one state only. */
function ShellTrigger({
  className,
  children,
  when,
  ...props
}: ComponentProps<typeof ShellPrimitive.Trigger> & { when?: 'collapsed' | 'expanded' }) {
  return (
    <ShellPrimitive.Trigger
      aria-label="Toggle sidebar"
      className={cn('td-btn td-btn-ghost td-btn-icon td-shell-trigger', className)}
      data-when={when}
      {...props}
      onClick={(event) => {
        props.onClick?.(event)
        // The pressed button is gone once the sidebar has changed: hidden
        // with it, or with the state it was for. Focus goes to the button
        // that undoes the press, instead of falling back to the page.
        const root = event.currentTarget.closest('.td-shell')
        requestAnimationFrame(() => {
          const shown = [...(root?.querySelectorAll<HTMLElement>('.td-shell-trigger') ?? [])].find(
            (trigger) => trigger.checkVisibility?.({ visibilityProperty: true }) ?? trigger.offsetParent !== null,
          )
          if (root?.contains(document.activeElement) || document.activeElement === document.body) shown?.focus()
        })
      }}
    >
      {children ?? <SidebarSimple size={16} aria-hidden="true" />}
    </ShellPrimitive.Trigger>
  )
}

/** The sidebar's top row: what the app is, and the button that collapses it. */
const ShellSidebarHeader = ({ children, className }: { children?: ReactNode; className?: string }) => (
  <div className={cn('td-shell-sidebar-header', className)}>
    <div className="td-shell-brand">{children}</div>
    <ShellTrigger aria-label="Collapse sidebar" />
  </div>
)

const ShellViewport = ({ className, ...props }: ComponentProps<typeof ShellPrimitive.Viewport>) => (
  <ShellPrimitive.Viewport className={cn('td-shell-viewport', className)} {...props} />
)

/** The page: a surface raised off the shell's ground. */
const ShellPage = ({ className, ...props }: ComponentProps<'main'>) => (
  <main className={cn('td-shell-page', className)} {...props} />
)

/** The page's top row. Holds the button that brings a collapsed sidebar back. */
const ShellHeader = ({ className, children, ...props }: ComponentProps<'header'>) => (
  <header className={cn('td-shell-header', className)} {...props}>
    <ShellTrigger when="collapsed" aria-label="Expand sidebar" />
    {children}
  </header>
)

export const Shell = Object.assign(ShellRoot, {
  Sidebar: ShellSidebar,
  SidebarHeader: ShellSidebarHeader,
  Trigger: ShellTrigger,
  Viewport: ShellViewport,
  Page: ShellPage,
  Header: ShellHeader,
})
