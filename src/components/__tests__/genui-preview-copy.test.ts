// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { notifyError } from '@/lib/notify'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SocialPlatform } from '@shared/lib/genui/catalog'
import {
  ChatMessage,
  EmailPreview,
  SocialPost,
} from '@/components/genui/previews'

vi.mock('@/lib/notify', () => ({ notifyError: vi.fn() }))
;(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

const originalClipboard = Object.getOwnPropertyDescriptor(
  navigator,
  'clipboard',
)
const writeText = vi.fn()
let container: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.clearAllMocks()
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  if (originalClipboard) {
    Object.defineProperty(navigator, 'clipboard', originalClipboard)
  } else {
    Reflect.deleteProperty(navigator, 'clipboard')
  }
})

async function render(preview: React.ReactElement) {
  await act(async () => root.render(preview))
}

async function copy() {
  const button = container.querySelector<HTMLButtonElement>('button.td-action')
  if (!button) throw new Error('Copy button missing')
  await act(async () => button.click())
  return button
}

const BODY = 'Select and copy this draft.'
const previews = [
  [
    'email',
    React.createElement(EmailPreview, { subject: 'Reply', body: BODY }),
  ],
  ['chat', React.createElement(ChatMessage, { author: 'Sam', text: BODY })],
  [
    'social post',
    React.createElement(SocialPost, {
      platform: SocialPlatform.LinkedIn,
      author: 'Sam',
      text: BODY,
    }),
  ],
] as const

describe('genUI draft copying', () => {
  it.each(
    previews,
  )('explains how to copy a %s when clipboard access fails', async (_name, preview) => {
    writeText.mockRejectedValueOnce(new Error('Clipboard blocked'))
    await render(preview)
    const button = await copy()
    expect(writeText).toHaveBeenCalledWith(BODY)
    expect(notifyError).toHaveBeenCalledWith(
      'Could not copy. Select the draft text and copy it manually.',
    )
    expect(button.getAttribute('aria-label')).toBe('Copy')
    expect(button.hasAttribute('data-copied')).toBe(false)
    expect(container.textContent).toContain(BODY)
  })

  it('keeps the success feedback when copying succeeds', async () => {
    writeText.mockResolvedValueOnce(undefined)
    await render(
      React.createElement(EmailPreview, { subject: 'Reply', body: BODY }),
    )
    const button = await copy()
    expect(writeText).toHaveBeenCalledWith(BODY)
    expect(button.getAttribute('aria-label')).toBe('Copied')
    // The name changing is silent to a screen reader; the status says it.
    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      'Copied',
    )
    expect(button.hasAttribute('data-copied')).toBe(true)
    expect(notifyError).not.toHaveBeenCalled()
  })
})
