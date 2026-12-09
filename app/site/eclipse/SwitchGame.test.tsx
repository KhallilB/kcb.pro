import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fieldsFor } from '@app/eclipse/fields'
import { listedCatalog } from '@app/portfolio/content'
import { FieldPanel } from './FieldPanel'
import { gamePreferenceKey } from './game-preference'
import { bestScoreKey, kbuiBestScoreKey } from './wave-score'

const [, kbui] = fieldsFor(listedCatalog, 'work')

function memoryStorage() {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value))
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    clear: () => {
      store.clear()
    },
  }
}

function solveFromDom(switches: HTMLElement[]): number[] {
  const count = switches.length
  const masks = Array.from({ length: count }, (_, i) => 1 << i)
  let startMask = 0
  for (let i = 0; i < count; i++) {
    if (switches[i].getAttribute('aria-checked') === 'true') {
      startMask |= 1 << i
    }
    const label = switches[i].getAttribute('aria-label') ?? ''
    const afterLinked = label.split('linked to')[1] ?? ''
    for (const match of afterLinked.matchAll(/\d+/g)) {
      masks[i] |= 1 << (Number(match[0]) - 1)
    }
  }
  const goal = (1 << count) - 1
  for (let sub = 0; sub < 1 << count; sub++) {
    let state = startMask
    for (let i = 0; i < count; i++) {
      if (sub & (1 << i)) state ^= masks[i]
    }
    if (state === goal) {
      const flips: number[] = []
      for (let i = 0; i < count; i++) {
        if (sub & (1 << i)) flips.push(i)
      }
      return flips
    }
  }
  throw new Error('Expected solvable board from accessible DOM')
}

let storage: ReturnType<typeof memoryStorage>

beforeEach(() => {
  storage = memoryStorage()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

test('opening kbui hides puzzle controls until launcher is pressed and preserves the playground', () => {
  render(<FieldPanel field={kbui} open phase="try" />)
  const stage = within(screen.getByRole('region', { name: 'kbui' }))
  const frame = stage.getByTitle('kbui playground')
  expect(frame.closest('[inert]')).toBeNull()
  expect(stage.queryByRole('group', { name: 'Linked switches' })).toBeNull()

  const launcher = stage.getByRole('button', { name: 'Play linked switches' })
  fireEvent.click(launcher)

  expect(frame.closest('[inert]')).not.toBeNull()
  const switches = stage.getAllByRole('switch')
  expect(switches).toHaveLength(3)
  // Names describe wiring only, never on/off state.
  for (const sw of switches) {
    expect(sw.getAttribute('aria-label')).toMatch(
      /^Switch \d, linked to switch/
    )
    expect(sw.getAttribute('aria-label')).not.toMatch(/\b(on|off)\b/i)
  }
  expect(switches.map((s) => s.tabIndex)).toEqual([0, -1, -1])

  fireEvent.click(stage.getByRole('button', { name: 'Back to kbui' }))
  expect(launcher).toHaveFocus()
  expect(stage.getByTitle('kbui playground')).toBe(frame)
  expect(frame.closest('[inert]')).toBeNull()
})

test('solving board 1 announces par clear, skips pause on Space without flipping, and keeps focus', () => {
  vi.useFakeTimers()
  render(<FieldPanel field={kbui} open phase="try" />)
  const stage = within(screen.getByRole('region', { name: 'kbui' }))

  fireEvent.click(stage.getByRole('button', { name: 'Play linked switches' }))
  const switches = stage.getAllByRole('switch')
  const solution = solveFromDom(switches)
  expect(solution).toHaveLength(2)

  const reset = stage.getByRole('button', { name: 'Reset board' })
  expect(reset).toBeDisabled()

  fireEvent.click(switches[solution[0]])
  expect(stage.getByLabelText('Board moves')).toHaveTextContent('1')
  expect(reset).toBeEnabled()

  fireEvent.click(switches[solution[1]])
  expect(stage.getByLabelText('Board moves')).toHaveTextContent('2')
  expect(stage.getByRole('status')).toHaveTextContent(
    'Board 1 cleared at par. Next: 4 switches.'
  )

  act(() => {
    switches[2].focus()
  })
  fireEvent.keyDown(switches[2], { key: ' ' })

  const board2Switches = stage.getAllByRole('switch')
  expect(board2Switches).toHaveLength(4)
  expect(stage.getByLabelText('Board moves')).toHaveTextContent('0')
  expect(board2Switches[2]).toHaveFocus()
})

test('hovering or keyboard-focusing highlights connected wires without premature preview on open', () => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: true,
      media: '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
  )
  const { container } = render(<FieldPanel field={kbui} open phase="try" />)
  const stage = within(screen.getByRole('region', { name: 'kbui' }))

  fireEvent.click(stage.getByRole('button', { name: 'Play linked switches' }))
  const wires = [...container.querySelectorAll('.switch-wire')]
  expect(wires.length).toBeGreaterThanOrEqual(2)
  // Initial programmatic focus does not thicken wires prematurely.
  expect(wires.some((w) => w.getAttribute('data-active') === 'true')).toBe(
    false
  )

  const switches = stage.getAllByRole('switch')
  fireEvent.pointerEnter(switches[0], { pointerType: 'touch' })
  expect(wires.some((w) => w.getAttribute('data-active') === 'true')).toBe(
    false
  )

  fireEvent.pointerEnter(switches[0], { pointerType: 'mouse' })
  expect(wires.some((w) => w.getAttribute('data-active') === 'true')).toBe(true)

  fireEvent.pointerLeave(switches[0])
  expect(wires.some((w) => w.getAttribute('data-active') === 'true')).toBe(
    false
  )
})

