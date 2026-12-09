import { useEffect, useRef, useState } from 'react'
import { armed, inReach } from '@app/eclipse/controls'
import { DECELERATION, pickCorner } from '@app/eclipse/projection'
import { CompareCard } from '../components/CompareCard'

// 1. Press & slide-off side-by-side
function PressPane({ isEngine }: { isEngine: boolean }) {
  const [pressed, setPressed] = useState(false)
  const [status, setStatus] = useState(
    isEngine ? 'Activated: 0. Dashed box = reach zone.' : 'Activated: 0. Ready.'
  )
  const countRef = useRef(0)
  const heldRef = useRef<{
    id: number
    sx: number
    sy: number
    maxD: number
    rect: DOMRect
    inside: boolean
  } | null>(null)

  return (
    <>
      <div className="nt-press-arena">
        {isEngine && <div className="nt-reach-ring" aria-hidden="true" />}
        <button
          type="button"
          className={`nt-press-btn ${pressed ? (isEngine ? 'is-engine' : 'is-css') : ''}`}
          onPointerDown={(e) => {
            heldRef.current = {
              id: e.pointerId,
              sx: e.clientX,
              sy: e.clientY,
              maxD: 0,
              rect: e.currentTarget.getBoundingClientRect(),
              inside: true,
            }
            try {
              e.currentTarget.setPointerCapture(e.pointerId)
            } catch {
              // Synthetic pointers in tests have no active capture id.
            }
            setPressed(true)
            setStatus(`Activated: ${countRef.current}. Holding...`)
          }}
          onPointerMove={(e) => {
            const h = heldRef.current
            if (!h || e.pointerId !== h.id) return
            h.maxD = Math.max(h.maxD, Math.hypot(e.clientX - h.sx, e.clientY - h.sy))
            if (isEngine) {
              const ok = inReach(h.rect, { x: e.clientX, y: e.clientY })
              h.inside = ok
              setPressed(ok)
              setStatus(
                `Activated: ${countRef.current}. ${ok ? 'Inside 70 px reach (re-pressed)' : 'Outside reach (paused)'}`
              )
            } else {
              const ok = inReach(h.rect, { x: e.clientX, y: e.clientY }, 0)
              setPressed(ok)
              setStatus(
                `Activated: ${countRef.current}. Moved ${Math.round(h.maxD)} px${h.maxD > 10 ? ' (click will be dropped)' : ''}`
              )
            }
          }}
          onPointerUp={(e) => {
            const h = heldRef.current
            if (!h || e.pointerId !== h.id) return
            heldRef.current = null
            setPressed(false)
            if (isEngine) {
              if (h.inside) {
                countRef.current++
                setStatus(`Activated: ${countRef.current}. Activated on lift!`)
              } else {
                setStatus(`Activated: ${countRef.current}. Slid off safely.`)
              }
            } else if (h.maxD <= 10) {
              countRef.current++
              setStatus(`Activated: ${countRef.current}. Still tap worked.`)
            } else {
              setStatus(
                `Activated: ${countRef.current}. Ignored! Moved ${Math.round(h.maxD)} px.`
              )
            }
          }}
          onPointerCancel={() => {
            heldRef.current = null
            setPressed(false)
          }}
        >
          Press &amp; slide
        </button>
      </div>
      <div className="study-pane-status">{status}</div>
    </>
  )
}

export function PressCompare() {
  return (
    <CompareCard
      title="Try both side by side · Press and slide-off"
      hint="Hold either button, drag sideways past the edge, slide back to the center, and let go."
      left={{
        label: 'Pure CSS',
        tag: 'Still tap only',
        tone: 'css',
        content: <PressPane isEngine={false} />,
      }}
      right={{
        label: 'My Engine',
        tag: '70 px reach margin',
        tone: 'engine',
        content: <PressPane isEngine />,
      }}
    />
  )
}

// 2. Three-detent sheet side-by-side
const SHEET_DETENTS = [
  { name: 'Peek', y: 145 },
  { name: 'Half', y: 80 },
  { name: 'Full', y: 12 },
] as const
const PLACES = [
  'Place 1 · Ferry Terminal',
  'Place 2 · Botanical Garden',
  'Place 3 · Pier 14 Overlook',
  'Place 4 · Civic Library',
  'Place 5 · North Market',
]

