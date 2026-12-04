// Layout & Structure
export { ThemeScope } from './theme-scope'
export { Section } from './section'

// Typography (replaces Heading + Text)
export { Typography, Heading, Text } from './typography'

// Data Display
export { StatCard } from './stat-card'
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  CardMedia,
  CardHero,
} from './card'
export { Badge } from './badge'
export { QuoteBlock } from './quote-block'
export { MediaImage } from './media-image'
export { Avatar } from './avatar'
export { Skeleton } from './skeleton'
export { Spinner } from './spinner'
export { Empty } from './empty'
export { Kbd } from './kbd'
export { Count, countText } from './count'

// Table (also keeps DataTable for backward compat)
export {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from './table'

// Layout
export { Separator } from './separator'
export { AspectRatio } from './aspect-ratio'
export { ScrollArea } from './scroll-area'
export { Breadcrumb, BreadcrumbItem, BreadcrumbSeparator } from './breadcrumb'

// Interactive
export { Button } from './button'
export { Input } from './input'
export { Textarea } from './textarea'
export { Checkbox } from './checkbox'
export { Switch } from './switch'
export { Toggle } from './toggle'
export { ToggleGroup, ToggleGroupItem } from './toggle-group'
export { RadioGroup, RadioGroupItem } from './radio-group'
export { Rating } from './rating'
export { Slider } from './slider'
export { Select } from './select'
export { ColorInput, ColorPairInput } from './color-input'
export { Progress } from './progress'
export { Label } from './label'
export { Field } from './field'
export { ButtonGroup } from './button-group'

// Navigation
export { Tabs, TabsList, TabsTrigger, TabsContent } from './tabs'
export {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from './accordion'
export {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from './collapsible'
export { Pagination } from './pagination'

// Floating & Overlays
export {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from './dialog'
export { Tooltip } from './tooltip'
export { HoverCard, HoverCardTrigger, HoverCardContent } from './hover-card'
export {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverTitle,
  PopoverClose,
} from './popover'
export {
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuCheckboxItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuGroup,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
} from './menu'
export { Combobox, type ComboboxOption, type ComboboxProps } from './combobox'
export { useThemeHost } from './theme-portal'

// Rich Content
export { Carousel, CarouselItem } from './carousel'
export { ChartContainer } from './chart'
export { Item } from './item'

// Deprecated: use Card instead of GridCard
export { GridCard } from './grid-card'
