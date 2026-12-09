import { test } from '@playwright/test'
import type { Page } from '@playwright/test'

export type Point = { x: number; y: number }

export type TraceSample = {
  t: number
  finger: Point | null
  disc: Point
  wipe: number | null
}

export function at(page: Page, fx: number, fy: number): Point {
  const v = page.viewportSize()!
  return { x: v.width * fx, y: v.height * fy }
}

export function native(page: Page): boolean {
  return page.context().browser()?.browserType().name() === 'chromium'
}

type Finger = {
  move(p: Point, atMs?: number): Promise<void>
  up(opts?: { click?: boolean; atMs?: number }): Promise<void>
}

type Phase = 'start' | 'move' | 'end'

type Step = {
  phase: Phase
  p: Point
  click?: boolean
  /** Wait this long before the step. */
  wait?: number
  /** Wait for two frames first, so the previous move has painted. */
  paint?: boolean
}

/** Runs the steps inside the page, so timing never waits on a round trip. */
async function dispatchAll(page: Page, steps: Step[]): Promise<void> {
  await page.evaluate(async (steps) => {
    const w = window as unknown as { __touchTarget?: Element }
    for (const { phase, p, click, wait, paint } of steps) {
      if (wait) await new Promise((done) => setTimeout(done, wait))
      // Capped, so a slow renderer cannot stretch the gap past the recognizer's velocity window.
      if (paint)
        await Promise.race([
          new Promise((done) =>
            requestAnimationFrame(() => requestAnimationFrame(done))
          ),
          new Promise((done) => setTimeout(done, 40)),
        ])
      if (phase === 'start') {
        w.__touchTarget = document.elementFromPoint(p.x, p.y) ?? document.body
      }
      const target = w.__touchTarget!
      const pointerType = {
        start: 'pointerdown',
        move: 'pointermove',
        end: 'pointerup',
      }[phase]
      target.dispatchEvent(
        new PointerEvent(pointerType, {
          pointerType: 'touch',
          pointerId: 1,
          isPrimary: true,
          button: 0,
          buttons: phase === 'end' ? 0 : 1,
          clientX: p.x,
          clientY: p.y,
          bubbles: true,
          cancelable: true,
          composed: true,
        })
      )
      // WebKit has no Touch constructor and wants TouchLists; Gecko is the reverse.
      const pageX = p.x + window.scrollX
      const pageY = p.y + window.scrollY
      // createTouch/createTouchList are legacy WebKit APIs, absent from lib.dom.
      const legacy = document as Document & {
        createTouch?(...args: unknown[]): Touch
        // Returns a TouchList; typed as Touch[] because TouchEventInit only names arrays.
        createTouchList?(...touches: Touch[]): Touch[]
      }
      const touch = legacy.createTouch
        ? legacy.createTouch(
            window,
            target,
            0,
            pageX,
            pageY,
            p.x,
            p.y,
            p.x,
            p.y
          )
        : new Touch({
            identifier: 0,
            target,
            clientX: p.x,
            clientY: p.y,
            pageX,
            pageY,
          })
      const list = (...t: Touch[]) =>
        legacy.createTouchList ? legacy.createTouchList(...t) : t
      const live = phase === 'end' ? list() : list(touch)
      target.dispatchEvent(
        new TouchEvent(
          { start: 'touchstart', move: 'touchmove', end: 'touchend' }[phase],
          {
            touches: live,
            targetTouches: live,
            changedTouches: list(touch),
            bubbles: true,
            cancelable: true,
            composed: true,
          }
        )
      )
      if (phase === 'end' && click) {
        target.dispatchEvent(
          new MouseEvent('click', {
            clientX: p.x,
            clientY: p.y,
            bubbles: true,
            cancelable: true,
            composed: true,
          })
        )
      }
    }
  }, steps)
}

