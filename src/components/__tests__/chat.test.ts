// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  AskUser,
  Markdown,
  Message,
  Steps,
  splitReasoningByHeaders,
} from '@/components/chat'
import { encodeChipMarkdown } from '@intentface/ui/chip-markdown'
import { getViewComponentCSS } from '@shared/lib/view-theme'

;(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

const h = React.createElement
let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const render = (node: React.ReactNode) => act(() => root.render(node))

describe('Message', () => {
  it('draws a turn by role, with a mention in the text as a mention', () => {
    render(
      h(
        Message,
        { role: 'user' },
        h(
          Message.Content,
          null,
          h(Message.Text, null, `Compare with ${encodeChipMarkdown({ prefix: '@', value: 'renewals', label: 'Renewals' })}`),
        ),
      ),
    )
    const message = container.querySelector('.td-chat-msg')
    expect(message?.getAttribute('data-role')).toBe('user')
    expect(container.querySelector('.td-chat-text')?.textContent).toContain('Compare with')
    expect(container.querySelector('.td-chat-mention')?.textContent).toBe('Renewals')
  })

  it('reads an answer from Markdown, a bare address as a citation', () => {
    render(h(Markdown, null, '**Done.** See https://www.example.com/a and [the docs](https://example.com/docs).'))
    expect(container.querySelector('strong')?.textContent).toBe('Done.')
    const links = [...container.querySelectorAll('a')]
    expect(links[0].className).toBe('td-chat-cite')
    // Both say, to a screen reader, that they leave the page.
    expect(links[0].textContent).toBe('example.com (opens in a new tab)')
    expect(links[1].className).toBe('')
    expect(links[1].textContent).toBe('the docs (opens in a new tab)')
  })
})

describe('Steps', () => {
  it('draws a row with no detail as a line, and one with detail as a disclosure', () => {
    render(
      h(
        Steps,
        null,
        h(Steps.Row, { label: 'Searched the CRM' }),
        h(Steps.Row, { label: 'Read account health', status: 'active' }, 'Two accounts under 60.'),
      ),
    )
    expect(container.querySelectorAll('.td-chat-step-row')).toHaveLength(1)
    const trigger = container.querySelector('.td-chat-steps-trigger')
    // A step that is not finished says so in words, not only by its icon.
    expect(trigger?.textContent).toBe('Read account health, in progress')
    expect(trigger?.closest('[data-status]')?.getAttribute('data-status')).toBe('active')
  })

  it('sums up answered questions', () => {
    render(
      h(AskUser.Summary, {
        questions: [{ question: 'Which tone?' }],
        answers: { 'Which tone?': 'Direct' },
      }),
    )
    expect(container.textContent).toContain('Answered 1 question')
  })
})

describe('splitReasoningByHeaders', () => {
  it('splits a thought at its bold one-line headers', () => {
    expect(
      splitReasoningByHeaders(['Start.\n\n**Checking the data**\nRows look right.']),
    ).toEqual([
      { header: null, body: 'Start.' },
      { header: 'Checking the data', body: 'Rows look right.' },
    ])
  })
})

describe('the chat stylesheet', () => {
  it('draws every colour from a token', () => {
    const css = getViewComponentCSS()
    const chat = css.slice(css.indexOf('/* ── Chat UI'), css.indexOf('/* ── Accordion'))
    expect(chat.length).toBeGreaterThan(1000)
    // A hex colour may only be a token's fallback: var(--td-x, #hex).
    const bare = chat.match(/(?<!var\(--td-[a-z-]+, )#[0-9a-f]{3,8}\b/gi) ?? []
    expect(bare).toEqual([])
  })
})
