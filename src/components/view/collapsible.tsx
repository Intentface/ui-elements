import * as React from 'react'
import { cn } from '@/lib/utils'

interface CollapsibleProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
  className?: string
}

interface CollapsibleTriggerProps {
  children: React.ReactNode
  className?: string
}

interface CollapsibleContentProps {
  children: React.ReactNode
  className?: string
}

const CollapsibleContext = React.createContext<{
  open: boolean
  toggle: () => void
  panelId: string
}>({ open: false, toggle: () => {}, panelId: '' })

export function Collapsible({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children,
  className,
}: CollapsibleProps) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen)
  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : internalOpen
  const panelId = React.useId()

  const toggle = React.useCallback(() => {
    const next = !open
    if (!isControlled) setInternalOpen(next)
    onOpenChange?.(next)
  }, [open, isControlled, onOpenChange])

  return (
    <CollapsibleContext.Provider value={{ open, toggle, panelId }}>
      <div
        className={cn('td-collapsible', className)}
        data-state={open ? 'open' : 'closed'}
      >
        {children}
      </div>
    </CollapsibleContext.Provider>
  )
}

export function CollapsibleTrigger({
  children,
  className,
}: CollapsibleTriggerProps) {
  const { open, toggle, panelId } = React.useContext(CollapsibleContext)
  return (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={open}
      aria-controls={panelId}
      className={cn('td-collapsible-trigger', className)}
    >
      {children}
    </button>
  )
}

/**
 * The body stays mounted while closed, so its height can animate both ways
 * (the widget CSS tweens the grid row between 0fr and 1fr). `inert` takes a
 * closed body out of the tab order, the accessibility tree and find-in-page.
 */
export function CollapsibleContent({
  children,
  className,
}: CollapsibleContentProps) {
  const { open, panelId } = React.useContext(CollapsibleContext)
  return (
    <div id={panelId} className="td-collapsible-panel" inert={!open}>
      <div className="td-collapsible-inner">
        <div className={cn(className)}>{children}</div>
      </div>
    </div>
  )
}
