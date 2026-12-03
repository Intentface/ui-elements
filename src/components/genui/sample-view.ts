import type { GenUiExample } from './examples'

type Elements = GenUiExample['elements']

/**
 * Elements the samples are composed from, and that the component reference
 * reuses by id (`examples.ts`), so the reference and the samples draw the
 * same data. Static data only.
 */
export const SAMPLE_ELEMENTS: Elements = {
    header: {
      type: 'PageHeader',
      props: {
        title: 'Quarterly pipeline',
        subtitle: 'Sales, Q4 2026. Owner Sam Rivera',
        status: 'Forecast locked',
        statusTone: 'success',
      },
    },
    summary: {
      type: 'Statement',
      props: {
        lead: 'Pipeline grew 12% this quarter.',
        text: 'Renewals carried it; new business held flat, and win rate slipped two points on price.',
      },
    },
    split: { type: 'Split', props: {}, children: ['pipeline', 'info'] },
    title: { type: 'Heading', props: { text: 'Weekly new deals', level: 3 } },
    trend: {
      type: 'Spark',
      props: {
        kind: 'bars',
        values: [9, 12, 8, 3, 11, 13, 4, 12],
        highlight: [3, 6],
        tone: 'danger',
        label: 'New deals a week for eight weeks; weeks 4 and 7 were low',
      },
    },
    metrics: {
      type: 'Grid',
      props: { columns: 3 },
      children: ['deals', 'value', 'won'],
    },
    deals: {
      type: 'Metric',
      props: { label: 'Open deals', value: 128, delta: 12 },
    },
    value: {
      type: 'Metric',
      props: {
        label: 'Pipeline value',
        value: 1284000,
        format: 'compact',
        prefix: '€',
      },
    },
    won: {
      type: 'Metric',
      props: {
        label: 'Win rate',
        value: 0.31,
        delta: '-2 pts',
        format: 'percent',
        note: 'against last quarter',
        tone: 'danger',
      },
    },
    pipeline: {
      type: 'Card',
      props: { title: 'Pipeline', description: 'Deals by stage' },
      children: ['tabs'],
    },
    tabs: { type: 'Tabs', props: {}, children: ['tableTab', 'chartTab'] },
    tableTab: { type: 'Tab', props: { label: 'Table' }, children: ['table'] },
    table: {
      type: 'DataTable',
      props: {
        search: true,
        groupBy: 'Phase',
        cells: {
          Change: { as: 'delta' },
          Health: {
            as: 'badge',
            tones: { 'On track': 'success', 'At risk': 'danger' },
          },
        },
        rows: [
          {
            Phase: 'Early',
            Stage: 'Lead',
            Deals: 52,
            Change: 6,
            Health: 'On track',
          },
          {
            Phase: 'Early',
            Stage: 'Qualified',
            Deals: 38,
            Change: -4,
            Health: 'At risk',
          },
          {
            Phase: 'Late',
            Stage: 'Proposal',
            Deals: 24,
            Change: 2,
            Health: 'On track',
          },
          {
            Phase: 'Late',
            Stage: 'Negotiation',
            Deals: 14,
            Change: 0,
            Health: 'Waiting',
          },
        ],
      },
    },
    chartTab: { type: 'Tab', props: { label: 'Chart' }, children: ['chart'] },
    chart: {
      type: 'Chart',
      props: {
        kind: 'bar',
        x: 'Stage',
        y: 'Deals',
        data: [
          { Stage: 'Lead', Deals: 52 },
          { Stage: 'Qualified', Deals: 38 },
          { Stage: 'Proposal', Deals: 24 },
          { Stage: 'Negotiation', Deals: 14 },
        ],
      },
    },
    info: {
      type: 'Callout',
      props: {
        title: 'Forecast updated',
        text: 'Numbers include deals closed yesterday.',
        tone: 'success',
      },
    },
    statuses: {
      type: 'Stack',
      props: { direction: 'horizontal', gap: 'sm' },
      children: ['neutral', 'accent', 'success', 'warning', 'danger'],
    },
    neutral: { type: 'Badge', props: { text: 'Draft' } },
    accent: { type: 'Badge', props: { text: 'In review', tone: 'accent' } },
    success: { type: 'Badge', props: { text: 'Won', tone: 'success' } },
    warning: { type: 'Badge', props: { text: 'At risk', tone: 'warning' } },
    danger: { type: 'Badge', props: { text: 'Lost', tone: 'danger' } },
    facts: {
      type: 'KeyValue',
      props: {
        items: [
          { label: 'Owner', value: 'Sales team' },
          { label: 'Updated', value: '2026-11-03' },
        ],
      },
    },
    progress: {
      type: 'Progress',
      props: { label: 'Quarter target', value: 62 },
    },
    rule: { type: 'Divider', props: {} },
    more: {
      type: 'Disclosure',
      props: { title: 'How this is counted' },
      children: ['method'],
    },
    method: {
      type: 'Text',
      props: {
        text: 'A deal counts once it has an owner and a stage.',
        muted: true,
      },
    },
    steps: {
      type: 'List',
      props: {
        ordered: true,
        rows: [
          { title: 'Assign owners', detail: 'three deals' },
          'Review proposals',
        ],
      },
    },
    plan: {
      type: 'Timeline',
      props: {
        items: [
          { date: '3 Nov', title: 'Forecast locked', tone: 'success' },
          {
            date: '10 Nov',
            title: 'Proposal reviews',
            detail: 'Every deal in Proposal gets a second reader.',
            tone: 'accent',
          },
          { date: '1 Dec', title: 'Quarter closes' },
        ],
      },
    },
    email: {
      type: 'EmailPreview',
      props: {
        from: 'Sam Rivera <sam@example.com>',
        to: 'sales@example.com',
        subject: 'Pipeline review moved to Thursday',
        body: 'Hi all,\n\nThe pipeline review moves to Thursday at 10:00. Bring the three deals without an owner.\n\nSam',
      },
    },
    post: {
      type: 'SocialPost',
      props: {
        platform: 'linkedin',
        author: 'Sam Rivera',
        byline: 'Head of Sales',
        text: 'We closed the quarter with a 31% win rate.\n\nWhat moved it was not more leads. It was a second reader on every proposal before it went out.',
      },
    },
    message: {
      type: 'ChatMessage',
      props: {
        author: 'Sam Rivera',
        channel: '#sales',
        time: '10:42',
        text: 'Pipeline review moves to Thursday 10:00. Three deals still need an owner before then.',
      },
    },
    quote: {
      type: 'Quote',
      props: {
        text: 'The second reader caught what the first one had stopped seeing.',
        source: 'Kim Ito',
        detail: 'Account lead',
      },
    },
    todo: {
      type: 'Checklist',
      props: {
        items: [
          { text: 'Lock the forecast', done: true },
          { text: 'Assign the three open deals' },
          { text: 'Book the proposal reviews' },
        ],
      },
    },
    options: {
      type: 'Comparison',
      props: {
        criteria: ['Price', 'Seats', 'Forecasting', 'Setup'],
        options: [
          {
            name: 'Starter',
            values: {
              Price: '€19',
              Seats: 5,
              Forecasting: false,
              Setup: 'Self-serve',
            },
          },
          {
            name: 'Team',
            recommended: true,
            values: {
              Price: '€49',
              Seats: 25,
              Forecasting: true,
              Setup: 'Guided',
            },
          },
        ],
      },
    },
    person: {
      type: 'Profile',
      props: {
        name: 'Kim Ito',
        subtitle: 'Account lead, Northwind',
        description: 'Runs the proposal reviews for the late-stage deals.',
        facts: [
          { label: 'Open deals', value: 14 },
          { label: 'Region', value: 'Nordics' },
        ],
      },
    },
    link: {
      type: 'LinkCard',
      props: {
        url: 'https://www.example.com/playbook/proposal-reviews',
        title: 'Proposal review playbook',
        description: 'What the second reader checks, and in what order.',
      },
    },
    event: {
      type: 'CalendarEvent',
      props: {
        title: 'Pipeline review',
        start: '2026-11-12T10:00',
        end: '2026-11-12T11:00',
        location: 'Room 4',
        attendees: ['Sam Rivera', 'Kim Ito'],
      },
    },
    cycle: {
      type: 'Metric',
      props: {
        label: 'New deals a week',
        value: 12,
        spark: [9, 12, 8, 3, 11, 13, 4, 12],
        note: 'eight weeks',
      },
    },
    team: {
      type: 'List',
      props: {
        rows: [
          {
            title: 'Kim Ito',
            detail: 'Account lead, 14 deals',
            avatar: 'Kim Ito',
            badge: 'On track',
            badgeTone: 'success',
          },
          {
            title: 'Sam Rivera',
            detail: 'Head of Sales, 9 deals',
            avatar: 'Sam Rivera',
            badge: 'At risk',
            badgeTone: 'warning',
          },
        ],
      },
    },

}

