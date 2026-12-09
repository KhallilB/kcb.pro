import * as motion from './useMotion'
import * as measurement from './measureScene'
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react'
import { listedCatalog, profile } from '@app/portfolio/content'
import { withProjectFields } from '@app/portfolio/domain/fixtures'
import { renderAt, stubViewport, stubReducedMotion } from './test-site'
import { vi } from 'vitest'
import { watchUATransitions } from './ua-transition'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
beforeEach(() => {
  vi.useFakeTimers()
  stubReducedMotion(false)
  stubViewport(1280, 800)
})
const settle = (ms = 4000) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })
const litLinkLabels = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-link][data-on]')].map((link) => {
    const label = link.getAttribute('aria-label')
    if (!label)
      throw new Error('Expected a lit contact link to have an aria-label')
    return label
  })
test('Review 1: with no animation frames at all, the page still reaches rest', () => {
  vi.stubGlobal('requestAnimationFrame', () => 0)
  vi.stubGlobal('cancelAnimationFrame', () => {})
  const { container } = renderAt('/')
  settle()
  expect(
    container.querySelector<HTMLElement>('[data-part="face"]')?.style.opacity
  ).toBe('1')
  expect(
    container.querySelector('[data-field="waveboard"] path')?.getAttribute('d')
  ).toMatch(/^M640,400L-1161\.3,1440\.0/)
})
test('the fallback timer finishes a view wipe when animation frames never fire', () => {
  vi.stubGlobal('requestAnimationFrame', () => 0)
  vi.stubGlobal('cancelAnimationFrame', () => {})
  stubViewport(375, 812)
  const { container, location } = renderAt('/work/waveboard')
  // Let the arrival timers finish so they cannot advance the wipe.
  settle(8000)
  const watch = container.querySelector<HTMLElement>('[data-layer="watch"]')!
  const look = container.querySelector<HTMLElement>('[data-layer="look"]')!

  fireEvent.click(screen.getByRole('link', { name: 'Look' }))
  expect(location()).toBe('/work/waveboard/look')
  // At progress 0 only the previous layer shows; the first 60 ms fallback tick begins the wipe.
  expect(look.style.visibility).toBe('hidden')
  expect(watch.style.visibility).toBe('visible')

  settle(60)
  expect(look.style.clipPath).toMatch(/^circle\(/)
  expect(watch.style.visibility).toBe('visible')

  settle(1300)
  expect(look.style.clipPath).toBe('')
  expect(watch.style.visibility).toBe('hidden')
})
test('activating a field navigates, opens its stage, and moves focus to Back', () => {
  const r = renderAt('/')
  fireEvent.click(screen.getByLabelText('Open Waveboard'))
  settle()
  expect(r.location()).toBe('/work/waveboard')
  expect(screen.getByRole('region', { name: 'Waveboard' })).not.toHaveAttribute(
    'inert'
  )
  expect(document.activeElement).toBe(
    screen.getByRole('link', { name: 'Back to home' })
  )
  expect(r.container.querySelector('[data-part="face"]')).toHaveAttribute(
    'inert'
  )
  expect(r.container.querySelector('[data-part="rim"]')).toHaveAttribute(
    'inert'
  )
})
test('Escape closes the field and returns focus to it', () => {
  const r = renderAt('/work/kbui')
  fireEvent.keyDown(window, { key: 'Escape' })
  settle()
  expect(r.location()).toBe('/')
  expect(document.activeElement).toBe(screen.getByLabelText('Open kbui'))
})
test('with a field open, clicking the disc goes back', () => {
  const r = renderAt('/work/kbui')
  settle()
  fireEvent.click(r.container.querySelector('[data-part="plate"]')!)
  settle()
  expect(r.location()).toBe('/')
})
test('Review 2: resizing while open keeps it open and re-lays-out', () => {
  const r = renderAt('/work/waveboard')
  settle()
  stubViewport(375, 812)
  fireEvent(window, new Event('resize'))
  settle(100)
  expect(
    r.container
      .querySelector('[data-field="waveboard"] path')
      ?.getAttribute('d')
  ).toBe('M0,0H375V812H0Z')
  expect(
    r.container
      .querySelector<HTMLElement>('[data-part="root"]')
      ?.style.getPropertyValue('--r')
  ).toBe('243.75px')
})
test('Review 5: open, back, open again quickly ends on the URL with nothing stuck inert', () => {
  const r = renderAt('/')
  fireEvent.click(screen.getByLabelText('Open Waveboard'))
  settle(120)
  fireEvent.keyDown(window, { key: 'Escape' })
  settle(120)
  fireEvent.click(screen.getByLabelText('Open kbui'))
  settle()
  expect(r.location()).toBe('/work/kbui')
  expect(screen.getByRole('region', { name: 'kbui' })).not.toHaveAttribute(
    'inert'
  )
  expect(r.container.querySelector('[data-stage="waveboard"]')).toHaveAttribute(
    'inert'
  )
  expect(document.activeElement).toBe(
    screen.getByRole('link', { name: 'Back to home' })
  )
})
test('the + opens the bio in place: nothing else is disabled and focus stays put', () => {
  const r = renderAt('/')
  settle()
  const more = screen.getByRole('link', { name: 'More about me' })
  more.focus()
  fireEvent.click(more)
  settle()
  expect(r.location()).toBe('/about')
  expect(
    within(screen.getByRole('region', { name: 'About me' })).getAllByText(/./)
  ).toHaveLength(profile.bio.length)
  expect(document.activeElement).toBe(
    screen.getByRole('link', { name: 'Less about me' })
  )
  expect(screen.getByLabelText('Open kbui')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Email' })).toBeInTheDocument()
})
test('clicking the sentence opens the bio too; Escape and a click on the disc close it', () => {
  const r = renderAt('/')
  settle()
  fireEvent.click(screen.getByText(profile.headline))
  settle()
  expect(r.location()).toBe('/about')
  fireEvent.keyDown(window, { key: 'Escape' })
  settle()
  expect(r.location()).toBe('/')
  fireEvent.click(screen.getByText(profile.headline))
  settle()
  fireEvent.click(r.container.querySelector('[data-part="plate"]')!)
  settle()
  expect(r.location()).toBe('/')
  expect(screen.queryByRole('region', { name: 'About me' })).toBeNull()
})
test('opening a project from the bio closes the bio', () => {
  const r = renderAt('/about')
  settle()
  fireEvent.click(screen.getByLabelText('Open kbui'))
  settle()
  expect(r.location()).toBe('/work/kbui')
  expect(screen.queryByRole('region', { name: 'About me' })).toBeNull()
})
test('pointing at a link lights only that link; leaving clears it', () => {
  const r = renderAt('/')
  settle(8000) // past the roll call
  fireEvent.pointerEnter(screen.getByRole('link', { name: 'GitHub' }))
  settle(1000)
  expect(litLinkLabels(r.container)).toEqual(['GitHub'])
  fireEvent.pointerLeave(r.container.querySelector('[data-part="rim"]')!)
  settle(1000)
  expect(litLinkLabels(r.container)).toEqual([])
})
test('pressing a contact link with touch names it; lifting clears', () => {
  const r = renderAt('/')
  settle(8000)
  const email = screen.getByRole('link', { name: 'Email' })
  fireEvent.pointerEnter(email, { pointerType: 'touch' })
  settle(1000)
  expect(litLinkLabels(r.container)).toEqual([])
  fireEvent.pointerDown(email, { pointerType: 'touch' })
  settle(1000)
  expect(litLinkLabels(r.container)).toEqual(['Email'])
  fireEvent.pointerUp(email, { pointerType: 'touch' })
  fireEvent.pointerLeave(email, { pointerType: 'touch' })
  settle(1000)
  expect(litLinkLabels(r.container)).toEqual([])
})
test('on arrival the links say their names once, one at a time, then rest', () => {
  const r = renderAt('/')
  const seen: string[] = []
  for (let t = 0; t < 8000; t += 50) {
    settle(50)
    const now = litLinkLabels(r.container)
    expect(now.length).toBeLessThanOrEqual(1)
    for (const n of now) if (!seen.includes(n)) seen.push(n)
  }
  expect(seen).toEqual(['Email', 'GitHub', 'LinkedIn', 'Résumé'])
  expect(litLinkLabels(r.container)).toEqual([])
})
// The second sector's leading edge travels one sector as the fan opens.
const fanOf = (c: HTMLElement) => {
  const d = c.querySelector('[data-field="kbui"] path')!.getAttribute('d')!
  const [x, y] = d
    .match(/L(-?[\d.]+),(-?[\d.]+)/)!
    .slice(1)
    .map(Number)
  const turn = Math.atan2(y - 400, x - 640) - (Math.PI / 2 + Math.PI / 3)
  return (turn < -0.001 ? turn + 2 * Math.PI : turn) / (2 * Math.PI / 3)
}
test('on arrival the fields hold a beat, then fan in over about a second', () => {
  const r = renderAt('/')
  settle(100)
  expect(fanOf(r.container)).toBeLessThan(0.05)
  settle(600)
  expect(fanOf(r.container)).toBeGreaterThan(0.2)
  expect(fanOf(r.container)).toBeLessThan(0.9)
  settle(2300)
  expect(fanOf(r.container)).toBeCloseTo(1, 3)
})
test('reduced motion: end states at once, and nothing plays by itself', () => {
  stubReducedMotion(true)
  const r = renderAt('/work/kbui')
  settle(70)
  expect(
    r.container.querySelector('[data-field="kbui"] path')?.getAttribute('d')
  ).toBe('M0,0H1280V800H0Z')
  const home = renderAt('/')
  for (let t = 0; t < 20000; t += 500) {
    settle(500)
    expect(litLinkLabels(home.container)).toEqual([])
  }
})
test('tab order at home: the bio toggle, the four links, then the fields', () => {
  const r = renderAt('/')
  settle()
  expect(
    [
      ...r.container.querySelectorAll(
        '[data-part="line"] a, [data-link], [data-field]'
      ),
    ].map((a) => a.getAttribute('aria-label'))
  ).toEqual([
    'More about me',
    'Email',
    'GitHub',
    'LinkedIn',
    'Résumé',
    'Open Waveboard',
    'Open kbui',
    'Open Showcast',
  ])
})
test('the side switch flips to Studies and deals its fields', () => {
  const r = renderAt(
    '/',
    withProjectFields(['ultra', 'verm'], ['ultra', 'verm'])
  )
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Side' })).getByRole('link', {
      name: 'Studies',
    })
  )
  settle(279)
  expect(r.container.querySelector('[data-field="p0"]')).toBeInTheDocument()
  settle(1)
  expect(r.location()).toBe('/studies')
  expect(
    screen
      .getAllByRole('link', { name: /^Open / })
      .map((a) => a.getAttribute('href'))
  ).toEqual(['/studies/s0', '/studies/s1'])
})
test('an unknown path renders the 404 page', () => {
  renderAt('/work/nope')
  expect(
    screen.getByRole('heading', { name: 'There’s nothing at this address.' })
  ).toBeInTheDocument()
})

