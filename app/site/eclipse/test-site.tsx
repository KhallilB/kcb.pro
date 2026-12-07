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

export function stubReducedMotion(reduced: boolean) {
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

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
      <SiteProvider asOf="2026-12-06" catalog={catalog}>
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
