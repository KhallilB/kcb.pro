import { useEffect, useState, type ReactNode } from 'react'
import { useReducedMotion } from '@app/site/eclipse/useMotion'
import { MODES, parseMode, type LabMode } from './mode'
import { MorphBench } from './MorphBench'
import { PressBench } from './PressBench'
import { RecordControl } from './RecordControl'
import type { TraceTargets } from './recorder'
import { SheetBench } from './SheetBench'
import { SwipeBench } from './SwipeBench'
import { ThrowBench } from './ThrowBench'
import '@app/styles/touch-lab.css'

interface BenchCopy {
  id: string
  title: string
  useCase: string
  tryThis: string
  feel: Record<LabMode, string>
  trace: TraceTargets
}

const BENCHES: readonly BenchCopy[] = [
  {
    id: 'press',
    title: '1 · Press and slide-off',
    useCase: 'Every button on a phone.',
    tryThis:
      'Hold a button, slide your thumb well outside it and back, then lift. Start a press in the row and scroll the page.',
    feel: {
      stock:
        'Grey tap flash, hover that sticks after a tap, no press state while held.',
      platform:
        'CSS fixes the flash, sticky hover and focus ring. The press still has no tolerance zone and no clean scroll cancel.',
      engine:
        'Press springs in on touch-down, stays alive 70 px outside the button, cancels on slide-off or scroll, and re-presses if you slide back.',
    },
    trace: { rects: { button: '.lab-press-primary' } },
  },
  {
    id: 'sheet',
    title: '2 · Three-detent sheet',
    useCase: 'Maps-style sheets, filters, comments.',
    tryThis:
      'Flick between Peek, Half and Full. At Full, scroll the list, return to its top, then start a new pull down.',
    feel: {
      stock: 'Buttons jump the height. Dragging only scrolls the list.',
      platform:
        'Scroll-snap gives native momentum between detents. A pull down from the list never moves the sheet: the browser locks each gesture to one scroller.',
      engine:
        'A flick projects to the next detent, over-pull rubber-bands, you can catch it moving, and a pull at the list top drags the sheet.',
    },
    trace: {
      rects: { sheet: "[data-lab='sheet']" },
      scrolls: {
        list: "[data-lab='sheet-list']",
        layer: "[data-lab='sheet-layer']",
      },
    },
  },
  {
    id: 'throw',
    title: '3 · Corner throw',
    useCase: 'In-page call tile, mini player, chat bubble.',
    tryThis:
      'Drag the tile and flick it toward a far corner. Grab it again while it is still flying.',
    feel: {
      stock:
        'Lands on the nearest corner whatever your flick, on a fixed 300 ms ease. Catching it mid-flight jumps.',
      platform:
        'Spring-shaped CSS easing and a clean mid-flight catch, but release speed is still ignored.',
      engine:
        'Each axis coasts on its own from your release speed; the tile lands in the corner you aimed at.',
    },
    trace: { rects: { tile: "[data-lab='throw-tile']" } },
  },
  {
    id: 'swipe',
    title: '4 · Swipe to archive',
    useCase: 'Mail, messages, to-do rows.',
    tryThis:
      'Swipe a row left a little to reveal Archive, or pull far until the icon pops, then pull back to disarm before you lift.',
    feel: {
      stock: 'An Archive button on every row. Swiping does nothing.',
      platform:
        'Horizontal scroll-snap reveals the action with native momentum. No threshold, no arming, no full-swipe.',
      engine:
        'Past the action the row resists; crossing the threshold arms with a pop, pulling back disarms, and an armed lift archives.',
    },
    trace: { rects: { rows: '[data-face]' } },
  },
  {
    id: 'morph',
    title: '5 · Card to fullscreen',
    useCase: 'App Store cards, galleries, product detail.',
    tryThis:
      'Open a card, then pull it down slowly, change your mind, and pull again with a flick.',
    feel: {
      stock: 'Opens and closes instantly with a button.',
      platform:
        'A View Transition morphs it, but it plays like a video: no finger can scrub, reverse or catch it.',
      engine:
        'Your pull scrubs scale, corners and dim; a flick flies it back into its slot at your speed; you can catch it on the way.',
    },
    trace: {
      rects: {
        panel: "[data-lab='morph-panel']",
        cards: "[data-lab^='morph-card-']",
      },
    },
  },
]

function Bench({
  copy,
  mode,
  children,
}: {
  copy: BenchCopy
  mode: LabMode
  children: ReactNode
}) {
  return (
    <section
      className="lab-bench"
      aria-labelledby={`bench-${copy.id}`}
      data-bench={copy.id}
    >
      <h2 id={`bench-${copy.id}`}>{copy.title}</h2>
      <p className="lab-meta">
        <span>Use: {copy.useCase}</span>
        <span>Try: {copy.tryThis}</span>
      </p>
      <p className="lab-feel" data-lab="feel">
        {copy.feel[mode]}
      </p>
      {children}
      <RecordControl
        key={mode}
        bench={copy.id}
        mode={mode}
        targets={copy.trace}
      />
    </section>
  )
}

export function NativeLab() {
  const reduced = useReducedMotion()
  const [mode, setMode] = useState<LabMode>('engine')

  // Read after hydration so the prerendered page always matches the first render.
  useEffect(() => setMode(parseMode(window.location.search)), [])

  const choose = (next: LabMode) => {
    setMode(next)
    const url = new URL(window.location.href)
    url.searchParams.set('mode', next)
    window.history.replaceState(window.history.state, '', url)
  }

  const benches: Record<string, ReactNode> = {
    press: <PressBench mode={mode} reduced={reduced} />,
    sheet: <SheetBench mode={mode} reduced={reduced} />,
    throw: <ThrowBench mode={mode} reduced={reduced} />,
    swipe: <SwipeBench mode={mode} reduced={reduced} />,
    morph: <MorphBench mode={mode} reduced={reduced} />,
  }

  return (
    <main data-lab="page" data-testid="lab-page" className="lab-page">
      <header className="lab-bar">
        <h1>Native interaction lab</h1>
        <div
          className="lab-modes"
          role="radiogroup"
          aria-label="Implementation"
        >
          {MODES.map((m) => (
            <label key={m.id} className="lab-mode">
              <input
                type="radio"
                name="lab-mode"
                value={m.id}
                checked={mode === m.id}
                onChange={() => choose(m.id)}
              />
              <span>{m.label}</span>
            </label>
          ))}
        </div>
      </header>
      <p className="lab-intro">
        Each bench runs one interaction three ways: an untuned page, the best
        HTML and CSS can do alone, and our spring engine. Switch at the top and
        try each on a phone.
      </p>
      {BENCHES.map((copy) => (
        <Bench key={copy.id} copy={copy} mode={mode}>
          {benches[copy.id]}
        </Bench>
      ))}
    </main>
  )
}