test('browser Back restores focus after the first field returns to its clockwise slot', () => {
  const r = renderAt('/')
  fireEvent.click(screen.getByLabelText('Open Waveboard'))
  settle()
  act(() => {
    void r.go(-1)
  })
  settle()
  expect(r.location()).toBe('/')
  expect(document.activeElement).toBe(screen.getByLabelText('Open Waveboard'))
  act(() => {
    void r.go(1)
  })
  settle()
  expect(document.activeElement).toBe(
    screen.getByRole('link', { name: 'Back to home' })
  )
})

test('a deep-linked sixth field opens and the full side still fits the clockwise order', () => {
  const catalog = withProjectFields([
    'ultra',
    'gold',
    'verm',
    'bone',
    'green',
    'lilac',
  ])
  const r = renderAt('/work/p5', catalog)
  settle()
  expect(r.container.querySelector('[data-stage="p5"]')).not.toHaveAttribute(
    'inert'
  )
  fireEvent.keyDown(window, { key: 'Escape' })
  settle()
  expect(r.container.querySelectorAll('[data-field]')).toHaveLength(6)
  expect(document.activeElement).toBe(
    r.container.querySelector('[data-field="p5"]')
  )
})

test('the first idle wink waits out the roll call, plays Waveboard slowly, and leaves its field closed', () => {
  const r = renderAt('/')
  const crest = r.container.querySelector('[data-mark="waveboard"] path')!
  const rest = crest.getAttribute('d')
  settle(13999)
  expect(crest.getAttribute('d')).toBe(rest)
  settle(650)
  expect(crest.getAttribute('d')).not.toBe(rest)
  settle(1500)
  expect(crest.getAttribute('d')).not.toBe(rest)
  settle(2500)
  expect(crest.getAttribute('d')).toBe(rest)
  expect(r.location()).toBe('/')
})

