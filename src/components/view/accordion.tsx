import * as React from 'react'
import { CaretDown } from '@/components/icons'
import { cn } from '@/lib/utils'

interface AccordionProps {
  type?: 'single' | 'multiple'
  defaultValue?: string | string[]
  children: React.ReactNode
  className?: string
}

interface AccordionItemProps {
  value: string
  children: React.ReactNode
  className?: string
}

interface AccordionTriggerProps {
  children: React.ReactNode
  className?: string
}

interface AccordionContentProps {
  children: React.ReactNode
  className?: string
}

const AccordionContext = React.createContext<{
  open: Set<string>
  toggle: (value: string) => void
}>({ open: new Set(), toggle: () => {} })

const AccordionItemContext = React.createContext<{
  value: string
  /** The trigger's id and the panel's are made from it. */
  id: string
}>({ value: '', id: '' })

export function Accordion({
  type = 'single',
  defaultValue,
  children,
  className,
}: AccordionProps) {
  const [open, setOpen] = React.useState<Set<string>>(() => {
    if (!defaultValue) return new Set()
    return new Set(Array.isArray(defaultValue) ? defaultValue : [defaultValue])
  })

  const toggle = React.useCallback(
    (value: string) => {
      setOpen((prev) => {
        const next = new Set(prev)
        if (next.has(value)) {
          next.delete(value)
        } else {
          if (type === 'single') next.clear()
          next.add(value)
        }
        return next
      })
    },
    [type],
  )

  return (
    <AccordionContext.Provider value={{ open, toggle }}>
      <div className={cn('td-accordion', className)}>{children}</div>
    </AccordionContext.Provider>
  )
}

export function AccordionItem({
  value,
  children,
  className,
}: AccordionItemProps) {
  const { open } = React.useContext(AccordionContext)
  const isOpen = open.has(value)
  const id = React.useId()

  return (
    <AccordionItemContext.Provider value={{ value, id }}>
      <div
        className={cn('td-accordion-item', className)}
        data-state={isOpen ? 'open' : 'closed'}
      >
        {children}
      </div>
    </AccordionItemContext.Provider>
  )
}

export function AccordionTrigger({
  children,
  className,
}: AccordionTriggerProps) {
  const { value, id } = React.useContext(AccordionItemContext)
  const { open, toggle } = React.useContext(AccordionContext)
  const isOpen = open.has(value)

  return (
    <button
      type="button"
      id={`${id}-trigger`}
      onClick={() => toggle(value)}
      aria-expanded={isOpen}
      // The panel is only in the page while it is open.
      aria-controls={isOpen ? `${id}-panel` : undefined}
      className={cn('td-accordion-trigger', className)}
    >
      <span>{children}</span>
      <CaretDown
        size={12}
        aria-hidden="true"
        className={cn(
          'td-accordion-chevron',
          isOpen && 'td-accordion-chevron-open',
        )}
      />
    </button>
  )
}

export function AccordionContent({
  children,
  className,
}: AccordionContentProps) {
  const { value, id } = React.useContext(AccordionItemContext)
  const { open } = React.useContext(AccordionContext)
  if (!open.has(value)) return null

  return (
    <div
      id={`${id}-panel`}
      role="region"
      aria-labelledby={`${id}-trigger`}
      className={cn('td-accordion-content', className)}
    >
      {children}
    </div>
  )
}
