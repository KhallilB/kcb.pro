import { expect, test, vi } from 'vitest'
import worker from '../server/game-events'

const origin = 'https://kcb.pro'
const endpoint = origin + '/api/game-events'

test('the worker rejects unrecognized events and missing or cross-origin requests', async () => {
  const writeDataPoint = vi.fn()
  const env = { GAME_EVENTS: { writeDataPoint }, ASSETS: { fetch: vi.fn() } }
  const send = (event: string, requestOrigin?: string) => {
    const headers = new Headers({ 'X-Game-Event': event })
    if (requestOrigin) headers.set('Origin', requestOrigin)
    return worker.fetch(new Request(endpoint, { method: 'POST', headers }), env)
  }

  expect((await send('anything', origin)).status).toBe(400)
  expect((await send('reef', 'https://other.example')).status).toBe(403)
  expect((await send('reef')).status).toBe(403)
  expect(writeDataPoint).not.toHaveBeenCalled()
})

test('the worker writes just the game name and event label for every supported event', async () => {
  const writeDataPoint = vi.fn()
  const env = { GAME_EVENTS: { writeDataPoint }, ASSETS: { fetch: vi.fn() } }
  const waveboard = [
    'open-keyboard',
    'open-pointer',
    'start-auto',
    'start-steer',
    'reef',
    'replay',
  ]
  const kbui = [
    'switch-open-keyboard',
    'switch-open-pointer',
    'switch-clear',
    'switch-reset',
  ]
  for (const event of [...waveboard, ...kbui]) {
    const response = await worker.fetch(
      new Request(endpoint, {
        method: 'POST',
        headers: { origin, 'X-Game-Event': event },
      }),
      env
    )
    expect(response.status).toBe(204)
  }
  expect(writeDataPoint.mock.calls).toEqual([
    ...waveboard.map((event) => [{ blobs: ['waveboard', event] }]),
    ...kbui.map((event) => [{ blobs: ['kbui', event] }]),
  ])
})

test('the worker requires POST and a binding for otherwise valid events', async () => {
  const env = { ASSETS: { fetch: vi.fn() } }
  const wrongMethod = await worker.fetch(new Request(endpoint), env)
  expect(wrongMethod.status).toBe(405)
  expect(wrongMethod.headers.get('Allow')).toBe('POST')

  const missingBinding = await worker.fetch(
    new Request(endpoint, {
      method: 'POST',
      headers: { origin, 'X-Game-Event': 'reef' },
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
