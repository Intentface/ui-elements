import { AskUser as AskUserPrimitive } from '@intentface/ui/ask-user'
import {
  type CommandItemData,
  Composer as ComposerPrimitive,
  type ComposerSubmitOn,
  useComposer,
  useComposerController,
  useComposerStore,
  useComposerSubmit,
} from '@intentface/ui/composer'
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react'
import { ArrowUp, Paperclip, Stop } from '@/components/icons'
import { Button, Kbd } from '@/components/view'
import { cn } from '@/lib/utils'
import { AskUser } from './ask-user'
import { Attachments } from './attachments'
import { type MentionIcons, renderMention } from './mention'
import { Roll } from './roll'

export { useComposer, useComposerController, useComposerStore }
export type {
  AskUserQuestion,
  ChipData,
  CommandItemData,
  ComposerAnswersSubmit,
  ComposerCommandsConfig,
  ComposerCommandsMap,
  ComposerMessageSubmit,
  ComposerSnapshot,
  ComposerStore,
  ComposerSubmitData,
  ComposerSubmitOn,
} from '@intentface/ui/composer'

/**
 * The glyphs for the icon keys commands and mentions carry. A message and a
 * command item name their icon by key (a plain string, so it survives being
 * saved); the host hands the composer what each key draws.
 */
const IconsContext = createContext<MentionIcons | undefined>(undefined)

/**
 * Where the message is written. The headless composer owns the editor (text
 * with mentions in it), the `@` and `/` command lists, attachments and the
 * model's questions; these parts are its look. `icons` maps icon keys to
 * glyphs for commands and mentions.
 */
const ComposerRoot = ({
  className,
  icons,
  ...props
}: ComponentProps<typeof ComposerPrimitive.Root> & { icons?: MentionIcons }) => (
  <IconsContext.Provider value={icons}>
    <ComposerPrimitive.Root className={cn('td-chat-composer', className)} {...props} />
  </IconsContext.Provider>
)

const ComposerContainer = ({
  className,
  ...props
}: ComponentProps<typeof ComposerPrimitive.Container>) => (
  <ComposerPrimitive.Container className={cn('td-chat-composer-box', className)} {...props} />
)

/**
 * The files waiting to be sent, and the drop target while one is dragged
 * over. What is accepted is the host's policy: pass `accept`, `maxFiles`
 * and `maxFileSize`.
 */
const ComposerAttachments = (
  props: Omit<ComponentProps<typeof ComposerPrimitive.Attachments>, 'children'>,
) => {
  const attachments = useComposer((composer) => composer.attachments)
  const shown = attachments.isDragging || attachments.items.length > 0
  return (
    <ComposerPrimitive.Attachments {...props}>
      {shown && (
        <div className="td-chat-composer-files" role="list" aria-label="Attachments">
          {attachments.items.map((item) => (
            <Attachments.Item key={item.id} item={item}>
              <Attachments.Remove
                filename={item.filename}
                onRemove={() => attachments.remove(item.id)}
              />
            </Attachments.Item>
          ))}
          <Attachments.Dropzone visible={attachments.isDragging} />
        </div>
      )}
      <Attachments.Error code={attachments.error} />
    </ComposerPrimitive.Attachments>
  )
}

const ComposerAttachmentTrigger = ({
  className,
  children,
  ...props
}: ComponentProps<typeof Button>) => {
  const attachments = useComposer((composer) => composer.attachments)
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Attach files"
      className={cn('td-chat-tool', className)}
      onClick={() => attachments.openFileDialog()}
      {...props}
    >
      {children ?? <Paperclip size={16} aria-hidden="true" />}
    </Button>
  )
}

const ComposerTextarea = ({
  className,
  disabled = false,
  ...props
}: {
  className?: string
  disabled?: boolean
  autoFocus?: boolean
  /** Which Enter chord sends; the other breaks the line. */
  submitOn?: ComposerSubmitOn
  children?: ReactNode
}) => {
  const icons = useContext(IconsContext)
  return (
    <ComposerPrimitive.Textarea
      // The placeholder is not a name: it is hidden from assistive technology
      // and gone at the first letter. A host may pass its own.
      aria-label="Message"
      disabled={disabled}
      renderChip={(chip) => renderMention(chip.label, chip.icon, icons)}
      className={cn('td-chat-editor', className)}
      data-disabled={disabled ? '' : undefined}
      {...props}
    />
  )
}

