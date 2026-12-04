import * as React from 'react'
import {
  ArrowClockwise,
  ArrowSquareOut,
  Brain,
  CaretDown,
  ChartBar,
  FileText,
  Globe,
  MagnifyingGlass,
  Paperclip,
  Plus,
  Question,
  Quotes,
  Table,
  User,
  X,
} from '@phosphor-icons/react'
import {
  AskUser,
  type AskUserQuestion,
  type AttachmentItem,
  Composer,
  type ComposerCommandsMap,
  type ComposerSubmitData,
  Markdown,
  type MentionIcons,
  Message,
  Roll,
  Shimmer,
  Steps,
  Thread,
  useComposer,
} from '@/components/chat'
import { GenUiView } from '@/components/genui/genui-view'
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Button as WidgetButton,
} from '@/components/view'
import { Button } from '../ui/controls'
import { type Answer, answerAt, type Script } from './chat-script'
import { STARTER } from './compose'
import { type PreviewMode, Surfaces } from './surface'

const NO_DATA = {}

/** What the mentions' and commands' icon keys draw. */
const ICONS: MentionIcons = {
  file: <FileText />,
  table: <Table />,
  chart: <ChartBar />,
  person: <User />,
  ask: <Question />,
  new: <Plus />,
}

const RENEWALS: Script = {
  steps: [
    {
      kind: 'thought',
      label: 'Worked out what to look up',
      active: 'Working out what to look up',
      detail:
        'The question is about this quarter, so only renewals due before the end of December matter. Risk needs the health score, not just the date.',
      ms: 1100,
    },
    {
      kind: 'tool',
      label: 'Searched the CRM for renewals',
      active: 'Searching the CRM',
      detail: '14 accounts renew this quarter, worth €482k.',
      ms: 1300,
    },
    {
      kind: 'tool',
      label: 'Read account health',
      active: 'Reading account health',
      detail: 'Two accounts scored under 60: Northwind and Globex.',
      ms: 900,
    },
  ],
  text: '**Renewals are on track.** Fourteen accounts renew this quarter and twelve of them will do so on their current terms. Two need a call this week: *Northwind* has gone quiet since its champion left, and *Globex* is asking about a smaller plan.',
  view: STARTER,
  after: 'Shall I draft the two emails?',
  sources: [
    { url: 'https://example.com/crm/renewals', domain: 'crm.example.com' },
    { url: 'https://example.com/health', domain: 'health.example.com' },
  ],
}

const PROSE: Script = {
  steps: [
    {
      kind: 'thought',
      label: 'Thought about how to put it',
      active: 'Deciding how to put it',
      detail: 'A short answer first, then the detail as a list and a table.',
      ms: 1200,
    },
  ],
  text: `Here is how an answer reads in this theme.

## What you get

1. **Text** that streams in a word at a time, in the theme's body face.
2. \`Inline code\`, [links](https://ui.intentface.com) and a citation such as https://ui.intentface.com.
3. Lists, quotes, tables and code blocks.

> Every colour, corner and size here comes from the theme's tokens.

| Part | Drawn by |
| --- | --- |
| Thread | \`Thread\` |
| Answer | \`Message.Markdown\` |
| Steps | \`Steps\` |

\`\`\`tsx
<Message role="assistant">
  <Message.Content>
    <Message.Markdown>{text}</Message.Markdown>
  </Message.Content>
</Message>
\`\`\`

Select any of this text to quote it back.`,
}

const PLAN: Script = {
  steps: [
    {
      kind: 'thought',
      label: 'Read the answers',
      active: 'Reading your answers',
      ms: 900,
    },
  ],
  text: 'Thanks, that settles it. I will write to both accounts in that tone and leave the drafts for you to send.',
}

