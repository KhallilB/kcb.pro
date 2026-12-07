import { useEffect, useId, useState, type CSSProperties } from 'react'
import type { Field } from '@app/eclipse/fields'
import { MARKS } from '@app/eclipse/marks'
import { FIELD } from '@app/eclipse/palette'
import type { PhaseId } from '@app/portfolio/domain/types'
import { Watch } from './phases/Watch'
import { Look } from './phases/Look'
import { Read } from './phases/Read'
import { Demo } from './demos'
import { Icon } from './Icon'

interface Props {
  field: Field
  open: boolean
  phase?: PhaseId | null
  onPlaying?(playing: boolean): void
}

function Playground({
  src,
  name,
  active,
}: {
  src: string
  name: string
  active: boolean
}) {
  const [visited, setVisited] = useState(active)
  useEffect(() => {
    if (active) setVisited(true)
  }, [active])
  return active || visited ? (
    <iframe
      title={name + ' playground'}
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer"
    />
  ) : null
}

export function Stage({
  field,
  open,
  phase = field.phases[0],
  onPlaying = () => {},
}: Props) {
  const title = useId()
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
          const active = open && id === phase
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
                    active={active}
                  />
                ) : (
                  <Demo id={field.demo} mark={field.mark} />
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
      </div>
      <h2 id={title}>
        <svg viewBox="0 0 520 380" aria-hidden="true">
          <Icon def={MARKS[field.mark]} pose={1} />
        </svg>
        {field.name}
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
