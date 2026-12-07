export type TaskState = 'ready' | 'blocked' | 'done'

export interface PlanTask {
  id: string
  label: string
  wave: 1 | 2 | 3
  needs: string[]
}

export const TASKS: PlanTask[] = [
  { id: 'tokens', label: 'Tokens', wave: 1, needs: [] },
  { id: 'type', label: 'Type', wave: 1, needs: [] },
  { id: 'controls', label: 'Controls', wave: 2, needs: ['tokens'] },
  { id: 'board', label: 'Board', wave: 2, needs: ['tokens', 'type'] },
  { id: 'ship', label: 'Ship', wave: 3, needs: ['controls', 'board'] },
]

function taskFor(id: string): PlanTask {
  const task = TASKS.find((candidate) => candidate.id === id)
  if (!task) throw new RangeError(`Unknown plan task: ${id}`)
  return task
}

function ready(done: ReadonlySet<string>, task: PlanTask): boolean {
  return !done.has(task.id) && task.needs.every((id) => done.has(id))
}

export function stateOf(done: ReadonlySet<string>, id: string): TaskState {
  const task = taskFor(id)
  if (done.has(id)) return 'done'
  return ready(done, task) ? 'ready' : 'blocked'
}

export function resting(done: ReadonlySet<string>): string {
  const count = TASKS.filter((task) => ready(done, task)).length
  return count === 0 ? 'All done.' : `${count} can start now.`
}

export function press(
  done: ReadonlySet<string>,
  id: string
): {
  done: ReadonlySet<string>
  say: string
  holding: string[]
} {
  const task = taskFor(id)
  const finished = `${task.label} is done.`
  if (done.has(id)) return { done, say: finished, holding: [] }

  const holding = task.needs.filter((need) => !done.has(need))
  if (holding.length) {
    const labels = holding.map((need) => taskFor(need).label)
    return {
      done,
      say: `${task.label} waits on ${labels.join(' and ')}.`,
      holding,
    }
  }

  const next = new Set(done).add(id)
  const newlyReady = TASKS.filter(
    (candidate) => candidate.needs.includes(id) && ready(next, candidate)
  )
  let say = finished
  if (newlyReady.length) {
    const labels = newlyReady.map((candidate) => candidate.label)
    say += ` ${labels.join(' and ')} can start now.`
  } else if (TASKS.every((candidate) => next.has(candidate.id))) {
    say = 'All done.'
  }
  return { done: next, say, holding: [] }
}
