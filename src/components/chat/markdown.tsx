import type { ComponentProps } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@/lib/utils'

const domainOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/**
 * A bare web address in an answer is a citation: it reads as the site's
 * name in a small pill. A link with words of its own stays a link.
 */
const components: Components = {
  a: ({ href, children, node: _node, ...props }) => {
    const domain = href ? domainOf(href) : ''
    const bare = typeof children === 'string' && children === href
    if (domain && bare) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className="td-chat-cite">
          {domain}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )
    }
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    )
  },
  // A long line scrolls sideways inside its block: a stop, so a keyboard can
  // scroll what a pointer can.
  pre: ({ node: _node, ...props }) => <pre tabIndex={0} {...props} />,
}

const PLUGINS = [remarkGfm]

type MarkdownProps = Omit<ComponentProps<typeof ReactMarkdown>, 'className'> & {
  className?: string
  /** Set smaller and in the secondary ink: a thought, not the answer. */
  quiet?: boolean
}

/**
 * Markdown as the model writes it, drawn in the theme. Safe to redraw on
 * every chunk of a stream: an unfinished mark is plain text until it closes.
 */
export function Markdown({ className, quiet, components: extra, ...props }: MarkdownProps) {
  return (
    <div className={cn('td-chat-prose', className)} data-quiet={quiet ? '' : undefined}>
      <ReactMarkdown
        remarkPlugins={PLUGINS}
        components={extra ? { ...components, ...extra } : components}
        {...props}
      />
    </div>
  )
}
