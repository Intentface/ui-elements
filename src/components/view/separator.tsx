import { cn } from '@/lib/utils'

interface SeparatorProps {
  orientation?: 'horizontal' | 'vertical'
  className?: string
}

export function Separator({
  orientation = 'horizontal',
  className,
}: SeparatorProps) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      data-td-component="separator"
      className={cn(
        'td-separator',
        orientation === 'vertical'
          ? 'td-separator-vertical'
          : 'td-separator-horizontal',
        className,
      )}
    />
  )
}
