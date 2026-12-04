import * as React from 'react'
import { cn } from '@/lib/utils'

/**
 * A number the reader drags, drawn as one bar: the label sits inside on the
 * left, the live value on the right, and a thin mark shows the position over a
 * fill one step stronger than the track. Faint ticks split the track into
 * tenths, with a taller one at zero when the range crosses it.
 *
 * Ported from the Intentface site's `DemoSlider` (Bloom Studio), onto the
 * `--td-*` tokens so a brand theme reaches it: ink and alpha only, no hue, and
 * the theme's corner for the bar's shape (a pill under a round theme).
 *
 * A native `<input type="range">` lies invisibly over the whole bar, so drag,
 * keyboard and screen readers come free; the visuals only follow it.
 *
 * `orientation="vertical"` stands the bar up beside something it belongs to.
 * Too narrow for words, the label becomes the input's accessible name, an
 * `icon` may replace the mark as the thumb, and the readout sits inside at the
 * foot. The thumb's travel stops above the readout, so the two never overlap.
 * It fills its parent's height.
 */
interface SliderProps {
  label: string
  value?: number
  defaultValue?: number
  min?: number
  max?: number
  step?: number
  onChange?: (value: number) => void
  /**
   * The value as people think of it ("64%", "1.25×"). A function shapes each
   * value as it changes; left out, the raw number shows.
   */
  readout?: string | ((value: number) => string)
  /** Captions under the bar's two ends. Horizontal only. */
  ends?: [string, string]
  orientation?: 'horizontal' | 'vertical'
  /** Vertical only: a glyph that rides the track as the thumb. */
  icon?: React.ReactNode
  disabled?: boolean
  className?: string
}

const TICKS = 10

export function Slider({
  label,
  value: controlledValue,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  readout,
  ends,
  orientation = 'horizontal',
  icon,
  disabled,
  className,
}: SliderProps) {
  const id = React.useId()
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? min)
  const isControlled = controlledValue !== undefined
  const value = isControlled ? controlledValue : internalValue
  // Set by the first change, so the readout draws still until the reader
  // moves it (see PopDigits).
  const [touched, setTouched] = React.useState(false)
  // A drag is a press and then a second change. The press itself may jump the
  // mark to the pointer, and that jump eases; from the next change on the
  // mark follows the pointer with no ease (see the CSS).
  const [dragging, setDragging] = React.useState(false)
  const press = React.useRef<'up' | 'down' | 'moved'>('up')

  const t =
    max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0
  const zero = min < 0 && max > 0 ? -min / (max - min) : null
  const ticks = Array.from({ length: TICKS - 1 }, (_, i) => (i + 1) / TICKS)
  if (zero !== null && !ticks.some((tick) => Math.abs(tick - zero) < 1e-6)) {
    ticks.push(zero)
  }
  const shown =
    typeof readout === 'function' ? readout(value) : (readout ?? String(value))
  const vertical = orientation === 'vertical'

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = event.target.valueAsNumber
    setTouched(true)
    if (press.current === 'moved') setDragging(true)
    else if (press.current === 'down') press.current = 'moved'
    if (!isControlled) setInternalValue(next)
    onChange?.(next)
  }

  const handlePointerDown = () => {
    press.current = 'down'
    // On the window: the pointer may be let go anywhere.
    const release = () => {
      press.current = 'up'
      setDragging(false)
      window.removeEventListener('pointerup', release)
      window.removeEventListener('pointercancel', release)
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
  }

  const bar = (
    <div
      className="td-slider-bar"
      data-dragging={dragging ? '' : undefined}
      // The CSS places the fill, the thumb and each tick from these.
      style={{ '--td-slider-at': t } as React.CSSProperties}
    >
      <div aria-hidden className="td-slider-fill" />
      {ticks.map((tick) => (
        <span
          key={tick}
          aria-hidden
          className="td-slider-tick"
          data-zero={
            zero !== null && Math.abs(tick - zero) < 1e-6 ? '' : undefined
          }
          style={{ '--td-slider-tick': tick } as React.CSSProperties}
        />
      ))}
      <label htmlFor={id} className={vertical ? 'sr-only' : 'td-slider-label'}>
        {label}
      </label>
      <span className="td-slider-readout">
        <PopDigits value={shown} animate={touched} />
      </span>
      <div aria-hidden className="td-slider-rail">
        <div className="td-slider-thumb" data-icon={icon ? '' : undefined}>
          {icon}
        </div>
      </div>
      <input
        id={id}
        type="range"
        className="td-slider-input"
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        aria-valuetext={shown}
        onChange={handleChange}
        onPointerDown={handlePointerDown}
      />
    </div>
  )

  return (
    <div
      className={cn('td-slider', className)}
      data-orientation={orientation}
      data-disabled={disabled ? '' : undefined}
    >
      {bar}
      {ends && !vertical ? (
        <div className="td-slider-ends">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      ) : null}
    </div>
  )
}

/**
 * A value whose changed characters re-enter from below. Each character is
 * keyed by its place from the right and its value, so only the ones that
 * changed remount and replay: 12 → 13 moves the 3 and leaves the 1 alone.
 * Replaying the whole number on every change reads as flicker. Nothing moves
 * until `animate`: a slider that has just been drawn is still.
 */
function PopDigits({ value, animate }: { value: string; animate: boolean }) {
  const chars = value.split('')
  return (
    <span className="td-digits">
      {chars.map((char, i) => (
        <Digit
          key={`${chars.length - i}:${char}`}
          char={char}
          animate={animate}
        />
      ))}
    </span>
  )
}

/**
 * Whether it moves is decided once, as it mounts: the characters drawn with
 * the slider stay still, and adding the class to them later would replay
 * every one of them on the first change.
 */
function Digit({ char, animate }: { char: string; animate: boolean }) {
  const [moves] = React.useState(animate)
  return (
    <span className={moves ? 'td-digit td-digit-in' : 'td-digit'}>{char}</span>
  )
}
