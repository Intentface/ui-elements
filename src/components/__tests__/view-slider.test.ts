// @vitest-environment jsdom
import * as React from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Slider } from '@/components/view'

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

function render(props: React.ComponentProps<typeof Slider>) {
  act(() => root.render(React.createElement(Slider, props)))
}

const input = () => container.querySelector('input') as HTMLInputElement
const readout = () =>
  container.querySelector('.td-slider-readout')?.textContent ?? ''
const at = () =>
  (
    container.querySelector('.td-slider-bar') as HTMLElement
  ).style.getPropertyValue('--td-slider-at')

/** Move the native input the way a drag or an arrow key does. */
function move(value: number) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set
  act(() => {
    setter?.call(input(), String(value))
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
}

describe('Slider', () => {
  it('names the native input and says its value as the readout does', () => {
    render({ label: 'Confidence', defaultValue: 64, readout: (v) => `${v}%` })
    expect(input().labels?.[0]?.textContent).toBe('Confidence')
    expect(input().getAttribute('aria-valuetext')).toBe('64%')
    expect(readout()).toBe('64%')
  })

  it('places the mark by where the value sits in its range', () => {
    render({ label: 'Scale', min: 0.5, max: 2, step: 0.05, defaultValue: 1.25 })
    expect(Number(at())).toBeCloseTo(0.5)
  })

  it('follows a change it holds itself, and reports it', () => {
    const onChange = vi.fn()
    render({ label: 'Confidence', defaultValue: 64, onChange })
    move(70)
    expect(onChange).toHaveBeenCalledWith(70)
    expect(readout()).toBe('70')
    expect(Number(at())).toBeCloseTo(0.7)
  })

  it('stays where a controlling value puts it', () => {
    render({ label: 'Confidence', value: 20 })
    move(70)
    expect(readout()).toBe('20')
  })

  it('draws still, then moves only the characters that changed', () => {
    render({ label: 'Confidence', defaultValue: 12 })
    expect(container.querySelectorAll('.td-digit-in')).toHaveLength(0)
    move(13)
    const moving = [...container.querySelectorAll('.td-digit-in')]
    expect(moving.map((el) => el.textContent)).toEqual(['3'])
  })

  it('eases to a press, then follows the drag until the pointer lifts', () => {
    render({ label: 'Confidence', defaultValue: 10 })
    const bar = () => container.querySelector('.td-slider-bar') as HTMLElement
    act(() => {
      input().dispatchEvent(new Event('pointerdown', { bubbles: true }))
    })
    move(40)
    expect(bar().hasAttribute('data-dragging')).toBe(false)
    move(41)
    expect(bar().hasAttribute('data-dragging')).toBe(true)
    act(() => {
      window.dispatchEvent(new Event('pointerup'))
    })
    expect(bar().hasAttribute('data-dragging')).toBe(false)
    move(42)
    expect(bar().hasAttribute('data-dragging')).toBe(false)
  })

  it('adds a taller tick at zero when the range crosses it', () => {
    render({ label: 'Rotation', min: -30, max: 30 })
    // Tenths of -30..30 already land on zero, so it is marked, not added.
    expect(container.querySelectorAll('.td-slider-tick')).toHaveLength(9)
    expect(
      container.querySelectorAll('.td-slider-tick[data-zero]'),
    ).toHaveLength(1)
    render({ label: 'Offset', min: -10, max: 30 })
    expect(container.querySelectorAll('.td-slider-tick')).toHaveLength(10)
  })

  it('keeps the label as the accessible name when standing up', () => {
    render({ label: 'Volume', orientation: 'vertical', defaultValue: 70 })
    expect(input().labels?.[0]?.textContent).toBe('Volume')
    expect(container.querySelector('.td-slider-label')).toBeNull()
  })
})
