import type * as React from 'react'

/**
 * Makes a box that scrolls reachable by keyboard, only while it has
 * something to scroll: a table wider than its place can be dragged with a
 * pointer, and without a tab stop a keyboard has no way to see its far
 * columns. While its content fits, it is not a stop at all, so a page of
 * tables does not become a page of empty stops.
 *
 * While it scrolls it is a named group (`label`), since a focusable box with
 * no name is announced as nothing. Written to the element directly: whether
 * it overflows is the layout's to say, and nothing else redraws for it.
 */
export function scrollRegion(label: string): React.RefCallback<HTMLElement> {
  return (box) => {
    if (!box || typeof ResizeObserver === 'undefined') return
    const check = () => {
      const scrolls =
        box.scrollWidth > box.clientWidth + 1 ||
        box.scrollHeight > box.clientHeight + 1
      if (scrolls) {
        box.tabIndex = 0
        box.setAttribute('role', 'group')
        box.setAttribute('aria-label', label)
      } else {
        box.removeAttribute('tabindex')
        box.removeAttribute('role')
        box.removeAttribute('aria-label')
      }
    }
    const observer = new ResizeObserver(check)
    // The box, for its width; what is in it, for content that grows.
    observer.observe(box)
    if (box.firstElementChild) observer.observe(box.firstElementChild)
    check()
    return () => observer.disconnect()
  }
}
