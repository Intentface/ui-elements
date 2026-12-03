import * as React from 'react'
import { cn } from '@/lib/utils'

interface EmptyProps {
  title?: string
  description?: string
  icon?: React.ReactNode
  children?: React.ReactNode
  className?: string
}

export function Empty({
  title,
  description,
  icon,
  children,
  className,
}: EmptyProps) {
  return (
    <div className={cn('td-empty', className)}>
      {icon && <div className="td-empty-icon">{icon}</div>}
      {title && (
        <p className="font-[family-name:var(--td-heading-font)] font-semibold text-[color:var(--td-text,#18181b)] text-[length:var(--td-body,1rem)] m-0">
          {title}
        </p>
      )}
      {description && (
        <p className="font-[family-name:var(--td-body-font)] text-[color:var(--td-text-muted,#a1a1aa)] text-[length:var(--td-small,0.8rem)] m-0">
          {description}
        </p>
      )}
      {children}
    </div>
  )
}
