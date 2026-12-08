import {
  gameEventHeader,
  gameEventMethod,
  gameEventPath,
  gameEvents,
} from '../app/eclipse/game-events'
import { allowsGameEvents } from '../app/eclipse/game-preference'

interface Dataset {
  writeDataPoint(point: { blobs: string[] }): void
}

export function countRequest(request: Request, dataset?: Dataset) {
  const origin = new URL(request.url).origin
  if (request.method !== gameEventMethod)
    return new Response(null, {
      status: 405,
      headers: { Allow: gameEventMethod },
    })
  if (
    request.headers.get('Origin') !== origin ||
    !allowsGameEvents(request.headers.get('Cookie') ?? '')
  ) {
    return new Response(null, { status: 403 })
  }
  const event = request.headers.get(gameEventHeader)
  if (!event || !gameEvents.some((name) => name === event))
    return new Response(null, { status: 400 })
  if (!dataset) return new Response(null, { status: 503 })
  dataset.writeDataPoint({ blobs: ['waveboard', event] })
  return new Response(null, { status: 204 })
}

export default {
  fetch(
    request: Request,
    env: {
      GAME_EVENTS?: Dataset
      ASSETS: { fetch(request: Request): Promise<Response> }
    }
  ) {
    return new URL(request.url).pathname === gameEventPath
      ? countRequest(request, env.GAME_EVENTS)
      : env.ASSETS.fetch(request)
  },
}
