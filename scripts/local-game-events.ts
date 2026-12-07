import { countRequest } from '../server/game-events'

export function localGameEvent(request: Request) {
  return countRequest(request, {
    writeDataPoint: ({ blobs }) => console.info('Game event', ...blobs),
  })
}
