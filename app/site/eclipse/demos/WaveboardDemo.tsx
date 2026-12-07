import { useRef, useState } from 'react'
import { TASKS, press, resting, stateOf } from '@app/eclipse/plan'

function startPlan() {
  const done = new Set<string>()
  return { done, say: resting(done), holding: [] as string[] }
}

export function WaveboardDemo() {
  const [board, setBoard] = useState<ReturnType<typeof press>>(startPlan)
  const firstTask = useRef<HTMLButtonElement>(null)
  return (
    <div data-part="window" className="eclipse-demo demo-board">
      <div className="demo-waves">
        {[1, 2, 3].map((wave) => (
          <div className="demo-wave" key={wave}>
            <h3>Wave {wave}</h3>
            {TASKS.filter((task) => task.wave === wave).map((task) => {
              const state = stateOf(board.done, task.id)
              const waiting = task.needs
                .filter((id) => !board.done.has(id))
                .map((id) => TASKS.find((t) => t.id === id)!.label)
              const label = [
                task.label,
                state,
                ...(state === 'blocked'
                  ? [`waits on ${waiting.join(' and ')}`]
                  : []),
              ].join(', ')
              return (
                <button
                  type="button"
                  key={task.id}
                  ref={task === TASKS[0] ? firstTask : undefined}
                  aria-label={label}
                  aria-disabled={state !== 'ready'}
                  data-state={state}
                  data-holding={board.holding.includes(task.id) || undefined}
                  onClick={() =>
                    setBoard((previous) => press(previous.done, task.id))
                  }
                >
                  <span className="task-dot" aria-hidden="true">
                    {state === 'done' ? '✓' : ''}
                  </span>
                  {task.label}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="demo-board-foot">
        <span
          className="demo-count"
          aria-label={`${board.done.size} of ${TASKS.length} done`}
        >
          {board.done.size} / {TASKS.length}
        </span>
        <span role="status">{board.say}</span>
        {board.done.size > 0 && (
          <button
            type="button"
            onClick={() => {
              setBoard(startPlan())
              firstTask.current?.focus()
            }}
          >
            Reset
          </button>
        )}
      </div>
    </div>
  )
}