/** What the empty field says. Several lines take turns, rolling in. */
const ComposerPlaceholder = ({
  placeholder,
  interval = 3000,
}: {
  placeholder: string | readonly string[]
  interval?: number
}) => {
  const lines = typeof placeholder === 'string' ? [placeholder] : placeholder
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (lines.length < 2) return
    // Words that keep changing on their own are motion: with reduced motion
    // the first line stays.
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setTurn((n) => n + 1), interval)
    return () => window.clearInterval(timer)
  }, [lines.length, interval])
  if (lines.length === 0) return null
  const line = lines[turn % lines.length]
  return (
    <ComposerPrimitive.Placeholder>
      <Roll id={line} className="td-chat-placeholder-line">
        {line}
      </Roll>
    </ComposerPrimitive.Placeholder>
  )
}

/** What the next message will carry besides its text: shown when it has any. */
const ComposerContextWindow = ({
  className,
  ...props
}: ComponentProps<typeof ComposerPrimitive.ContextWindow>) => (
  <ComposerPrimitive.ContextWindow className={cn('td-chat-context', className)} {...props} />
)

const ComposerActions = ({
  className,
  align,
  ...props
}: ComponentProps<typeof ComposerPrimitive.Actions> & { align?: 'between' | 'end' }) => (
  <ComposerPrimitive.Actions
    className={cn('td-chat-composer-actions', className)}
    data-align={align}
    {...props}
  />
)

/** Send; while the model is answering, stop (also on Escape). */
const ComposerSubmit = ({
  isGenerating = false,
  onStop,
  disabled,
  onClick,
  className,
  children,
  ...props
}: ComponentProps<typeof Button> & { isGenerating?: boolean; onStop?: () => void }) => {
  const submit = useComposerSubmit({ isGenerating, onStop, disabled, onClick })
  return (
    <Button
      size="icon"
      aria-label={isGenerating ? 'Stop generating' : 'Send message'}
      data-generating={isGenerating ? '' : undefined}
      className={cn('td-chat-send', className)}
      disabled={submit.disabled}
      onClick={submit.onClick}
      {...props}
    >
      <span key={isGenerating ? 'stop' : 'send'}>
        {isGenerating ? (
          <Stop size={14} weight="fill" aria-hidden="true" />
        ) : (
          (children ?? <ArrowUp size={16} weight="bold" aria-hidden="true" />)
        )}
      </span>
    </Button>
  )
}

/**
 * The card above the field: a command list, or a question from the model.
 * Open while it has content. Drawn in the composer's own box by default
 * (`anchor={false}`), not portaled to the body, so it wears the theme of the
 * scope the composer is in; pass `anchor` for the collision-aware overlay
 * when the theme's tokens are set on the document root.
 */
const ComposerPanel = ({
  className,
  anchor = false,
  ...props
}: Omit<ComponentProps<typeof ComposerPrimitive.Panel>, 'render'>) => (
  <ComposerPrimitive.Panel anchor={anchor} className={cn('td-chat-panel', className)} {...props} />
)

const ComposerCommand = ({
  className,
  ...props
}: ComponentProps<typeof ComposerPrimitive.Command>) => (
  <ComposerPrimitive.Command className={cn('td-chat-commands', className)} {...props} />
)

const ComposerCommandList = <Item extends CommandItemData = CommandItemData>({
  children,
}: {
  children: (item: Item) => ReactNode
}): ReactNode => (
  <ComposerPrimitive.CommandList className="td-chat-command-list">
    {children}
  </ComposerPrimitive.CommandList>
)

const ComposerCommandItem = ({
  className,
  ...props
}: ComponentProps<typeof ComposerPrimitive.CommandItem>) => (
  <ComposerPrimitive.CommandItem className={cn('td-chat-command-item', className)} {...props} />
)

const ComposerCommandGroupLabel = ({
  className,
  ...props
}: ComponentProps<typeof ComposerPrimitive.CommandGroupLabel>) => (
  <ComposerPrimitive.CommandGroupLabel
    className={cn('td-chat-command-group', className)}
    {...props}
  />
)

/**
 * The whole command list for one prefix: loading, nothing found, and each
 * item as icon, label and description. Use the parts when a prefix needs
 * its own row.
 */
const ComposerCommands = ({ prefix }: { prefix: string }) => {
  const icons = useContext(IconsContext)
  return (
    <ComposerCommand prefix={prefix}>
      <ComposerPrimitive.CommandLoading className="td-chat-command-loading">
        Loading…
      </ComposerPrimitive.CommandLoading>
      <ComposerPrimitive.CommandEmpty className="td-chat-command-empty">
        No results found
      </ComposerPrimitive.CommandEmpty>
      <ComposerCommandList>
        {(item) => (
          <ComposerCommandItem value={item.value}>
            {item.icon && icons?.[item.icon] ? (
              <ComposerPrimitive.CommandItemIcon className="td-chat-command-icon">
                {icons[item.icon]}
              </ComposerPrimitive.CommandItemIcon>
            ) : null}
            <ComposerPrimitive.CommandItemLabel className="td-chat-command-label">
              {item.label}
            </ComposerPrimitive.CommandItemLabel>
            {item.description && (
              <ComposerPrimitive.CommandItemDescription className="td-chat-command-desc">
                {item.description}
              </ComposerPrimitive.CommandItemDescription>
            )}
          </ComposerCommandItem>
        )}
      </ComposerCommandList>
    </ComposerCommand>
  )
}

