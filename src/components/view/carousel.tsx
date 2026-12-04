import * as React from 'react'
import { CaretLeft, CaretRight } from '@/components/icons'
import { cn } from '@/lib/utils'

interface CarouselProps {
  children: React.ReactNode
  className?: string
  /** What the slides are: the carousel's name for a screen reader. */
  'aria-label'?: string
}

interface CarouselItemProps {
  children: React.ReactNode
  className?: string
}

export function Carousel({
  children,
  className,
  'aria-label': ariaLabel,
}: CarouselProps) {
  const [current, setCurrent] = React.useState(0)
  const items = React.Children.toArray(children)
  const count = items.length

  const prev = () => setCurrent((c) => (c - 1 + count) % count)
  const next = () => setCurrent((c) => (c + 1) % count)

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      className={cn('td-carousel', className)}
    >
      {/* Polite: the slide the reader asked for is read once it is shown. */}
      <div
        className="td-carousel-viewport"
        role="group"
        aria-roledescription="slide"
        aria-label={`${current + 1} of ${count}`}
        aria-live="polite"
      >
        {items[current]}
      </div>
      {count > 1 && (
        <div className="td-carousel-controls">
          <button
            type="button"
            onClick={prev}
            className="td-carousel-btn"
            aria-label="Previous slide"
          >
            <CaretLeft size={14} aria-hidden="true" />
          </button>
          {/* Said by the slide's own name; here it is for the eye. */}
          <span className="td-carousel-indicator" aria-hidden="true">
            {current + 1} / {count}
          </span>
          <button
            type="button"
            onClick={next}
            className="td-carousel-btn"
            aria-label="Next slide"
          >
            <CaretRight size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

export function CarouselItem({ children, className }: CarouselItemProps) {
  return <div className={cn('td-carousel-item', className)}>{children}</div>
}
