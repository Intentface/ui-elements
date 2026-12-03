import * as React from 'react'
import { cn } from '@/lib/utils'

interface LabelProps {
  htmlFor?: string
  children: React.ReactNode
  className?: string
}

export function Label({ htmlFor, children, className }: LabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        'font-[family-name:var(--td-body-font)] text-[length:var(--td-small,0.8rem)] font-medium text-[color:var(--td-text,#18181b)] leading-none',
        className,
      )}
    >
      {children}
    </label>
  )
}
