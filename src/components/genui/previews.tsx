import * as React from 'react'
import { notifyError } from '@/lib/notify'
import {
  ArrowUpRight,
  Check,
  Copy,
  EnvelopeSimple,
  LinkedinLogo,
  MicrosoftTeamsLogo,
  SlackLogo,
  XLogo,
} from '@/components/icons'
import {
  CHAT_PLATFORMS,
  ChatPlatform,
  SOCIAL_PLATFORMS,
  SocialPlatform,
} from '@shared/lib/genui/catalog'
import { Tooltip } from '@/components/view'
import { useCopy } from '@/hooks/use-copy'

/**
 * Drafts shown the way their reader will meet them: an email in a mail
 * client, a post in a feed, a message in a channel. They draw in the view's
 * theme, not the platform's colours, and carry no controls the platform
 * would have (reply, like, repost).
 *
 * What they do offer is handing the draft to the reader's own app, where the
 * reader still presses send: a `mailto:` link for an email, X's compose link
 * for a post. LinkedIn and chat apps have no way to hand text over, so those
 * are copied.
 *
 * A draft has no footer: its actions are icons in the top corner, and a post
 * shows its length only near the platform's limit.
 */

/** "Ada Lovelace <ada@example.com>" → "AL"; a bare address → its first letter. */
export function initials(name: string): string {
  const words = (name.split('<')[0]?.trim() || name)
    .replace(/^@/, '')
    .split('@')[0]
    .split(/[\s._-]+/)
    .filter(Boolean)
  const letters =
    words.length > 1 ? [words[0], words[words.length - 1]] : words.slice(0, 1)
  return letters
    .map((word) => Array.from(word ?? '')[0] ?? '')
    .join('')
    .toUpperCase()
}

function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="td-avatar td-preview-avatar">
      {initials(name)}
    </span>
  )
}

/**
 * A draft's actions are icons in its top corner, so they cost the draft no
 * height and sit in the same place on every kind of draft. Each says what it
 * does to a pointer and to keyboard focus (the tooltip) and to assistive
 * technology (its name); an icon alone would be a guess.
 */
export function CopyButton({
  value,
  what = 'draft text',
}: {
  value: string
  /** What the reader is told to select when copying fails. */
  what?: string
}) {
  const { copy, isCopied } = useCopy()
  const label = isCopied ? 'Copied' : 'Copy'
  return (
    <Tooltip content={label}>
      <button
        type="button"
        className="td-action"
        aria-label={label}
        data-copied={isCopied || undefined}
        onClick={async () => {
          if (!(await copy(value))) {
            notifyError(
              `Could not copy. Select the ${what} and copy it manually.`,
            )
          }
        }}
      >
        <span className="td-swap" aria-hidden="true">
          <Copy size={16} data-icon="copy" />
          <Check size={16} weight="bold" data-icon="copied" />
        </span>
      </button>
      {/* The button's name changing is not announced; this is. */}
      <span className="sr-only" role="status">
        {isCopied ? 'Copied' : ''}
      </span>
    </Tooltip>
  )
}

function OpenLink({
  href,
  label,
  children,
}: {
  href: string
  label: string
  children: React.ReactNode
}) {
  return (
    <Tooltip content={label}>
      <a
        className="td-action"
        href={href}
        aria-label={label}
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </a>
    </Tooltip>
  )
}

/**
 * Some mail apps cut a `mailto:` link off at about this length, which would
 * open a draft missing its end without saying so.
 */
const MAILTO_LIMIT = 2000

/**
 * A link that opens the reader's mail app with the draft filled in, or null
 * when the draft is too long to survive as a link (the reader copies it).
 */
export function mailtoHref(email: {
  to?: string
  cc?: string
  subject: string
  body: string
}): string | null {
  const params = [
    email.cc ? `cc=${encodeURIComponent(email.cc)}` : '',
    `subject=${encodeURIComponent(email.subject)}`,
    // Mail expects CRLF line ends in a link's body.
    `body=${encodeURIComponent(email.body.replace(/\r?\n/g, '\r\n'))}`,
  ]
    .filter(Boolean)
    .join('&')
  const href = `mailto:${encodeURIComponent(email.to ?? '')}?${params}`
  return href.length > MAILTO_LIMIT ? null : href
}

interface EmailPreviewProps {
  from?: string
  to?: string
  cc?: string
  subject: string
  body: string
}

export function EmailPreview({
  from,
  to,
  cc,
  subject,
  body,
}: EmailPreviewProps) {
  const lines = [
    ['From', from],
    ['To', to],
    ['Cc', cc],
  ].filter((line): line is [string, string] => Boolean(line[1]))
  const mailto = mailtoHref({ to, cc, subject, body })
  return (
    <article className="td-preview td-email" aria-label={`Email draft: ${subject}`}>
      <header className="td-preview-head">
        {from && <Avatar name={from} />}
        <div className="min-w-0 flex-1">
          <div className="td-preview-title">{subject}</div>
          {lines.length > 0 && (
            <dl className="td-email-lines">
              {lines.map(([label, value]) => (
                <React.Fragment key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </React.Fragment>
              ))}
            </dl>
          )}
        </div>
        <div className="td-preview-actions">
          {mailto && (
            <OpenLink href={mailto} label="Open in mail app">
              <EnvelopeSimple size={16} aria-hidden="true" />
            </OpenLink>
          )}
          <CopyButton value={body} />
        </div>
      </header>
      <div className="td-preview-body">{body}</div>
    </article>
  )
}