/** A tree from its own layout elements plus every library element they name. */
function compose(layout: Elements): GenUiExample {
  const elements: Elements = {}
  const library = SAMPLE_ELEMENTS
  const take = (key: string) => {
    if (elements[key]) return
    const element = layout[key] ?? library[key]
    if (!element) throw new Error(`Sample element missing: ${key}`)
    elements[key] = element
    element.children?.forEach(take)
  }
  take('page')
  return { v: 1, root: 'page', elements }
}

/**
 * A pipeline dashboard: the claim first, the numbers that back it, the
 * detail beside what needs doing, and how it is counted last.
 */
const PIPELINE = compose({
  page: {
    type: 'Stack',
    props: { gap: 'lg' },
    children: ['header', 'summary', 'metrics', 'split', 'lower', 'more'],
  },
  metrics: {
    type: 'Grid',
    props: { columns: 4 },
    children: ['deals', 'value', 'won', 'cycle'],
  },
  split: { type: 'Split', props: {}, children: ['pipeline', 'rail'] },
  rail: { type: 'Stack', props: {}, children: ['info', 'owners', 'week'] },
  owners: { type: 'Card', props: { title: 'Owners' }, children: ['team'] },
  week: { type: 'Card', props: { title: 'Coming up' }, children: ['plan'] },
  lower: { type: 'Grid', props: { columns: 2 }, children: ['target', 'before'] },
  target: {
    type: 'Card',
    props: { title: 'Quarter target', footer: 'Updated 3 November by Sam Rivera' },
    children: ['progress', 'facts'],
  },
  before: { type: 'Card', props: { title: 'Before the review' }, children: ['todo'] },
})

