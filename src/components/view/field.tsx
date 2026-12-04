import * as React from 'react'
import { cn } from '@/lib/utils'

interface FieldProps {
  label?: string
  error?: string
  description?: string
  children: React.ReactNode
  className?: string
}

/**
 * A control with its label above and a note under it. The label names the
 * control and the note describes it (an error replaces the description and
 * marks the control invalid), wired by id, so the pairing holds for a screen
 * reader and a click on the label lands in the control.
 */
export function Field({
  label,
  error,
  description,
  children,
  className,
}: FieldProps) {
  const id = React.useId()
  const note = error ?? description
  const noteId = note ? `${id}-note` : undefined
  const control = React.isValidElement<ControlProps>(children)
    ? React.cloneElement(children, {
        id: children.props.id ?? id,
        // Added to what the control already names, not swapped for it: an
        // error shown under a control must be read with it either way.
        'aria-describedby':
          [children.props['aria-describedby'], noteId]
            .filter(Boolean)
            .join(' ') || undefined,
        'aria-invalid': error ? true : children.props['aria-invalid'],
      })
    : children
  const controlId = React.isValidElement<ControlProps>(children)
    ? (children.props.id ?? id)
    : undefined

  return (
    <div className={cn('td-field', className)}>
      {label && (
        <label htmlFor={controlId} className="td-field-label">
          {label}
        </label>
      )}
      {control}
      {note && (
        <p
          id={noteId}
          // A description is read with the control; an error that appears
          // after a change has to be said then, not on the next visit.
          role={error ? 'alert' : undefined}
          className="td-field-note"
          data-error={error ? '' : undefined}
        >
          {note}
        </p>
      )}
    </div>
  )
}

interface ControlProps {
  id?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling'
}
