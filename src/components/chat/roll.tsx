import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * A line that changes: the new one rolls in from below. Keyed by `id`, so it
 * rolls only when what it says changes, not on every render.
 */
export function Roll({
  id,
  children,
  className,
}: {
  id: string | number
  children: ReactNode
  className?: string
}) {
  return (
    <span className={cn('td-chat-roll', className)}>
      <span key={id}>{children}</span>
    </span>
  )
}

/** Text with a light passing over it: something is happening now. */
export function Shimmer({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('td-chat-shimmer', className)}>{children}</span>
}
