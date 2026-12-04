import type { GenUiCatalog } from '@shared/lib/genui/catalog'
import { SAMPLE_ELEMENTS } from './sample-view'

type GenUiType = keyof GenUiCatalog['components'] & string

/** One element of a tree, loosely: an example is checked by the catalog test. */
interface ExampleElement {
  type: string
  props: Record<string, unknown>
  children?: readonly string[]
}
type Elements = Record<string, ExampleElement>

/** A static tree drawing one component (and, for a container, what it holds). */
export interface GenUiExample {
  v: 1
  root: string
  elements: Elements
}

/** How the reference groups the catalog, in the order it lists the groups. */
export const ExampleGroup = {
  Layout: 'Layout',
  Parts: 'Parts',
  Data: 'Data',
  Compositions: 'Compositions',
} as const
export type ExampleGroup = (typeof ExampleGroup)[keyof typeof ExampleGroup]

const SAMPLE: Elements = SAMPLE_ELEMENTS

/** The subtree of the sample view under `id`: that element and all it holds. */
function fromSample(id: string): GenUiExample {
  const elements: Elements = {}
  const take = (key: string) => {
    const element = SAMPLE[key]
    if (!element || elements[key]) return
    elements[key] = element
    element.children?.forEach(take)
  }
  take(id)
  return { v: 1, root: id, elements }
}

/**
 * A tree written here: `root` plus the elements its children name, from the
 * sample view or from `PARTS`.
 */
function tree(root: ExampleElement, own: Elements = {}): GenUiExample {
  const pool: Elements = { root, ...own }
  // In reading order, each element before the ones it names, the way a
  // model writes a view: a replay then lands it from the top down.
  const elements: Elements = {}
  const take = (key: string) => {
    if (elements[key]) return
    const element = pool[key] ?? SAMPLE[key] ?? PARTS[key]
    if (!element) return
    elements[key] = element
    element.children?.forEach(take)
  }
  take('root')
  // Anything the tree does not reach still goes in, last.
  return { v: 1, root: 'root', elements: { ...elements, ...pool } }
}

/** Elements for the parts the sample view has no room for (it is capped). */
/** A lunch menu as a script reads one off a page: dishes, each with a line under it. */
const LUNCH_MENU = [
  '**1. Shahi paneer** 13,80 € · g',
  'Cottage cheese in a mild, creamy curry sauce',
  '',
  '**2. Chicken madras** 14,00 € · g, vl',
  'Chicken fillet in a madras curry sauce',
  '',
  '**3. Beef achari** 16,20 € · l, g',
  'Beef in a spiced pickle sauce',
  '',
  '**4. Goa fish** 14,00 € · l, g',
  'Tilapia in a coconut curry sauce',
  '',
  '*Lunch includes the salad bar, basmati rice, raita, naan, water and coffee or tea.*',
].join('\n')

const PARTS: Elements = {
  notes: { type: 'Stack', props: {}, children: ['info', 'problem'] },
  problem: {
    type: 'Callout',
    props: { text: 'Three deals have no owner.', tone: 'danger' },
  },
  owner: { type: 'Avatar', props: { name: 'Kim Ito' } },
  reviewers: {
    type: 'AvatarGroup',
    props: {
      names: ['Kim Ito', 'Sam Rivera', 'Noor Haddad', 'Leo Marsh', 'Ana Ruiz'],
      max: 3,
    },
  },
  flag: {
    type: 'Icon',
    props: { name: 'flag', label: 'Flagged for review', tone: 'warning' },
  },
  renewal: {
    type: 'Row',
    props: {
      icon: 'calendar',
      title: 'Northwind renewal',
      detail: 'Order form sent',
      value: '1 Mar',
      url: 'https://www.example.com/deals/northwind',
    },
  },
}

const MONTHS = [
  { Month: 'Jul', Won: 14, Lost: 9 },
  { Month: 'Aug', Won: 18, Lost: 11 },
  { Month: 'Sep', Won: 16, Lost: 7 },
  { Month: 'Oct', Won: 23, Lost: 8 },
]

