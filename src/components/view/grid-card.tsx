import * as React from 'react'
import { cn } from '@/lib/utils'

interface GridCardProps {
  children: React.ReactNode
  className?: string
}

/**
 * Themed card for grid layouts. Inherits radius, shadow, and colors
 * from the theme via CSS variables.
 */
export function GridCard({ children, className }: GridCardProps) {
  return <div className={cn('td-grid-card', className)}>{children}</div>
}
