import { expect, test } from 'vitest'
import { press, resting, stateOf } from './plan'

const none = new Set<string>()

test('two tasks can start in the first wave', () => {
  expect(stateOf(none, 'tokens')).toBe('ready')
  expect(stateOf(none, 'board')).toBe('blocked')
  expect(resting(none)).toBe('2 can start now.')
})

test('finishing Tokens frees Controls only', () => {
  const result = press(none, 'tokens')
  expect([...result.done]).toEqual(['tokens'])
  expect(none.size).toBe(0)
  expect(result.say).toBe('Tokens is done. Controls can start now.')
  expect(stateOf(result.done, 'board')).toBe('blocked')
})

test('pressing a blocked task names its outstanding prerequisites', () => {
  const result = press(none, 'ship')
  expect(result.done).toBe(none)
  expect(result.say).toBe('Ship waits on Controls and Board.')
  expect(result.holding).toEqual(['controls', 'board'])
  const partial = press(press(none, 'tokens').done, 'board')
  expect(partial.say).toBe('Board waits on Type.')
  expect(partial.holding).toEqual(['type'])
})

test('one task can free both second-wave tasks', () => {
  const type = press(none, 'type')
  expect(type.say).toBe('Type is done.')
  expect(press(type.done, 'tokens').say).toBe(
    'Tokens is done. Controls and Board can start now.'
  )
})

test('pressing a finished task leaves it done', () => {
  const { done } = press(none, 'tokens')
  const again = press(done, 'tokens')
  expect(again.done).toBe(done)
  expect(again.say).toBe('Tokens is done.')
  expect(again.holding).toEqual([])
})

test('completing Ship finishes the plan', () => {
  let done: ReadonlySet<string> = none
  for (const id of ['tokens', 'type', 'controls', 'board'])
    done = press(done, id).done
  const finished = press(done, 'ship')
  expect(finished.say).toBe('All done.')
  expect(resting(finished.done)).toBe('All done.')
})