/**
 * The question the composer is asking (`questions` on the root), one step at
 * a time. Put it in a `Composer.Panel` while `composer.askUser.active`.
 */
const ComposerAskUser = () => {
  const askUser = useComposer((composer) => composer.askUser)
  const question = askUser.questions?.[askUser.step] ?? null
  // The last question stays drawn while the panel leaves.
  const lastQuestion = useRef(question)
  if (question) lastQuestion.current = question
  const shown = question ?? lastQuestion.current
  if (!shown) return null

  const selected = askUser.answers.get(askUser.step)?.selected
  const total = askUser.questions?.length ?? 0
  return (
    <AskUser>
      <AskUser.Header>
        <AskUser.Label>{shown.question}</AskUser.Label>
        {!askUser.isSingle && total > 1 && (
          <AskUser.Navigation>
            <AskUser.Previous onClick={askUser.goBack} disabled={askUser.step === 0} />
            <AskUser.StepLabel>{({ current, total: of }) => `${current} of ${of}`}</AskUser.StepLabel>
            <AskUser.Next onClick={askUser.goNext} disabled={askUser.step === total - 1} />
          </AskUser.Navigation>
        )}
      </AskUser.Header>
      {shown.options && (
        <AskUser.Options
          ref={askUser.optionsRef}
          multiSelect={!!shown.multiSelect}
          groupName={`q-${askUser.step}`}
        >
          {shown.options.map((option) => (
            <AskUser.Option
              key={option.label}
              value={option.label}
              selected={selected?.has(option.label) ?? false}
              onSelect={() => askUser.toggleOption(option.label)}
            >
              <AskUser.OptionInput />
              <AskUser.OptionContent>
                <AskUser.OptionLabel>{option.label}</AskUser.OptionLabel>
                {option.description && (
                  <AskUser.OptionDescription>{option.description}</AskUser.OptionDescription>
                )}
              </AskUser.OptionContent>
            </AskUser.Option>
          ))}
        </AskUser.Options>
      )}
    </AskUser>
  )
}

/** The keys that answer a question, beside its buttons. */
const ComposerAskUserHints = () => {
  const askUser = useComposer((composer) => composer.askUser)
  const several = !askUser.isSingle && (askUser.questions?.length ?? 0) > 1
  return (
    <AskUser.Hints>
      <span>
        <Kbd>↑</Kbd>
        <Kbd>↓</Kbd> navigate
      </span>
      <span>
        <Kbd>↵</Kbd> select
      </span>
      {several && (
        <span>
          <Kbd>←</Kbd>
          <Kbd>→</Kbd> between questions
        </span>
      )}
      <span>
        <Kbd>esc</Kbd> skip
      </span>
    </AskUser.Hints>
  )
}

const ComposerAskUserDismiss = ({ children = 'Skip', ...props }: ComponentProps<typeof Button>) => {
  const askUser = useComposer((composer) => composer.askUser)
  return (
    <Button variant="ghost" size="sm" onClick={askUser.dismissStep} {...props}>
      {children}
    </Button>
  )
}

const ComposerAskUserContinue = (
  props: Omit<ComponentProps<typeof AskUserPrimitive.Continue>, 'render'>,
) => {
  const askUser = useComposer((composer) => composer.askUser)
  return (
    <AskUserPrimitive.Continue render={<Button size="sm" />} {...props}>
      {askUser.isLastStep ? 'Submit' : 'Continue'}
    </AskUserPrimitive.Continue>
  )
}

export const Composer = Object.assign(ComposerRoot, {
  createStore: ComposerPrimitive.createStore,
  Container: ComposerContainer,
  Attachments: ComposerAttachments,
  AttachmentTrigger: ComposerAttachmentTrigger,
  ContextWindow: ComposerContextWindow,
  Textarea: ComposerTextarea,
  Placeholder: ComposerPlaceholder,
  Actions: ComposerActions,
  Submit: ComposerSubmit,
  Panel: ComposerPanel,
  Commands: ComposerCommands,
  Command: ComposerCommand,
  CommandList: ComposerCommandList,
  CommandItem: ComposerCommandItem,
  CommandItemLabel: ComposerPrimitive.CommandItemLabel,
  CommandGroup: ComposerPrimitive.CommandGroup,
  CommandGroupLabel: ComposerCommandGroupLabel,
  AskUser: ComposerAskUser,
  AskUserHints: ComposerAskUserHints,
  AskUserDismiss: ComposerAskUserDismiss,
  AskUserContinue: ComposerAskUserContinue,
})
