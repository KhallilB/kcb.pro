import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import type { Field } from '@app/eclipse/fields'
import { MARKS } from '@app/eclipse/marks'
import { FIELD } from '@app/eclipse/palette'
import type { PhaseId } from '@app/portfolio/domain/types'
import { Watch } from './phases/Watch'
import { Look } from './phases/Look'
import { Read } from './phases/Read'
import { Icon } from './Icon'
import { migrateGameCookies } from './migrate-game-cookies'
import { reportGameEvent } from './report-game-event'
import { WaveGame } from './WaveGame'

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
  const playing = open && gamePhase !== null && gamePhase === phase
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
          const media = id === 'watch' && field.video
          return (
            <div
              key={id}
              data-layer={id}
              data-playground={
                id === 'try' && field.playground ? true : undefined
              }
              data-aspect={media ? media.width / media.height : undefined}
              inert={!active}
              aria-hidden={!active}
            >
              {id === 'try' &&
                (field.playground ? (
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
              {id === 'watch' && field.video && (
                <Watch
                  video={field.video}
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
        {playing && <WaveGame launcher={launcher} onExit={returnToBoard} />}
      </div>
      <h2 aria-label={field.name}>
        {field.id === 'waveboard' && interactive ? (
          <button
            ref={launcher}
            type="button"
            className="wave-launch"
            aria-label={playing ? 'Close wave game' : 'Ride the waves'}
            onClick={(event) => {
              if (playing) return returnToBoard()
              const source =
                event.detail === 0 ? 'open-keyboard' : 'open-pointer'
              migrateGameCookies()
              reportGameEvent(source)
              onPlaying(false)
              setGamePhase(phase)
            }}
          >
            <svg viewBox="0 0 520 380" aria-hidden="true">
              <Icon def={MARKS[field.mark]} pose={0} />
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