test('Back cancels a pending flip before it swaps the fields', () => {
  const r = renderAt(
    '/',
    withProjectFields(['ultra', 'verm'], ['ultra', 'verm'])
  )
  const toggle = within(screen.getByRole('group', { name: 'Side' }))
  fireEvent.click(toggle.getByRole('link', { name: 'Studies' }))
  settle(120)
  act(() => {
    void r.go(-1)
  })
  settle()
  expect(r.location()).toBe('/')
  expect(toggle.getByRole('link', { name: 'Work' })).toHaveAttribute(
    'aria-current',
    'page'
  )
  expect(r.container.querySelector('[data-field="p0"]')).toBeInTheDocument()
  expect(r.container.querySelector('[data-field="s0"]')).toBeNull()
})

test('repeated side changes leave one scheduler and unmount clears pending work', () => {
  const r = renderAt(
    '/',
    withProjectFields(['ultra', 'verm'], ['ultra', 'verm'])
  )
  settle(8000)
  expect(vi.getTimerCount()).toBe(1)
  const sides = within(screen.getByRole('group', { name: 'Side' }))
  for (const side of ['Studies', 'Work', 'Studies', 'Work']) {
    const link = sides.getByRole('link', { name: side })
    fireEvent.click(link)
    settle(280)
    settle(2500)
    expect(link).toHaveAttribute('aria-current', 'page')
    expect(vi.getTimerCount()).toBe(1)
  }
  fireEvent.click(sides.getByRole('link', { name: 'Studies' }))
  r.unmount()
  expect(vi.getTimerCount()).toBe(0)
})

