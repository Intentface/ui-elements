import type { StepStatus } from '@/components/chat'
import { parsePartialJson } from '../lib/partial-json'

/**
 * The playground has no model behind it. A reply is a script: the steps the
 * model would take, the text it would write and a view it would compose,
 * each with a pace. `answerAt` says what of it has arrived after so many
 * milliseconds, so the conversation is a pure function of the clock and a
 * stopped reply is the same function at the time it was stopped.
 */
export interface ScriptStep {
  kind: 'thought' | 'tool'
  /** In the timeline once done ("Searched the CRM"). */
  label: string
  /** In the header while it runs ("Searching the CRM"). */
  active: string
  /** What the row opens to. */
  detail?: string
  ms: number
}

export interface Script {
  steps: readonly ScriptStep[]
  text: string
  /** A generative view, written after the text as a tool call's input. */
  view?: unknown
  /** A closing line under the view. */
  after?: string
  sources?: readonly { url: string; domain: string }[]
}

export interface AnswerStep extends ScriptStep {
  status: StepStatus
}

export interface Answer {
  steps: AnswerStep[]
  /** What the header says while the reply is live. */
  activity: string
  text: string
  view: unknown
  viewStreaming: boolean
  after: string
  done: boolean
  /** How long the steps took, in whole seconds. */
  seconds: number
}

const TEXT_CHARS_PER_SECOND = 320
const VIEW_CHARS_PER_SECOND = 1100

/** As much of the text as has arrived, cut at a word so none is half-written. */
function written(text: string, chars: number): string {
  if (chars >= text.length) return text
  const cut = text.lastIndexOf(' ', Math.max(0, chars))
  return cut <= 0 ? '' : text.slice(0, cut)
}

export function scriptDuration(script: Script): number {
  const steps = script.steps.reduce((sum, step) => sum + step.ms, 0)
  const view = script.view ? JSON.stringify(script.view).length : 0
  return (
    steps +
    (script.text.length / TEXT_CHARS_PER_SECOND) * 1000 +
    (view / VIEW_CHARS_PER_SECOND) * 1000 +
    ((script.after?.length ?? 0) / TEXT_CHARS_PER_SECOND) * 1000
  )
}

export function answerAt(script: Script, elapsed: number): Answer {
  let clock = 0
  let activity = 'Thinking…'
  const steps: AnswerStep[] = []
  for (const step of script.steps) {
    if (elapsed < clock) break
    const running = elapsed < clock + step.ms
    steps.push({ ...step, status: running ? 'active' : 'complete' })
    if (running) activity = step.active
    clock += step.ms
  }
  const stepsMs = clock
  const sinceSteps = elapsed - stepsMs

  const textChars = Math.floor((sinceSteps / 1000) * TEXT_CHARS_PER_SECOND)
  const text = sinceSteps <= 0 ? '' : written(script.text, textChars)
  const textMs = (script.text.length / TEXT_CHARS_PER_SECOND) * 1000
  if (sinceSteps > 0 && sinceSteps < textMs) activity = 'Writing…'

  const viewJson = script.view ? JSON.stringify(script.view) : ''
  const sinceText = sinceSteps - textMs
  const viewMs = (viewJson.length / VIEW_CHARS_PER_SECOND) * 1000
  const viewStreaming = viewJson !== '' && sinceText > 0 && sinceText < viewMs
  const view =
    viewJson === '' || sinceText <= 0
      ? undefined
      : viewStreaming
        ? parsePartialJson(viewJson.slice(0, Math.floor((sinceText / 1000) * VIEW_CHARS_PER_SECOND)))
        : script.view
  if (viewStreaming) activity = 'Composing a view…'

  const sinceView = sinceText - viewMs
  const afterText = script.after ?? ''
  const after =
    sinceView <= 0
      ? ''
      : written(afterText, Math.floor((sinceView / 1000) * TEXT_CHARS_PER_SECOND))

  return {
    steps,
    activity,
    text,
    view,
    viewStreaming,
    after,
    done: elapsed >= scriptDuration(script),
    seconds: Math.max(1, Math.round(Math.min(elapsed, stepsMs) / 1000)),
  }
}
