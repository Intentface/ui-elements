import { cn } from '@/lib/utils'

interface StatCardProps {
  value: string
  label: string
  className?: string
}

/**
 * Metric display component for stats layouts.
 * Shows a large themed value with a muted label below.
 */
export function StatCard({ value, label, className }: StatCardProps) {
  return (
    <div
      className={cn('td-stat-item flex-1 min-w-0', className)}
      data-td-component="stat-card"
    >
      <div className="td-stat-value font-[family-name:var(--td-heading-font)] text-[length:var(--td-h1,1.953rem)] font-[number:var(--td-heading-weight,600)] text-[color:var(--td-accent,#2563eb)] tracking-[-0.03em] leading-[1.1]">
        {value}
      </div>
      <div className="td-stat-label font-[family-name:var(--td-secondary-font,var(--td-body-font))] text-[length:var(--td-small,0.8rem)] text-[color:var(--td-text-muted,#a1a1aa)] mt-[0.35rem] uppercase tracking-[0.04em]">
        {label}
      </div>
    </div>
  )
}