test('motion reuses text metrics until viewport or content geometry changes', () => {
  const measure = vi.spyOn(measurement, 'measureScene')
  try {
    renderAt('/')
    const initial = measure.mock.calls.length
    settle(2200)
    expect(measure).toHaveBeenCalledTimes(initial)
    stubViewport(375, 812)
    fireEvent(window, new Event('resize'))
    expect(measure).toHaveBeenCalledTimes(initial + 1)
    settle(2200)
    expect(measure).toHaveBeenCalledTimes(initial + 1)
  } finally {
    measure.mockRestore()
  }
})

test.each(['waveboard', 'kbui'])(
  'Back precedes the first enabled control on the open %s stage',
  (slug) => {
    const r = renderAt('/work/' + slug)
    settle()
    const back = screen.getByRole('link', { name: 'Back to home' })
    const stage = r.container.querySelector('[data-stage="' + slug + '"]')!
    const stops = Array.from(
      r.container.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, [tabindex]'
      )
    ).filter(
      (el) =>
        !el.closest('[inert], [aria-hidden="true"], [hidden]') &&
        el.tabIndex >= 0 &&
        !el.matches(':disabled')
    )
    expect(document.activeElement).toBe(back)
    expect(stops[0]).toBe(back)
    const moons = Array.from(r.container.querySelectorAll('[data-moon]'))
    expect(moons.map((a) => a.getAttribute('data-moon'))).toEqual(
      slug === 'waveboard' ? ['watch', 'look', 'read'] : ['try', 'look', 'read']
    )
    expect(stops.slice(1, 1 + moons.length)).toEqual(moons)
    expect(stage.contains(stops[1 + moons.length])).toBe(true)
  }
)

// Times idle beats: a link or field mark starting to move after 1 s still.
function idleBeats(c: HTMLElement, from: number, to: number) {
  settle(from)
  const marks = [...c.querySelectorAll<HTMLElement>('[data-mark]')]
  const rest = marks.map((m) => m.innerHTML)
  const lastActive = new Map<string, number>()
  const beats: number[] = []
  for (let t = from; t < to; t += 50) {
    settle(50)
    const active = [
      ...litLinkLabels(c),
      ...marks
        .filter((m, i) => m.innerHTML !== rest[i])
        .map((m) => m.dataset.mark!),
    ]
    for (const name of active) {
      if (t - (lastActive.get(name) ?? -Infinity) > 1000) beats.push(t)
      lastActive.set(name, t)
    }
  }
  return beats
}
// Fake-time scans of 30–40 s of idle motion take 3–5.4 s of real time on CI runners.
const IDLE_SCAN_TIMEOUT = 15_000