/**
 * An account brief: where a renewal stands, what is on the table, who is on
 * it, and the drafts waiting to go out.
 */
const ACCOUNT = compose({
  page: {
    type: 'Stack',
    props: { gap: 'lg' },
    children: ['accountHeader', 'accountSummary', 'accountSplit', 'drafts'],
  },
  accountHeader: {
    type: 'PageHeader',
    props: {
      title: 'Northwind renewal',
      subtitle: 'Team plan, renews 1 December',
      status: 'At risk',
      statusTone: 'warning',
    },
  },
  accountSummary: {
    type: 'Statement',
    props: {
      lead: 'The renewal is waiting on legal.',
      text: 'The order form went out on 10 November. Kim expects an answer after Thursday’s review, and proposes the Team plan.',
    },
  },
  accountSplit: { type: 'Split', props: {}, children: ['accountMain', 'accountRail'] },
  accountMain: { type: 'Stack', props: {}, children: ['plans', 'latest'] },
  plans: {
    type: 'Card',
    props: { title: 'Plans', description: 'What they have, and what we propose' },
    children: ['options'],
  },
  latest: { type: 'Card', props: { title: 'Latest' }, children: ['message', 'quote'] },
  accountRail: { type: 'Stack', props: {}, children: ['person', 'event', 'link'] },
  drafts: {
    type: 'Card',
    props: { title: 'Drafts', description: 'Ready to send after the review' },
    children: ['draftGrid'],
  },
  draftGrid: { type: 'Grid', props: { columns: 2 }, children: ['email', 'post'] },
})

export interface Sample {
  id: string
  title: string
  spec: GenUiExample
}

/** The compositions the playground's Sample view offers. */
export const SAMPLES: readonly Sample[] = [
  { id: 'pipeline', title: 'Pipeline review', spec: PIPELINE },
  { id: 'account', title: 'Account brief', spec: ACCOUNT },
]

export const SAMPLE_VIEW = PIPELINE