const CHAT_ICON = {
  [ChatPlatform.Slack]: SlackLogo,
  [ChatPlatform.Teams]: MicrosoftTeamsLogo,
} as const

interface ChatMessageProps {
  platform?: ChatPlatform
  author: string
  channel?: string
  time?: string
  subject?: string
  text: string
}

/**
 * With a `platform` the message takes that app's layout, in the view's own
 * colours. Slack: a square avatar, the name and time on one line, the words
 * straight under them. Teams: a round avatar and the words in a bubble, under
 * a subject when the post has one. Neither app can be handed a draft by a
 * link (Teams' needs the recipients' addresses), so both are copied.
 */
export function ChatMessage({
  platform,
  author,
  channel,
  time,
  subject,
  text,
}: ChatMessageProps) {
  const Icon = platform && CHAT_ICON[platform]
  // Only Teams gives a post a headline.
  const headline = platform === ChatPlatform.Slack ? undefined : subject
  return (
    <article
      className="td-preview td-message"
      data-platform={platform}
      aria-label={`${platform ? `${CHAT_PLATFORMS[platform].name} message` : 'Message'} draft from ${author}`}
    >
      <div className="td-preview-head">
        <Avatar name={author} />
        {/* The words start under the name, as they do in a channel. */}
        <div className="min-w-0 flex-1">
          <div className="td-message-top">
            <div className="td-message-meta">
              <span className="td-preview-title">{author}</span>
              {time && <span className="td-preview-byline">{time}</span>}
              {channel && <span className="td-preview-byline">{channel}</span>}
              {Icon && platform && (
                <Icon
                  size={14}
                  weight="fill"
                  aria-label={CHAT_PLATFORMS[platform].name}
                  role="img"
                />
              )}
            </div>
            <div className="td-preview-actions">
              {/* What is shown is what is copied: a Teams post's headline too. */}
              <CopyButton value={headline ? `${headline}\n\n${text}` : text} />
            </div>
          </div>
          <div className="td-message-words">
            {headline && <div className="td-message-subject">{headline}</div>}
            <div className="td-preview-body">{text}</div>
          </div>
        </div>
      </div>
    </article>
  )
}

const PLATFORM_ICON = {
  [SocialPlatform.LinkedIn]: LinkedinLogo,
  [SocialPlatform.X]: XLogo,
} as const

/**
 * LinkedIn's feed shows about three lines (roughly 210 characters) of a post
 * and puts the rest behind "more". Whether a draft's opening survives that
 * cut is the thing a writer checks, so the preview folds at the same place.
 */
const LINKEDIN_FOLD_CHARACTERS = 210
const LINKEDIN_FOLD_LINES = 3

/** The share of a platform's limit from which a post shows its length. */
const COUNT_FROM = 0.8

interface SocialPostProps {
  platform: SocialPlatform
  author: string
  byline?: string
  text: string
}

export function SocialPost({
  platform,
  author,
  byline,
  text,
}: SocialPostProps) {
  const [expanded, setExpanded] = React.useState(false)
  const bodyId = React.useId()
  const { name, limit } = SOCIAL_PLATFORMS[platform]
  const Icon = PLATFORM_ICON[platform]
  // Characters as a reader counts them. X weighs some differently (a link is
  // always 23, an emoji 2), so near the limit its own composer has the last
  // word.
  const length = Array.from(text).length
  // The count is worth its line only once the limit is in sight: under it, a
  // number against 3,000 says nothing a writer acts on.
  const nearLimit = length >= limit * COUNT_FROM
  const folds =
    platform === SocialPlatform.LinkedIn &&
    (length > LINKEDIN_FOLD_CHARACTERS ||
      text.split('\n').length > LINKEDIN_FOLD_LINES)
  return (
    <article className="td-preview td-post" aria-label={`${name} post draft by ${author}`}>
      <header className="td-preview-head">
        <Avatar name={author} />
        <div className="min-w-0 flex-1">
          <div className="td-post-name">
            <span className="td-preview-title">{author}</span>
            <Icon size={14} weight="fill" aria-label={name} role="img" />
          </div>
          {byline && <div className="td-preview-byline">{byline}</div>}
        </div>
        <div className="td-preview-actions">
          {platform === SocialPlatform.X && (
            <OpenLink
              href={`https://x.com/intent/post?text=${encodeURIComponent(text)}`}
              label="Open in X"
            >
              <ArrowUpRight size={16} aria-hidden="true" />
            </OpenLink>
          )}
          <CopyButton value={text} />
        </div>
      </header>
      <div
        id={bodyId}
        className="td-preview-body"
        data-folded={(folds && !expanded) || undefined}
      >
        {text}
      </div>
      {folds && (
        <button
          type="button"
          className="td-post-more"
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => setExpanded((prev) => !prev)}
        >
          {/* "more" alone says nothing out of its place. */}
          <span className="sr-only">Show </span>
          {expanded ? 'less' : 'more'}
          <span className="sr-only"> of the post</span>
        </button>
      )}
      {nearLimit && (
        <div className="td-post-count" data-over={length > limit || undefined}>
          {length.toLocaleString()} / {limit.toLocaleString()}
          <span className="sr-only">
            {' '}
            characters{length > limit ? ', over the limit' : ''}
          </span>
        </div>
      )}
    </article>
  )
}
