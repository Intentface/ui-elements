import * as React from 'react'
import { cn } from '@/lib/utils'

interface ChartContainerProps {
  height?: number | string
  children: React.ReactNode
  className?: string
}

export function ChartContainer({
  height = 300,
  children,
  className,
}: ChartContainerProps) {
  return (
    <div
      className={cn('w-full', className)}
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
    >
      {children}
    </div>
  )
}