test(
  'idle winks keep playing while the pointer rests on a field',
  () => {
    const r = renderAt('/')
    fireEvent.pointerEnter(screen.getByLabelText('Open kbui'))
    expect(idleBeats(r.container, 8000, 30000).length).toBeGreaterThanOrEqual(2)
  },
  IDLE_SCAN_TIMEOUT
)
test(
  'after the roll call the links stay still',
  () => {
    const r = renderAt('/')
    settle(8000)
    for (let t = 8000; t < 30000; t += 100) {
      settle(100)
      expect(litLinkLabels(r.container)).toEqual([])
    }
  },
  IDLE_SCAN_TIMEOUT
)
test(
  'idle winks come about seven seconds apart',
  () => {
    const r = renderAt('/')
    const beats = idleBeats(r.container, 8000, 40000)
    expect(beats.length).toBeGreaterThanOrEqual(4)
    beats.slice(1).forEach((t, i) => {
      expect(t - beats[i]).toBeGreaterThan(6800)
      expect(t - beats[i]).toBeLessThan(7200)
    })
  },
  IDLE_SCAN_TIMEOUT
)

test('idle motion stays quiet through focus changes as the stage becomes inert', () => {
  const r = renderAt('/')
  settle(4300)
  fireEvent.click(screen.getByLabelText('Open Waveboard'))
  settle(300)
  const player = r.container.querySelector('video')!
  act(() => {
    player.focus()
  })
  settle(13000)
  expect(document.activeElement).toBe(player)
  expect(litLinkLabels(r.container)).toEqual([])
  fireEvent.keyDown(window, { key: 'Escape' })
  settle(13000)
  expect(r.container.querySelector('[data-stage="waveboard"]')).toHaveAttribute(
    'inert'
  )
  expect(document.activeElement).toBe(screen.getByLabelText('Open Waveboard'))
  expect(litLinkLabels(r.container)).toEqual([])
})

test('a direct Watch address selects the layer and current moon', () => {
  const { container } = renderAt('/work/waveboard')
  const nav = screen.getByRole('navigation', { name: 'Waveboard views' })
  expect(within(nav).getByRole('link', { name: 'Watch' })).toHaveAttribute(
    'aria-current',
    'page'
  )
  const stage = container.querySelector('[data-stage="waveboard"]')!
  expect(stage.querySelector('[data-layer="watch"]')).not.toHaveAttribute(
    'inert'
  )
  expect(stage.querySelector('[data-layer="try"]')).toBeNull()
})

test('a phase replaces the project history entry and preserves moon focus', () => {
  const r = renderAt('/')
  fireEvent.click(screen.getByLabelText('Open Waveboard'))
  settle()
  const read = screen.getByRole('link', { name: 'Read' })
  act(() => read.focus())
  fireEvent.click(read)
  expect(r.location()).toBe('/work/waveboard/read')
  expect(read).toHaveFocus()
  act(() => {
    void r.go(-1)
  })
  expect(r.location()).toBe('/')
})

test('activating the current Watch moon toggles playback', () => {
  const play = vi
    .spyOn(HTMLMediaElement.prototype, 'play')
    .mockResolvedValue(undefined)
  const pause = vi
    .spyOn(HTMLMediaElement.prototype, 'pause')
    .mockImplementation(() => {})
  try {
    const r = renderAt('/work/waveboard')
    play.mockClear()
    const video = r.container.querySelector('video')!
    const watch = screen.getByRole('link', { name: 'Watch' })
    fireEvent.click(watch)
    expect(play).toHaveBeenCalledOnce()
    Object.defineProperty(video, 'paused', { configurable: true, value: false })
    pause.mockClear()
    fireEvent.click(watch)
    expect(pause).toHaveBeenCalledOnce()
    expect(r.location()).toBe('/work/waveboard')
  } finally {
    play.mockRestore()
    pause.mockRestore()
  }
})

test('a Try-only project keeps its mark and direct URL without view navigation', () => {
  const catalog = withProjectFields(['ultra', 'verm'])
  const project = catalog.projects[0]
  project.brief = []
  project.field = { colour: 'ultra', mark: 'wave' }
  const r = renderAt('/work/p0', catalog)
  expect(screen.queryByRole('navigation', { name: /views$/ })).toBeNull()
  expect(
    r.container.querySelector(
      '[data-stage="p0"] [data-layer="try"] [data-icon]'
    )
  ).toBeInTheDocument()
  expect(r.location()).toBe('/work/p0')
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(r.location()).toBe('/')
})

