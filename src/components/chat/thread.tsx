import {
  type ThreadAutoScrollMode,
  Thread as ThreadPrimitive,
  useThread,
  useThreadVisibility,
} from '@intentface/ui/thread'
import type { ComponentProps, ReactNode } from 'react'
import { ArrowDown } from '@/components/icons'
import { Button } from '@/components/view'
import { cn } from '@/lib/utils'

export { useThread, useThreadVisibility }
export type { ThreadAutoScrollMode }

/**
 * The scrolling conversation with the composer docked under it. The headless
 * primitive follows the newest turn (`autoScroll`), keeps a reserve under the
 * last one so a new question lands at the top, and publishes the composer's
 * height as `--thread-inset-bottom`. `--td-chat-width` sets the reading
 * column; `--thread-scroll: none` hands scrolling back to the browser.
 */
const ThreadRoot = ({ className, ...props }: ComponentProps<typeof ThreadPrimitive.Root>) => (
  <ThreadPrimitive.Root className={cn('td-chat-thread', className)} {...props} />
)

/** The fade at an edge of the thread, over what scrolls under it. */
const ThreadOverlay = ({
  direction,
  className,
}: {
  direction: 'top' | 'bottom'
  className?: string
}) => <div aria-hidden className={cn('td-chat-overlay', className)} data-direction={direction} />

const ThreadViewport = ({ children, className }: { children: ReactNode; className?: string }) => (
  <ThreadPrimitive.Viewport className="td-chat-scroll">
    <div className={cn('td-chat-viewport', className)}>
      <ThreadPrimitive.Content className="td-chat-content">{children}</ThreadPrimitive.Content>
    </div>
  </ThreadPrimitive.Viewport>
)

const ThreadComposer = ({
  className,
  children,
  ...props
}: ComponentProps<typeof ThreadPrimitive.Composer>) => (
  <ThreadPrimitive.Composer className={cn('td-chat-dock', className)} {...props}>
    <div className="td-chat-dock-inner">{children}</div>
  </ThreadPrimitive.Composer>
)

/** Back to the newest message, shown only when the reader has scrolled away. */
const ThreadScrollButton = ({ children = 'Latest' }: { children?: ReactNode }) => {
  const { isAtBottom, scrollToBottom } = useThread()
  if (isAtBottom) return null
  return (
    <div className="td-chat-latest">
      <Button
        size="sm"
        onClick={(event) => {
          // The button goes once the thread is at its end: focus is handed to
          // the thread first, or it would fall back to the page.
          event.currentTarget
            .closest('.td-chat-thread')
            ?.querySelector<HTMLElement>('.td-chat-scroll')
            ?.focus({ preventScroll: true })
          scrollToBottom()
        }}
      >
        <ArrowDown size={14} aria-hidden="true" />
        {children}
      </Button>
    </div>
  )
}

/** What an empty thread says. */
const ThreadPlaceholder = ({
  className,
  ...props
}: ComponentProps<typeof ThreadPrimitive.Placeholder>) => (
  <ThreadPrimitive.Placeholder className={cn('td-chat-placeholder', className)} {...props} />
)

export const Thread = Object.assign(ThreadRoot, {
  Overlay: ThreadOverlay,
  Viewport: ThreadViewport,
  Composer: ThreadComposer,
  Placeholder: ThreadPlaceholder,
  ScrollButton: ThreadScrollButton,
})