function SheetPane({ isEngine }: { isEngine: boolean }) {
  const [idx, setIdx] = useState(0)
  const [y, setY] = useState<number>(SHEET_DETENTS[0].y)
  const [anim, setAnim] = useState(false)
  const [badge, setBadge] = useState(
    isEngine ? 'My Engine owns touch (0 cancels)' : 'Browser owns scroll'
  )
  const [status, setStatus] = useState(
    isEngine
      ? 'Keeps 100% of moves; locks list below Full.'
      : 'Flick up. Watch pointercancel fire immediately.'
  )
  const listRef = useRef<HTMLUListElement>(null)
  const dragRef = useRef<{
    id: number
    sy: number
    fy: number
    ly: number
    lt: number
    v: number
  } | null>(null)

  return (
    <>
      <div className="nt-sheet-phone">
        <div className="nt-sheet-badge">{badge}</div>
        <div
          className="nt-sheet-panel"
          style={{
            transform: `translate3d(0, ${y}px, 0)`,
            transition: anim ? 'transform 300ms cubic-bezier(.22,1,.36,1)' : 'none',
          }}
          onPointerDown={(e) => {
            if (
              isEngine &&
              idx === 2 &&
              (e.target as Element).closest('.nt-sheet-list') &&
              (listRef.current?.scrollTop ?? 0) > 0
            ) {
              return
            }
            dragRef.current = {
              id: e.pointerId,
              sy: e.clientY,
              fy: y,
              ly: e.clientY,
              lt: e.timeStamp,
              v: 0,
            }
            setAnim(false)
            try {
              e.currentTarget.setPointerCapture(e.pointerId)
            } catch {
              // ignore
            }
            setBadge(
              isEngine
                ? 'My Engine owns touch (0 cancels)'
                : 'Browser took gesture (pointercancel)'
            )
          }}
          onPointerMove={(e) => {
            const d = dragRef.current
            if (!d || e.pointerId !== d.id) return
            const dt = Math.max(1, e.timeStamp - d.lt)
            d.v = ((e.clientY - d.ly) / dt) * 1000
            d.ly = e.clientY
            d.lt = e.timeStamp
            setY(Math.max(6, Math.min(160, d.fy + (e.clientY - d.sy))))
          }}
          onPointerUp={(e) => {
            const d = dragRef.current
            if (!d || e.pointerId !== d.id) return
            const proj = y + d.v * 0.12
            dragRef.current = null
            let best = 0
            SHEET_DETENTS.forEach((pt, i) => {
              if (Math.abs(pt.y - proj) < Math.abs(SHEET_DETENTS[best].y - proj))
                best = i
            })
            setIdx(best)
            setAnim(true)
            setY(SHEET_DETENTS[best].y)
            setStatus(
              isEngine
                ? `At ${SHEET_DETENTS[best].name}. Kept 100% of moves.`
                : `At ${SHEET_DETENTS[best].name}. Page code went blind after cancel.`
            )
          }}
        >
          <div className="nt-grabber" />
          <ul
            ref={listRef}
            className="nt-sheet-list"
            style={{ overflowY: isEngine && idx !== 2 ? 'hidden' : 'auto' }}
          >
            {PLACES.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="study-pane-status">{status}</div>
    </>
  )
}

export function SheetCompare() {
  return (
    <CompareCard
      title="Try both side by side · Three-detent sheet"
      hint="Flick each sheet handle up and down between Peek, Half, and Full. Watch who owns the touch."
      left={{
        label: 'Pure CSS (scroll-snap)',
        tag: 'Browser owns scroll',
        tone: 'css',
        content: <SheetPane isEngine={false} />,
      }}
      right={{
        label: 'My Engine',
        tag: 'Continuous ownership',
        tone: 'engine',
        content: <SheetPane isEngine />,
      }}
    />
  )
}

// 3. Corner throw side-by-side (uses real pickCorner + DECELERATION)
const CORNERS = ['top left', 'top right', 'bottom left', 'bottom right']

function ThrowPane({ isEngine }: { isEngine: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null)
  const tileRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x: 180, y: 130 })
  const [anim, setAnim] = useState(false)
  const [status, setStatus] = useState(
    isEngine
      ? 'Corner: bottom right. Flick toward any corner.'
      : 'Corner: bottom right. Short flicks fall back.'
  )
  const dragRef = useRef<{
    id: number
    sx: number
    sy: number
    fx: number
    fy: number
    samples: { t: number; x: number; y: number }[]
  } | null>(null)

  const getCorners = () => {
    const sw = stageRef.current?.clientWidth || 320
    const sh = stageRef.current?.clientHeight || 200
    const tw = tileRef.current?.offsetWidth || 96
    const th = tileRef.current?.offsetHeight || 56
    const pad = 10
    return [
      { x: pad, y: pad },
      { x: Math.max(pad, sw - tw - pad), y: pad },
      { x: pad, y: Math.max(pad, sh - th - pad) },
      { x: Math.max(pad, sw - tw - pad), y: Math.max(pad, sh - th - pad) },
    ]
  }

  useEffect(() => {
    const snap = () => {
      setAnim(false)
      setPos(getCorners()[3])
    }
    snap()
    window.addEventListener('resize', snap)
    return () => window.removeEventListener('resize', snap)
  }, [])

  return (
    <>
      <div className="nt-throw-stage" ref={stageRef}>
        <div
          ref={tileRef}
          className={`nt-throw-tile ${isEngine ? 'tone-engine' : 'tone-css'} ${anim ? 'is-anim' : ''}`}
          style={{ transform: `translate3d(${pos.x}px, ${pos.y}px, 0)` }}
          onPointerDown={(e) => {
            setAnim(false)
            dragRef.current = {
              id: e.pointerId,
              sx: e.clientX,
              sy: e.clientY,
              fx: pos.x,
              fy: pos.y,
              samples: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }],
            }
            try {
              e.currentTarget.setPointerCapture(e.pointerId)
            } catch {
              // ignore
            }
          }}
          onPointerMove={(e) => {
            const d = dragRef.current
            if (!d || e.pointerId !== d.id) return
            d.samples.push({ t: e.timeStamp, x: e.clientX, y: e.clientY })
            if (d.samples.length > 8) d.samples.shift()
            setPos({ x: d.fx + (e.clientX - d.sx), y: d.fy + (e.clientY - d.sy) })
          }}
          onPointerUp={(e) => {
            const d = dragRef.current
            if (!d || e.pointerId !== d.id) return
            const first = d.samples[0]
            const last = d.samples[d.samples.length - 1]
            const dt = Math.max(16, last.t - first.t) / 1000
            const v = { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt }
            dragRef.current = null
            const corners = getCorners()
            const i = pickCorner(
              pos,
              isEngine ? v : { x: 0, y: 0 },
              corners,
              DECELERATION.normal
            )
            setAnim(true)
            setPos(corners[i])
            setStatus(
              isEngine
                ? `Landed ${CORNERS[i]} (speed ${Math.round(v.x)}, ${Math.round(v.y)} px/s).`
                : `Landed ${CORNERS[i]} (nearest corner, speed ignored).`
            )
          }}
        >
          Call · 04:12
        </div>
      </div>
      <div className="study-pane-status">{status}</div>
    </>
  )
}

