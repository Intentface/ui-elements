import { Popover as PopoverPrimitive } from '@base-ui/react/popover'
import {
  Message as MessagePrimitive,
  useMessageSelection,
  useMessageSelectionScope,
} from '@intentface/ui/message'
import { type ComponentProps, type ReactNode, useMemo } from 'react'
import { ChatCircleText, Check, Copy, Stop, WarningCircle } from '@/components/icons'
import { Button, Tooltip } from '@/components/view'
import { useCopy } from '@/hooks/use-copy'
import { cn } from '@/lib/utils'
import { Attachments } from './attachments'
import { Markdown } from './markdown'
import { type MentionIcons, renderMention } from './mention'

/**
 * One message. `role` decides how it draws: a user turn is a bubble on the
 * right, the model's answer is the page itself. The headless primitive
 * writes `data-role`, `data-last` and `data-error`, which the CSS reads.
 */
const SPEAKER: Record<string, string> = { user: 'You said:', assistant: 'Assistant said:' }

const MessageRoot = ({
  className,
  children,
  ...props
}: ComponentProps<typeof MessagePrimitive.Root>) => (
  <MessagePrimitive.Root className={cn('td-chat-msg', className)} {...props}>
    {/* Who is speaking is drawn as a side and a bubble; said here in words,
        as text so the thread's log reads it with a new message. */}
    {SPEAKER[props.role] && <span className="sr-only">{SPEAKER[props.role]} </span>}
    {children}
  </MessagePrimitive.Root>
)

/**
 * A question and the answer to it. `sticky` pins the question at the top
 * while its answer scrolls under it, and lets go at the end of the turn.
 */
const MessageTurn = ({
  sticky,
  className,
  ...props
}: ComponentProps<typeof MessagePrimitive.Turn> & { sticky?: boolean }) => (
  <MessagePrimitive.Turn
    data-sticky={sticky ? '' : undefined}
    className={cn('td-chat-turn', className)}
    {...props}
  />
)

const MessageContent = ({ className, ...props }: ComponentProps<'div'>) => (
  <div data-slot="message-content" className={cn('td-chat-msg-content', className)} {...props} />
)

/** What was typed, with each mention drawn as one. */
const MessageText = ({
  children,
  icons,
  className,
}: {
  children: string
  /** Glyphs for the mentions' icon keys. */
  icons?: MentionIcons
  className?: string
}) => (
  <MessagePrimitive.Text
    className={cn('td-chat-text', className)}
    renderChip={(chip) => renderMention(chip.label, chip.icon, icons)}
  >
    {children}
  </MessagePrimitive.Text>
)

const MessageActions = ({ className, ...props }: ComponentProps<'div'>) => (
  <div data-slot="message-actions" className={cn('td-chat-actions', className)} {...props} />
)

/** An icon button under a message, named by its tooltip. */
const MessageAction = ({
  tooltip,
  className,
  children,
  ...props
}: ComponentProps<typeof Button> & { tooltip: string }) => (
  <Tooltip content={tooltip}>
    <Button
      variant="ghost"
      size="icon"
      aria-label={tooltip}
      className={cn('td-chat-action', className)}
      {...props}
    >
      {children}
    </Button>
  </Tooltip>
)

const MessageCopy = ({ value }: { value: string }) => {
  const { copy, isCopied } = useCopy()
  return (
    <>
      <MessageAction
        tooltip={isCopied ? 'Copied' : 'Copy'}
        data-copied={isCopied || undefined}
        onClick={() => void copy(value)}
      >
        {/* Both icons stand in one cell and cross-fade through a blur. */}
        <span className="td-swap" aria-hidden="true">
          <Copy size={15} data-icon="copy" />
          <Check size={15} data-icon="copied" />
        </span>
      </MessageAction>
      {/* A button's name changing is not announced; this is. */}
      <span className="sr-only" role="status">
        {isCopied ? 'Copied' : ''}
      </span>
    </>
  )
}