const QUESTIONS: AskUserQuestion[] = [
  {
    question: 'What tone should the emails take?',
    options: [
      { label: 'Warm', description: 'A check-in from someone who knows the account' },
      { label: 'Direct', description: 'The renewal date and the one question that matters' },
      { label: 'Formal', description: 'For an account run by procurement' },
    ],
  },
  {
    question: 'What may I offer?',
    multiSelect: true,
    options: [
      { label: 'A call with the team', description: 'Thirty minutes this week' },
      { label: 'A smaller plan', description: 'For Globex, who asked' },
      { label: 'Two months free', description: 'On a two-year term' },
    ],
  },
]

interface Turn {
  id: number
  text: string
  files: AttachmentItem[]
  /** The answers this turn carries, where it answered the model's questions. */
  answered?: Record<string, string>
  script: Script
  startedAt: number
  /** When the reader stopped it, if they did. */
  stoppedAt?: number
}

/** A conversation to open on, already finished, so the theme can be judged at once. */
const OPENING: Turn[] = [
  {
    id: 0,
    text: 'How are renewals looking this quarter?',
    files: [],
    script: RENEWALS,
    startedAt: Number.NEGATIVE_INFINITY,
  },
]

const SCRIPTS = [PROSE, RENEWALS]

function describeAnswer(entry: Extract<ComposerSubmitData, { kind: 'answers' }>['answers'][number]) {
  const parts: string[] = []
  if ('option' in entry) parts.push(entry.option)
  if ('options' in entry) parts.push(...entry.options)
  if ('text' in entry && entry.text) parts.push(entry.text)
  return parts.join(', ') || 'Skipped'
}

/** The conversation, shared by every surface that shows it. */
function useConversation() {
  const [turns, setTurns] = React.useState<Turn[]>(OPENING)
  const [questions, setQuestions] = React.useState<AskUserQuestion[] | undefined>()
  const [selections, setSelections] = React.useState<string[]>([])
  const nextId = React.useRef(1)

  const send = (data: ComposerSubmitData) => {
    const id = nextId.current++
    const startedAt = performance.now()
    if (data.kind === 'answers') {
      const answered = Object.fromEntries(
        data.answers.map((entry) => [entry.question, describeAnswer(entry)]),
      )
      setQuestions(undefined)
      setTurns((all) => [...all, { id, text: '', files: [], answered, script: PLAN, startedAt }])
      return
    }
    setSelections([])
    setTurns((all) => [
      ...all,
      { id, text: data.text, files: data.files, script: SCRIPTS[id % SCRIPTS.length], startedAt },
    ])
  }

  return {
    turns,
    questions,
    selections,
    send,
    stop: () =>
      setTurns((all) =>
        all.map((turn, i) =>
          i === all.length - 1 && turn.stoppedAt === undefined
            ? { ...turn, stoppedAt: performance.now() }
            : turn,
        ),
      ),
    regenerate: () =>
      setTurns((all) =>
        all.map((turn, i) =>
          i === all.length - 1
            ? { ...turn, startedAt: performance.now(), stoppedAt: undefined }
            : turn,
        ),
      ),
    clear: () => {
      setTurns([])
      setQuestions(undefined)
      setSelections([])
    },
    ask: () => setQuestions(QUESTIONS),
    quote: (text: string) => setSelections((all) => [...all, text]),
    clearSelections: () => setSelections([]),
  }
}
type Conversation = ReturnType<typeof useConversation>

