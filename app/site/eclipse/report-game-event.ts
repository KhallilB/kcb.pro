import {
  gameEventHeader,
  gameEventMethod,
  gameEventPath,
  type GameEvent,
} from '@app/eclipse/game-events'
import { readGamePreference } from './game-preference'

export function reportGameEvent(event: GameEvent) {
  if (readGamePreference() !== 'share') return
  void fetch(gameEventPath, {
    method: gameEventMethod,
    headers: { [gameEventHeader]: event },
    credentials: 'omit',
    keepalive: true,
  }).catch(() => {})
}