export async function finger(page: Page, start: Point): Promise<Finger> {
  if (native(page)) {
    const cdp = await page.context().newCDPSession(page)
    const t0 = Date.now() / 1000
    // A caller-planned offset keeps event times off CDP's per-step latency.
    const send = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      atMs?: number,
      p?: Point
    ) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: p ? [{ x: p.x, y: p.y }] : [],
        timestamp: atMs === undefined ? Date.now() / 1000 : t0 + atMs / 1000,
      })
    await send('touchStart', 0, start)
    return {
      move: async (p, atMs) => void (await send('touchMove', atMs, p)),
      up: async (opts) => {
        await send('touchEnd', opts?.atMs)
        await cdp.detach()
      },
    }
  }
  let last = start
  await dispatchAll(page, [{ phase: 'start', p: start }])
  return {
    move: async (p) => {
      last = p
      await dispatchAll(page, [{ phase: 'move', p }])
    },
    up: async (opts) =>
      // A real lift lands in a later frame than the last move.
      dispatchAll(page, [
        { phase: 'end', p: last, click: opts?.click, paint: true },
      ]),
  }
}

export async function swipe(
  page: Page,
  from: Point,
  to: Point,
  ms = 250,
  opts?: { click?: boolean }
) {
  const steps = 12
  if (!native(page)) {
    const point = (t: number) => ({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
    })
    await dispatchAll(page, [
      { phase: 'start', p: from },
      ...Array.from({ length: steps }, (_, i) => ({
        phase: 'move' as const,
        p: point((i + 1) / steps),
        wait: ms / steps,
      })),
      { phase: 'end', p: to, click: opts?.click, paint: true },
    ])
    return
  }
  const f = await finger(page, from)
  for (let i = 1; i <= steps; i++) {
    await page.waitForTimeout(ms / steps)
    const t = i / steps
    await f.move(
      { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t },
      ms * t
    )
  }
  await f.up({ ...opts, atMs: ms })
}

type Recorder = {
  samples: TraceSample[]
  liftAt: number | null
  done: boolean
}

/** Recording runs past the settle bound so a late frame cannot hide motion. */
export const RECORD_AFTER_LIFT_MS = 1300
export const SETTLE_BOUND_MS = 1000

export type TraceTarget = 'disc' | 'wipe' | { selector: string }

/** Samples finger, follower centre and wipe once per painted frame until RECORD_AFTER_LIFT_MS after the lift. */
export async function trace(
  page: Page,
  gesture: () => Promise<void>,
  follow: TraceTarget,
  // Pointer-driven surfaces: Chromium holds back touchmove inside its slop but not pointermove.
  { finger: fingerFrom = 'touch' }: { finger?: 'touch' | 'pointer' } = {}
): Promise<TraceSample[]> {
  const selector =
    typeof follow === 'object' ? follow.selector : "[data-part='disc']"
  await page.evaluate(
    ({ after, selector, fingerFrom }) => {
      const w = window as unknown as { __trace: Recorder }
      const rec: Recorder = { samples: [], liftAt: null, done: false }
      w.__trace = rec
      let finger: Point | null = null
      let incoming: HTMLElement | null = null
      const t0 = performance.now()
      const keep = (e: TouchEvent) => {
        const touch = e.touches[0] ?? e.changedTouches[0]
        finger = touch ? { x: touch.clientX, y: touch.clientY } : null
      }
      const keepPointer = (e: PointerEvent) => {
        if (e.pointerType === 'touch') finger = { x: e.clientX, y: e.clientY }
      }
      if (fingerFrom === 'pointer') {
        document.addEventListener('pointerdown', keepPointer, true)
        document.addEventListener('pointermove', keepPointer, true)
      } else {
        document.addEventListener('touchstart', keep, true)
        document.addEventListener('touchmove', keep, true)
      }
      document.addEventListener(
        'touchend',
        () => {
          finger = null
          rec.liftAt = performance.now() - t0
        },
        true
      )
      const wipe = (): number | null => {
        const open = '[data-stage]:not([inert]) [data-layer]'
        const clipped = [...document.querySelectorAll<HTMLElement>(open)].find(
          (l) => l.style.clipPath.startsWith('circle(')
        )
        if (clipped) incoming = clipped
        if (!incoming) return null
        const m = /circle\(([-\d.]+)px at ([-\d.]+)px ([-\d.]+)px\)/.exec(
          incoming.style.clipPath
        )
        if (!m) return 1
        const [R, ox, oy] = [+m[1], +m[2], +m[3]]
        const w = incoming.offsetWidth
        const h = incoming.offsetHeight
        const clamp = (v: number, lo: number, hi: number) =>
          Math.min(hi, Math.max(lo, v))
        const r0 = Math.hypot(ox - clamp(ox, 0, w), oy - clamp(oy, 0, h))
        const r1 = Math.hypot(
          Math.max(Math.abs(ox), Math.abs(w - ox)),
          Math.max(Math.abs(oy), Math.abs(h - oy))
        )
        return (R - r0) / (r1 - r0)
      }
      const snapshot = () => {
        const d = document.querySelector(selector)!.getBoundingClientRect()
        const t = performance.now() - t0
        rec.samples.push({
          t,
          finger,
          disc: { x: d.x + d.width / 2, y: d.y + d.height / 2 },
          wipe: wipe(),
        })
        return t
      }
      // The touch-down frame is the drag's origin; a painted frame can miss it.
      document.addEventListener('touchstart', snapshot, true)
      const sample = () => {
        const t = snapshot()
        if (rec.liftAt !== null && t > rec.liftAt + after) rec.done = true
        else requestAnimationFrame(() => setTimeout(sample, 0))
      }
      requestAnimationFrame(() => setTimeout(sample, 0))
    },
    { after: RECORD_AFTER_LIFT_MS, selector, fingerFrom }
  )
  await gesture()
  await page.waitForFunction(
    () => (window as unknown as { __trace: Recorder }).__trace.done,
    undefined,
    { timeout: 5000 }
  )
  const samples = await page.evaluate(
    () => (window as unknown as { __trace: Recorder }).__trace.samples
  )
  const gaps = samples.slice(1).map((s, i) => s.t - samples[i].t)
  const lift = samples.findIndex(
    (s, i) => s.finger === null && samples.slice(0, i).some((x) => x.finger)
  )
  const sorted = [...gaps].sort((a, b) => a - b)
  const at = (q: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))]
  await test.info().attach('frames', {
    body: JSON.stringify({
      follow,
      frames: samples.length,
      p50: at(0.5),
      p95: at(0.95),
      max: sorted[sorted.length - 1],
      releaseFrame: lift > 0 ? gaps[lift - 1] : null,
    }),
    contentType: 'application/json',
  })
  return samples
}

