// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markdown, tree } from '@intentface/ui/generative'
import { genUiCatalog } from '@shared/lib/genui/catalog'
import { GenUiView } from '@/components/genui/genui-view'
import { Rating } from '@/components/view'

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
  vi.unstubAllGlobals()
})

const one = (type: string, props: Record<string, unknown>) => ({
  root: 'x',
  elements: { x: { type, props } },
})

async function render(spec: unknown) {
  await act(async () => {
    root.render(React.createElement(GenUiView, { spec, data: {} }))
  })
}

const card = (props: Record<string, unknown>) => ({
  root: 'c',
  elements: {
    c: { type: 'Card', props: { title: 'Menu', ...props }, children: ['t'] },
    t: { type: 'Text', props: { text: 'A line' } },
  },
})

describe('Card maxHeight', () => {
  it('draws as before without it', async () => {
    await render(card({}))
    expect(container.querySelector('.td-panel-fold')).toBeNull()
    expect(container.querySelector('.td-panel > .td-card-content')).not.toBeNull()
  })

  it('holds the content to the height it names', async () => {
    await render(card({ maxHeight: 'sm' }))
    const fold = container.querySelector<HTMLElement>('.td-panel-fold')
    expect(fold?.style.getPropertyValue('--td-panel-max')).toBe('12rem')
    // Content that fits gets no button.
    expect(container.querySelector('.td-panel-more')).toBeNull()
  })

  it('offers the rest when the content overflows, and folds it again', async () => {
    // jsdom lays nothing out: an observer that reports at once, and a
    // content taller than its box, stand in for a long menu.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    const scroll = vi
      .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
      .mockReturnValue(800)
    const client = vi
      .spyOn(HTMLElement.prototype, 'clientHeight', 'get')
      .mockReturnValue(192)
    try {
      await render(card({ maxHeight: 'sm' }))
      const fold = container.querySelector<HTMLElement>('.td-panel-fold')!
      const more = container.querySelector<HTMLButtonElement>('.td-panel-more')!
      expect(fold.dataset.folded).toBe('true')
      expect(more.getAttribute('aria-expanded')).toBe('false')
      expect(more.getAttribute('aria-controls')).toBe(fold.id)
      await act(async () => more.click())
      expect(fold.dataset.folded).toBeUndefined()
      expect(fold.dataset.open).toBe('true')
      expect(more.textContent).toContain('Show less')
      await act(async () => more.click())
      expect(fold.dataset.folded).toBe('true')
    } finally {
      scroll.mockRestore()
      client.mockRestore()
    }
  })

  it('refuses a height outside the closed set', async () => {
    const result = await tree.validate(card({ maxHeight: '40rem' }), genUiCatalog)
    expect(result.issues?.map((i) => i.path.join('.'))).toEqual([
      'elements.c.props.maxHeight',
    ])
  })
})

describe('Markdown', () => {
  it('draws lists, emphasis and headings', async () => {
    await render(
      one('Markdown', { text: '### Today\n\n- **Shahi paneer** 13,80 €\n- Goa fish' }),
    )
    expect(container.querySelector('.td-view-prose h3')?.textContent).toBe('Today')
    expect(container.querySelectorAll('.td-view-prose li')).toHaveLength(2)
    expect(container.querySelector('.td-view-prose strong')?.textContent).toBe(
      'Shahi paneer',
    )
  })

  it('keeps a single line break, outside code', async () => {
    await render(
      one('Markdown', { text: 'Shahi paneer\nCottage cheese in curry\n\n```\na\nb\n```' }),
    )
    expect(container.querySelectorAll('.td-view-prose p br')).toHaveLength(1)
    expect(container.querySelector('.td-view-prose pre')?.textContent).toBe('a\nb\n')
  })

  it('links only to web addresses and draws no pictures', async () => {
    await render(
      one('Markdown', {
        text: '[site](https://example.com) [local](/admin) [mail](mailto:a@b.c) ![x](https://tracker.example/p.png) <b>raw</b>',
      }),
    )
    const links = [...container.querySelectorAll('.td-view-prose a')]
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['https://example.com'])
    expect(links[0].getAttribute('rel')).toContain('noopener')
    expect(container.textContent).toContain('local')
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('.td-view-prose b')).toBeNull()
  })

  it('reads as its own Markdown', async () => {
    const valid = await tree.validate(
      one('Markdown', { text: '- one\n- two\n' }),
      genUiCatalog,
    )
    expect(markdown.tree(valid.value!, genUiCatalog)).toBe('- one\n- two')
  })
})

describe('Rating', () => {
  it('fills the stars to the score and says it', async () => {
    await render(one('Rating', { value: 4.4, label: 'Reviews', count: 128 }))
    const stars = container.querySelector('[role="img"]')!
    expect(stars.getAttribute('aria-label')).toBe('Reviews: 4.4 out of 5')
    const fills = [...container.querySelectorAll<HTMLElement>('.td-rating-star')].map(
      (star) => star.style.getPropertyValue('--td-star-fill'),
    )
    expect(fills).toEqual(['100%', '100%', '100%', '100%', '40%'])
    expect(container.querySelector('.td-rating-value')?.textContent).toBe('4.4')
    expect(container.querySelector('.td-rating-count')?.textContent).toBe('(128)')
  })

  it('takes another number of stars', async () => {
    await render(one('Rating', { value: 7.5, max: 10 }))
    expect(container.querySelectorAll('.td-rating-star')).toHaveLength(10)
  })

  it('refuses a score above its max', async () => {
    const result = await tree.validate(
      one('Rating', { value: 6 }),
      genUiCatalog,
    )
    expect(result.issues?.map((i) => i.path.join('.'))).toEqual([
      'elements.x.props.value',
    ])
  })

  it('reads as the score out of the max', async () => {
    const valid = await tree.validate(
      one('Rating', { value: 4.4, label: 'Reviews', count: '128 reviews' }),
      genUiCatalog,
    )
    expect(markdown.tree(valid.value!, genUiCatalog)).toBe(
      'Reviews: 4.4 / 5 (128 reviews)',
    )
  })

  it('draws another mark than a star, and refuses one outside the set', async () => {
    await render(one('Rating', { value: 3, shape: 'heart' }))
    expect(container.querySelectorAll('.td-rating-star')).toHaveLength(5)
    expect(
      genUiCatalog.components.Rating.props.safeParse({ value: 3, shape: 'thumb' }).success,
    ).toBe(false)
  })

  it('is a radio group of whole stars as an input', async () => {
    const picked: number[] = []
    await act(async () => {
      root.render(
        React.createElement(Rating, {
          label: 'How was it?',
          defaultValue: 2,
          onValueChange: (value: number) => picked.push(value),
        }),
      )
    })
    const group = container.querySelector('[role="radiogroup"]')!
    expect(group.getAttribute('aria-label')).toBe('How was it?')
    const radios = [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(radios).toHaveLength(5)
    expect(radios[1].checked).toBe(true)
    await act(async () => radios[3].click())
    expect(picked).toEqual([4])
    expect(radios[3].checked).toBe(true)
  })
})