// Each phase name the orbit shows, with when it first appeared.
function phaseNames(c: HTMLElement, ms: number) {
  const label = c.querySelector('[data-part="phase-name"]')!
  const seen: [number, string][] = []
  for (let t = 0; t < ms; t += 50) {
    settle(50)
    const name = label.textContent ?? ''
    if (seen.at(-1)?.[1] !== name) seen.push([t, name])
  }
  return seen
}
test('the first opening hands its tab names on one to the next, well apart', () => {
  const r = renderAt('/')
  settle(8000)
  fireEvent.click(screen.getByLabelText('Open kbui'))
  const seen = phaseNames(r.container, 6000)
  expect(seen.map(([, n]) => n)).toEqual(['Try', 'Look', 'Read', 'Try'])
  expect(seen[2][0] - seen[1][0]).toBeGreaterThan(1200)
})
test('reopening a field leaves its tabs still', () => {
  const r = renderAt('/')
  settle(8000)
  fireEvent.click(screen.getByLabelText('Open kbui'))
  settle(6000)
  fireEvent.keyDown(window, { key: 'Escape' })
  settle(4000)
  fireEvent.click(screen.getByLabelText('Open kbui'))
  expect(phaseNames(r.container, 5000).map(([, n]) => n)).toEqual(['Try'])
})
test('Waveboard names its tabs even while the walkthrough plays', () => {
  const r = renderAt('/')
  settle(8000)
  fireEvent.click(screen.getByLabelText('Open Waveboard'))
  fireEvent.play(r.container.querySelector('video')!)
  const names = phaseNames(r.container, 5000).map(([, n]) => n)
  expect(names).toEqual(expect.arrayContaining(['Look', 'Read']))
})

describe('browser back gestures', () => {
  beforeAll(() => watchUATransitions(window))
  afterEach(() => {
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  const stageOpen = (c: HTMLElement) =>
    Number(
      c
        .querySelector<HTMLElement>('[data-stage="kbui"]')
        ?.style.getPropertyValue('--o') ?? NaN
    )
  const flaggedPopstate = (animated: boolean) => {
    const event = new PopStateEvent('popstate')
    Object.defineProperty(event, 'hasUAVisualTransition', { value: animated })
    window.dispatchEvent(event)
  }
  function back(animated: boolean) {
    const r = renderAt('/')
    settle()
    fireEvent.click(screen.getByLabelText('Open kbui'))
    settle()
    expect(stageOpen(r.container)).toBe(1)
    act(() => {
      flaggedPopstate(animated)
      r.go(-1)
    })
    settle(60)
    expect(r.location()).toBe('/')
    return stageOpen(r.container)
  }
  test('a back gesture the browser animated closes without animating', () => {
    expect(back(true)).toBe(0)
  })
  test('without the browser animation the close still eases', () => {
    expect(back(false)).toBeGreaterThan(0)
  })
  test('a flagged back that changes side swaps the fields at once', () => {
    const r = renderAt(
      '/',
      withProjectFields(['ultra', 'verm'], ['ultra', 'verm'])
    )
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Side' })).getByRole('link', {
        name: 'Studies',
      })
    )
    settle()
    expect(r.container.querySelector('[data-field="s0"]')).toBeInTheDocument()
    act(() => {
      flaggedPopstate(true)
      r.go(-1)
    })
    expect(r.location()).toBe('/')
    expect(r.container.querySelector('[data-field="p0"]')).toBeInTheDocument()
    expect(r.container.querySelector('[data-field="s0"]')).toBeNull()
  })
})