export type Gesture = {
  axis: 'x' | 'y'
  direction: 1 | -1
  travel: number
  follow: 'disc' | 'wipe'
}

/** Throws on the first broken rule; every bound is in finger-travel units. */
export function checkTrace(samples: TraceSample[], g: Gesture): void {
  const px = 1 / g.travel
  const lift = samples.findIndex(
    (s, i) => s.finger === null && samples.slice(0, i).some((x) => x.finger)
  )
  if (lift < 0) throw new Error('trace: finger never lifted')
  const drag = samples.slice(0, lift).filter((s) => s.finger)
  if (drag.length < 3) throw new Error(`trace: only ${drag.length} drag frames`)
  const first = drag[0].finger!
  const d0 = samples[0].disc
  const dEnd = samples[samples.length - 1].disc
  const span = (dEnd.x - d0.x) ** 2 + (dEnd.y - d0.y) ** 2
  const still = g.follow === 'disc' ? span < 1 : samples.every((s) => !s.wipe)
  if (still) throw new Error('trace: follower never moved')
  const clamp = (v: number) => Math.min(1, Math.max(0, v))
  const fp = (s: TraceSample) =>
    s.finger
      ? clamp(((s.finger[g.axis] - first[g.axis]) * g.direction) / g.travel)
      : NaN
  const p = (s: TraceSample) =>
    g.follow === 'wipe'
      ? (s.wipe ?? 0)
      : ((s.disc.x - d0.x) * (dEnd.x - d0.x) +
          (s.disc.y - d0.y) * (dEnd.y - d0.y)) /
        span
  const idx = samples.slice(0, lift).flatMap((s, i) => (s.finger ? [i] : []))
  const frame = (i: number) => `frame ${i} (t=${samples[i].t.toFixed(0)} ms)`
  let prevDfp = 0
  let [stepBefore, stepNow] = [0, Math.abs(fp(samples[idx[0]]))]
  for (let k = 1; k < idx.length; k++) {
    const [a, b] = [idx[k - 1], idx[k]]
    const dfp = fp(samples[b]) - fp(samples[a])
    const dp = p(samples[b]) - p(samples[a])
    if (dfp >= 0 && dp < -0.5 * px)
      throw new Error(
        `follower moved against the finger at ${frame(b)}: ${dp / px} px`
      )
    if (Math.abs(dp) > Math.max(Math.abs(dfp), Math.abs(prevDfp)) + 4 * px)
      throw new Error(
        `follower jumped ${(dp / px).toFixed(1)} px at ${frame(b)}`
      )
    // Input can arrive every few frames: the allowed lag is the finger's last two input steps.
    if (dfp !== 0) [stepBefore, stepNow] = [stepNow, Math.abs(dfp)]
    const lag = Math.abs(p(samples[b]) - fp(samples[b]))
    if (lag > Math.max(stepBefore, stepNow) + 4 * px)
      throw new Error(
        `follower did not follow the finger: ${(lag / px).toFixed(1)} px off at ${frame(b)}`
      )
    prevDfp = dfp
  }
  const last = idx[idx.length - 1]
  // Input can be slower than frames: compare with the fastest frame since the previous input.
  const key = (k: number) =>
    `${samples[idx[k]].finger!.x},${samples[idx[k]].finger!.y}`
  const n = idx.length
  let c = n - 1
  while (c > 0 && key(c - 1) === key(n - 1)) c--
  let d = Math.max(c - 1, 0)
  while (d > 0 && key(d - 1) === key(c - 1)) d--
  // Speeds per ms of each frame's own duration, so one slow frame is not a jump.
  const speed = (a: number, b: number) =>
    Math.abs(p(samples[b]) - p(samples[a])) / (samples[b].t - samples[a].t)
  let speedBefore = 0
  for (let k = d + 1; k < n; k++)
    speedBefore = Math.max(speedBefore, speed(idx[k - 1], idx[k]))
  const step = p(samples[lift]) - p(samples[last])
  if (step < -0.5 * px || speed(last, lift) > speedBefore + 0.25 * px)
    throw new Error(
      `release at ${frame(lift)} moved ${(speed(last, lift) / px).toFixed(2)} px/ms (${(step / px).toFixed(1)} px) after a ${(speedBefore / px).toFixed(2)} px/ms drag`
    )
  let settled = lift
  for (let i = lift + 1; i < samples.length; i++)
    if (Math.abs(p(samples[i]) - p(samples[i - 1])) > 0.5 * px) settled = i
  const liftT = samples[lift].t
  if (samples[settled].t - liftT > SETTLE_BOUND_MS)
    throw new Error(
      `still moving ${(samples[settled].t - liftT).toFixed(0)} ms after the lift`
    )
}

