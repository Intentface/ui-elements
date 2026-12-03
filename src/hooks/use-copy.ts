import { useCallback, useEffect, useRef, useState } from 'react'

const COPIED_RESET_MS = 2000

export const useCopy = () => {
  const [isCopied, setIsCopied] = useState(false)
  const timerRef = useRef<number | null>(null)

  /** Resolves false when the clipboard refused, so the caller can say so. */
  const copy = useCallback(async (value: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // Clipboard may be unavailable (insecure context, denied permission).
      return false
    }
    setIsCopied(true)
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      setIsCopied(false)
      timerRef.current = null
    }, COPIED_RESET_MS)
    return true
  }, [])

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    },
    [],
  )

  return { copy, isCopied }
}
