import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type RefObject,
} from 'react'
import type { Field } from '@app/eclipse/fields'
import type { GameEvent } from '@app/eclipse/game-events'
import { MARKS } from '@app/eclipse/marks'
import { FIELD } from '@app/eclipse/palette'
import type { PhaseId } from '@app/portfolio/domain/types'
import { resolveStudyArticle } from '@app/studies/registry'
import { Watch } from './phases/Watch'
import { Look } from './phases/Look'
import { Read } from './phases/Read'
import { Icon } from './Icon'
import { migrateGameCookies } from './migrate-game-cookies'
import { reportGameEvent } from './report-game-event'
import { WaveGame } from './WaveGame'
import { SwitchGame } from './SwitchGame'

interface FieldGameConfig {
  className: string
  openLabel: string
  closeLabel: string
  pose: number
  openKeyboard: GameEvent
  openPointer: GameEvent
  Component: ComponentType<{
    launcher: RefObject<HTMLButtonElement | null>
    onExit(): void
  }>
}

const FIELD_GAMES: Record<string, FieldGameConfig> = {
  waveboard: {
    className: 'wave-launch',
    openLabel: 'Ride the waves',
    closeLabel: 'Close wave game',
    pose: 0,
    openKeyboard: 'open-keyboard',
    openPointer: 'open-pointer',
    Component: WaveGame,
  },
  kbui: {
    className: 'switch-launch',
    openLabel: 'Play linked switches',
    closeLabel: 'Close switch puzzle',
    pose: 1,
    openKeyboard: 'switch-open-keyboard',
    openPointer: 'switch-open-pointer',
    Component: SwitchGame,
  },
}

interface Props {
  field: Field
  open: boolean
  interactive?: boolean
  phase?: PhaseId | null
  onPlaying?(playing: boolean): void
}

// Mounts once the project opens, so a swipe toward Try reveals a loaded frame.
function Playground({
  src,
  name,
  open,
}: {
  src: string
  name: string
  open: boolean
}) {
  const [visited, setVisited] = useState(open)
  useEffect(() => {
    if (open) setVisited(true)
  }, [open])
  return open || visited ? (
    <iframe
      title={name + ' playground'}
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  ) : null
}

export function FieldPanel({
  field,
  open,
  phase = field.phases[0],
  interactive = true,
  onPlaying = () => {},
}: Props) {
  const title = useId()
  const [gamePhase, setGamePhase] = useState<PhaseId | null>(null)
  const game = FIELD_GAMES[field.id]
  const studyArticle =
    field.side === 'studies' ? resolveStudyArticle(field.href) : null
  const StudyComponent = studyArticle?.Component
  const GameComponent = game?.Component
  const playing =
    Boolean(game) && open && gamePhase !== null && gamePhase === phase
  if (gamePhase !== null && !playing) setGamePhase(null)
  const launcher = useRef<HTMLButtonElement>(null)
  function returnToBoard() {
    setGamePhase(null)
    launcher.current?.focus()
  }
  const colour = FIELD[field.colour]
  const style = {
    '--fg': colour.text,
    '--bg': colour.bg,
    '--accent': colour.bg,
  } as CSSProperties
  return (
    <section
      data-stage={field.id}
      inert={!open}
      aria-hidden={!open}
      aria-labelledby={title}
      style={style}
    >
      <div data-part="window">
        {field.phases.map((id) => {
          const active = open && id === phase && !playing
          const media = id === 'watch' && field.videos[0]
          return (
            <div
              key={id}
              data-layer={id}
              data-current-phase={id === phase ? '' : undefined}
              data-playground={
                id === 'try' && field.playground ? true : undefined
              }
              data-aspect={media ? media.width / media.height : undefined}
              inert={!active}
              aria-hidden={!active}
            >
              {id === 'try' &&
                (StudyComponent ? (
                  <div
                    data-phase="read"
                    className="study-eclipse-window"
                    tabIndex={0}
                  >
                    {/* Remount on close so a full-screen study lets go of the root. */}
                    <StudyComponent key={String(open)} />
                  </div>
                ) : field.playground ? (
                  <Playground
                    src={field.playground}
                    name={field.name}
                    open={open}
                  />
                ) : (
                  <div className="field-mark">
                    <svg viewBox="0 0 520 380" aria-hidden="true">
                      <Icon def={MARKS[field.mark]} pose={1} />
                    </svg>
                  </div>
                ))}
              {media && (
                <Watch
                  videos={field.videos}
                  active={active}
                  onPlaying={onPlaying}
                />
              )}
              {id === 'look' && <Look shots={field.shots} />}
              {id === 'read' && field.story && (
                <Read story={field.story} name={field.name} />
              )}
            </div>
          )
        })}
        {playing && GameComponent && (
          <GameComponent launcher={launcher} onExit={returnToBoard} />
        )}
      </div>
      <h2 aria-label={field.name}>
        {game && interactive ? (
          <button
            ref={launcher}
            type="button"
            className={game.className}
            aria-label={playing ? game.closeLabel : game.openLabel}
            onClick={(event) => {
              if (playing) return returnToBoard()
              const source =
                event.detail === 0 ? game.openKeyboard : game.openPointer
              migrateGameCookies()
              reportGameEvent(source)
              onPlaying(false)
              setGamePhase(phase)
            }}
          >
            <svg viewBox="0 0 520 380" aria-hidden="true">
              <Icon def={MARKS[field.mark]} pose={game.pose} />
            </svg>
          </button>
        ) : (
          <svg viewBox="0 0 520 380" aria-hidden="true">
            <Icon
              def={MARKS[field.mark]}
              pose={field.mark === 'wave' ? 0 : 1}
            />
          </svg>
        )}
        <span id={title}>{field.name}</span>
      </h2>
      <p>{field.line}</p>
      {field.links.length > 0 && (
        <nav aria-label={`${field.name} links`}>
          {field.links.map(({ href, label }) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
      )}
    </section>
  )
}
