import * as React from 'react'
import { SunIcon } from '@/components/icons'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  ColorInput,
  ColorPairInput,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Empty,
  Field,
  Input,
  Item,
  Kbd,
  Pagination,
  RadioGroup,
  RadioGroupItem,
  Rating,
  Select,
  Skeleton,
  Slider,
  Spinner,
  Switch,
  Textarea,
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/view'
import type { ComponentName } from '@/components/component-props'

/**
 * The reference's groups for widgets that are not catalog components.
 * Foundations and Widgets are read-only and sit with the catalog; the rest
 * are what a reader acts with, and belong to an app.
 */
export const SpecimenGroup = {
  Foundations: 'Foundations',
  Widgets: 'Widgets',
  Actions: 'Actions',
  Inputs: 'Inputs',
  Choices: 'Choices',
  Overlays: 'Overlays',
} as const
export type SpecimenGroup = (typeof SpecimenGroup)[keyof typeof SpecimenGroup]

/** The groups a reader acts with: the App UI's components. */
export const APP_GROUPS: readonly SpecimenGroup[] = [
  SpecimenGroup.Actions,
  SpecimenGroup.Inputs,
  SpecimenGroup.Choices,
  SpecimenGroup.Overlays,
]

interface Specimen {
  name: string
  group: SpecimenGroup
  render: () => React.ReactNode
  /** The widgets it draws, whose props the reference lists. */
  components?: readonly ComponentName[]
}

const Row = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center gap-3">{children}</div>
)
const Column = ({ children }: { children: React.ReactNode }) => (
  <div className="flex max-w-md flex-col gap-3">{children}</div>
)

/** Holds its own colour, as every specimen holds its own value. */
function ColorSpecimen() {
  const [accent, setAccent] = React.useState('#2563eb')
  const [surface, setSurface] = React.useState({ light: '#f4f4f5', dark: '#27272a' })
  return (
    <Column>
      <Field label="Accent">
        <ColorInput label="Accent" value={accent} onChange={setAccent} />
      </Field>
      <Field label="Surface, light and dark">
        <ColorPairInput
          label="Surface"
          light={surface.light}
          dark={surface.dark}
          onChange={(mode, hex) => setSurface((s) => ({ ...s, [mode]: hex }))}
        />
      </Field>
      <ColorInput label="Locked" value="#a1a1aa" onChange={() => {}} disabled />
    </Column>
  )
}

function RatingSpecimen() {
  const [score, setScore] = React.useState(4)
  return (
    <Column>
      <Row>
        <Rating label="How was the call?" value={score} onValueChange={setScore} size="lg" />
        <span className="text-(length:--td-small) text-(--td-text-secondary)">
          {score} of 5
        </span>
      </Row>
      <Row>
        <Rating value={4.4} readOnly size="sm" />
        <Rating value={2.5} readOnly shape="heart" />
        <Rating value={3} readOnly size="lg" shape="circle" />
      </Row>
    </Column>
  )
}

function PagerSpecimen() {
  const [page, setPage] = React.useState(2)
  return <Pagination page={page} totalPages={7} onPageChange={setPage} />
}

/** A question that must be answered before the page goes on. */
function DialogSpecimen() {
  const [open, setOpen] = React.useState(false)
  return (
    <Row>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Archive deal…
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive this deal?</DialogTitle>
            <DialogDescription>
              It leaves every open list. You can restore it from the archive.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => setOpen(false)}>
              Archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Row>
  )
}

/** A level's name, over it: quiet, so the level is what is looked at. */
const LevelName = ({ children }: { children: React.ReactNode }) => (
  <div className="mb-2 font-[family-name:var(--td-body-font)] text-[length:var(--td-small,0.8rem)] leading-none text-[color:var(--td-text-muted)]">
    {children}
  </div>
)

/**
 * One stack of levels: the page, a card on it, a card in that card, and the
 * controls inside, so the surface steps and the corners can be judged where
 * they meet. `panel` draws the cards the way views do (a fill, no border);
 * without it they are the Card widget (the card border and shadow).
 */
