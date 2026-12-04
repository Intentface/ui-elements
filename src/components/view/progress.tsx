import { cn } from '@/lib/utils'

interface ProgressProps {
  value?: number
  max?: number
  /** What is progressing. Without a name a screen reader says only "progress bar". */
  'aria-label'?: string
  /** The id of visible text that names it, in place of `aria-label`. */
  'aria-labelledby'?: string
  /** The value in words ("3 of 8 steps"), where a percentage says too little. */
  'aria-valuetext'?: string
  className?: string
}

export function Progress({
  value = 0,
  max = 100,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
  'aria-valuetext': valueText,
  className,
}: ProgressProps) {
  const top = max > 0 ? max : 100
  // Held to the range: a value past the end is announced as the end.
  const now = Math.min(top, Math.max(0, value))
  const pct = (now / top) * 100

  return (
    <div
      className={cn('td-progress', className)}
      role="progressbar"
      aria-label={labelledBy ? undefined : (ariaLabel ?? 'Progress')}
      aria-labelledby={labelledBy}
      aria-valuemin={0}
      aria-valuenow={now}
      aria-valuemax={top}
      aria-valuetext={valueText}
    >
      <div className="td-progress-fill" style={{ width: `${pct}%` }} />
    </div>
  )
}
