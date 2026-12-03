import * as React from 'react'
import { CaretLeft, CaretRight } from '@/components/icons'
import { cn } from '@/lib/utils'

interface CarouselProps {
  children: React.ReactNode
  className?: string
}

interface CarouselItemProps {
  children: React.ReactNode
  className?: string
}

export function Carousel({ children, className }: CarouselProps) {
  const [current, setCurrent] = React.useState(0)
  const items = React.Children.toArray(children)
  const count = items.length

  const prev = () => setCurrent((c) => (c - 1 + count) % count)
  const next = () => setCurrent((c) => (c + 1) % count)

  return (
    <div className={cn('td-carousel', className)}>
      <div className="td-carousel-viewport">{items[current]}</div>
      {count > 1 && (
        <div className="td-carousel-controls">
          <button
            onClick={prev}
            className="td-carousel-btn"
            aria-label="Previous"
          >
            <CaretLeft size={14} />
          </button>
          <span className="td-carousel-indicator">
            {current + 1} / {count}
          </span>
          <button onClick={next} className="td-carousel-btn" aria-label="Next">
            <CaretRight size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

export function CarouselItem({ children, className }: CarouselItemProps) {
  return <div className={cn('td-carousel-item', className)}>{children}</div>
}
