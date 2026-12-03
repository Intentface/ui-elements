import {
  Bell,
  BookOpen,
  CalendarBlank,
  ChartBar,
  ChatTeardropDots,
  Check,
  CheckCircle,
  Clock,
  Cloud,
  Code,
  Database,
  EnvelopeSimple,
  FileText,
  Flag,
  Folder,
  GearSix,
  Globe,
  House,
  type Icon as InterfaceGlyph,
  Image,
  Info,
  Key,
  Lightbulb,
  Lightning,
  Link,
  Lock,
  MagnifyingGlass,
  MapPin,
  Phone,
  Play,
  Pulse,
  Star,
  Tag,
  Target,
  TrendDown,
  TrendUp,
  User,
  Users,
  Wallet,
  Warning,
} from '@/components/icons'
import { IconName, Size, type Tone } from '@shared/lib/genui/catalog'

/**
 * The drawing for each icon a view may name. Typed against the catalog's
 * `IconName`, so a name added there without a drawing here fails `tsc`.
 */
const ICONS: Record<IconName, InterfaceGlyph> = {
  [IconName.Activity]: Pulse,
  [IconName.Bell]: Bell,
  [IconName.Book]: BookOpen,
  [IconName.Calendar]: CalendarBlank,
  [IconName.Chart]: ChartBar,
  [IconName.Chat]: ChatTeardropDots,
  [IconName.Check]: Check,
  [IconName.CheckCircle]: CheckCircle,
  [IconName.Clock]: Clock,
  [IconName.Cloud]: Cloud,
  [IconName.Code]: Code,
  [IconName.Database]: Database,
  [IconName.Document]: FileText,
  [IconName.Flag]: Flag,
  [IconName.Folder]: Folder,
  [IconName.Globe]: Globe,
  [IconName.Home]: House,
  [IconName.Image]: Image,
  [IconName.Info]: Info,
  [IconName.Key]: Key,
  [IconName.Lightbulb]: Lightbulb,
  [IconName.Lightning]: Lightning,
  [IconName.Link]: Link,
  [IconName.Lock]: Lock,
  [IconName.Mail]: EnvelopeSimple,
  [IconName.Phone]: Phone,
  [IconName.Pin]: MapPin,
  [IconName.Play]: Play,
  [IconName.Search]: MagnifyingGlass,
  [IconName.Settings]: GearSix,
  [IconName.Star]: Star,
  [IconName.Tag]: Tag,
  [IconName.Target]: Target,
  [IconName.TrendDown]: TrendDown,
  [IconName.TrendUp]: TrendUp,
  [IconName.User]: User,
  [IconName.Users]: Users,
  [IconName.Wallet]: Wallet,
  [IconName.Warning]: Warning,
}

const PIXELS: Record<Size, number> = {
  [Size.Small]: 14,
  [Size.Medium]: 18,
  [Size.Large]: 24,
}

interface GenUiIconProps {
  name: IconName
  /** What it means, for readers who cannot see it. Decorative without one. */
  label?: string
  tone?: Tone
  size?: Size
}

/**
 * An icon of the closed set, in the ink of its tone. With a `label` it is an
 * image with that name; without one it is hidden from assistive technology,
 * since the text beside it already says what it marks.
 */
export function GenUiIcon({
  name,
  label,
  tone,
  size = Size.Medium,
}: GenUiIconProps) {
  const Drawing = ICONS[name]
  return (
    <Drawing
      size={PIXELS[size]}
      className="td-icon"
      data-tone={tone}
      {...(label
        ? { role: 'img', 'aria-label': label }
        : { 'aria-hidden': true })}
    />
  )
}
