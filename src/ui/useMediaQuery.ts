import { useSyncExternalStore } from 'react'

export const PHONE_QUERY = '(max-width: 767px)'

function list(query: string): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(query) : null
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = list(query)
      mql?.addEventListener('change', onChange)
      return () => mql?.removeEventListener('change', onChange)
    },
    () => list(query)?.matches ?? false,
  )
}
