import { Reasoning as ReasoningPrimitive, useReasoning } from '@intentface/ui/reasoning'
import type { ComponentProps, ReactNode } from 'react'
import { Brain, CaretDown } from '@/components/icons'
import { cn } from '@/lib/utils'
import { Markdown } from './markdown'
import { Roll, Shimmer } from './roll'

export { useReasoning }

/** A thought, split at its bold one-line headers ("**Checking the data**"). */
export interface ReasoningSection {
  header: string | null
  body: string
}

export function splitReasoningByHeaders(texts: readonly string[]): ReasoningSection[] {
  const sections: ReasoningSection[] = []
  for (const part of texts.join('\n\n').split(/(?=^\*\*[^*]+\*\*$)/m)) {
    const trimmed = part.trim()
    if (!trimmed) continue
    const match = trimmed.match(/^\*\*([^*]+)\*\*\s*/)
    if (match?.[1]) {
      sections.push({ header: match[1].trim(), body: trimmed.slice(match[0].length).trim() })
    } else {
      sections.push({ header: null, body: trimmed })
    }
  }
  return sections
}

/**
 * The model's thinking on its own, where a turn has no tool calls: "Thinking"
 * while it streams, then "Thought for 4 seconds", open to read.
 */
const ReasoningRoot = ({ className, ...props }: ComponentProps<typeof ReasoningPrimitive.Root>) => (
  <ReasoningPrimitive.Root className={cn('td-chat-reasoning', className)} {...props} />
)

type ReasoningTriggerProps = ComponentProps<typeof ReasoningPrimitive.Trigger> & {
  /** The section being thought about now, shown while streaming. */
  label?: string
}

const ReasoningTrigger = ({ label, className, children, ...props }: ReasoningTriggerProps) => {
  const { isStreaming, duration } = useReasoning()
  const live = isStreaming || duration === 0
  const text: ReactNode = live
    ? (label ?? 'Thinking…')
    : `Thought for ${duration ?? 'a few'} ${duration === 1 ? 'second' : 'seconds'}`
  return (
    <ReasoningPrimitive.Trigger className={cn('td-chat-steps-trigger', className)} {...props}>
      {children ?? (
        <>
          <Brain size={15} aria-hidden="true" />
          <Roll id={String(text)}>{live ? <Shimmer>{text}</Shimmer> : text}</Roll>
          <CaretDown size={14} aria-hidden="true" />
        </>
      )}
    </ReasoningPrimitive.Trigger>
  )
}

type ReasoningContentProps = Omit<
  ComponentProps<typeof ReasoningPrimitive.Content>,
  'children'
> & { children: string | string[] }

const ReasoningContent = ({ children, ...props }: ReasoningContentProps) => {
  const sections = splitReasoningByHeaders(Array.isArray(children) ? children : [children])
  return (
    <ReasoningPrimitive.Content {...props}>
      <div className="td-chat-reasoning-body">
        {sections.map((section, i) => (
          <div key={i} className="td-chat-reasoning-section">
            {section.header && <b>{section.header}</b>}
            {section.body && <Markdown quiet>{section.body}</Markdown>}
          </div>
        ))}
      </div>
    </ReasoningPrimitive.Content>
  )
}

export const Reasoning = Object.assign(ReasoningRoot, {
  Trigger: ReasoningTrigger,
  Content: ReasoningContent,
})
