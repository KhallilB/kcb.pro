import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import type { TomeData } from '@app/tome/copy'
import type { TomePlace } from '@app/tome/place'
import { AppRoutes } from './AppRoutes'
import { SiteProvider } from './site-context'
import type { TomeHooks } from './site'

interface Mounted {
  host: HTMLElement
  data: TomeData
  onList: () => void
  onNavigate: (path: string) => void
  insetTop: () => number
  onReady: () => void
  onOpen: (open: boolean) => void
}

// firstFrame 'later' leaves the engine drawing until the test calls onReady.
function fakeEngine(
  result: 'mount' | 'fail' = 'mount',
  firstFrame: 'now' | 'later' = 'now'
) {
  const calls: Mounted[] = []
  const shows: (TomePlace | null)[] = []
  const log = { hides: 0, destroyed: 0 }
  const hooks: TomeHooks = {
    supportsWebGL: () => true,
    load: async () => ({
      mountTome: (host, opts) => {
        calls.push({ host, ...opts })
        if (result === 'fail') return null
        if (firstFrame === 'now') queueMicrotask(() => opts.onReady?.())
        return {
          destroy: () => log.destroyed++,
          show: (place) => shows.push(place),
          hide: () => log.hides++,
          place: () => null,
        }
      },
    }),
  }
  return { hooks, calls, shows, log }
}

async function visit(path: string, hooks: TomeHooks) {
  const view = render(
    <SiteProvider asOf="2026-10-21" tome={hooks}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </SiteProvider>
  )
  await act(async () => {})
  return view
}

const page = () => document.querySelector('.shell') as HTMLElement
const stage = () => document.querySelector('.tome')
const openBook = () => screen.getByRole('button', { name: 'Open the book' })
const openChapter = () => screen.getByRole('button', { name: 'Read this chapter in the book' })
const closeBook = () => screen.getByRole('button', { name: 'Close book' })

async function activate(button = openBook()) {
  await act(async () => fireEvent.click(button))
}