function LevelStack({ panel, title }: { panel: boolean; title: string }) {
  const card = panel ? 'td-panel' : undefined
  return (
    <div className="min-w-0 flex-1">
      <LevelName>{title}</LevelName>
      <Card className={card}>
        <CardHeader>
          <CardTitle>Pipeline</CardTitle>
          <CardDescription>Level 1, on the page</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Card className={card}>
            <CardContent className="flex flex-col gap-3">
              <LevelName>Level 2, card in card</LevelName>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">Draft</Badge>
                <Badge variant="success">Won</Badge>
              </div>
              <div className="flex items-center gap-2">
                <Input aria-label="Deal name" placeholder="Level 3" className="min-w-0 flex-1" />
                <Button size="sm">Save</Button>
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  )
}

const percent = (value: number) => `${value}%`
const times = (value: number) => `${value.toFixed(2)}×`
const degrees = (value: number) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value)}°`

/**
 * The themed widgets (`src/components/view`) that no catalog component draws,
 * shown in the component references so their look can be judged. Each holds
 * its own value; nothing reads it. The read-only ones are listed with the
 * catalog (Generative UI); the ones a reader acts with are the App UI's
 * components.
 *
 * Controls are not in the catalog: a control a model can place but that does
 * nothing is a dead button in someone's view, and what it should do (state,
 * actions) is each app's own decision.
 */
export const CONTROL_SPECIMENS: Specimen[] = [
  {
    name: 'Levels',
    group: SpecimenGroup.Foundations,
    render: () => (
      <div className="flex flex-wrap gap-6">
        <LevelStack panel title="As views draw cards" />
        <LevelStack panel={false} title="The Card widget" />
      </div>
    ),
  },
  {
    name: 'Slider',
    components: ['Slider'],
    group: SpecimenGroup.Inputs,
    render: () => (
      <div className="flex items-stretch gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <Slider label="Confidence" defaultValue={64} readout={percent} />
          <Slider
            label="Scale"
            min={0.5}
            max={2}
            step={0.05}
            defaultValue={1.25}
            readout={times}
          />
          <Slider
            label="Rotation"
            min={-30}
            max={30}
            defaultValue={12}
            readout={degrees}
            ends={['Left', 'Right']}
          />
          <Slider label="Locked" defaultValue={40} readout={percent} disabled />
        </div>
        <div className="flex gap-3">
          <Slider label="Volume" orientation="vertical" defaultValue={70} />
          <Slider
            label="Brightness"
            orientation="vertical"
            defaultValue={45}
            icon={<SunIcon size={14} />}
          />
        </div>
      </div>
    ),
  },
  {
    name: 'Button',
    components: ['Button'],
    group: SpecimenGroup.Actions,
    render: () => (
      <div className="flex flex-col gap-3">
        <Row>
          <Button>Save</Button>
          <Button variant="secondary">Duplicate</Button>
          <Button variant="outline">Cancel</Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="destructive">Delete</Button>
          <Button variant="link">Learn more</Button>
        </Row>
        <Row>
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large</Button>
          <Button disabled>Disabled</Button>
        </Row>
      </div>
    ),
  },
  {
    name: 'TextField',
    components: ['Field', 'Input', 'Textarea'],
    group: SpecimenGroup.Inputs,
    render: () => (
      <Column>
        <Field label="Deal name">
          <Input placeholder="Northwind renewal" />
        </Field>
        <Field label="Owner" error="Pick someone on the sales team.">
          <Input defaultValue="Kim" aria-invalid />
        </Field>
        <Field label="Notes">
          <Textarea placeholder="What changed since the last review" rows={3} />
        </Field>
        <Input placeholder="Disabled" disabled />
      </Column>
    ),
  },
  {
    name: 'Select',
    components: ['Select'],
    group: SpecimenGroup.Inputs,
    render: () => (
      <Column>
        <Select
          placeholder="Stage"
          options={[
            { value: 'lead', label: 'Lead' },
            { value: 'qualified', label: 'Qualified' },
            { value: 'proposal', label: 'Proposal' },
            { value: 'negotiation', label: 'Negotiation' },
          ]}
        />
      </Column>
    ),
  },
  {
    name: 'ColorInput',
    components: ['ColorInput', 'ColorPairInput'],
    group: SpecimenGroup.Inputs,
    render: () => <ColorSpecimen />,
  },
  {
    name: 'Checkbox',
    components: ['Checkbox'],
    group: SpecimenGroup.Choices,
    render: () => (
      <Row>
        <Checkbox label="Include closed deals" defaultChecked />
        <Checkbox label="Only mine" />
        <Checkbox label="Archived" disabled />
      </Row>
    ),
  },
  {
    name: 'Switch',
    components: ['Switch'],
    group: SpecimenGroup.Choices,
    render: () => (
      <Row>
        <Switch label="Weekly digest" defaultChecked />
        <Switch label="Mentions" />
        <Switch label="Locked" disabled />
      </Row>
    ),
  },
  {
    name: 'RadioGroup',
    components: ['RadioGroup', 'RadioGroupItem'],
    group: SpecimenGroup.Choices,
    render: () => (
      <RadioGroup defaultValue="quarter">
        <RadioGroupItem value="month" label="This month" />
        <RadioGroupItem value="quarter" label="This quarter" />
        <RadioGroupItem value="year" label="This year" />
      </RadioGroup>
    ),
  },
  {
    name: 'Rating',
    components: ['Rating'],
    group: SpecimenGroup.Choices,
    render: () => <RatingSpecimen />,
  },
  {
    name: 'ChoicePills',
    components: ['ToggleGroup', 'ToggleGroupItem'],
    group: SpecimenGroup.Choices,
    render: () => (
      <div className="flex flex-col gap-3">
        <ToggleGroup type="single" defaultValue="week">
          <ToggleGroupItem value="day">Day</ToggleGroupItem>
          <ToggleGroupItem value="week">Week</ToggleGroupItem>
          <ToggleGroupItem value="month">Month</ToggleGroupItem>
        </ToggleGroup>
        <ToggleGroup type="multiple" defaultValue={['early', 'late']}>
          <ToggleGroupItem value="early">Early</ToggleGroupItem>
          <ToggleGroupItem value="mid">Mid</ToggleGroupItem>
          <ToggleGroupItem value="late">Late</ToggleGroupItem>
        </ToggleGroup>
      </div>
    ),
  },
  {
    name: 'Pager',
    components: ['Pagination'],
    group: SpecimenGroup.Actions,
    render: () => <PagerSpecimen />,
  },
  {
    name: 'Dialog',
    components: ['Dialog', 'DialogTrigger', 'DialogContent', 'DialogHeader', 'DialogTitle', 'DialogDescription', 'DialogFooter', 'DialogClose'],
    group: SpecimenGroup.Overlays,
    render: () => <DialogSpecimen />,
  },
  {
    name: 'Avatar',
    components: ['Avatar'],
    group: SpecimenGroup.Widgets,
    render: () => (
      <Row>
        <Avatar fallback="KI" size="sm" />
        <Avatar fallback="SR" />
        <Avatar fallback="NW" size="lg" />
      </Row>
    ),
  },
  {
    name: 'Item',
    components: ['Item'],
    group: SpecimenGroup.Widgets,
    render: () => (
      <Column>
        <Item
          title="Northwind renewal"
          description="Proposal, owner Kim Ito"
          media={<Avatar fallback="NW" size="sm" />}
          actions={
            <Button variant="outline" size="sm">
              Open
            </Button>
          }
        />
        <Item title="Contoso pilot" description="Qualified, no owner" />
      </Column>
    ),
  },
  {
    name: 'Empty',
    components: ['Empty'],
    group: SpecimenGroup.Widgets,
    render: () => (
      <Empty
        title="No deals in this stage"
        description="Deals appear here once they have an owner."
      />
    ),
  },
  {
    name: 'Kbd',
    components: ['Kbd'],
    group: SpecimenGroup.Widgets,
    render: () => (
      <Row>
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
        <Kbd>Enter</Kbd>
      </Row>
    ),
  },
  {
    name: 'Loading',
    components: ['Spinner', 'Skeleton'],
    group: SpecimenGroup.Widgets,
    render: () => (
      <Row>
        <Spinner size="sm" />
        <Spinner />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-16 w-40" />
      </Row>
    ),
  },
]
