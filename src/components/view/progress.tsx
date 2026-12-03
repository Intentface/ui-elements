import { cn } from '@/lib/utils'

interface ProgressProps {
  value?: number
  max?: number
  className?: string
}

export function Progress({ value = 0, max = 100, className }: ProgressProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100))

  return (
    <div
      className={cn('td-progress', className)}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemax={max}
    >
      <div className="td-progress-fill" style={{ width: `${pct}%` }} />
    </div>
  )
}