describe('the scrub handle', () => {
  let scrub: motion.Scrub
  beforeEach(() => {
    const real = motion.useMotion
    vi.spyOn(motion, 'useMotion').mockImplementation(
      (...args) => (scrub = real(...args))
    )
  })
  afterEach(() => vi.restoreAllMocks())
  const stageOpen = (c: HTMLElement) =>
    Number(
      c
        .querySelector<HTMLElement>('[data-stage="kbui"]')
        ?.style.getPropertyValue('--o') ?? NaN
    )
  function openKbui() {
    const r = renderAt('/')
    settle()
    fireEvent.click(screen.getByLabelText('Open kbui'))
    settle()
    expect(stageOpen(r.container)).toBe(1)
    return r
  }
  test('a move paints on the next frame, at 1 − progress', () => {
    const r = openKbui()
    act(() => {
      scrub.begin('close')
      scrub.move(0.25)
      scrub.move(0.4)
    })
    expect(stageOpen(r.container)).toBe(1)
    settle(20)
    expect(stageOpen(r.container)).toBeCloseTo(0.6, 5)
    expect(scrub.active()).toBe(true)
  })
  test('a cancelled close springs back to open and frees the handle', () => {
    const r = openKbui()
    act(() => {
      scrub.begin('close')
      scrub.move(0.4)
    })
    settle(20)
    act(() => scrub.end(false, -1))
    settle()
    expect(stageOpen(r.container)).toBe(1)
    expect(scrub.active()).toBe(false)
  })
  test('a committed close holds its pin until the route arrives', () => {
    const r = openKbui()
    act(() => {
      scrub.begin('close')
      scrub.move(0.5)
    })
    settle(20)
    act(() => scrub.end(true, 3))
    settle()
    expect(stageOpen(r.container)).toBe(0)
    expect(scrub.active()).toBe(true)
    act(() => {
      scrub.begin('close')
      scrub.move(0.9)
    })
    settle(20)
    expect(stageOpen(r.container)).toBe(0)
    act(() => r.go(-1))
    settle()
    expect(r.location()).toBe('/')
    expect(stageOpen(r.container)).toBe(0)
    expect(scrub.active()).toBe(false)
  })
  test('a flick commit leaves the stage lower one frame on than a still one', () => {
    const frameAfter = (velocity: number) => {
      const r = openKbui()
      act(() => {
        scrub.begin('close')
        scrub.move(0.5)
      })
      settle(20)
      act(() => scrub.end(true, velocity))
      settle(16)
      const open = stageOpen(r.container)
      cleanup()
      return open
    }
    expect(frameAfter(3)).toBeLessThan(frameAfter(0))
  })
  test('the bio follows the finger the same way', () => {
    const r = renderAt('/about')
    settle()
    const bio = () =>
      Number(
        r.container.querySelector<HTMLElement>('[data-part="bio"]')?.style
          .opacity
      )
    expect(bio()).toBe(1)
    act(() => {
      scrub.begin('bio')
      scrub.move(1)
    })
    settle(20)
    expect(bio()).toBe(0)
    act(() => scrub.end(false, 0))
    settle()
    expect(bio()).toBe(1)
  })
  test('reduced motion: moves change nothing and a release lands at once', () => {
    stubReducedMotion(true)
    const r = openKbui()
    act(() => {
      scrub.begin('close')
      scrub.move(0.5)
    })
    settle(20)
    expect(stageOpen(r.container)).toBe(1)
    act(() => scrub.end(true, 3))
    expect(stageOpen(r.container)).toBe(0)
  })
  test('a route change mid-scrub drops the scrub', () => {
    const r = openKbui()
    act(() => {
      scrub.begin('close')
      scrub.move(0.5)
    })
    settle(20)
    act(() => r.go(-1))
    settle()
    expect(scrub.active()).toBe(false)
    expect(stageOpen(r.container)).toBe(0)
  })
  test('a phase scrub needs a neighbour other than the current view', () => {
    openKbui()
    act(() => scrub.begin('phase', 0))
    expect(scrub.active()).toBe(false)
    act(() => scrub.begin('phase', 9))
    expect(scrub.active()).toBe(false)
    act(() => scrub.begin('phase', 1))
    expect(scrub.active()).toBe(true)
  })
})

test('the first-open tab sequence survives a side change only within the mounted scene', () => {
  const { studies } = withProjectFields([], ['ultra', 'verm'])
  const catalog = { ...listedCatalog, studies }
  const r = renderAt('/work/kbui', catalog)
  const names = (container: HTMLElement, duration: number) =>
    phaseNames(container, duration).map(([, name]) => name)

  expect(names(r.container, 1600)).toEqual(['Try', 'Look'])
  fireEvent.keyDown(window, { key: 'Escape' })
  const sides = within(screen.getByRole('group', { name: 'Side' }))
  for (const side of ['Studies', 'Work']) {
    fireEvent.click(sides.getByRole('link', { name: side }))
    settle(300)
  }
  fireEvent.click(screen.getByLabelText('Open kbui'))
  expect(names(r.container, 3000)).toEqual(['Try'])

  r.unmount()
  const remount = renderAt('/work/kbui', catalog)
  expect(names(remount.container, 1600)).toEqual(['Try', 'Look'])
})
