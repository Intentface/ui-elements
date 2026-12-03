// wiki: wiki/server/genui-views.md
import { markdown } from '@intentface/ui/generative'

/**
 * The formatting a `Text` may carry inside its words: bold, italic, code and
 * a web link, written the way Markdown writes them. Nothing else of Markdown
 * is read: no headings, lists, images or HTML, so a `Text` stays one
 * paragraph and cannot draw anything the catalog does not have.
 *
 * Parsed here once and read by both the renderer and the Markdown export, so
 * a copied paragraph is formatted exactly as the drawn one is.
 */
export const InlineKind = {
  Text: 'text',
  Bold: 'bold',
  Italic: 'italic',
  Code: 'code',
  Link: 'link',
} as const
export type InlineKind = (typeof InlineKind)[keyof typeof InlineKind]

type Link = typeof InlineKind.Link
type Plain = typeof InlineKind.Text
/** One span per kind, so narrowing on `kind` leaves exactly the others. */
export type InlineSpan =
  | { [K in Exclude<InlineKind, Link>]: { kind: K; text: string } }[Exclude<
      InlineKind,
      Link
    >]
  | { kind: Link; text: string; url: string }

/*
 * One alternative per form, tried in this order at each position:
 *
 * 1. `\*`: a backslash keeps the next mark literal.
 * 2. `code`: read first, so marks inside code stay as written.
 * 3. [label](https://…): web addresses only, as every link in a view is.
 *    Not after a `!`: that is how Markdown writes an image, and read as "!"
 *    plus a link it would be copied out as one, which whatever shows the
 *    copy would then fetch. The whole of it stays text.
 * 4. **bold** and 5. *italic*.
 *
 * Emphasis must hug its words and stand clear of the words around it:
 * "5 * 3 * 2" and "2*3*4" are arithmetic, and stay so. Underscores are not
 * emphasis at all, because data is full of snake_case. A span never crosses a
 * line break, whichever character breaks the line (`END`).
 *
 * Every repeat excludes the character that ends it, so a long run of openers
 * with no close (text bound from data can be anything) is scanned once, not
 * once per opener.
 */
// Every character that ends a line, inside a character class.
const END = String.raw`\n\r\u2028\u2029`
const SPAN = new RegExp(
  [
    String.raw`\\([\\\`*[\]])`,
    String.raw`\`([^\`${END}]+)\``,
    String.raw`(?<!!)\[([^[\]${END}]+)\]\((https?:\/\/[^\s()]+)\)`,
    String.raw`(?<![\w*])\*\*(?=[^\s*])([^*${END}]*[^\s*])\*\*(?![\w*])`,
    String.raw`(?<![\w*])\*(?=[^\s*])([^*${END}]*[^\s*])\*(?![\w*])`,
  ].join('|'),
  'g',
)

/** `source` as spans, in order. Plain text between two forms is one span. */
export function parseInline(source: string): InlineSpan[] {
  const spans: InlineSpan[] = []
  let plain = ''
  let at = 0
  const flush = () => {
    if (plain) spans.push({ kind: InlineKind.Text, text: plain })
    plain = ''
  }
  for (const match of source.matchAll(SPAN)) {
    plain += source.slice(at, match.index)
    at = match.index + match[0].length
    const [, escaped, code, label, url, bold, italic] = match
    if (escaped !== undefined) {
      plain += escaped
      continue
    }
    flush()
    if (code !== undefined) spans.push({ kind: InlineKind.Code, text: code })
    else if (label !== undefined) {
      spans.push({ kind: InlineKind.Link, text: label, url })
    } else if (bold !== undefined) {
      spans.push({ kind: InlineKind.Bold, text: bold })
    } else spans.push({ kind: InlineKind.Italic, text: italic })
  }
  plain += source.slice(at)
  flush()
  return spans
}

/**
 * A character `source` does not hold, to mark where a formatted span was
 * while the words around it are escaped. Taken from the private-use area,
 * which the escaper leaves alone; text may hold such characters itself (icon
 * fonts use them), so the first one it does not hold is used and its own are
 * kept. Null only if it holds all 6,400.
 */
function unusedMark(source: string): string | null {
  for (let code = 0xe000; code <= 0xf8ff; code++) {
    const mark = String.fromCharCode(code)
    if (!source.includes(mark)) return mark
  }
  return null
}

function written(span: Exclude<InlineSpan, { kind: Plain }>): string {
  switch (span.kind) {
    case InlineKind.Bold:
      return `**${markdown.text(span.text)}**`
    case InlineKind.Italic:
      return `*${markdown.text(span.text)}*`
    // Code holds no backtick (the grammar ends it at the first), so one
    // backtick each side always closes it. Markdown strips one space from
    // each end of code that has a space at both and is not all spaces, so
    // such code is given one more at each end to lose.
    case InlineKind.Code:
      return /^ .*\S.* $/.test(span.text)
        ? `\` ${span.text} \``
        : `\`${span.text}\``
    // The address holds no space or parenthesis, so it cannot end the link.
    case InlineKind.Link:
      return `[${markdown.text(span.text)}](${span.url})`
  }
}

/**
 * `source` as a Markdown paragraph: its formatting kept, every other mark
 * escaped so it reads as written. The formatted spans are lifted out, the
 * rest is escaped as literal text, and the spans are put back.
 */
export function inlineMarkdown(source: string): string {
  const mark = unusedMark(source)
  // Nothing to hold a span with: copy the words, all of them literal.
  if (mark === null) return markdown.paragraph(source)
  const held: string[] = []
  const literal = parseInline(source)
    .map((span) =>
      span.kind === InlineKind.Text
        ? span.text
        : `${mark}${held.push(written(span)) - 1}${mark}`,
    )
    .join('')
  return markdown
    .paragraph(literal)
    .replace(
      new RegExp(`${mark}(\\d+)${mark}`, 'g'),
      (_, index: string) => held[Number(index)],
    )
}