test('unlimited tries never ends the run, reset restores board and moves to 0, and keyboard controls work', () => {
  render(<FieldPanel field={kbui} open phase="try" />)
  const stage = within(screen.getByRole('region', { name: 'kbui' }))
  const launcher = stage.getByRole('button', { name: 'Play linked switches' })

  fireEvent.click(launcher)
  const switches = stage.getAllByRole('switch')
  const initialStates = switches.map((s) => s.getAttribute('aria-checked'))

  // Flip switch 1 ten times: unlimited tries keeps playing.
  for (let i = 0; i < 10; i++) {
    fireEvent.click(switches[0])
  }
  expect(stage.getByLabelText('Board moves')).toHaveTextContent('10')
  expect(stage.getAllByRole('switch')).toHaveLength(3)

  // Reset restores start state, resets moves to 0, and returns focus to the switch row.
  fireEvent.click(stage.getByRole('button', { name: 'Reset board' }))
  expect(stage.getByLabelText('Board moves')).toHaveTextContent('0')
  expect(switches[0]).toHaveFocus()
  expect(switches.map((s) => s.getAttribute('aria-checked'))).toEqual(
    initialStates
  )

  // Arrow wrapping, Home/End, digits, R, Escape.
  act(() => {
    switches[0].focus()
  })
  fireEvent.keyDown(switches[0], { key: 'ArrowLeft' })
  expect(switches[2]).toHaveFocus()
  fireEvent.keyDown(switches[2], { key: 'ArrowRight' })
  expect(switches[0]).toHaveFocus()
  fireEvent.keyDown(switches[0], { key: 'End' })
  expect(switches[2]).toHaveFocus()
  fireEvent.keyDown(switches[2], { key: 'Home' })
  expect(switches[0]).toHaveFocus()
  fireEvent.keyDown(switches[0], { key: '2' })
  expect(stage.getByLabelText('Board moves')).toHaveTextContent('1')
  fireEvent.keyDown(switches[0], { key: 'r' })
  expect(stage.getByLabelText('Board moves')).toHaveTextContent('0')
  fireEvent.keyDown(switches[0], { key: 'Escape' })
  expect(stage.queryByRole('group', { name: 'Linked switches' })).toBeNull()
  expect(launcher).toHaveFocus()
})

test('clearing boards updates kbui_best only under consent without touching wave_best and sends scoped events', () => {
  vi.useFakeTimers()
  const fetchSpy = vi
    .fn()
    .mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetchSpy)
  storage.setItem(gamePreferenceKey, 'share')
  storage.setItem(bestScoreKey, '99')

  render(<FieldPanel field={kbui} open phase="try" />)
  const stage = within(screen.getByRole('region', { name: 'kbui' }))

  fireEvent.click(stage.getByRole('button', { name: 'Play linked switches' }))
  const switches = stage.getAllByRole('switch')
  fireEvent.click(switches[0])
  fireEvent.click(stage.getByRole('button', { name: 'Reset board' }))

  for (const idx of solveFromDom(stage.getAllByRole('switch'))) {
    fireEvent.click(stage.getAllByRole('switch')[idx])
  }

  expect(storage.getItem(kbuiBestScoreKey)).toBe('1')
  expect(storage.getItem(bestScoreKey)).toBe('99')
  expect(stage.getByLabelText('Best 1')).toBeInTheDocument()

  const sentEvents = fetchSpy.mock.calls.map(
    ([, init]) => (init?.headers as Record<string, string>)?.['X-Game-Event']
  )
  expect(sentEvents).toEqual([
    'switch-open-keyboard',
    'switch-reset',
    'switch-clear',
  ])
})