export function ThrowCompare() {
  return (
    <CompareCard
      title="Try both side by side · 2D Corner throw"
      hint="Give each tile a short, fast flick toward the opposite corner and let go before the halfway point."
      left={{
        label: 'Pure CSS (linear spring)',
        tag: 'Ignores speed',
        tone: 'css',
        content: <ThrowPane isEngine={false} />,
      }}
      right={{
        label: 'My Engine',
        tag: 'Uses release speed',
        tone: 'engine',
        content: <ThrowPane isEngine />,
      }}
    />
  )
}

// 4. Swipe to archive side-by-side (uses real armed() helper)
function SwipePane({
  isEngine,
  resetKey,
}: {
  isEngine: boolean
  resetKey: number
}) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [x, setX] = useState(0)
  const [anim, setAnim] = useState(false)
  const [isArmed, setIsArmed] = useState(false)
  const [archived, setArchived] = useState(false)
  const [status, setStatus] = useState(
    isEngine
      ? 'Pull past halfway to arm and archive.'
      : 'Reveals Archive button only.'
  )
  const dragRef = useRef<{ id: number; sx: number; fx: number } | null>(null)

  useEffect(() => {
    setX(0)
    setAnim(true)
    setIsArmed(false)
    setArchived(false)
    setStatus(
      isEngine
        ? 'Pull past halfway to arm and archive.'
        : 'Reveals Archive button only.'
    )
  }, [resetKey, isEngine])

  return (
    <>
      <div className="nt-swipe-box">
        <div className="nt-swipe-row" ref={rowRef}>
          <div className={`nt-swipe-bg ${isArmed ? 'is-armed' : ''}`}>
            {isArmed ? 'Release!' : 'Archive'}
          </div>
          <div
            className="nt-swipe-face"
            style={{
              transform: `translate3d(${x}px, 0, 0)`,
              transition: anim ? 'transform 260ms cubic-bezier(.22,1,.36,1)' : 'none',
            }}
            onPointerDown={(e) => {
              if (archived) return
              setAnim(false)
              dragRef.current = { id: e.pointerId, sx: e.clientX, fx: x }
              try {
                e.currentTarget.setPointerCapture(e.pointerId)
              } catch {
                // ignore
              }
            }}
            onPointerMove={(e) => {
              const d = dragRef.current
              if (!d || e.pointerId !== d.id) return
              const raw = Math.min(0, d.fx + (e.clientX - d.sx))
              if (!isEngine) {
                setX(Math.max(-94, raw))
                setStatus('Scroll-snap stops at −88 px.')
              } else {
                const w = rowRef.current?.clientWidth || 300
                const dist = -raw
                setX(dist <= 88 ? -dist : -(88 + (dist - 88) * 0.65))
                const nextArmed = armed(isArmed, dist, w * 0.55, 20)
                setIsArmed(nextArmed)
                setStatus(
                  nextArmed
                    ? 'Armed past 55%! Lift to archive or pull back.'
                    : `Pulling (${Math.round((dist / w) * 100)}%)...`
                )
              }
            }}
            onPointerUp={(e) => {
              const d = dragRef.current
              if (!d || e.pointerId !== d.id) return
              dragRef.current = null
              setAnim(true)
              if (!isEngine) {
                const open = x < -44
                setX(open ? -88 : 0)
                setStatus(open ? 'Stopped at −88 px (stays open).' : 'Closed.')
              } else if (isArmed) {
                setArchived(true)
                setX(-(rowRef.current?.clientWidth || 340))
                setStatus('Archived in one swipe!')
              } else {
                const open = x < -44
                setX(open ? -88 : 0)
                setStatus(
                  open ? 'Revealed Archive (−88 px).' : 'Disarmed and closed.'
                )
              }
            }}
          >
            <strong>Invoice #2291</strong>
            <span style={{ color: 'var(--s-muted)', fontSize: '0.78rem' }}>
              ← Swipe
            </span>
          </div>
        </div>
      </div>
      <div className="study-pane-status">{status}</div>
    </>
  )
}

