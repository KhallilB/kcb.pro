import { expect, test, vi } from 'vitest'
import worker from '../server/game-events'

const origin = 'https://kcb.pro'
const endpoint = origin + '/api/game-events'

test('the worker rejects unrecognized, cross-origin and nonconsenting events', async () => {
  const writeDataPoint = vi.fn()
  const env = { GAME_EVENTS: { writeDataPoint }, ASSETS: { fetch: vi.fn() } }
  const send = (cookie: string, event: string, requestOrigin = origin) =>
    worker.fetch(
      new Request(endpoint, {
        method: 'POST',
        headers: { cookie, origin: requestOrigin, 'X-Game-Event': event },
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
})

test('the worker writes just the game name and event label for every supported event', async () => {
  const writeDataPoint = vi.fn()
  const env = { GAME_EVENTS: { writeDataPoint }, ASSETS: { fetch: vi.fn() } }
  const supported = [
    'open-keyboard',
    'open-pointer',
    'start-auto',
    'start-steer',
    'reef',
    'replay',
  ]
  for (const event of supported) {
    const response = await worker.fetch(
      new Request(endpoint, {
        method: 'POST',
        headers: {
          cookie: 'game_choice=share; wave_best=139',
          origin,
          'X-Game-Event': event,
        },
      }),
      env
    )
    expect(response.status).toBe(204)
  }
  expect(writeDataPoint.mock.calls).toEqual(
    supported.map((event) => [{ blobs: ['waveboard', event] }])
  )
})

test('the worker requires POST and a binding for otherwise valid events', async () => {
  const env = { ASSETS: { fetch: vi.fn() } }
  const wrongMethod = await worker.fetch(new Request(endpoint), env)
  expect(wrongMethod.status).toBe(405)
  expect(wrongMethod.headers.get('Allow')).toBe('POST')

  const missingBinding = await worker.fetch(
    new Request(endpoint, {
      method: 'POST',
      headers: { cookie: 'game_choice=share', origin, 'X-Game-Event': 'reef' },
    }),
    env
  )
  expect(missingBinding.status).toBe(503)
  expect(env.ASSETS.fetch).not.toHaveBeenCalled()
})

test('the worker delegates other paths to assets', async () => {
  const request = new Request(origin + '/work/waveboard')
  const asset = new Response('Waveboard')
  const fetch = vi.fn().mockResolvedValue(asset)
  expect(await worker.fetch(request, { ASSETS: { fetch } })).toBe(asset)
  expect(fetch).toHaveBeenCalledExactlyOnceWith(request)
})
