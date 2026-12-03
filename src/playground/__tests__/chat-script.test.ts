import { describe, expect, it } from 'vitest'
import { answerAt, type Script, scriptDuration } from '../preview/chat-script'

const script: Script = {
  steps: [
    { kind: 'thought', label: 'Read the question', active: 'Reading the question', ms: 1000 },
    { kind: 'tool', label: 'Searched the CRM', active: 'Searching the CRM', ms: 1000 },
  ],
  text: 'Two accounts need a call this week.',
  view: { root: 'a', elements: { a: { type: 'Text', props: { text: 'Hello' } } } },
  after: 'Shall I draft the emails?',
}

describe('a scripted reply', () => {
  it('starts with its first step running and nothing written', () => {
    const answer = answerAt(script, 10)
    expect(answer.steps.map((s) => s.status)).toEqual(['active'])
    expect(answer.activity).toBe('Reading the question')
    expect(answer.text).toBe('')
    expect(answer.done).toBe(false)
  })

  it('writes whole words only, after the steps', () => {
    const answer = answerAt(script, 2050)
    expect(answer.steps.map((s) => s.status)).toEqual(['complete', 'complete'])
    expect(script.text.startsWith(answer.text)).toBe(true)
    expect(answer.text.endsWith(' ')).toBe(false)
    expect(answer.view).toBeUndefined()
  })

  it('ends whole: all the text, the view as written, the closing line', () => {
    const answer = answerAt(script, scriptDuration(script) + 1)
    expect(answer.done).toBe(true)
    expect(answer.text).toBe(script.text)
    expect(answer.view).toBe(script.view)
    expect(answer.viewStreaming).toBe(false)
    expect(answer.after).toBe(script.after)
    expect(answer.seconds).toBe(2)
  })
})
