import * as React from 'react'
import { Circle, Heart, type Icon, Star } from '@/components/icons'
import { RatingShape } from '@shared/lib/genui/catalog'
import { cn } from '@/lib/utils'

type RatingSize = 'sm' | 'md' | 'lg'

interface RatingProps {
  /** The score; a fraction fills part of a mark where the rating is read-only. */
  value?: number
  defaultValue?: number
  onValueChange?: (value: number) => void
  /** How many marks. */
  max?: number
  /** The mark it is drawn in: a star unless told otherwise. */
  shape?: RatingShape
  /** What is rated: the group's name for a screen reader. */
  label?: string
  /** Shows the score without letting the reader change it. */
  readOnly?: boolean
  disabled?: boolean
  size?: RatingSize
  className?: string
}

const clamp = (n: number, low: number, high: number) =>
  Math.min(Math.max(n, low), high)

/** How much of star `index` (from 0) a score fills, as a percent. */
const fillOf = (score: number, index: number) =>
  `${Math.round(clamp(score - index, 0, 1) * 100)}%`

const MARKS: Record<RatingShape, Icon> = {
  [RatingShape.Star]: Star,
  [RatingShape.Heart]: Heart,
  [RatingShape.Circle]: Circle,
}

function StarMark({ fill, shape }: { fill: string; shape: RatingShape }) {
  const Mark = MARKS[shape]
  return (
    <span
      className="td-rating-star"
      style={{ '--td-star-fill': fill } as React.CSSProperties}
      aria-hidden="true"
    >
      <Mark weight="fill" className="td-rating-empty" />
      <Mark weight="fill" className="td-rating-full" />
    </span>
  )
}

/**
 * A score as a row of marks: stars, hearts or circles, in the theme's ink.
 * Read-only, it is one image ("4.4 out of 5") and fills a fraction of a mark.
 * As an input it is a radio group of whole marks, so the arrow keys move
 * along it as along any radio group, and pointing at a mark shows what
 * picking it would give.
 */
export function Rating({
  value: controlled,
  defaultValue = 0,
  onValueChange,
  max = 5,
  shape = RatingShape.Star,
  label,
  readOnly,
  disabled,
  size = 'md',
  className,
}: RatingProps) {
  const [own, setOwn] = React.useState(defaultValue)
  const [pointed, setPointed] = React.useState<number>()
  const name = React.useId()
  const stars = Math.max(1, Math.round(max))
  const value = clamp(controlled ?? own, 0, stars)
  const indices = Array.from({ length: stars }, (_, i) => i)

  if (readOnly) {
    const said = `${Math.round(value * 10) / 10} out of ${stars}`
    return (
      <span
        role="img"
        aria-label={label ? `${label}: ${said}` : said}
        className={cn('td-rating', className)}
        data-size={size}
      >
        {indices.map((i) => (
          <StarMark key={i} fill={fillOf(value, i)} shape={shape} />
        ))}
      </span>
    )
  }

  const pick = (next: number) => {
    if (controlled === undefined) setOwn(next)
    onValueChange?.(next)
  }
  const shown = pointed ?? Math.round(value)
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={cn('td-rating', 'td-rating-input', className)}
      data-size={size}
      data-pointed={pointed === undefined ? undefined : ''}
      onPointerLeave={() => setPointed(undefined)}
    >
      {indices.map((i) => {
        const score = i + 1
        return (
          <label
            key={i}
            className="td-rating-choice"
            onPointerEnter={disabled ? undefined : () => setPointed(score)}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={score}
              checked={Math.round(value) === score}
              disabled={disabled}
              onChange={() => pick(score)}
            />
            <span className="sr-only">
              {score} of {stars}
            </span>
            <StarMark fill={fillOf(shown, i)} shape={shape} />
          </label>
        )
      })}
    </div>
  )
}
