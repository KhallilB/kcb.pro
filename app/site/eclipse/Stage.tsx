import { useId, useRef, useState, type CSSProperties } from 'react'
import type { Field } from '@app/eclipse/fields'
import { MARKS } from '@app/eclipse/marks'
import { FIELD } from '@app/eclipse/palette'
import { Demo } from './demos'
import { Icon } from './Icon'
import { countGame } from './game-cookies'
import { WaveGame } from './WaveGame'

export function Stage({
  field,
  open,
  interactive = true,
}: {
  field: Field
  open: boolean
  interactive?: boolean
}) {
  const title = useId()
  const [playing, setPlaying] = useState(false)
  const launcher = useRef<HTMLButtonElement>(null)
  if (!open && playing) setPlaying(false)
  function returnToBoard() {
    setPlaying(false)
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
      <div className="wave-slot">
        <div inert={playing} aria-hidden={playing || undefined}>
          <Demo id={field.demo} mark={field.mark} />
        </div>
        {playing && <WaveGame launcher={launcher} onExit={returnToBoard} />}
      </div>
      <h2 aria-label={field.name}>
        {field.demo === 'waveboard' && interactive ? (
          <button
            ref={launcher}
            type="button"
            className="wave-launch"
            aria-label={playing ? 'Close wave game' : 'Ride the waves'}
            onClick={(event) => {
              if (playing) return returnToBoard()
              const source =
                event.detail === 0 ? 'open-keyboard' : 'open-pointer'
              countGame(source)
              setPlaying(true)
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
