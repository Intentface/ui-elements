import { Chip as ChipPrimitive } from '@intentface/ui/chip'
import type { ComponentProps, ReactNode } from 'react'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/view'
import { cn } from '@/lib/utils'

/**
 * Something named in running text: a file, a person, a command. It flows as
 * text on the line's own baseline, in the composer and in the sent message
 * alike. (The catalog's `Chip` is a different thing: a standalone tag.)
 */
const MentionRoot = ({ className, ...props }: ComponentProps<typeof ChipPrimitive.Root>) => (
  <ChipPrimitive.Root
    className={cn('td-chat-mention', className)}
    renderWithPreview={(badge, preview) => (
      <HoverCard>
        <HoverCardTrigger>{badge}</HoverCardTrigger>
        <HoverCardContent>{preview}</HoverCardContent>
      </HoverCard>
    )}
    {...props}
  />
)

const MentionIcon = ({ className, ...props }: ComponentProps<typeof ChipPrimitive.Icon>) => (
  <ChipPrimitive.Icon className={cn('td-chat-mention-icon', className)} {...props} />
)

export const Mention = Object.assign(MentionRoot, {
  Icon: MentionIcon,
  Label: ChipPrimitive.Label,
  Preview: ChipPrimitive.Preview,
})

/**
 * The glyph for a mention's `icon` key. A message carries the key as a plain
 * string; the host decides what each one draws. Unknown keys draw none.
 */
export type MentionIcons = Readonly<Record<string, ReactNode>>

export function renderMention(label: string, icon: string | undefined, icons?: MentionIcons) {
  const glyph = icon ? icons?.[icon] : undefined
  return (
    <Mention>
      {glyph ? <Mention.Icon>{glyph}</Mention.Icon> : null}
      <Mention.Label>{label}</Mention.Label>
    </Mention>
  )
}
