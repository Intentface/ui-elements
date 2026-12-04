import {
  HTTP_URL,
  type IconName,
  ProfileKind,
  type RowItem,
  Size,
  Tone,
} from '@shared/lib/genui/catalog'
import { GenUiIcon } from './icons'
import { initials } from './previews'
import { NewTab, TONE_WORD } from './said'
import { ToneBadge } from './tone-badge'

const shown = (value: unknown): string =>
  value === null || value === undefined ? '' : String(value)

interface InitialsAvatarProps {
  name: string
  kind?: ProfileKind
  size?: Size
  /** Set when the name is written beside it: the initials then add nothing. */
  decorative?: boolean
}

/**
 * Who, as initials: a circle for a person, a rounded square for a company,
 * the same split the page header and the profile card make. Alone it is an
 * image named for the person; beside their name it is decoration.
 */
export function InitialsAvatar({
  name,
  kind = ProfileKind.Person,
  size = Size.Medium,
  decorative,
}: InitialsAvatarProps) {
  return (
    <span
      className="td-initials"
      data-kind={kind}
      data-size={size}
      {...(decorative
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': name })}
    >
      {initials(name)}
    </span>
  )
}

interface AvatarGroupProps {
  names: readonly unknown[]
  max?: number
  size?: Size
}

/**
 * People as overlapping initials. Past `max` the rest fold into a count, and
 * the group's name says everyone, so nobody is lost to a "+3".
 */
export function AvatarGroup({ names, max = 4, size }: AvatarGroupProps) {
  const people = names.map(shown).filter(Boolean)
  const visible = people.slice(0, max)
  const rest = people.length - visible.length
  return (
    <span className="td-avatar-group" role="img" aria-label={people.join(', ')}>
      {visible.map((name, i) => (
        <InitialsAvatar
          key={`${i}:${name}`}
          name={name}
          size={size}
          decorative
        />
      ))}
      {rest > 0 && (
        <span
          className="td-initials"
          data-size={size ?? Size.Medium}
          data-more=""
          aria-hidden="true"
        >
          +{rest}
        </span>
      )}
    </span>
  )
}

/**
 * One line about one thing: what leads it, what it says, what trails it. The
 * renderer of a `Row` and of each rich row of a `List`.
 */
export function RowView({ row }: { row: RowItem }) {
  const title = shown(row.title)
  const detail = shown(row.detail)
  const avatar = shown(row.avatar)
  const lead = shown(row.lead)
  const value = shown(row.value)
  const badge = shown(row.badge)
  // Checked where the href is written, as every link in a view is: a bound
  // row's address comes from data the catalog never saw.
  const url = row.url && HTTP_URL.test(row.url) ? row.url : undefined

  return (
    <div className="td-row">
      {row.icon ? (
        <span className="td-row-lead" data-kind="icon">
          <GenUiIcon name={row.icon} />
        </span>
      ) : avatar ? (
        <span className="td-row-lead" data-kind="avatar">
          <InitialsAvatar name={avatar} decorative={avatar === title} />
        </span>
      ) : lead ? (
        <span className="td-row-lead" data-kind="text">
          {lead}
        </span>
      ) : null}
      <div className="td-row-body">
        <div className="td-row-title">
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer">
              {title}
              <NewTab />
            </a>
          ) : (
            title
          )}
        </div>
        {detail && <div className="td-row-detail">{detail}</div>}
      </div>
      {(value || badge) && (
        <div className="td-row-trail">
          {value && <span className="td-row-value">{value}</span>}
          {badge && <ToneBadge tone={row.badgeTone}>{badge}</ToneBadge>}
        </div>
      )}
    </div>
  )
}

interface ChipProps {
  text: unknown
  icon?: IconName
  avatar?: unknown
  tone?: Tone
  url?: string
}

/**
 * A thing referred to, as a pill: what leads it (an icon, or a person's
 * initials), then its name. The surface stays neutral whatever the tone; the
 * tone is on the icon, or on a dot where the chip has no mark of its own.
 */
export function Chip({ text, icon, avatar, tone, url }: ChipProps) {
  const name = shown(avatar)
  const toned = tone && tone !== Tone.Neutral ? tone : undefined
  const body = (
    <>
      {icon ? (
        <GenUiIcon name={icon} size={Size.Small} tone={toned} />
      ) : name ? (
        <InitialsAvatar name={name} size={Size.Small} decorative />
      ) : (
        toned && <i className="td-chip-dot" data-tone={toned} aria-hidden="true" />
      )}
      <span className="td-chip-text">{shown(text)}</span>
      {/* The tone is a colour on the icon or the dot: said for those who
          cannot see it. */}
      {toned && TONE_WORD[toned] && (
        <span className="sr-only"> ({TONE_WORD[toned]?.toLowerCase()})</span>
      )}
    </>
  )
  // Checked where the href is written, as every link in a view is.
  return url && HTTP_URL.test(url) ? (
    <a className="td-chip" href={url} target="_blank" rel="noopener noreferrer">
      {body}
      <NewTab />
    </a>
  ) : (
    <span className="td-chip">{body}</span>
  )
}
