import * as React from 'react'
import { parseMoment } from '@shared/lib/genui/calendar'
import { cn } from '@/lib/utils'

interface CardProps {
  children: React.ReactNode
  className?: string
}

export function Card({ children, className }: CardProps) {
  return (
    <div className={cn('td-card', className)} data-td-component="card">
      {children}
    </div>
  )
}

export function CardHeader({ children, className }: CardProps) {
  return <div className={cn('td-card-header', className)}>{children}</div>
}

export function CardTitle({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <h3
      className={cn(
        'font-[family-name:var(--td-heading-font)] font-[number:var(--td-heading-weight,600)] text-[length:var(--td-h3,1.25rem)] text-[color:var(--td-text,#18181b)] leading-tight m-0',
        className,
      )}
    >
      {children}
    </h3>
  )
}

export function CardDescription({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <p
      className={cn(
        'font-[family-name:var(--td-body-font)] text-[length:var(--td-body,1rem)] text-[color:var(--td-text-secondary,#52525b)] leading-normal m-0',
        className,
      )}
    >
      {children}
    </p>
  )
}

export function CardContent({ children, className }: CardProps) {
  return <div className={cn('td-card-content', className)}>{children}</div>
}

export function CardFooter({ children, className }: CardProps) {
  return <div className={cn('td-card-footer', className)}>{children}</div>
}

/**
 * A picture across the card's head: an image, a map, a drawing. It runs to
 * the card's edges and takes its corner; `ratio` is the shape it is cut to.
 */
export function CardMedia({
  children,
  className,
  ratio = 'wide',
}: CardProps & { ratio?: 'wide' | 'banner' | 'square' }) {
  return (
    <div className={cn('td-card-media', className)} data-ratio={ratio}>
      {children}
    </div>
  )
}

const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: 'short' })

/**
 * What the card is about, as a tile at its head: an icon, or a day
 * (`date="2026-03-14"` draws its weekday over its number). After a
 * `CardMedia` it sits astride the picture's edge.
 */
export function CardHero({
  date,
  children,
  className,
}: {
  date?: string
  children?: React.ReactNode
  className?: string
}) {
  const day = date ? parseMoment(date)?.date : undefined
  return (
    <div className={cn('td-card-hero', className)}>
      {day ? (
        <time dateTime={date}>
          <span className="td-card-hero-label td-ink">{WEEKDAY.format(day)}</span>
          <span className="td-card-hero-value td-ink">{day.getDate()}</span>
        </time>
      ) : (
        children
      )}
    </div>
  )
}
