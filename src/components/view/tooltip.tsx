import * as React from 'react'
import { cn } from '@/lib/utils'

interface TooltipProps {
  content: string
  children: React.ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
  className?: string
}

export function Tooltip({
  content,
  children,
  side = 'top',
  className,
}: TooltipProps) {
  return (
    <span
      className={cn('td-tooltip-wrapper', className)}
      data-tooltip={content}
      data-tooltip-side={side}
    >
      {children}
    </span>
  )
}
