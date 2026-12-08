import {
  gameEventHeader,
  gameEventMethod,
  gameEventPath,
  type GameEvent,
} from '@app/eclipse/game-events'
import { allowsGameEvents } from '@app/eclipse/game-preference'
import { readGameCookies } from './game-cookies'

export function reportGameEvent(event: GameEvent) {
  if (!allowsGameEvents(readGameCookies())) return
  void fetch(gameEventPath, {
    method: gameEventMethod,
    headers: { [gameEventHeader]: event },
    keepalive: true,
  }).catch(() => {})
}
