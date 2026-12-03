import * as React from 'react'
import { cn } from '@/lib/utils'

interface ButtonGroupProps {
  children: React.ReactNode
  className?: string
}

export function ButtonGroup({ children, className }: ButtonGroupProps) {
  return <div className={cn('td-btn-group', className)}>{children}</div>
}
