import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { armed } from '@app/eclipse/controls'
import { DEFAULT_SLOP, rubberBand, rubberBandSlope } from '@app/eclipse/gesture'
import { DECELERATION, pickDetent } from '@app/eclipse/projection'
import { follow, release, type ScrubSink } from '@app/eclipse/scrub'
import { spring, TUNING, type Spring } from '@app/eclipse/spring'
import {
  useTouchGesture,
  type Surface,
} from '@app/site/eclipse/useTouchGesture'
import type { LabMode } from './mode'
import { useSpringLoop } from './useSpringLoop'

export const MESSAGES = [
  'Invoice #2291 is ready',
  'Lunch on Thursday?',
  'Your build passed',
  'Design review notes',
  'Flight check-in opens',
] as const

/** Width of the revealed action, px. */
export const REVEAL = 88
/** Share of the row a pull must reach to arm the full-swipe archive. */
export const ARM_SHARE = 0.55
const ARM_SLACK = 24
const IOS_BAND = 0.55
// Touches this close to the left edge belong to the browser's back swipe.
const EDGE_GUARD = 24
const FALLBACK_WIDTH = 358

type Dir = 1 | -1

interface Grip {
  row: number
  holding: boolean
  from: number
  dir: Dir
  last: number | null
  armed: boolean
}

function offsetFor(raw: number, width: number): number {
  if (raw < 0) return -rubberBand(-raw, 24, IOS_BAND)
  if (raw <= REVEAL) return raw
  return REVEAL + rubberBand(raw - REVEAL, width * 0.5, IOS_BAND)
}
function slopeFor(raw: number, width: number): number {
  if (raw < 0) return rubberBandSlope(-raw, 24, IOS_BAND)
  if (raw <= REVEAL) return 1
  return rubberBandSlope(raw - REVEAL, width * 0.5, IOS_BAND)
}

interface RowsProps {
  mode: LabMode
  reduced: boolean
  live: number[]
  archive(i: number): void
}

function EngineRows({ reduced, live, archive }: RowsProps) {
  const listRef = useRef<HTMLUListElement>(null)
  const faces = useRef<(HTMLDivElement | null)[]>([])
  const actions = useRef<(HTMLDivElement | null)[]>([])
  const [springs] = useState<Spring[]>(() =>
    MESSAGES.map(() => spring(0, TUNING.navigate))
  )
  const [icons] = useState<Spring[]>(() =>
    MESSAGES.map(() => spring(1, TUNING.press))
  )
  const grip = useRef<Grip>({
    row: -1,
    holding: false,
    from: 0,
    dir: 1,
    last: null,
    armed: false,
  })
  const leaving = useRef(new Set<number>())
  const reducedRef = useRef(reduced)
  useLayoutEffect(() => {
    reducedRef.current = reduced
  })
  const width = () => listRef.current?.clientWidth || FALLBACK_WIDTH

  const paint = useCallback(() => {
    springs.forEach((s, i) => {
      const face = faces.current[i]
      if (face) face.style.transform = `translate3d(${-s.x}px, 0, 0)`
      const action = actions.current[i]
      if (action) {
        action.style.width = `${Math.max(REVEAL, s.x)}px`
        action.style.setProperty('--icon', icons[i].x.toFixed(3))
      }
    })
  }, [springs, icons])

  const wake = useSpringLoop({
    springs: [...springs, ...icons],
    paint,
    reduced,
    rest() {
      for (const i of leaving.current) {
        // Back at rest, so an undo brings the row back closed.
        follow(springs[i], 0)
        archive(i)
      }
      leaving.current.clear()
    },
  })

  const settle = useCallback(
    (row: number, to: number, v = 0) => {
      release(springs[row], to, v, reducedRef.current)
      wake()
    },
    [springs, wake]
  )
  const setArmed = useCallback(
    (row: number, on: boolean) => {
      grip.current.armed = on
      actions.current[row]?.setAttribute('data-armed', on ? 'true' : 'false')
      release(icons[row], on ? 1.3 : 1, icons[row].v, reducedRef.current)
      wake()
    },
    [icons, wake]
  )

  const scrub = useMemo<ScrubSink>(
    () => ({
      active: () => grip.current.holding,
      move(progress) {
        const g = grip.current
        if (!g.holding) return
        g.last = progress
        const w = width()
        const raw = g.from + g.dir * progress * w
        follow(springs[g.row], offsetFor(raw, w))
        const on = armed(g.armed, raw, w * ARM_SHARE, ARM_SLACK)
        if (on !== g.armed) setArmed(g.row, on)
        paint()
      },
      end(_commit, velocity) {
        const g = grip.current
        if (!g.holding) return
        g.holding = false
        const w = width()
        const raw = g.last === null ? g.from : g.from + g.dir * g.last * w
        const v = g.dir * velocity * w * slopeFor(raw, w)
        if (g.armed) {
          setArmed(g.row, false)
          leaving.current.add(g.row)
          return settle(g.row, w, Math.max(v, 0))
        }
        const to = [0, REVEAL][
          pickDetent(raw, v, [0, REVEAL], DECELERATION.fast)
        ]
        settle(g.row, to, v)
      },
    }),
    [springs, paint, settle, setArmed]
  )

  const surfaces = useCallback(
    (target: Element, at: { x: number }): Surface[] => {
      const face = target.closest<HTMLElement>('[data-face]')
      if (!face || at.x < EDGE_GUARD) return []
      const row = Number(face.dataset.face)
      const travel = width()
      // One open row at a time, as in Mail.
      springs.forEach((s, i) => {
        if (i !== row && s.target !== 0) settle(i, 0)
      })
      const begin = (dir: Dir) => {
        grip.current = {
          row,
          holding: true,
          from: springs[row].x,
          dir,
          last: null,
          armed: false,
        }
      }
      const swap = (dir: Dir): number | null => {
        const g = grip.current
        if (!g.holding || g.dir === dir || g.last === null || g.last >= 0)
          return null
        const past = -g.last
        g.dir = dir
        g.last = past
        return past
      }
      const open: Surface = {
        spec: { axis: 'x', direction: -1, travel, slop: DEFAULT_SLOP },
        oneWay: true,
        begin: () => begin(1),
        commit: () => {},
        handOver: () => swap(1),
      }
      const shut: Surface = {
        spec: { axis: 'x', direction: 1, travel, slop: DEFAULT_SLOP },
        oneWay: true,
        reverse: open,
        begin: () => begin(-1),
        commit: () => {},
        handOver: () => swap(-1),
      }
      open.reverse = shut
      return [open, shut]
    },
    [springs, settle]
  )

  useTouchGesture(listRef, { enabled: true, surfaces, scrub, reduced })

  return (
    <ul
      ref={listRef}
      className="lab-swipe-list"
      data-lab="swipe-list"
      data-mode="engine"
    >
      {MESSAGES.map((message, i) =>
        live.includes(i) ? (
          <li key={message} className="lab-swipe-row" data-row={i}>
            <div
              ref={(el) => {
                actions.current[i] = el
              }}
              className="lab-swipe-action"
              data-armed="false"
            >
              <button
                type="button"
                className="lab-swipe-archive"
                onFocus={() => settle(i, REVEAL)}
                onBlur={() => !grip.current.holding && settle(i, 0)}
                onClick={() => archive(i)}
              >
                Archive
              </button>
            </div>
            <div
              ref={(el) => {
                faces.current[i] = el
              }}
              className="lab-swipe-face"
              data-face={i}
              onClick={() => springs[i].target !== 0 && settle(i, 0)}
            >
              {message}
            </div>
          </li>
        ) : null
      )}
    </ul>
  )
}

