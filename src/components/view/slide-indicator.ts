import type * as React from 'react'

interface SlideOptions {
  /** Selects the choices inside the list. */
  item: string
  /** The attribute that is `"true"` on the picked one. */
  selected: 'aria-selected' | 'aria-pressed'
  /** Selects the one element that slides under the picked choice. */
  indicator: string
  /** Keep one keyboard entry point: the picked choice, or the first. */
  roving?: boolean
}

/**
 * Keeps an indicator under the picked choice of a list by writing its offset
 * and width as `--td-tab-left` / `--td-tab-width`; the widget CSS owns the
 * slide. A change of pick slides; first paint, a resize and a choice arriving
 * or leaving snap, so the indicator never sweeps in from the edge.
 *
 * It follows the DOM (the `selected` attribute), not a prop, so it also
 * tracks choices that arrive later and labels that change width. The list
 * must be the choices' offset parent (`position: relative`).
 */
export function slideIndicator({
  item,
  selected,
  indicator: indicatorSelector,
  roving,
}: SlideOptions): React.RefCallback<HTMLElement> {
  return (list) => {
    if (!list) return
    const indicator = list.querySelector<HTMLElement>(indicatorSelector)
    if (!indicator) return

    const place = (animate: boolean) => {
      const items = [...list.querySelectorAll<HTMLElement>(item)]
      const picked = items.find((el) => el.getAttribute(selected) === 'true')
      if (roving) {
        const stop = picked ?? items[0]
        for (const el of items) el.tabIndex = el === stop ? 0 : -1
      }
      // Appearing under a first pick is not a slide from wherever it was.
      const snap = !animate || indicator.hidden
      indicator.hidden = !picked
      if (!picked) return
      if (snap) indicator.style.transition = 'none'
      indicator.style.setProperty('--td-tab-left', `${picked.offsetLeft}px`)
      indicator.style.setProperty('--td-tab-width', `${picked.offsetWidth}px`)
      if (snap) {
        void indicator.offsetWidth
        indicator.style.transition = ''
      }
    }

    // Absent where nothing is laid out (a test's DOM): the first placement
    // and changes of pick still run.
    const resizes =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => place(false))
    const observeSizes = () => {
      if (!resizes) return
      resizes.disconnect()
      resizes.observe(list)
      for (const el of list.querySelectorAll(item)) resizes.observe(el)
    }
    const mutations = new MutationObserver((records) => {
      const itemsChanged = records.some((r) => r.type === 'childList' && r.target === list)
      if (itemsChanged) observeSizes()
      place(!itemsChanged)
    })
    mutations.observe(list, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [selected],
    })
    observeSizes()
    place(false)

    return () => {
      resizes?.disconnect()
      mutations.disconnect()
    }
  }
}
