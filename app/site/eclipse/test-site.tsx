import { useLayoutEffect } from 'react'
import { render } from '@testing-library/react'
import {
  MemoryRouter,
  useLocation,
  useNavigate,
  type NavigateFunction,
} from 'react-router'
import { vi } from 'vitest'
import type { Catalog } from '@app/portfolio/domain/types'
import { SiteProvider } from '../site-context'
import { Eclipse } from './Eclipse'

export function stubViewport(width: number, height: number) {
  vi.stubGlobal('innerWidth', width)
  vi.stubGlobal('innerHeight', height)
}

export function stubMedia(m: { reduced?: boolean; coarse?: boolean }) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('prefers-reduced-motion')
      ? !!m.reduced
      : query === '(pointer: coarse)'
        ? !!m.coarse
        : false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

export const stubReducedMotion = (reduced: boolean) => stubMedia({ reduced })

export function renderAt(path: string, catalog?: Catalog) {
  let navigate: NavigateFunction
  let pathname = path
  function Probe() {
    const go = useNavigate()
    const location = useLocation()
    useLayoutEffect(() => {
      navigate = go
      pathname = location.pathname
    }, [go, location])
    return null
  }
  const result = render(
    <MemoryRouter initialEntries={[path]}>
      <SiteProvider catalog={catalog}>
        <Probe />
        <Eclipse />
      </SiteProvider>
    </MemoryRouter>
  )
  return {
    ...result,
    go: (delta: number) => navigate(delta),
    location: () => pathname,
  }
}