/** The clock, ticking each frame while `running`. */
function useNow(running: boolean) {
  const [now, setNow] = React.useState(() => performance.now())
  React.useEffect(() => {
    if (!running) return
    let frame = requestAnimationFrame(function tick(time) {
      setNow(time)
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [running])
  return now
}

const STEP_ICONS = { thought: Brain, tool: MagnifyingGlass } as const

/** What the model did: a header that narrates while live, over the timeline. */
function AnswerSteps({ answer, live }: { answer: Answer; live: boolean }) {
  // Folded throughout: while it works the header alone says what is running,
  // one shimmering line that rolls to the next step. A click opens the timeline.
  const [open, setOpen] = React.useState(false)
  const label = live
    ? answer.activity
    : `Thought for ${answer.seconds} ${answer.seconds === 1 ? 'second' : 'seconds'}`
  return (
    <Steps>
      <Steps.Item open={open} onOpenChange={setOpen}>
        <Steps.Trigger>
          <Roll id={label}>{live ? <Shimmer>{label}</Shimmer> : label}</Roll>
          <CaretDown size={14} />
        </Steps.Trigger>
        <Steps.Panel>
          {answer.steps.map((step) => (
            <Steps.Row
              key={step.label}
              label={step.status === 'active' ? step.active : step.label}
              status={step.status}
              icon={STEP_ICONS[step.kind]}
            >
              {step.detail ? <Markdown quiet>{step.detail}</Markdown> : null}
            </Steps.Row>
          ))}
        </Steps.Panel>
      </Steps.Item>
    </Steps>
  )
}

const AnswerMessage = React.memo(function AnswerMessage({
  turn,
  elapsed,
  isLast,
  chat,
}: {
  turn: Turn
  /** Milliseconds since the reply began; a finished one stays at Infinity. */
  elapsed: number
  isLast: boolean
  chat: Conversation
}) {
  const answer = answerAt(turn.script, elapsed)
  const stopped = turn.stoppedAt !== undefined && !answer.done
  const live = !answer.done && !stopped
  const settled = answer.done || stopped
  return (
    <Message role="assistant" isLast={isLast}>
      <AnswerSteps answer={answer} live={live} />
      <Message.Content>
        {answer.text && <Message.Markdown>{answer.text}</Message.Markdown>}
        {answer.view !== undefined && (
          <GenUiView
            spec={answer.view}
            data={NO_DATA}
            streaming={answer.viewStreaming && live}
            inheritTheme
          />
        )}
        {answer.after && <Message.Markdown>{answer.after}</Message.Markdown>}
        <Message.Selection onAdd={chat.quote} />
      </Message.Content>
      {stopped && <Message.Stopped />}
      {answer.done && turn.script.sources && (
        <Message.Sources>
          {turn.script.sources.map((source) => (
            <Message.Source key={source.url} url={source.url} domain={source.domain} />
          ))}
        </Message.Sources>
      )}
      {settled && (
        <Message.Actions>
          <Message.Copy value={`${turn.script.text}\n\n${turn.script.after ?? ''}`.trim()} />
          {isLast && (
            <Message.Action tooltip="Regenerate" onClick={chat.regenerate}>
              <ArrowClockwise size={15} />
            </Message.Action>
          )}
        </Message.Actions>
      )}
    </Message>
  )
})

const COMMANDS: ComposerCommandsMap = {
  '@': {
    kind: 'insert',
    trigger: 'word-boundary',
    items: [
      { value: 'renewals', label: 'Renewals Q4.csv', description: 'Table', icon: 'table' },
      { value: 'forecast', label: 'Forecast', description: 'Dashboard', icon: 'chart' },
      { value: 'notes', label: 'Northwind call notes', description: 'Document', icon: 'file' },
      { value: 'sam', label: 'Sam Rivera', description: 'Head of Sales', icon: 'person' },
      { value: 'kim', label: 'Kim Ito', description: 'Account lead', icon: 'person' },
    ],
  },
}

const PLACEHOLDERS = [
  'Ask anything…',
  'Type @ to mention a file or a person',
  'Type / for commands',
  'Drop a file to attach it',
]

/** What the model may use on the next message: the app's state, not the composer's. */
const TOOLS = [
  { name: 'search', label: 'Search', icon: Globe },
  { name: 'think', label: 'Think', icon: Brain },
] as const
type Tools = Record<(typeof TOOLS)[number]['name'], boolean>

/** Everything that can be added to a message, under one button. */
function ToolsMenu({ tools, onChange }: { tools: Tools; onChange: (tools: Tools) => void }) {
  const attachments = useComposer((composer) => composer.attachments)
  return (
    <Menu>
      <MenuTrigger
        render={<WidgetButton variant="ghost" size="icon" className="td-chat-tool" aria-label="Add" />}
      >
        <Plus size={16} />
      </MenuTrigger>
      <MenuContent side="top" align="start" sideOffset={8}>
        <MenuItem icon={<Paperclip />} onClick={() => attachments.openFileDialog()}>
          Attach files
        </MenuItem>
        <MenuSeparator />
        {TOOLS.map(({ name, label, icon: Icon }) => (
          <MenuCheckboxItem
            key={name}
            icon={<Icon />}
            checked={tools[name]}
            onCheckedChange={(checked) => onChange({ ...tools, [name]: checked })}
          >
            {label}
          </MenuCheckboxItem>
        ))}
      </MenuContent>
    </Menu>
  )
}

/** The tools that are on, each a pill that turns its tool off. */
function ActiveTools({ tools, onChange }: { tools: Tools; onChange: (tools: Tools) => void }) {
  return TOOLS.filter(({ name }) => tools[name]).map(({ name, label, icon: Icon }) => (
    <WidgetButton
      key={name}
      variant="ghost"
      size="sm"
      className="td-chat-tool"
      aria-label={`Turn off ${label}`}
      onClick={() => onChange({ ...tools, [name]: false })}
    >
      <span className="td-chat-tool-icon">
        <Icon size={15} />
        <X size={15} data-off="" />
      </span>
      {label}
      <span className="td-chat-tool-dot" />
    </WidgetButton>
  ))
}

function ChatInput({ chat, generating }: { chat: Conversation; generating: boolean }) {
  const [tools, setTools] = React.useState<Tools>({ search: false, think: false })
  const commands = React.useMemo<ComposerCommandsMap>(
    () => ({
      ...COMMANDS,
      '/': {
        kind: 'execute',
        trigger: 'doc-start',
        items: [
          {
            value: 'ask',
            label: 'Ask me a question',
            description: 'The model asks, you answer here',
            icon: 'ask',
            onSelect: chat.ask,
          },
          {
            value: 'new',
            label: 'New chat',
            description: 'Clear the conversation',
            icon: 'new',
            onSelect: chat.clear,
          },
        ],
      },
    }),
    [chat.ask, chat.clear],
  )
  const asking = chat.questions !== undefined

  return (
    <Composer onSubmit={chat.send} commands={commands} questions={chat.questions} icons={ICONS}>
      <Composer.Panel>
        {(composer) => {
          if (composer.commands.active) {
            return (
              <>
                <Composer.Commands prefix="@" />
                <Composer.Commands prefix="/" />
              </>
            )
          }
          return composer.askUser.active ? <Composer.AskUser /> : null
        }}
      </Composer.Panel>
      <Composer.ContextWindow>
        {chat.selections.length > 0 && (
          <span className="td-chat-context-item">
            <Quotes size={13} />
            {chat.selections.length} {chat.selections.length === 1 ? 'selection' : 'selections'}
            <button
              type="button"
              aria-label="Clear selections"
              className="td-chat-context-clear"
              onClick={chat.clearSelections}
            >
              <X size={11} />
            </button>
          </span>
        )}
      </Composer.ContextWindow>
      <Composer.Container>
        <Composer.Attachments accept="image/*,application/pdf,text/*" maxFiles={5} />
        <Composer.Textarea>
          <Composer.Placeholder
            placeholder={
              asking
                ? 'Or type your own answer…'
                : chat.turns.length > 0
                  ? 'Ask a follow-up…'
                  : PLACEHOLDERS
            }
          />
        </Composer.Textarea>
        {asking ? (
          <Composer.Actions align="end">
            <Composer.AskUserHints />
            <Composer.AskUserDismiss />
            <Composer.AskUserContinue />
          </Composer.Actions>
        ) : (
          <Composer.Actions>
            <div className="td-chat-composer-tools">
              <ToolsMenu tools={tools} onChange={setTools} />
              <ActiveTools tools={tools} onChange={setTools} />
            </div>
            <Composer.Submit isGenerating={generating} onStop={chat.stop} />
          </Composer.Actions>
        )}
      </Composer.Container>
    </Composer>
  )
}

/** One surface's view of the conversation: the thread and its composer. */
function ChatThread({ chat }: { chat: Conversation }) {
  const last = chat.turns[chat.turns.length - 1]
  const [finished, setFinished] = React.useState<number | null>(null)
  const generating =
    last !== undefined &&
    last.stoppedAt === undefined &&
    Number.isFinite(last.startedAt) &&
    finished !== last.startedAt
  const now = useNow(generating)
  if (generating && answerAt(last.script, now - last.startedAt).done) setFinished(last.startedAt)

  return (
    <Thread autoScroll="follow">
      <Thread.Overlay direction="top" />
      <Thread.Viewport>
        {chat.turns.length === 0 ? (
          <Thread.Placeholder>
            <span className="td-chat-placeholder-title">Chat UI</span>
            <span className="td-chat-placeholder-text">
              Send anything: the replies here are scripted, to show the parts.
            </span>
          </Thread.Placeholder>
        ) : (
          chat.turns.map((turn, i) => {
            const isLast = i === chat.turns.length - 1
            const live = isLast && generating
            const elapsed = live
              ? now - turn.startedAt
              : turn.stoppedAt !== undefined
                ? turn.stoppedAt - turn.startedAt
                : Number.POSITIVE_INFINITY
            return (
              <Message.Turn key={turn.id}>
                {turn.answered ? (
                  <AskUser.Summary
                    questions={Object.keys(turn.answered).map((question) => ({ question }))}
                    answers={turn.answered}
                  />
                ) : (
                  <Message role="user">
                    {turn.files.length > 0 && (
                      <Message.Attachments>
                        {turn.files.map((file) => (
                          <Message.Attachment key={file.id} item={file} />
                        ))}
                      </Message.Attachments>
                    )}
                    <Message.Content>
                      <Message.Text icons={ICONS}>{turn.text}</Message.Text>
                    </Message.Content>
                  </Message>
                )}
                <AnswerMessage turn={turn} elapsed={elapsed} isLast={isLast} chat={chat} />
              </Message.Turn>
            )
          })
        )}
      </Thread.Viewport>
      <Thread.Composer>
        <Thread.ScrollButton />
        <ChatInput chat={chat} generating={generating} />
      </Thread.Composer>
      <Thread.Overlay direction="bottom" />
    </Thread>
  )
}

/**
 * The chat components at work: a thread with a finished exchange, and a
 * live composer whose messages get a scripted reply (steps, streamed text, a
 * generative view), so every part can be seen in the theme and in motion.
 */
export function Chat({ mode, width }: { mode: PreviewMode; width: number | null }) {
  const chat = useConversation()
  return (
    <div className="h-full p-6">
      <div className="mx-auto flex h-full flex-col" style={{ maxWidth: width ?? undefined }}>
        <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
          {/* This chat is scripted; the one with a model and every setting is its own site. */}
          <a
            href="https://ui.intentface.com/playground"
            target="_blank"
            rel="noreferrer"
            className="mr-auto flex h-7 items-center gap-1 rounded-md text-xs text-pg-ink-3 no-underline hover:text-pg-ink"
          >
            Try the live chat playground
            <ArrowSquareOut size={12} />
          </a>
          <Button variant="field" onClick={chat.ask}>
            <Question size={13} />
            Have it ask a question
          </Button>
          <Button variant="field" onClick={chat.clear}>
            <Plus size={13} />
            New chat
          </Button>
        </div>
        <div className="pg-frame min-h-0 flex-1">
          <Surfaces mode={mode} className="h-full" surfaceClassName="h-full min-h-0">
            {() => <ChatThread chat={chat} />}
          </Surfaces>
        </div>
      </div>
    </div>
  )
}