const MessageError = ({ children, className }: { children: ReactNode; className?: string }) => (
  // No role of its own: the thread is a log, which reads a new message once.
  // An alert here was read twice, and again for every stored error as a
  // saved thread opened.
  <div className={cn('td-chat-error', className)}>
    <WarningCircle size={18} weight="fill" aria-hidden="true" />
    <div>
      <span className="sr-only">Error: </span>
      {children}
    </div>
  </div>
)

/** Marks an answer the reader stopped before it finished. */
const MessageStopped = ({ children = 'Stopped' }: { children?: ReactNode }) => (
  <div className="td-chat-stopped">
    <span className="td-chat-pill">
      <Stop size={11} weight="fill" aria-hidden="true" />
      {children}
    </span>
  </div>
)

const MessageSources = ({ className, ...props }: ComponentProps<'div'>) => (
  <div role="group" aria-label="Sources" className={cn('td-chat-sources', className)} {...props} />
)

/** A site the answer drew on. */
const MessageSource = ({
  url,
  domain,
  className,
  ...props
}: { url: string; domain: string } & ComponentProps<'a'>) => (
  <a
    href={url}
    target="_blank"
    rel="noopener noreferrer"
    className={cn('td-chat-pill', className)}
    {...props}
  >
    {domain}
    <span className="sr-only"> (opens in a new tab)</span>
  </a>
)

/**
 * A bar over text the reader selects in this message, to quote it back.
 * The selection is the headless package's to find; this anchors a popover
 * to it. It is portaled into the thread, not the body, so it wears the
 * thread's theme.
 */
const MessageSelection = ({
  onAdd,
  children = 'Add to chat',
}: {
  onAdd: (text: string) => void
  children?: ReactNode
}) => {
  const { anchorRef, contentElement } = useMessageSelectionScope()
  const selection = useMessageSelection(contentElement)
  const anchor = useMemo(
    () =>
      selection && contentElement
        ? {
            getBoundingClientRect: () => selection.range.getBoundingClientRect(),
            contextElement: contentElement,
          }
        : null,
    [selection, contentElement],
  )
  const container = contentElement?.closest<HTMLElement>('.td-chat-thread') ?? undefined

  return (
    <>
      <span ref={anchorRef} hidden />
      <PopoverPrimitive.Root
        open={selection !== null}
        modal={false}
        onOpenChange={(open, details) => {
          // Only Escape closes it: the click that ends a drag counts as an
          // outside press, and a real one collapses the selection anyway.
          if (!open && details.reason === 'escape-key') window.getSelection()?.removeAllRanges()
        }}
      >
        <PopoverPrimitive.Portal container={container}>
          <PopoverPrimitive.Positioner anchor={anchor} side="top" sideOffset={8} style={{ zIndex: 50 }}>
            <PopoverPrimitive.Popup
              role="toolbar"
              aria-label="Selection actions"
              initialFocus={false}
              finalFocus={false}
              className="td-chat-selection"
              // Keeps the selection while the bar is pressed.
              onMouseDown={(event) => event.preventDefault()}
            >
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (selection) onAdd(selection.text)
                  window.getSelection()?.removeAllRanges()
                }}
              >
                <ChatCircleText size={14} aria-hidden="true" />
                {children}
              </Button>
            </PopoverPrimitive.Popup>
          </PopoverPrimitive.Positioner>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </>
  )
}

export const Message = Object.assign(MessageRoot, {
  Turn: MessageTurn,
  Content: MessageContent,
  Text: MessageText,
  Markdown,
  Attachments,
  Attachment: Attachments.Item,
  Actions: MessageActions,
  Action: MessageAction,
  Copy: MessageCopy,
  Error: MessageError,
  Stopped: MessageStopped,
  Sources: MessageSources,
  Source: MessageSource,
  Selection: MessageSelection,
})
