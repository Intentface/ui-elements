// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Field } from '@/components/view/field'

;(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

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

function field(
  props: Omit<React.ComponentProps<typeof Field>, 'children'>,
  input: React.InputHTMLAttributes<HTMLInputElement> = {},
) {
  act(() => {
    root.render(
      React.createElement(Field, {
        ...props,
        children: React.createElement('input', input),
      }),
    )
  })
  const control = container.querySelector('input')
  const note = container.querySelector('.td-field-note')
  return {
    describedBy: control?.getAttribute('aria-describedby') ?? null,
    invalid: control?.getAttribute('aria-invalid') ?? null,
    noteId: note?.id ?? null,
    noteText: note?.textContent ?? null,
  }
}

describe('Field', () => {
  it('names its note as the description of its control', () => {
    const { describedBy, noteId } = field({ description: 'Shown on invoices.' })
    expect(noteId).toBeTruthy()
    expect(describedBy).toBe(noteId)
  })

  it('adds its note to what the control already says describes it', () => {
    const { describedBy, noteId, invalid, noteText } = field(
      { error: 'Pick someone on the sales team.' },
      { 'aria-describedby': 'owner-hint' },
    )
    expect(noteText).toBe('Pick someone on the sales team.')
    // The error is read with the control, and the control is marked invalid.
    expect(describedBy).toBe(`owner-hint ${noteId}`)
    expect(invalid).toBe('true')
  })

  it("leaves the control's own description alone when it has no note", () => {
    expect(
      field({ label: 'Owner' }, { 'aria-describedby': 'owner-hint' })
        .describedBy,
    ).toBe('owner-hint')
    expect(field({ label: 'Owner' }).describedBy).toBeNull()
  })
})
