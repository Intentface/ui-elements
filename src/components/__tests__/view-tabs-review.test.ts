// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Tabs, TabsList, TabsTrigger } from '@/components/view/tabs'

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

async function render(
  props: Omit<React.ComponentProps<typeof Tabs>, 'children'> = {},
  values = ['a', 'b'],
) {
  await act(async () => {
    root.render(
      React.createElement(
        Tabs,
        { ...props, children: null },
        React.createElement(
          TabsList,
          { children: null },
          values.map((value) =>
            React.createElement(TabsTrigger, {
              key: value,
              value,
              children: value,
            }),
          ),
        ),
      ),
    )
  })
}

const tabs = () => [
  ...container.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
]
const tabStops = () => tabs().filter((tab) => tab.tabIndex === 0)

describe('view tab keyboard entry', () => {
  it('has one tab stop when no initial value is selected', async () => {
    await render()
    expect(tabStops()).toEqual([tabs()[0]])
    expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
    ])
  })

  it('keeps the matched selected tab as the only tab stop', async () => {
    await render({ defaultValue: 'b' })
    expect(tabStops()).toEqual([tabs()[1]])
    expect(tabs()[1].getAttribute('aria-selected')).toBe('true')
  })

  it('restores keyboard entry when a controlled selection no longer matches', async () => {
    await render({ value: 'b' })
    await render({ value: 'missing' })
    expect(tabStops()).toEqual([tabs()[0]])
    expect(
      tabs().every((tab) => tab.getAttribute('aria-selected') === 'false'),
    ).toBe(true)
  })

  it('tracks arriving selected tabs and removed fallback tabs', async () => {
    await render({ value: 'c' })
    expect(tabStops()).toEqual([tabs()[0]])
    await render({ value: 'c' }, ['a', 'b', 'c'])
    expect(tabStops()).toEqual([tabs()[2]])
    await render({ value: 'missing' }, ['b', 'c'])
    expect(tabStops()).toEqual([tabs()[0]])
    expect(tabStops()[0].textContent).toBe('b')
  })

  it('can select and navigate from the fallback tab with the keyboard', async () => {
    const changed = vi.fn()
    await render({ onValueChange: changed })
    tabs()[0].focus()
    await act(async () => {
      tabs()[0].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
      )
    })
    expect(document.activeElement).toBe(tabs()[1])
    expect(changed).toHaveBeenLastCalledWith('b')
    expect(tabStops()).toEqual([tabs()[1]])
    await act(async () => {
      tabs()[1].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
      )
    })
    expect(document.activeElement).toBe(tabs()[0])
    expect(changed).toHaveBeenLastCalledWith('a')
    expect(tabStops()).toEqual([tabs()[0]])
  })
})
