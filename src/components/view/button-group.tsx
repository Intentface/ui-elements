import * as React from 'react'
import { cn } from '@/lib/utils'

interface ButtonGroupProps {
  children: React.ReactNode
  className?: string
  /** What the buttons have in common: the group's name for a screen reader. */
  'aria-label'?: string
  'aria-labelledby'?: string
}

export function ButtonGroup({
  children,
  className,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
}: ButtonGroupProps) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      aria-labelledby={labelledBy}
      className={cn('td-btn-group', className)}
    >
      {children}
    </div>
  )
}