/** The same months with two more that have not happened yet. */
const OUTLOOK = [
  ...MONTHS,
  { Month: 'Nov', Won: 25, Lost: 9 },
  { Month: 'Dec', Won: 28, Lost: 9 },
]

const OWNERS = [
  { Owner: 'Kim Ito', Won: 31 },
  { Owner: 'Sam Rivera', Won: 24 },
  { Owner: 'Noor Haddad', Won: 19 },
  { Owner: 'Leo Marsh', Won: 12 },
]

const DEALS = [
  { Deal: 'Northwind', Days: 21, Value: 48, Seats: 25, Segment: 'Mid-market' },
  { Deal: 'Contoso', Days: 34, Value: 72, Seats: 60, Segment: 'Mid-market' },
  { Deal: 'Fabrikam', Days: 58, Value: 140, Seats: 180, Segment: 'Enterprise' },
  { Deal: 'Tailspin', Days: 12, Value: 18, Seats: 8, Segment: 'Small' },
  { Deal: 'Litware', Days: 17, Value: 26, Seats: 12, Segment: 'Small' },
  {
    Deal: 'Proseware',
    Days: 71,
    Value: 210,
    Seats: 240,
    Segment: 'Enterprise',
  },
  { Deal: 'Adatum', Days: 29, Value: 39, Seats: 30, Segment: 'Mid-market' },
  { Deal: 'Woodgrove', Days: 44, Value: 96, Seats: 110, Segment: 'Enterprise' },
]

const QUOTAS = [
  { Owner: 'Kim Ito', Won: 31, Quota: 28 },
  { Owner: 'Sam Rivera', Won: 24, Quota: 26 },
  { Owner: 'Noor Haddad', Won: 19, Quota: 18 },
  { Owner: 'Leo Marsh', Won: 12, Quota: 20 },
]

const WIN_RATES = [
  { Region: 'North', 'Last year': 31, 'This year': 44 },
  { Region: 'South', 'Last year': 38, 'This year': 35 },
  { Region: 'East', 'Last year': 22, 'This year': 41 },
  { Region: 'West', 'Last year': 27, 'This year': 30 },
]

const REGIONS = [
  { Quarter: 'Q1', North: 42, South: 55, East: 31, West: 48 },
  { Quarter: 'Q2', North: 51, South: 53, East: 38, West: 44 },
  { Quarter: 'Q3', North: 58, South: 49, East: 52, West: 41 },
  { Quarter: 'Q4', North: 66, South: 47, East: 61, West: 45 },
]

// Days to close, a deal a row: most land in three to five weeks, a few
// enterprise deals run long.
const CLOSE_TIMES = [
  ['Small', [9, 11, 12, 12, 14, 15, 16, 17, 17, 19, 21, 38]],
  ['Mid-market', [18, 21, 24, 26, 27, 29, 30, 31, 33, 34, 37, 41]],
  ['Enterprise', [36, 41, 44, 47, 49, 52, 55, 58, 61, 66, 71, 118]],
].flatMap(([segment, days]) =>
  (days as number[]).map((d) => ({ Segment: segment as string, Days: d })),
)

const STAGES = [
  { Stage: 'Visited pricing', People: 12400 },
  { Stage: 'Started a trial', People: 3100 },
  { Stage: 'Invited a teammate', People: 1650 },
  { Stage: 'Became a customer', People: 720 },
]

const SPEND = [
  { Area: 'Engineering', Team: 'Platform', Cost: 420 },
  { Area: 'Engineering', Team: 'Apps', Cost: 310 },
  { Area: 'Engineering', Team: 'Data', Cost: 180 },
  { Area: 'Sales', Team: 'Field', Cost: 260 },
  { Area: 'Sales', Team: 'Inside', Cost: 140 },
  { Area: 'Marketing', Team: 'Brand', Cost: 120 },
  { Area: 'Marketing', Team: 'Events', Cost: 90 },
  { Area: 'Support', Team: 'Success', Cost: 110 },
]

