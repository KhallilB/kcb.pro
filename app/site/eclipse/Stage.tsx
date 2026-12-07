import { useId, type CSSProperties } from 'react'
import type { Field } from '@app/eclipse/fields'
import { MARKS } from '@app/eclipse/marks'
import { FIELD } from '@app/eclipse/palette'
import { Demo } from './demos'
import { Icon } from './Icon'

export function Stage({ field, open }: { field: Field; open: boolean }) {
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
      <Demo id={field.demo} mark={field.mark} />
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
