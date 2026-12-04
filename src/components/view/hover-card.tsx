import * as React from 'react'
import { cn } from '@/lib/utils'

interface HoverCardProps {
  children: React.ReactNode
  className?: string
}

interface HoverCardTriggerProps {
  children: React.ReactNode
  className?: string
}

interface HoverCardContentProps {
  children: React.ReactNode
  className?: string
}

const HoverCardContext = React.createContext<{
  open: boolean
  setOpen: (open: boolean) => void
}>({ open: false, setOpen: () => {} })

/**
 * A card that opens beside what it is about. It opens for a pointer and for
 * keyboard focus alike, stays while either is on the trigger or the card, and
 * Escape puts it away without moving either.
 */
export function HoverCard({ children, className }: HoverCardProps) {
  const [open, setOpen] = React.useState(false)

  return (
    <HoverCardContext.Provider value={{ open, setOpen }}>
      <div
        className={cn('td-hover-card-root', className)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={(event) => {
          // Focus moving within the root (trigger to card) keeps it open.
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation()
            setOpen(false)
          }
        }}
      >
        {children}
      </div>
    </HoverCardContext.Provider>
  )
}

export function HoverCardTrigger({
  children,
  className,
}: HoverCardTriggerProps) {
  return <span className={cn(className)}>{children}</span>
}

export function HoverCardContent({
  children,
  className,
}: HoverCardContentProps) {
  const { open } = React.useContext(HoverCardContext)
  if (!open) return null

  return (
    <div className={cn('td-hover-card-content', className)}>{children}</div>
  )
}