const PATHS = [
  { From: 'Search', To: 'Pricing', Visits: 420 },
  { From: 'Search', To: 'Docs', Visits: 310 },
  { From: 'Referral', To: 'Pricing', Visits: 180 },
  { From: 'Referral', To: 'Blog', Visits: 90 },
  { From: 'Pricing', To: 'Trial', Visits: 240 },
  { From: 'Pricing', To: 'Left', Visits: 360 },
  { From: 'Docs', To: 'Trial', Visits: 130 },
  { From: 'Docs', To: 'Left', Visits: 180 },
  { From: 'Blog', To: 'Left', Visits: 90 },
]

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
/** Replies sent, by part of the day (rows) and weekday (columns). */
const REPLIES = [
  ['Morning', [12, 18, 22, 19, 9]],
  ['Midday', [31, 44, 52, 47, 28]],
  ['Afternoon', [24, 36, 41, 33, 14]],
  ['Evening', [6, 9, 11, 8, 3]],
].flatMap(([part, counts]) =>
  (counts as number[]).map((Replies, i) => ({
    Part: part as string,
    Day: WEEKDAYS[i],
    Replies,
  })),
)

/**
 * One example per catalog component, for the component reference. Typed
 * against the catalog, so a component added without an example fails `tsc`;
 * `genui-examples.test.ts` checks each one is a valid tree.
 *
 * Most reuse the sample view's elements (`fromSample`), so the reference and
 * the theme gallery draw the same data. A component the sample shows only in
 * one of its forms gets its own tree here.
 */
