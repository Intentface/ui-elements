import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import * as React from 'react'
import { X } from '@/components/icons'
import { cn } from '@/lib/utils'
import { ThemeHostProvider, useThemeHost, useThemeHostContext } from './theme-portal'

interface DialogProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  children: React.ReactNode
}

interface DialogContentProps {
  children: React.ReactNode
  className?: string
  showCloseButton?: boolean
  /** Its name where it has no `DialogTitle`. */
  'aria-label'?: string
}

/**
 * A question or a task that must be dealt with before the page goes on.
 * Focus moves into it and stays there, the page behind is inert and does not
 * scroll, Escape and a press outside close it, and focus returns to what
 * opened it: the headless primitive's. `DialogTitle` names it and
 * `DialogDescription` describes it, wired by id. It is drawn outside the
 * layout, in the theme of the scope it was written in.
 */
export function Dialog({ open, onOpenChange, children }: DialogProps) {
  const [setOrigin, host] = useThemeHost()
  return (
    <ThemeHostProvider value={{ setOrigin, host }}>
      {/* Marks where the dialog is written, so it is drawn in that scope's
          theme even when nothing inside the scope opens it. */}
      <span ref={setOrigin} hidden />
      <DialogPrimitive.Root
        open={open}
        onOpenChange={(next) => onOpenChange?.(next)}
      >
        {children}
      </DialogPrimitive.Root>
    </ThemeHostProvider>
  )
}

export function DialogTrigger({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <DialogPrimitive.Trigger className={cn(className)}>
      {children}
    </DialogPrimitive.Trigger>
  )
}

export function DialogContent({
  children,
  className,
  showCloseButton = true,
  'aria-label': ariaLabel,
}: DialogContentProps) {
  const { host } = useThemeHostContext()
  return (
    <DialogPrimitive.Portal container={host}>
      <DialogPrimitive.Backdrop className="td-dialog-overlay" />
      <DialogPrimitive.Popup
        className={cn('td-dialog-content', className)}
        data-td-component="dialog"
        aria-label={ariaLabel}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            className="td-dialog-close-btn"
            aria-label="Close"
          >
            <X size={16} aria-hidden="true" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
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

/** The dialog's name: read when it opens. */
export function DialogTitle({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <DialogPrimitive.Title className={cn('td-dialog-title', className)}>
      {children}
    </DialogPrimitive.Title>
  )
}

/** Read after the name when the dialog opens. */
export function DialogDescription({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <DialogPrimitive.Description
      className={cn('td-dialog-description', className)}
    >
      {children}
    </DialogPrimitive.Description>
  )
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
  return (
    <DialogPrimitive.Close className={cn(className)}>
      {children}
    </DialogPrimitive.Close>
  )
}
