import { Tone } from '@shared/lib/genui/catalog'

/**
 * What a view shows without words, said for readers who cannot see it: a
 * tone that is only a colour or an icon, a link that leaves the page. Each
 * is text only a screen reader meets (`sr-only`), so the picture and the
 * reading carry the same thing.
 */

/** The word for a tone. Neutral and accent say nothing: they are emphasis. */
export const TONE_WORD: Record<Tone, string | undefined> = {
  [Tone.Neutral]: undefined,
  [Tone.Accent]: undefined,
  [Tone.Success]: 'Success',
  [Tone.Warning]: 'Warning',
  [Tone.Danger]: 'Critical',
}

/** A tone ahead of what it marks: "Warning: Two renewals close this week". */
export function ToneWord({ tone }: { tone?: Tone }) {
  const word = tone && TONE_WORD[tone]
  return word ? <span className="sr-only">{word}: </span> : null
}

/** After the words of a link that opens another tab, so it is no surprise. */
export function NewTab() {
  return <span className="sr-only"> (opens in a new tab)</span>
}