export const GENUI_EXAMPLES: {
  [T in GenUiType]: { group: ExampleGroup; example: GenUiExample }
} = {
  Stack: { group: ExampleGroup.Layout, example: fromSample('statuses') },
  Grid: { group: ExampleGroup.Layout, example: fromSample('metrics') },
  Split: {
    group: ExampleGroup.Layout,
    example: tree(
      { type: 'Split', props: {}, children: ['main', 'notes'] },
      {
        main: {
          type: 'Card',
          props: { title: 'Pipeline', description: 'Deals by stage' },
          children: ['chart'],
        },
      },
    ),
  },
  Card: {
    group: ExampleGroup.Layout,
    example: tree(
      {
        type: 'Grid',
        props: { columns: 2 },
        children: ['plain', 'toned', 'status', 'held'],
      },
      {
        // Held to a height: the menu folds under "Show more".
        held: {
          type: 'Card',
          props: {
            title: 'Lunch at Delhi Darbar',
            description: '210 m away, 10:30–15',
            maxHeight: 'sm',
          },
          children: ['menu'],
        },
        menu: { type: 'Markdown', props: { text: LUNCH_MENU } },
        status: {
          type: 'Card',
          props: {
            title: 'Northwind renewal',
            description: 'Order form sent, waiting on legal',
            badge: 'At risk',
            badgeTone: 'warning',
            footer: 'Updated 12 November by Kim Ito',
          },
        },
        plain: {
          type: 'Card',
          props: { title: 'Pipeline', description: 'Who owns it' },
          children: ['facts'],
        },
        toned: {
          type: 'Card',
          props: { title: 'Win rate', tone: 'danger' },
          children: ['rate'],
        },
        // In a card the title names the number, so the metric has no label.
        rate: {
          type: 'Metric',
          props: {
            value: 0.31,
            format: 'percent',
            delta: '-2 pts',
            note: 'against last quarter',
            tone: 'danger',
          },
        },
      },
    ),
  },
  Tabs: { group: ExampleGroup.Layout, example: fromSample('tabs') },
  Tab: { group: ExampleGroup.Layout, example: fromSample('tabs') },
  Disclosure: {
    group: ExampleGroup.Layout,
    example: tree({
      type: 'Disclosure',
      props: { title: 'How this is counted', defaultOpen: true },
      children: ['method'],
    }),
  },
  Divider: { group: ExampleGroup.Layout, example: fromSample('rule') },

  PageHeader: { group: ExampleGroup.Parts, example: fromSample('header') },
  Heading: {
    group: ExampleGroup.Parts,
    example: tree(
      { type: 'Stack', props: {}, children: ['h1', 'h2', 'h3'] },
      {
        h1: {
          type: 'Heading',
          props: { text: 'Quarterly pipeline', level: 1 },
        },
        h2: { type: 'Heading', props: { text: 'Deals by stage', level: 2 } },
        h3: { type: 'Heading', props: { text: 'Weekly new deals', level: 3 } },
      },
    ),
  },
  Statement: {
    group: ExampleGroup.Parts,
    example: tree(
      { type: 'Stack', props: {}, children: ['overview', 'note'] },
      {
        overview: {
          type: 'Statement',
          props: {
            lead: 'Pipeline grew 12% this quarter.',
            text: 'Renewals in the enterprise tier carried it; new business held flat, and two late-stage deals slipped into January.',
          },
        },
        note: {
          type: 'Statement',
          props: {
            size: 'body',
            lead: 'Win rate is down two points.',
            text: 'Most of the losses were on price, in deals under €20k.',
          },
        },
      },
    ),
  },
  Text: {
    group: ExampleGroup.Parts,
    example: tree(
      { type: 'Stack', props: {}, children: ['body', 'method'] },
      {
        body: {
          type: 'Text',
          props: {
            text: 'The quarter closed with **128 open deals**, twelve more than the last. Stages follow the `stage` column of the deals table, as the [sales handbook](https://www.example.com/handbook) defines them.',
          },
        },
      },
    ),
  },
  Markdown: {
    group: ExampleGroup.Parts,
    example: tree(
      {
        type: 'Card',
        props: { title: 'Delhi Darbar', badge: '10:30–15' },
        children: ['menu'],
      },
      { menu: { type: 'Markdown', props: { text: LUNCH_MENU } } },
    ),
  },
  Code: {
    group: ExampleGroup.Parts,
    example: tree({
      type: 'Code',
      props: {
        title: 'Open deals by stage',
        language: 'sql',
        text: "SELECT stage, COUNT(*) AS deals, SUM(amount) AS value\nFROM data\nWHERE stage NOT IN ('won', 'lost')\nGROUP BY stage\nORDER BY value DESC",
      },
    }),
  },
  Callout: {
    group: ExampleGroup.Parts,
    example: tree(
      {
        type: 'Stack',
        props: {},
        children: ['note', 'info', 'watch', 'problem'],
      },
      {
        note: {
          type: 'Callout',
          props: {
            text: 'Numbers refresh every morning at six.',
            tone: 'accent',
          },
        },
        watch: {
          type: 'Callout',
          props: {
            title: 'Two renewals close this week',
            text: 'Neither has a signed order form yet.',
            tone: 'warning',
          },
        },
      },
    ),
  },
  Badge: { group: ExampleGroup.Parts, example: fromSample('statuses') },
  Chip: {
    group: ExampleGroup.Parts,
    example: tree(
      {
        type: 'Stack',
        props: { direction: 'horizontal', gap: 'sm' },
        children: ['who', 'when', 'what', 'tag', 'marked'],
      },
      {
        who: { type: 'Chip', props: { text: 'Kim Ito', avatar: 'Kim Ito' } },
        when: { type: 'Chip', props: { text: '1 Mar 2027', icon: 'calendar' } },
        what: {
          type: 'Chip',
          props: {
            text: 'Order form',
            icon: 'document',
            url: 'https://www.example.com/deals/northwind/order-form',
          },
        },
        tag: { type: 'Chip', props: { text: 'Logistics' } },
        marked: { type: 'Chip', props: { text: 'Renewal', tone: 'warning' } },
      },
    ),
  },
  // No picture is uploaded to the reference, so this shows how an image
  // stands in for itself where it cannot load: its description, in its frame.
  Image: {
    group: ExampleGroup.Parts,
    example: tree(
      { type: 'Grid', props: { columns: 2 }, children: ['photo', 'cropped'] },
      {
        photo: {
          type: 'Image',
          props: {
            src: 'upload:reference_example',
            alt: 'The team at the Helsinki office',
            caption: 'Kick-off, November 2026',
          },
        },
        cropped: {
          type: 'Image',
          props: {
            src: 'upload:reference_example',
            alt: 'The new warehouse from the road',
            ratio: 'wide',
          },
        },
      },
    ),
  },
  Quote: { group: ExampleGroup.Parts, example: fromSample('quote') },
  List: {
    group: ExampleGroup.Parts,
    example: tree(
      {
        type: 'Stack',
        props: { gap: 'lg' },
        children: ['bullets', 'team', 'agenda'],
      },
      {
        bullets: {
          type: 'Grid',
          props: { columns: 2 },
          children: ['steps', 'plain'],
        },
        plain: {
          type: 'List',
          props: { rows: ['Lead', 'Qualified', 'Proposal', 'Negotiation'] },
        },
        agenda: {
          type: 'List',
          props: {
            rows: [
              { lead: '09:00', title: 'Pipeline review', detail: 'Room 4' },
              {
                lead: '10:30',
                title: 'Proposal reading',
                detail: 'Kim and Sam',
              },
              { lead: '13:00', title: 'Forecast lock', value: '30 min' },
            ],
          },
        },
      },
    ),
  },
  Row: {
    group: ExampleGroup.Parts,
    example: tree(
      { type: 'Stack', props: {}, children: ['renewal', 'person', 'setting'] },
      {
        person: {
          type: 'Row',
          props: {
            avatar: 'Kim Ito',
            title: 'Kim Ito',
            detail: 'Account lead, Northwind',
            badge: 'On track',
            badgeTone: 'success',
          },
        },
        setting: {
          type: 'Row',
          props: { icon: 'bell', title: 'Weekly digest', value: 'Mondays' },
        },
      },
    ),
  },
  Icon: {
    group: ExampleGroup.Parts,
    example: tree(
      {
        type: 'Stack',
        props: { direction: 'horizontal', gap: 'md' },
        children: ['i1', 'i2', 'i3', 'i4', 'flag', 'i6'],
      },
      {
        i1: {
          type: 'Icon',
          props: { name: 'calendar', label: 'Calendar', size: 'sm' },
        },
        i2: { type: 'Icon', props: { name: 'chart', label: 'Chart' } },
        i3: {
          type: 'Icon',
          props: { name: 'users', label: 'People', tone: 'accent' },
        },
        i4: {
          type: 'Icon',
          props: { name: 'check-circle', label: 'Done', tone: 'success' },
        },
        i6: {
          type: 'Icon',
          props: {
            name: 'lightning',
            label: 'Urgent',
            tone: 'danger',
            size: 'lg',
          },
        },
      },
    ),
  },
  Avatar: {
    group: ExampleGroup.Parts,
    example: tree(
      {
        type: 'Stack',
        props: { direction: 'horizontal', gap: 'md' },
        children: ['a1', 'owner', 'a3', 'a4'],
      },
      {
        a1: { type: 'Avatar', props: { name: 'Sam Rivera', size: 'sm' } },
        a3: { type: 'Avatar', props: { name: 'Noor Haddad', size: 'lg' } },
        a4: {
          type: 'Avatar',
          props: { name: 'Northwind', kind: 'company', size: 'lg' },
        },
      },
    ),
  },
  AvatarGroup: { group: ExampleGroup.Parts, example: tree(PARTS.reviewers) },
  Checklist: { group: ExampleGroup.Parts, example: fromSample('todo') },
  Progress: { group: ExampleGroup.Parts, example: fromSample('progress') },
  Rating: {
    group: ExampleGroup.Parts,
    example: tree(
      { type: 'Stack', props: { gap: 'sm' }, children: ['score', 'fit', 'grade'] },
      {
        score: {
          type: 'Rating',
          props: { label: 'Reviews', value: 4.4, count: '128 reviews' },
        },
        fit: { type: 'Rating', props: { label: 'Fit', value: 3, shape: 'heart' } },
        grade: {
          type: 'Rating',
          props: { label: 'Confidence', value: 7.5, max: 10, shape: 'circle' },
        },
      },
    ),
  },

  Metric: {
    group: ExampleGroup.Data,
    example: tree(
      {
        type: 'Stack',
        props: { gap: 'lg' },
        children: ['metrics', 'more'],
      },
      {
        more: {
          type: 'Grid',
          props: { columns: 2 },
          children: ['history', 'against'],
        },
        history: {
          type: 'Metric',
          props: {
            label: 'Deals won',
            value: 23,
            delta: '+7',
            note: 'in October',
            spark: [9, 11, 10, 14, 18, 16, 23],
          },
        },
        // A fall in churn is the good news, so it draws green.
        against: {
          type: 'Metric',
          props: {
            label: 'Churn',
            value: 0.021,
            format: 'percent',
            deltas: [
              { value: '-0.4 pts', label: 'vs last month', good: 'down' },
              { value: '+0.2 pts', label: 'vs target', good: 'down' },
            ],
          },
        },
      },
    ),
  },
  Delta: {
    group: ExampleGroup.Data,
    example: tree(
      { type: 'Stack', props: {}, children: ['up', 'down', 'cost'] },
      {
        up: { type: 'Delta', props: { value: '+8%', label: 'vs last month' } },
        down: {
          type: 'Delta',
          props: { value: -3, label: 'deals against the plan' },
        },
        cost: {
          type: 'Delta',
          props: { value: '-12%', label: 'cost per lead', good: 'down' },
        },
      },
    ),
  },
  KeyValue: { group: ExampleGroup.Data, example: fromSample('facts') },
  DataTable: { group: ExampleGroup.Data, example: fromSample('table') },
  Chart: {
    group: ExampleGroup.Data,
    example: tree(
      {
        type: 'Grid',
        props: { columns: 2 },
        children: [
          'bar',
          'line',
          'area',
          'pie',
          'ranking',
          'outlook',
          'marked',
          'planned',
          'shares',
          'quota',
          'lollipop',
          'dumbbell',
          'places',
          'slope',
        ],
      },
      {
        shares: {
          type: 'Chart',
          props: {
            kind: 'bar',
            x: 'Month',
            y: ['Won', 'Lost'],
            stacked: true,
            normalize: true,
            data: MONTHS,
          },
        },
        quota: {
          type: 'Chart',
          props: {
            kind: 'bar',
            x: 'Owner',
            y: 'Won',
            target: 'Quota',
            horizontal: true,
            data: QUOTAS,
          },
        },
        lollipop: {
          type: 'Chart',
          props: {
            kind: 'bar',
            x: 'Owner',
            y: 'Won',
            mark: 'lollipop',
            data: OWNERS,
          },
        },
        dumbbell: {
          type: 'Chart',
          props: {
            kind: 'bar',
            x: 'Region',
            y: ['Last year', 'This year'],
            mark: 'dumbbell',
            horizontal: true,
            data: WIN_RATES,
          },
        },
        places: {
          type: 'Chart',
          props: {
            kind: 'line',
            x: 'Quarter',
            y: ['North', 'South', 'East', 'West'],
            ranked: true,
            data: REGIONS,
          },
        },
        slope: {
          type: 'Chart',
          props: {
            kind: 'line',
            x: 'Quarter',
            y: ['North', 'South', 'East', 'West'],
            data: [REGIONS[0], REGIONS[3]],
          },
        },
        ranking: {
          type: 'Chart',
          props: {
            kind: 'bar',
            x: 'Owner',
            y: 'Won',
            horizontal: true,
            highlight: ['Kim Ito'],
            data: OWNERS,
          },
        },
        outlook: {
          type: 'Chart',
          props: {
            kind: 'line',
            x: 'Month',
            y: ['Won', 'Lost'],
            forecastFrom: 'Nov',
            data: OUTLOOK,
          },
        },
        marked: {
          type: 'Chart',
          props: {
            kind: 'line',
            x: 'Month',
            y: 'Won',
            highlight: ['Oct'],
            data: MONTHS,
          },
        },
        planned: {
          type: 'Chart',
          props: {
            kind: 'bar',
            x: 'Month',
            y: 'Won',
            forecastFrom: 'Nov',
            data: OUTLOOK,
          },
        },
        bar: {
          type: 'Chart',
          props: { kind: 'bar', x: 'Month', y: ['Won', 'Lost'], data: MONTHS },
        },
        line: {
          type: 'Chart',
          props: { kind: 'line', x: 'Month', y: ['Won', 'Lost'], data: MONTHS },
        },
        area: {
          type: 'Chart',
          props: {
            kind: 'area',
            x: 'Month',
            y: ['Won', 'Lost'],
            stacked: true,
            data: MONTHS,
          },
        },
        pie: {
          type: 'Chart',
          props: { kind: 'pie', x: 'Month', y: 'Won', data: MONTHS },
        },
      },
    ),
  },
  Spark: {
    group: ExampleGroup.Data,
    example: tree(
      {
        type: 'Grid',
        props: { columns: 3 },
        children: ['trend', 'line', 'dots'],
      },
      {
        line: {
          type: 'Spark',
          props: {
            kind: 'line',
            values: [4, 6, 5, 8, 7, 11, 10, 13],
            tone: 'success',
            label: 'Deals won a week for eight weeks, rising',
          },
        },
        dots: {
          type: 'Spark',
          props: {
            kind: 'dots',
            values: [12, 18, 21, 22, 24, 31, 47],
            highlight: [6],
            tone: 'accent',
            label: 'Deal sizes; the largest sits far above the rest',
          },
        },
      },
    ),
  },
  Scatter: {
    group: ExampleGroup.Data,
    example: tree({
      type: 'Scatter',
      props: {
        x: 'Days',
        y: 'Value',
        labelBy: 'Deal',
        sizeBy: 'Seats',
        groupBy: 'Segment',
        data: DEALS,
      },
    }),
  },
  Heatmap: {
    group: ExampleGroup.Data,
    example: tree(
      { type: 'Stack', props: { gap: 'lg' }, children: ['numbers', 'shades'] },
      {
        numbers: {
          type: 'Heatmap',
          props: { x: 'Day', y: 'Part', value: 'Replies', data: REPLIES },
        },
        shades: {
          type: 'Heatmap',
          props: {
            x: 'Day',
            y: 'Part',
            value: 'Replies',
            hideValues: true,
            data: REPLIES,
          },
        },
      },
    ),
  },
  Distribution: {
    group: ExampleGroup.Data,
    example: tree(
      { type: 'Stack', props: { gap: 'lg' }, children: ['histogram', 'boxes'] },
      {
        histogram: {
          type: 'Distribution',
          props: {
            kind: 'histogram',
            value: 'Days',
            bins: 8,
            data: CLOSE_TIMES,
          },
        },
        boxes: {
          type: 'Distribution',
          props: {
            kind: 'box',
            value: 'Days',
            groupBy: 'Segment',
            suffix: ' d',
            data: CLOSE_TIMES,
          },
        },
      },
    ),
  },
  Funnel: {
    group: ExampleGroup.Data,
    example: tree({
      type: 'Funnel',
      props: {
        label: 'Stage',
        value: 'People',
        format: 'number',
        data: STAGES,
      },
    }),
  },
  Treemap: {
    group: ExampleGroup.Data,
    example: tree(
      { type: 'Stack', props: { gap: 'lg' }, children: ['grouped', 'flat'] },
      {
        grouped: {
          type: 'Treemap',
          props: {
            label: 'Team',
            value: 'Cost',
            groupBy: 'Area',
            prefix: '€',
            suffix: 'k',
            data: SPEND,
          },
        },
        flat: {
          type: 'Treemap',
          props: {
            label: 'Team',
            value: 'Cost',
            prefix: '€',
            suffix: 'k',
            data: SPEND,
          },
        },
      },
    ),
  },
  Flow: {
    group: ExampleGroup.Data,
    example: tree({
      type: 'Flow',
      props: { from: 'From', to: 'To', value: 'Visits', data: PATHS },
    }),
  },
  Timeline: { group: ExampleGroup.Data, example: fromSample('plan') },
  Comparison: { group: ExampleGroup.Data, example: fromSample('options') },

  Profile: {
    group: ExampleGroup.Compositions,
    example: tree(
      { type: 'Grid', props: { columns: 2 }, children: ['person', 'company'] },
      {
        company: {
          type: 'Profile',
          props: {
            kind: 'company',
            name: 'Northwind',
            subtitle: 'Logistics, Helsinki',
            description: 'A customer since 2024, on the Team plan.',
            facts: [
              { label: 'Seats', value: 25 },
              { label: 'Renewal', value: '2027-03-01' },
            ],
          },
        },
      },
    ),
  },
  LinkCard: { group: ExampleGroup.Compositions, example: fromSample('link') },
  Calendar: {
    group: ExampleGroup.Compositions,
    example: tree({
      type: 'Calendar',
      props: {
        month: '2026-11',
        startBy: 'When',
        endBy: 'Until',
        titleBy: 'What',
        kindBy: 'Kind',
        kinds: {
          Meeting: { tone: 'accent', icon: 'users' },
          Deadline: { tone: 'warning', icon: 'flag' },
          Release: { tone: 'success', icon: 'check-circle' },
          Review: { icon: 'search' },
        },
        events: [
          { When: '2026-11-03T10:00', What: 'Design review', Kind: 'Review' },
          {
            When: '2026-11-04T09:00',
            What: 'Weekly planning',
            Kind: 'Meeting',
          },
          { When: '2026-11-05', What: 'Budget draft due', Kind: 'Deadline' },
          {
            When: '2026-11-06T14:00',
            What: 'Team retrospective',
            Kind: 'Meeting',
          },
          { When: '2026-11-09', What: 'Version 2.4', Kind: 'Release' },
          {
            When: '2026-11-10T09:00',
            What: 'Weekly planning',
            Kind: 'Meeting',
          },
          {
            When: '2026-11-11',
            What: 'Quarterly report due',
            Kind: 'Deadline',
          },
          { When: '2026-11-12T09:00', What: 'Stand-up', Kind: 'Meeting' },
          { When: '2026-11-12T11:00', What: 'Roadmap review', Kind: 'Review' },
          { When: '2026-11-12T13:30', What: 'Hiring sync', Kind: 'Meeting' },
          { When: '2026-11-12T16:00', What: 'Contract due', Kind: 'Deadline' },
          {
            When: '2026-11-16',
            Until: '2026-11-18',
            What: 'Planning workshop',
            Kind: 'Meeting',
          },
          { When: '2026-11-17T10:00', What: 'Security review', Kind: 'Review' },
          { When: '2026-11-19', What: 'Survey closes', Kind: 'Deadline' },
          { When: '2026-11-24T12:00', What: 'All-hands', Kind: 'Meeting' },
          { When: '2026-11-27', What: 'Version 2.5', Kind: 'Release' },
          {
            When: '2026-11-30T09:00',
            What: 'Weekly planning',
            Kind: 'Meeting',
          },
        ],
      },
    }),
  },
  CalendarEvent: {
    group: ExampleGroup.Compositions,
    example: fromSample('event'),
  },
  EmailPreview: {
    group: ExampleGroup.Compositions,
    example: fromSample('email'),
  },
  SocialPost: {
    group: ExampleGroup.Compositions,
    example: tree(
      { type: 'Grid', props: { columns: 2 }, children: ['post', 'short'] },
      {
        short: {
          type: 'SocialPost',
          props: {
            platform: 'x',
            author: 'Sam Rivera',
            byline: '@samrivera',
            text: 'A second reader on every proposal moved our win rate more than any new lead source did.',
          },
        },
      },
    ),
  },
  ChatMessage: {
    group: ExampleGroup.Compositions,
    example: tree(
      {
        type: 'Stack',
        props: {},
        children: ['message', 'slack', 'teams'],
      },
      {
        slack: {
          type: 'ChatMessage',
          props: {
            platform: 'slack',
            author: 'Sam Rivera',
            channel: '#sales',
            time: '10:42',
            text: 'Pipeline review moves to Thursday 10:00. Three deals still need an owner before then.',
          },
        },
        teams: {
          type: 'ChatMessage',
          props: {
            platform: 'teams',
            author: 'Kim Ito',
            channel: 'Sales > General',
            time: '10:45',
            subject: 'Pipeline review moved',
            text: 'The review is now Thursday at 10:00, same room. Add your open deals to the sheet by Wednesday.',
          },
        },
      },
    ),
  },
}

/** The catalog's components in the order the reference lists them. */
export const GENUI_EXAMPLE_ORDER = Object.keys(GENUI_EXAMPLES) as GenUiType[]
