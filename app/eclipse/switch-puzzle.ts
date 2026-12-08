export type Wire = readonly [number, number]

export interface Wiring {
  readonly id: string
  readonly switches: number
  readonly shortWires: readonly Wire[]
  readonly longWires: readonly Wire[]
  readonly archLevels: readonly number[]
}

export interface SwitchBoard extends Wiring {
  readonly start: readonly boolean[]
  readonly par: number
  readonly answer: readonly number[]
  readonly wiringId: string
}

export interface SwitchRun {
  readonly boardNumber: number
  readonly board: SwitchBoard
  readonly switches: readonly boolean[]
  readonly moves: number
  readonly cleared: number
  readonly recentWirings: readonly string[]
  readonly status: 'playing' | 'cleared'
}

export const MAX_ARCH_DEPTH = 3

interface TierSpec {
  readonly switches: 3 | 4 | 5 | 6 | 7
  readonly maxLong: number
  readonly minPar: number
  readonly maxPar: number
}

const TIERS: Record<3 | 4 | 5 | 6 | 7, TierSpec> = {
  3: { switches: 3, maxLong: 1, minPar: 2, maxPar: 2 },
  4: { switches: 4, maxLong: 2, minPar: 2, maxPar: 3 },
  5: { switches: 5, maxLong: 2, minPar: 2, maxPar: 3 },
  6: { switches: 6, maxLong: 3, minPar: 3, maxPar: 4 },
  7: { switches: 7, maxLong: 3, minPar: 4, maxPar: 6 },
}

const FALLBACK_LONGS: Record<3 | 4 | 5 | 6 | 7, Wire[]> = {
  3: [],
  4: [[0, 3]],
  5: [[0, 4]],
  6: [[0, 5]],
  7: [
    [0, 6],
    [1, 5],
  ],
}

export function switchCountForBoard(boardNumber: number): 3 | 4 | 5 | 6 | 7 {
  if (boardNumber <= 1) return 3
  if (boardNumber <= 3) return 4
  if (boardNumber <= 7) return 5
  if (boardNumber <= 14) return 6
  return 7
}

function interleaves([a, b]: Wire, [c, d]: Wire): boolean {
  return (a < c && c < b && b < d) || (c < a && a < d && d < b)
}

export function archLevels(longWires: readonly Wire[]): number[] {
  if (longWires.length === 0) return []
  const order = longWires
    .map((wire, index) => ({ wire, index, span: wire[1] - wire[0] }))
    .sort((a, b) => a.span - b.span)
  const levels = new Array<number>(longWires.length).fill(1)
  for (let i = 0; i < order.length; i++) {
    const outer = order[i]
    for (let j = 0; j < i; j++) {
      const inner = order[j]
      if (outer.wire[0] <= inner.wire[0] && inner.wire[1] <= outer.wire[1]) {
        levels[outer.index] = Math.max(
          levels[outer.index],
          levels[inner.index] + 1
        )
      }
    }
  }
  return levels
}

function isConnected(
  switches: number,
  shortWires: readonly Wire[],
  longWires: readonly Wire[]
): boolean {
  const adj = Array.from({ length: switches }, () => [] as number[])
  for (const [u, v] of [...shortWires, ...longWires]) {
    adj[u].push(v)
    adj[v].push(u)
  }
  const seen = new Set([0])
  const stack = [0]
  while (stack.length > 0) {
    const u = stack.pop()!
    for (const v of adj[u]) {
      if (!seen.has(v)) {
        seen.add(v)
        stack.push(v)
      }
    }
  }
  return seen.size === switches
}

function hasUniqueSolution(
  switches: number,
  shortWires: readonly Wire[],
  longWires: readonly Wire[]
): boolean {
  // Full rank of (A + I) over GF(2) guarantees a unique solution for every state.
  const rows = Array.from({ length: switches }, (_, i) => 1 << i)
  for (const [u, v] of [...shortWires, ...longWires]) {
    rows[u] |= 1 << v
    rows[v] |= 1 << u
  }
  let rank = 0
  for (let col = 0; col < switches; col++) {
    let pivot = -1
    for (let i = rank; i < switches; i++) {
      if (rows[i] & (1 << col)) {
        pivot = i
        break
      }
    }
    if (pivot === -1) continue
    ;[rows[rank], rows[pivot]] = [rows[pivot], rows[rank]]
    for (let i = 0; i < switches; i++) {
      if (i !== rank && rows[i] & (1 << col)) rows[i] ^= rows[rank]
    }
    rank++
  }
  return rank === switches
}

function wiringIdFor(
  switches: number,
  shortWires: readonly Wire[],
  longWires: readonly Wire[]
): string {
  const s = shortWires.map(([u, v]) => `${u}-${v}`).join(',')
  const l = longWires.map(([u, v]) => `${u}-${v}`).join(',')
  return `${switches}:${s}|${l}`
}

function makeWiring(
  switches: number,
  shortWires: readonly Wire[],
  longWires: readonly Wire[]
): Wiring {
  const sortedShort = [...shortWires].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const sortedLong = [...longWires].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  return {
    id: wiringIdFor(switches, sortedShort, sortedLong),
    switches,
    shortWires: sortedShort,
    longWires: sortedLong,
    archLevels: archLevels(sortedLong),
  }
}

export function linkedTo(board: Wiring, index: number): number[] {
  const neighbors: number[] = []
  for (const [u, v] of [...board.shortWires, ...board.longWires]) {
    if (u === index) neighbors.push(v)
    else if (v === index) neighbors.push(u)
  }
  return neighbors.sort((a, b) => a - b)
}

