import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useLocation, useNavigationType } from 'react-router'

export function focusPageHeading(main: HTMLElement | null) {
  const target = main?.querySelector('h1') ?? main
  if (!target) return
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1
  target.focus({ preventScroll: true })
}

export function usePageNavigation(main: RefObject<HTMLElement | null>) {
  const { key, hash } = useLocation()
  const navigationType = useNavigationType()
  const lastKey = useRef(key)
  const positions = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = previous
    }
  }, [])

  useLayoutEffect(() => {
    if (lastKey.current !== key) {
      lastKey.current = key
      if (!hash) {
        const previous = navigationType === 'POP' ? positions.current.get(key) : undefined
        document.scrollingElement?.scrollTo(0, previous ?? 0)
        if (previous === undefined) focusPageHeading(main.current)
      }
    }

    const rememberScroll = () => positions.current.set(key, window.scrollY)
    window.addEventListener('scroll', rememberScroll)
    return () => window.removeEventListener('scroll', rememberScroll)
  }, [key, hash, navigationType, main])
}