function PlatformRows({ live, archive }: RowsProps) {
  return (
    <ul className="lab-swipe-list" data-lab="swipe-list" data-mode="platform">
      {MESSAGES.map((message, i) =>
        live.includes(i) ? (
          <li
            key={message}
            className="lab-swipe-row lab-swipe-snap"
            data-row={i}
          >
            <div className="lab-swipe-face" data-face={i}>
              {message}
            </div>
            <div className="lab-swipe-action">
              <button
                type="button"
                className="lab-swipe-archive"
                onClick={() => archive(i)}
              >
                Archive
              </button>
            </div>
          </li>
        ) : null
      )}
    </ul>
  )
}

function StockRows({ live, archive }: RowsProps) {
  return (
    <ul className="lab-swipe-list" data-lab="swipe-list" data-mode="stock">
      {MESSAGES.map((message, i) =>
        live.includes(i) ? (
          <li
            key={message}
            className="lab-swipe-row lab-swipe-stock"
            data-row={i}
          >
            <span>{message}</span>
            <button
              type="button"
              className="lab-chip"
              onClick={() => archive(i)}
            >
              Archive
            </button>
          </li>
        ) : null
      )}
    </ul>
  )
}

export function SwipeBench({
  mode,
  reduced,
}: {
  mode: LabMode
  reduced: boolean
}) {
  const all = MESSAGES.map((_, i) => i)
  const [live, setLive] = useState(all)
  const [lastArchived, setLastArchived] = useState<number | null>(null)
  const archive = useCallback((i: number) => {
    setLive((rows) => rows.filter((r) => r !== i))
    setLastArchived(i)
  }, [])
  const Rows =
    mode === 'engine'
      ? EngineRows
      : mode === 'platform'
        ? PlatformRows
        : StockRows
  return (
    <div className="lab-swipe-bench">
      <div className="lab-swipe-status">
        <p role="status" data-lab="swipe-status">
          {lastArchived === null
            ? `${live.length} messages`
            : `Archived “${MESSAGES[lastArchived]}”`}
        </p>
        {lastArchived !== null && (
          <button
            type="button"
            className="lab-chip"
            onClick={() => {
              setLive((rows) => [...rows, lastArchived].sort((a, b) => a - b))
              setLastArchived(null)
            }}
          >
            Undo
          </button>
        )}
      </div>
      <Rows
        key={mode}
        mode={mode}
        reduced={reduced}
        live={live}
        archive={archive}
      />
    </div>
  )
}