function applyFlips(
  board: Wiring,
  initial: readonly boolean[],
  flips: readonly number[]
): boolean[] {
  const state = [...initial]
  for (const index of flips) {
    state[index] = !state[index]
    for (const neighbor of linkedTo(board, index)) {
      state[neighbor] = !state[neighbor]
    }
  }
  return state
}

function pickIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.floor(random() * length))
}

function sampleWiring(
  spec: TierSpec,
  random: () => number,
  avoidIds: ReadonlySet<string>
): Wiring {
  const allLong: Wire[] = []
  for (let i = 0; i < spec.switches; i++) {
    for (let j = i + 2; j < spec.switches; j++) {
      allLong.push([i, j])
    }
  }

  let fallback: Wiring | null = null
  for (let attempt = 0; attempt < 240; attempt++) {
    const shortWires: Wire[] = []
    for (let i = 0; i < spec.switches - 1; i++) {
      if (random() < 0.72) shortWires.push([i, i + 1])
    }
    const wantLong = pickIndex(spec.maxLong + 1, random)
    const pool = [...allLong]
    const longWires: Wire[] = []
    while (longWires.length < wantLong && pool.length > 0) {
      const candidate = pool.splice(pickIndex(pool.length, random), 1)[0]
      if (longWires.every((w) => !interleaves(w, candidate))) {
        const next = [...longWires, candidate]
        if (Math.max(0, ...archLevels(next)) <= MAX_ARCH_DEPTH) {
          longWires.push(candidate)
        }
      }
    }
    if (
      shortWires.length + longWires.length >= spec.switches - 1 &&
      isConnected(spec.switches, shortWires, longWires) &&
      hasUniqueSolution(spec.switches, shortWires, longWires)
    ) {
      const wiring = makeWiring(spec.switches, shortWires, longWires)
      if (!avoidIds.has(wiring.id)) return wiring
      fallback ??= wiring
    }
  }

  if (fallback) return fallback
  const defaultShort = Array.from(
    { length: spec.switches - 1 },
    (_, i) => [i, i + 1] as const
  )
  return makeWiring(spec.switches, defaultShort, FALLBACK_LONGS[spec.switches])
}

function pickAnswer(
  wiring: Wiring,
  minPar: number,
  maxPar: number,
  random: () => number
): { answer: number[]; start: boolean[] } {
  const allOn = Array.from({ length: wiring.switches }, () => true)
  const parRange = maxPar - minPar + 1

  for (let attempt = 0; attempt < 40; attempt++) {
    const par = minPar + pickIndex(parRange, random)
    const indices = Array.from({ length: wiring.switches }, (_, i) => i)
    const answer: number[] = []
    for (let i = 0; i < par; i++) {
      answer.push(indices.splice(pickIndex(indices.length, random), 1)[0])
    }
    answer.sort((a, b) => a - b)
    const start = applyFlips(wiring, allOn, answer)
    // Guarantee visible ON/OFF contrast on frame 1 (never all-OFF or all-ON).
    if (start.some(Boolean) && !start.every(Boolean)) {
      return { answer, start }
    }
  }

  // Deterministic fallback scanning subsets in par range.
  for (let subset = 1; subset < 1 << wiring.switches; subset++) {
    const answer: number[] = []
    for (let i = 0; i < wiring.switches; i++) {
      if (subset & (1 << i)) answer.push(i)
    }
    if (answer.length < minPar || answer.length > maxPar) continue
    const start = applyFlips(wiring, allOn, answer)
    if (start.some(Boolean) && !start.every(Boolean)) {
      return { answer, start }
    }
  }

  const answer = Array.from({ length: minPar }, (_, i) => i)
  return { answer, start: applyFlips(wiring, allOn, answer) }
}

export function generateBoard(
  boardNumber: number,
  random: () => number = Math.random,
  recentWiringIds: readonly string[] = []
): SwitchBoard {
  const spec = TIERS[switchCountForBoard(boardNumber)]
  const wiring = sampleWiring(spec, random, new Set(recentWiringIds))
  const { answer, start } = pickAnswer(wiring, spec.minPar, spec.maxPar, random)
  return {
    ...wiring,
    wiringId: wiring.id,
    start,
    par: answer.length,
    answer,
  }
}

export function canReset(run: SwitchRun): boolean {
  return run.status === 'playing' && run.moves > 0
}

export function startRun(random: () => number = Math.random): SwitchRun {
  const board = generateBoard(1, random)
  return {
    boardNumber: 1,
    board,
    switches: [...board.start],
    moves: 0,
    cleared: 0,
    recentWirings: [board.wiringId],
    status: 'playing',
  }
}

export function flipSwitch(run: SwitchRun, index: number): SwitchRun {
  if (run.status !== 'playing') return run
  if (index < 0 || index >= run.board.switches) return run
  const switches = applyFlips(run.board, run.switches, [index])
  const moves = run.moves + 1
  const solved = switches.every(Boolean)
  if (solved) {
    return {
      ...run,
      switches,
      moves,
      cleared: run.cleared + 1,
      status: 'cleared',
    }
  }
  return {
    ...run,
    switches,
    moves,
  }
}

export function resetBoard(run: SwitchRun): SwitchRun {
  if (!canReset(run)) return run
  return {
    ...run,
    switches: [...run.board.start],
    moves: 0,
  }
}

export function advanceBoard(
  run: SwitchRun,
  random: () => number = Math.random
): SwitchRun {
  if (run.status !== 'cleared') return run
  const nextNumber = run.boardNumber + 1
  const board = generateBoard(nextNumber, random, run.recentWirings)
  const recentWirings = [...run.recentWirings, board.wiringId].slice(-5)
  return {
    boardNumber: nextNumber,
    board,
    switches: [...board.start],
    moves: 0,
    cleared: run.cleared,
    recentWirings,
    status: 'playing',
  }
}
