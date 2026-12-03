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

export function HoverCard({ children, className }: HoverCardProps) {
  const [open, setOpen] = React.useState(false)

  return (
    <HoverCardContext.Provider value={{ open, setOpen }}>
      <div
        className={cn('td-hover-card-root', className)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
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
