import type * as React from 'react'
import { Tone } from '@shared/lib/genui/catalog'
import { Badge } from '@/components/view'

const BADGE_VARIANT = {
  [Tone.Neutral]: 'secondary',
  [Tone.Accent]: 'default',
  [Tone.Success]: 'success',
  [Tone.Warning]: 'warning',
  [Tone.Danger]: 'destructive',
} as const

/**
 * A Badge as views draw it. `td-tag` makes every tone a tint, so an accent
 * status in a table column does not outweigh the ones beside it; the Badge
 * underneath keeps its stamp, so a brand theme still styles it.
 */
export function ToneBadge({
  tone = Tone.Neutral,
  children,
}: {
  tone?: Tone
  children: React.ReactNode
}) {
  return (
    <Badge variant={BADGE_VARIANT[tone]} className="td-tag">
      {children}
    </Badge>
  )
}
