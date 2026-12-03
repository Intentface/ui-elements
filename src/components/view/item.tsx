import * as React from 'react'
import { cn } from '@/lib/utils'

interface ItemProps {
  title: string
  description?: string
  media?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}

export function Item({
  title,
  description,
  media,
  actions,
  className,
}: ItemProps) {
  return (
    <div className={cn('td-item', className)}>
      {media && <div className="td-item-media">{media}</div>}
      <div className="td-item-body">
        <div className="font-[family-name:var(--td-heading-font)] font-semibold text-[length:var(--td-body,1rem)] text-[color:var(--td-text,#18181b)] m-0">
          {title}
        </div>
        {description && (
          <p className="font-[family-name:var(--td-body-font)] text-[length:var(--td-small,0.8rem)] text-[color:var(--td-text-secondary,#3f3f46)] m-0">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="td-item-actions">{actions}</div>}
    </div>
  )
}
