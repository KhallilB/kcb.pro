import { expect, test, vi } from 'vitest'
import worker from '../server/game-events'

test('only recognized, opted-in events write a game name and event type', async () => {
  const writeDataPoint = vi.fn()
  const env = { GAME_EVENTS: { writeDataPoint }, ASSETS: { fetch: vi.fn() } }
  const send = (cookie: string, event: string, origin = 'https://kcb.pro') =>
    worker.fetch(
      new Request('https://kcb.pro/api/game-events', {
        method: 'POST',
        headers: { cookie, origin, 'X-Game-Event': event },
      }),
      env
    )
  for (const cookie of ['', 'game_choice=decline', 'game_choice=scores']) {
    expect((await send(cookie, 'reef')).status).toBe(403)
  }
  expect((await send('game_choice=share', 'anything')).status).toBe(400)
  expect(
    (await send('game_choice=share', 'reef', 'https://other.example')).status
  ).toBe(403)
  expect(writeDataPoint).not.toHaveBeenCalled()
  expect(
    (await send('game_choice=share; wave_best=139', 'open-pointer')).status
  ).toBe(204)
  expect(writeDataPoint.mock.calls).toEqual([
    [{ blobs: ['waveboard', 'open-pointer'] }],
  ])
})