describe('the tome on the home page', () => {
  it('starts in 2D without downloading the book after the browser is idle', async () => {
    const { hooks, calls } = fakeEngine()
    const load = vi.spyOn(hooks, 'load')
    vi.stubGlobal('requestIdleCallback', (callback: () => void) => callback())
    try {
      await visit('/', hooks)
      expect(page()).not.toHaveAttribute('inert')
      expect(load).not.toHaveBeenCalled()
      expect(screen.getByRole('button', { name: 'Open the book' })).toBeInTheDocument()
      expect(calls).toHaveLength(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('warms the engine on focus without opening the book', async () => {
    const { hooks, calls } = fakeEngine()
    const load = vi.spyOn(hooks, 'load')
    await visit('/', hooks)
    fireEvent.focus(screen.getByRole('button', { name: 'Open the book' }))
    expect(load).toHaveBeenCalledTimes(1)
    expect(calls).toHaveLength(0)
  })

  it('opens on request and hands the engine the portfolio’s own chapters', async () => {
    const { hooks, calls } = fakeEngine()
    await visit('/', hooks)
    await activate()
    expect(closeBook()).toHaveFocus()
    expect(page()).toHaveAttribute('inert')
    expect(calls[0].data.chapters.kbui.title).toBe('kbui')
    expect(Object.keys(calls[0].data.chapters)).toEqual(['waveboard', 'kbui'])
    expect(calls[0].data.asOf).toBe('21 October 2026')
    expect(calls[0].insetTop()).toBeGreaterThan(0)
  })

  it('returns focus to the opener and keeps the scene for the next visit', async () => {
    const { hooks, calls, shows, log } = fakeEngine()
    await visit('/', hooks)
    const opener = openBook()
    await activate(opener)
    fireEvent.click(closeBook())
    await waitFor(() => expect(opener).toHaveFocus())
    expect(stage()).toHaveAttribute('inert')
    expect(page()).not.toHaveAttribute('inert')
    expect(log).toEqual({ hides: 1, destroyed: 0 })
    await activate(opener)
    expect(stage()).not.toHaveAttribute('inert')
    expect(calls).toHaveLength(1)
    expect(shows).toEqual([null])
  })

  it('lets go of the book when the site closes', async () => {
    const { hooks, log } = fakeEngine()
    const view = await visit('/', hooks)
    await activate()
    view.unmount()
    expect(log.destroyed).toBe(1)
  })

  it('can abort opening the book with Escape before the engine is ready', async () => {
    const { hooks, calls } = fakeEngine()
    let release = () => {}
    await visit('/', {
      ...hooks,
      load: () => new Promise((done) => (release = () => done(hooks.load()))),
    })
    await activate()
    expect(screen.getByRole('status')).toBeInTheDocument()
    fireEvent.keyDown(closeBook(), { key: 'Escape' })
    await waitFor(() => expect(openBook()).toHaveFocus())
    await act(async () => release())
    expect(calls).toHaveLength(1)
    expect(stage()).toHaveAttribute('inert')
  })

  it('falls back to the page when the engine asks to close', async () => {
    const { hooks, calls } = fakeEngine()
    await visit('/', hooks)
    await activate()
    act(() => calls[0].onList())
    expect(page()).not.toHaveAttribute('inert')
    await waitFor(() => expect(openBook()).toHaveFocus())
  })

  it('follows a link the engine opens and does not reopen the book on returning home', async () => {
    const { hooks, calls } = fakeEngine()
    await visit('/', hooks)
    await activate()
    act(() => calls[0].onNavigate('/studies/terminal-speed'))
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'How VS Code’s terminal keeps up with a flood of output',
      })
    ).toHaveFocus()
    expect(page()).not.toHaveAttribute('inert')
    fireEvent.click(screen.getByRole('link', { name: 'Khallil Bailey' }))
    expect(openBook()).toBeInTheDocument()
    expect(stage()).toHaveAttribute('inert')
  })

  it('offers no book when WebGL is missing', async () => {
    const { hooks } = fakeEngine()
    const load = vi.spyOn(hooks, 'load')
    await visit('/', { ...hooks, supportsWebGL: () => false })
    expect(load).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Open the book' })).toBeNull()
    expect(stage()).toBeNull()
  })

  it('reports fetching then drawing until the first frame', async () => {
    const { hooks, calls } = fakeEngine('mount', 'later')
    let release = () => {}
    await visit('/', {
      ...hooks,
      load: () => new Promise((done) => (release = () => done(hooks.load()))),
    })
    await activate()
    expect(stage()).toHaveAttribute('data-stage', 'fetching')
    expect(screen.getByRole('status')).toBeInTheDocument()
    await act(async () => release())
    expect(stage()).toHaveAttribute('data-stage', 'drawing')
    await act(async () => calls[0].onReady())
    expect(stage()).toHaveAttribute('data-ready')
    expect(stage()).not.toHaveAttribute('data-stage')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('marks the stage open while the cover is open, so the clouds part', async () => {
    const { hooks, calls } = fakeEngine()
    await visit('/', hooks)
    await activate()
    expect(stage()).not.toHaveAttribute('data-open')
    act(() => calls[0].onOpen(true))
    expect(stage()).toHaveAttribute('data-open')
    act(() => calls[0].onOpen(false))
    expect(stage()).not.toHaveAttribute('data-open')
  })

  it('returns focus to the page if the engine cannot start', async () => {
    const { hooks } = fakeEngine('fail')
    await visit('/', hooks)
    await activate()
    expect(page()).not.toHaveAttribute('inert')
    expect(screen.queryByRole('button', { name: 'Open the book' })).toBeNull()
    await waitFor(() => expect(screen.getByRole('heading', { level: 1 })).toHaveFocus())
  })

  it('offers no book entry or download on the work index', async () => {
    const { hooks } = fakeEngine()
    const load = vi.spyOn(hooks, 'load')
    await visit('/work', hooks)
    expect(load).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /book/i })).toBeNull()
  })

  it.each(['kbui', 'waveboard'] as const)('opens directly to the %s chapter', async (slug) => {
    const { hooks, calls, shows } = fakeEngine()
    await visit('/work/' + slug, hooks)
    const opener = openChapter()
    expect(page()).not.toHaveAttribute('inert')
    expect(calls).toHaveLength(0)

    await activate(opener)
    expect(shows).toEqual([slug])
    expect(page()).toHaveAttribute('inert')

    fireEvent.click(closeBook())
    expect(page()).not.toHaveAttribute('inert')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(slug === 'kbui' ? 'kbui' : 'Waveboard')
    await waitFor(() => expect(opener).toHaveFocus())
  })
})
