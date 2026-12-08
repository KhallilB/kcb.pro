import { describe, expect, test } from 'vitest'
import {
  MAX_ARCH_DEPTH,
  advanceBoard,
  archLevels,
  canReset,
  flipSwitch,
  generateBoard,
  linkedTo,
  resetBoard,
  startRun,
  switchCountForBoard,
  type Wire,
} from './switch-puzzle'

function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function interleaves([a, b]: Wire, [c, d]: Wire) {
  return (a < c && c < b && b < d) || (c < a && a < d && d < b)
}

function isConnected(
  switches: number,
  shortWires: readonly Wire[],
  longWires: readonly Wire[]
) {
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

function solveUnique(
  switches: number,
  shortWires: readonly Wire[],
  longWires: readonly Wire[],
  start: readonly boolean[]
) {
  const edges = [...shortWires, ...longWires]
  const masks = Array.from({ length: switches }, (_, i) => 1 << i)
  for (const [u, v] of edges) {
    masks[u] |= 1 << v
    masks[v] |= 1 << u
  }
  const startMask = start.reduce((acc, on, i) => acc | (on ? 1 << i : 0), 0)
  const goal = (1 << switches) - 1
  const solutions: number[][] = []
  for (let subset = 0; subset < 1 << switches; subset++) {
    let x = startMask
    const flips: number[] = []
    for (let i = 0; i < switches; i++) {
      if (subset & (1 << i)) {
        x ^= masks[i]
        flips.push(i)
      }
    }
    if (x === goal) solutions.push(flips)
  }
  return solutions
}

describe('randomized board generator', () => {
  test('1,000 generated boards across all tiers are connected, full-rank, non-crossing, depth <= 3, and start mixed on/off', () => {
    const rand = seeded(42)
    const recent: string[] = []
    let sawMissingShortWire = false

    for (let i = 0; i < 1000; i++) {
      const boardNumber = 1 + (i % 25)
      const switches = switchCountForBoard(boardNumber)
      const [minPar, maxPar] =
        switches === 3
          ? [2, 2]
          : switches <= 5
            ? [2, 3]
            : switches === 6
              ? [3, 4]
              : [4, 6]

      const board = generateBoard(boardNumber, rand, recent)
      expect(board.switches).toBe(switches)
      expect(board.par).toBeGreaterThanOrEqual(minPar)
      expect(board.par).toBeLessThanOrEqual(maxPar)
      expect(board.start.some(Boolean)).toBe(true)
      expect(board.start.every(Boolean)).toBe(false)
      expect(
        isConnected(board.switches, board.shortWires, board.longWires)
      ).toBe(true)
      if (board.shortWires.length < board.switches - 1) {
        sawMissingShortWire = true
      }

      const solutions = solveUnique(
        board.switches,
        board.shortWires,
        board.longWires,
        board.start
      )
      expect(solutions).toHaveLength(1)
      expect(solutions[0]).toEqual(board.answer)
      expect(solutions[0]).toHaveLength(board.par)

      for (let a = 0; a < board.longWires.length; a++) {
        for (let b = a + 1; b < board.longWires.length; b++) {
          expect(interleaves(board.longWires[a], board.longWires[b])).toBe(
            false
          )
        }
      }
      expect(Math.max(0, ...archLevels(board.longWires))).toBeLessThanOrEqual(
        MAX_ARCH_DEPTH
      )

      recent.push(board.wiringId)
      if (recent.length > 5) recent.shift()
    }

    // Confirms varied topologies rather than always keeping every adjacent wire.
    expect(sawMissingShortWire).toBe(true)
  })

  test('different playthrough seeds produce varied opening boards from board 1 onward', () => {
    const firstBoards = new Set<string>()
    for (let seed = 1; seed <= 25; seed++) {
      const run = startRun(seeded(seed))
      firstBoards.add(
        `${run.board.wiringId}:${run.board.start.map(Number).join('')}`
      )
    }
    expect(firstBoards.size).toBeGreaterThanOrEqual(5)
  })

  test('linkedTo returns sorted neighbors for any switch', () => {
    const board = generateBoard(4, seeded(11))
    for (let i = 0; i < board.switches; i++) {
      const neighbors = linkedTo(board, i)
      expect(neighbors.length).toBeGreaterThan(0)
      expect(neighbors).toEqual([...neighbors].sort((a, b) => a - b))
    }
  })
})

describe('unlimited-tries run state machine', () => {
  test('starts at board 1 with 3 switches and allows unlimited moves without ending', () => {
    let run = startRun(seeded(1))
    expect(run.boardNumber).toBe(1)
    expect(run.board.switches).toBe(3)
    expect(run.moves).toBe(0)
    expect(run.cleared).toBe(0)
    expect(run.status).toBe('playing')

    // Flipping the same switch 16 times never ends the run.
    for (let i = 0; i < 16; i++) {
      run = flipSwitch(run, 0)
    }
    expect(run.moves).toBe(16)
    expect(run.status).toBe('playing')

    // Solving after extra moves still clears cleanly.
    for (const idx of run.board.answer) {
      run = flipSwitch(run, idx)
    }
    expect(run.status).toBe('cleared')
    expect(run.cleared).toBe(1)
  })

  test('advancing boards progresses smoothly through 3, 4, 5, 6 and 7 switch tiers', () => {
    const rand = seeded(7)
    let run = startRun(rand)
    const seenCounts = new Set<number>()
    for (let i = 0; i < 16; i++) {
      seenCounts.add(run.board.switches)
      for (const idx of run.board.answer) {
        run = flipSwitch(run, idx)
      }
      expect(run.status).toBe('cleared')
      expect(run.cleared).toBe(i + 1)
      run = advanceBoard(run, rand)
      expect(run.boardNumber).toBe(i + 2)
      expect(run.moves).toBe(0)
      expect(run.status).toBe('playing')
    }
    expect([...seenCounts]).toEqual([3, 4, 5, 6, 7])
  })

  test('reset is enabled after any move and restores start pattern and move count to 0', () => {
    let run = startRun(seeded(3))
    expect(canReset(run)).toBe(false)

    run = flipSwitch(run, 1)
    expect(canReset(run)).toBe(true)
    const afterReset = resetBoard(run)
    expect(afterReset.switches).toEqual(run.board.start)
    expect(afterReset.moves).toBe(0)
    expect(canReset(afterReset)).toBe(false)
  })
})
