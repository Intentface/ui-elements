import {
  type AskUserOptionsHandle,
  AskUser as AskUserPrimitive,
  useAskUserOption,
  useAskUserOptions,
} from '@intentface/ui/ask-user'
import type { AskUserQuestion } from '@intentface/ui/composer'
import { type ComponentProps, type ComponentType, createElement, type ReactNode, type RefObject } from 'react'
import { CaretLeft, CaretRight, Check, Question } from '@/components/icons'
import { cn } from '@/lib/utils'
import { Steps } from './steps'

export type { AskUserOptionsHandle, AskUserQuestion }

/**
 * A question from the model, with options to pick. Stateless: the composer
 * (or any host) holds the answers and the step. The headless primitive owns
 * the radio/checkbox roles and the arrow-key focus.
 */
function styled<P extends object>(Part: (props: P) => ReactNode, name: string) {
  const Styled = (props: P) => {
    const given = (props as { className?: unknown }).className
    return createElement(Part as ComponentType<object>, {
      ...props,
      className: cn(name, typeof given === 'string' ? given : undefined),
    } as object)
  }
  return Styled
}

const AskUserPrevious = (props: ComponentProps<typeof AskUserPrimitive.Previous>) => (
  <AskUserPrimitive.Previous {...props}>
    <CaretLeft size={14} aria-hidden="true" />
  </AskUserPrimitive.Previous>
)

const AskUserNext = (props: ComponentProps<typeof AskUserPrimitive.Next>) => (
  <AskUserPrimitive.Next {...props}>
    <CaretRight size={14} aria-hidden="true" />
  </AskUserPrimitive.Next>
)

const AskUserOptions = ({
  multiSelect = false,
  className,
  ...props
}: ComponentProps<typeof AskUserPrimitive.Options> & {
  ref?: RefObject<AskUserOptionsHandle | null>
}) => (
  <AskUserPrimitive.Options
    multiSelect={multiSelect}
    className={cn('td-chat-ask-options', className)}
    {...props}
  />
)

/**
 * The mark before an option: a tick where several may be picked, the
 * option's number where one is. Decoration only; the option itself carries
 * the role and the checked state.
 */
const AskUserOptionInput = () => {
  const { multiSelect, items } = useAskUserOptions()
  const option = useAskUserOption()
  return (
    <span
      aria-hidden="true"
      className="td-chat-ask-mark"
      data-selected={option.selected ? '' : undefined}
    >
      {multiSelect
        ? option.selected && <Check size={11} weight="bold" />
        : items.current.indexOf(option.value) + 1}
    </span>
  )
}

/** What was asked and answered, folded into one line of a finished turn. */
const AskUserSummary = ({
  questions,
  answers,
}: {
  questions: readonly Pick<AskUserQuestion, 'question'>[]
  answers: Readonly<Record<string, string>>
}) => (
  <Steps>
    <Steps.Row
      icon={Question}
      label={`Answered ${questions.length} ${questions.length === 1 ? 'question' : 'questions'}`}
    >
      {questions.map((q) => (
        <div key={q.question} className="td-chat-answered">
          <Question size={15} aria-hidden="true" />
          <div>
            <b>{q.question}</b>
            <span>{answers[q.question] ?? '—'}</span>
          </div>
        </div>
      ))}
    </Steps.Row>
  </Steps>
)

export const AskUser = Object.assign(styled(AskUserPrimitive.Root, 'td-chat-ask'), {
  Header: styled(AskUserPrimitive.Header, 'td-chat-ask-header'),
  Label: styled(AskUserPrimitive.Label, 'td-chat-ask-label'),
  Navigation: styled(AskUserPrimitive.Navigation, 'td-chat-ask-nav'),
  Previous: AskUserPrevious,
  Next: AskUserNext,
  StepLabel: styled(AskUserPrimitive.StepLabel, 'td-chat-ask-step'),
  Options: AskUserOptions,
  Option: styled(AskUserPrimitive.Option, 'td-chat-ask-option'),
  OptionInput: AskUserOptionInput,
  OptionContent: styled(AskUserPrimitive.OptionContent, 'td-chat-ask-option-content'),
  OptionLabel: AskUserPrimitive.OptionLabel,
  OptionDescription: styled(AskUserPrimitive.OptionDescription, 'td-chat-ask-option-desc'),
  Hints: styled(AskUserPrimitive.Hints, 'td-chat-ask-hints'),
  Summary: AskUserSummary,
})