export function SwipeCompare() {
  const [resetKey, setResetKey] = useState(0)
  return (
    <CompareCard
      title="Try both side by side · Swipe to archive"
      hint="Pull each message all the way to the left. On the right, pull past 55% to arm, then pull back to disarm or lift to archive."
      action={
        <button
          type="button"
          className="study-small-btn"
          onClick={() => setResetKey((n) => n + 1)}
        >
          Reset both rows
        </button>
      }
      left={{
        label: 'Pure CSS (scroll-snap)',
        tag: 'Stops at −88 px',
        tone: 'css',
        content: <SwipePane isEngine={false} resetKey={resetKey} />,
      }}
      right={{
        label: 'My Engine',
        tag: 'Arms past 55%',
        tone: 'engine',
        content: <SwipePane isEngine resetKey={resetKey} />,
      }}
    />
  )
}

// 5. Card to fullscreen side-by-side
const CARDS = [
  { title: 'Night ferry', css: 'linear-gradient(150deg,#d97706,#78350f)', eng: 'linear-gradient(150deg,#2563eb,#1e3a8a)' },
  { title: 'Salt flats', css: 'linear-gradient(150deg,#b45309,#451a03)', eng: 'linear-gradient(150deg,#0284c7,#0c4a6e)' },
]

function MorphPane({ isEngine }: { isEngine: boolean }) {
  const [open, setOpen] = useState<{ title: string; bg: string } | null>(null)
  const [dy, setDy] = useState(0)
  const [anim, setAnim] = useState(false)
  const [status, setStatus] = useState(
    isEngine ? 'Tap a card to open, then pull down.' : 'Tap a card to open.'
  )
  const dragRef = useRef<{ id: number; sy: number; dy: number } | null>(null)

  const q = Math.min(1, dy / 130)

  return (
    <>
      <div className="nt-morph-phone">
        <div className="nt-morph-grid">
          {CARDS.map((c) => {
            const bg = isEngine ? c.eng : c.css
            return (
              <button
                key={c.title}
                type="button"
                className="nt-morph-card"
                style={{ background: bg }}
                onClick={() => {
                  setOpen({ title: c.title, bg })
                  setDy(0)
                  setAnim(false)
                  setStatus(
                    isEngine
                      ? 'Open. Pull down to scrub and dismiss.'
                      : 'Open. Try pulling down: it stays frozen.'
                  )
                }}
              >
                {c.title}
              </button>
            )
          })}
        </div>
        {open && (
          <div
            className="nt-morph-overlay"
            style={{ background: `rgba(0,0,0,${(0.45 * (1 - 0.6 * q)).toFixed(2)})` }}
          >
            <div
              className="nt-morph-panel"
              style={{
                background: open.bg,
                transform: `translate3d(0, ${dy}px, 0) scale(${1 - 0.14 * q})`,
                borderRadius: `${Math.round(18 * q)}px`,
                transition: anim
                  ? 'transform 240ms cubic-bezier(.22,1,.36,1), border-radius 240ms'
                  : 'none',
              }}
              onPointerDown={(e) => {
                if ((e.target as Element).closest('button')) return
                setAnim(false)
                dragRef.current = { id: e.pointerId, sy: e.clientY, dy: 0 }
                try {
                  e.currentTarget.setPointerCapture(e.pointerId)
                } catch {
                  // ignore
                }
              }}
              onPointerMove={(e) => {
                const d = dragRef.current
                if (!d || e.pointerId !== d.id) return
                const nextDy = Math.max(0, e.clientY - d.sy)
                d.dy = nextDy
                if (!isEngine) {
                  setStatus(
                    'View Transition ignores pull (y stays 0). Use Close.'
                  )
                  return
                }
                setDy(nextDy)
                setStatus(`Scrubbing live (y = ${Math.round(nextDy)} px).`)
              }}
              onPointerUp={(e) => {
                const d = dragRef.current
                if (!d || e.pointerId !== d.id) return
                const finalDy = d.dy
                dragRef.current = null
                if (!isEngine) return
                if (finalDy > 62) {
                  setOpen(null)
                  setDy(0)
                  setStatus('Dismissed by pull! Returned to its grid slot.')
                } else {
                  setAnim(true)
                  setDy(0)
                  setStatus('Changed your mind, sprang back open.')
                }
              }}
            >
              <button
                type="button"
                className="nt-morph-close"
                onClick={() => {
                  setOpen(null)
                  setDy(0)
                  setStatus('Closed via Close button.')
                }}
              >
                Close
              </button>
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                  {open.title}
                </div>
                <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>
                  {isEngine
                    ? 'Pull down anywhere to shrink and dismiss.'
                    : 'Play-only transition. Dragging down does nothing.'}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="study-pane-status">{status}</div>
    </>
  )
}

export function MorphCompare() {
  return (
    <CompareCard
      title="Try both side by side · Card to fullscreen"
      hint="Tap a card in each frame to open it, then try pulling downward anywhere on the open card to dismiss it."
      left={{
        label: 'Pure CSS (View Transition)',
        tag: 'Play-only',
        tone: 'css',
        content: <MorphPane isEngine={false} />,
      }}
      right={{
        label: 'My Engine',
        tag: 'Scrubbable spring',
        tone: 'engine',
        content: <MorphPane isEngine />,
      }}
    />
  )
}
