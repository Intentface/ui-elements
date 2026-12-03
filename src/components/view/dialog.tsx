import * as React from 'react'
import { X } from '@/components/icons'
import { cn } from '@/lib/utils'

interface DialogProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}

interface DialogContentProps {
  children: React.ReactNode
  className?: string
  showCloseButton?: boolean
}

const DialogContext = React.createContext<{
  open: boolean
  onOpenChange: (open: boolean) => void
}>({ open: false, onOpenChange: () => {} })

export function Dialog({
  open: controlledOpen,
  onOpenChange,
  children,
}: DialogProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false)
  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : uncontrolledOpen

  const setOpen = React.useCallback(
    (value: boolean) => {
      if (!isControlled) setUncontrolledOpen(value)
      onOpenChange?.(value)
    },
    [isControlled, onOpenChange],
  )

  return (
    <DialogContext.Provider value={{ open, onOpenChange: setOpen }}>
      {children}
    </DialogContext.Provider>
  )
}

export function DialogTrigger({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const { onOpenChange } = React.useContext(DialogContext)
  return (
    <button
      type="button"
      onClick={() => onOpenChange(true)}
      className={cn(className)}
    >
      {children}
    </button>
  )
}

export function DialogContent({
  children,
  className,
  showCloseButton = true,
}: DialogContentProps) {
  const { open, onOpenChange } = React.useContext(DialogContext)

  React.useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false)
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onOpenChange])

  if (!open) return null

  return (
    <div
      className="td-dialog-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false)
      }}
    >
      <div
        className={cn('td-dialog-content', className)}
        role="dialog"
        aria-modal="true"
      >
        {children}
        {showCloseButton && (
          <button
            type="button"
            className="td-dialog-close-btn"
            onClick={() => onOpenChange(false)}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        )}
      </div>
    </div>
  )
}

export function DialogHeader({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <div className={cn('td-dialog-header', className)}>{children}</div>
}

export function DialogTitle({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <h3 className={cn('td-dialog-title', className)}>{children}</h3>
}

export function DialogDescription({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <p className={cn('td-dialog-description', className)}>{children}</p>
}

export function DialogFooter({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <div className={cn('td-dialog-footer', className)}>{children}</div>
}

export function DialogClose({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  const { onOpenChange } = React.useContext(DialogContext)
  return (
    <button
      type="button"
      onClick={() => onOpenChange(false)}
      className={cn(className)}
    >
      {children}
    </button>
  )
}
