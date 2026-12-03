import * as React from 'react'
import { CaretDown, Check } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'
import {
  Button as WidgetButton,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  ColorInput,
  ColorPairInput,
  Select,
  Slider,
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/view'

/* ──────────────────────────────────────
   The editor is built from the same widgets it themes (src/components/view),
   so every change shows on the editor itself as well as in the preview.
   These wrappers only fit them to the editor's rows.
   ────────────────────────────────────── */

export function Section({
  title,
  actions,
  children,
  defaultOpen = true,
}: {
  title: string
  actions?: React.ReactNode
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  // A card, as a view draws one: the theme's surface, corner and depth.
  return (
    <Collapsible defaultOpen={defaultOpen} className="pg-section td-card td-panel">
      <div className="flex h-11 items-center gap-2 px-3">
        <CollapsibleTrigger className="group -mx-1.5 flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-(--td-corner) border-0 bg-transparent px-1.5 py-1 text-left text-pg-ink outline-none hover:bg-pg-hover focus-visible:ring-2 focus-visible:ring-pg-accent">
          <CaretDown
            size={10}
            weight="bold"
            className="shrink-0 -rotate-90 text-pg-ink-3 transition-transform duration-200 group-aria-expanded:rotate-0"
          />
          <span className="text-xs font-semibold">{title}</span>
        </CollapsibleTrigger>
        {actions}
      </div>
      <CollapsibleContent className="space-y-3 px-3 pb-3">{children}</CollapsibleContent>
    </Collapsible>
  )
}

/** A label on the left, a control on the right. */
export function Row({
  label,
  title,
  children,
  className,
}: {
  label: React.ReactNode
  /** More about the label, on hover. */
  title?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex min-h-8 items-center gap-3', className)}>
      <div className="w-20 shrink-0 truncate text-xs text-pg-ink-2" title={title}>
        {label}
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2">{children}</div>
    </div>
  )
}

export interface SegmentOption<T extends string> {
  value: T
  label: React.ReactNode
  title?: string
}

/** One choice of a few: the ToggleGroup widget, where a pick can't be undone by clicking it again. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
  label,
  fit,
}: {
  value: T
  options: readonly SegmentOption<T>[]
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  className?: string
  label?: string
  /** Fill the row, and squeeze the choices before one hangs over its edge. */
  fit?: boolean
}) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex', fit ? 'w-full min-w-0' : 'shrink-0', className)}>
      <ToggleGroup
        type="single"
        value={value}
        className="w-full"
        onValueChange={(next) => {
          if (typeof next === 'string' && next) onChange(next as T)
        }}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            title={option.title}
            aria-label={typeof option.label === 'string' ? undefined : option.title}
            className={cn('flex-1 gap-1.5', fit && 'min-w-0 overflow-hidden px-1.5!')}
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

/** A number: the Slider widget, its label inside the bar, the value on the right. */
export function RangeField({
  value,
  min,
  max,
  step,
  onChange,
  format = (v) => String(v),
  label,
}: {
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  format?: (value: number) => string
  label: string
}) {
  return (
    <Slider
      label={label}
      min={min}
      max={max}
      step={step}
      value={value}
      readout={format}
      onChange={onChange}
    />
  )
}

/** A colour: the ColorInput widget. */
export function ColorField({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string
  onChange: (hex: string) => void
  label: string
  placeholder?: string
}) {
  return <ColorInput label={label} value={value} onChange={onChange} placeholder={placeholder} />
}

/** One colour in both modes: the ColorPairInput widget. */
export const ColorPairField = ColorPairInput

/** Names the halves of the colour pairs below it. */
export function ModeHeader({ trailing }: { trailing?: boolean }) {
  return (
    <div className="flex items-center gap-3 text-2xs leading-none text-pg-ink-3">
      <div className="w-20 shrink-0" />
      <div className="flex min-w-0 flex-1 gap-2">
        <span className="flex-1 pl-2">Light</span>
        <span className="flex-1 pl-2">Dark</span>
        {trailing && <span className="w-6 shrink-0" />}
      </div>
    </div>
  )
}

export function SelectField<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: {
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
  className?: string
}) {
  return (
    <div className={cn('w-full', className)} aria-label={label}>
      <Select value={value} options={[...options]} onValueChange={(v) => onChange(v as T)} />
    </div>
  )
}

const BUTTON_VARIANT = { ghost: 'ghost', solid: 'default', field: 'secondary' } as const

/** The Button widget, in the editor's three flavours. */
export function Button({
  variant = 'ghost',
  size = 'md',
  className,
  ...props
}: Omit<React.ComponentProps<typeof WidgetButton>, 'variant' | 'size'> & {
  variant?: keyof typeof BUTTON_VARIANT
  size?: 'sm' | 'md' | 'icon'
}) {
  return (
    <WidgetButton
      {...props}
      variant={BUTTON_VARIANT[variant]}
      size={size === 'icon' ? 'icon' : 'sm'}
      className={cn('shrink-0 gap-1.5', size === 'sm' && 'h-[calc(var(--td-control-h)-0.5rem)]! text-2xs!', className)}
    />
  )
}

/** A menu anchored under its trigger; closes on outside click and Escape. */
export function Popover({
  trigger,
  children,
  align = 'end',
  className,
  rootClassName,
}: {
  trigger: (props: { open: boolean; toggle: () => void; ref: React.Ref<HTMLButtonElement> }) => React.ReactNode
  children: (close: () => void) => React.ReactNode
  align?: 'start' | 'end'
  className?: string
  rootClassName?: string
}) {
  const [open, setOpen] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)
  const triggerRef = React.useRef<HTMLButtonElement>(null)

  React.useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className={cn('relative', rootClassName)}>
      {trigger({ open, toggle: () => setOpen((v) => !v), ref: triggerRef })}
      {open && (
        <div
          className={cn(
            'pg-pop-in absolute top-full z-50 mt-1 rounded-(--td-corner) bg-pg-panel p-1 shadow-pg-pop',
            align === 'end' ? 'right-0' : 'left-0',
            className,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export function MenuItem({
  children,
  onSelect,
  selected,
  hint,
  style,
}: {
  children: React.ReactNode
  onSelect: () => void
  selected?: boolean
  hint?: React.ReactNode
  style?: React.CSSProperties
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      style={style}
      className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-[min(var(--td-corner),0.375rem)] border-0 bg-transparent px-2 text-left text-xs text-pg-ink outline-none hover:bg-pg-hover focus-visible:bg-pg-hover"
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {hint && <span className="shrink-0 text-2xs text-pg-ink-3">{hint}</span>}
      {selected && <Check size={12} weight="bold" className="text-pg-accent" />}
    </button>
  )
}

export { Kbd } from '@/components/view'