/** True when frames during the drag came too far apart to judge smoothness. */
export function framesTooSlow(samples: TraceSample[]): boolean {
  const lift = samples.findIndex(
    (s, i) => s.finger === null && samples.slice(0, i).some((x) => x.finger)
  )
  // Through the lift frame: the release rule measures its speed.
  const judged = samples.slice(0, lift < 0 ? samples.length : lift + 1)
  return judged.some((s, i) => i > 0 && s.t - judged[i - 1].t > 100)
}

/** Linux only: its software renderer paints too slowly to judge. On macOS a slow frame is retried, never skipped. */
export function skipIfSlow(samples: TraceSample[]): void {
  test.skip(
    process.platform === 'linux' && framesTooSlow(samples),
    'frames too slow to judge smoothness'
  )
}

/** Follower offset tracks finger offset on one line through a reversal; a stall at rest leaves it behind. */
export function checkFollowsThroughRest(
  samples: TraceSample[],
  axis: 'x' | 'y' = 'y'
): void {
  const drag = samples.filter((s) => s.finger)
  const [f0, d0] = [drag[0].finger![axis], drag[0].disc[axis]]
  const f = drag.map((s) => s.finger![axis] - f0)
  const d = drag.map((s) => s.disc[axis] - d0)
  const k =
    f.reduce((a, fi, i) => a + fi * d[i], 0) /
    f.reduce((a, fi) => a + fi * fi, 0)
  if (!(k > 0.8 && k < 1.2)) {
    throw new Error(`reversal slope ${k.toFixed(3)} outside (0.8, 1.2)`)
  }
  let [before, now] = [0, 0]
  for (let i = 1; i < drag.length; i++) {
    const step = Math.abs(f[i] - f[i - 1])
    if (step > 0) [before, now] = [now, step]
    const lag = Math.abs(d[i] - k * f[i])
    if (lag > Math.max(before, now) + 4) {
      throw new Error(
        `follower ${lag.toFixed(1)} px off the finger at t=${drag[i].t.toFixed(0)} ms (finger ${f[i].toFixed(0)} px)`
      )
    }
  }
}
