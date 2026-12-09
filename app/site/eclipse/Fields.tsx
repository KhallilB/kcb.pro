import { Link } from 'react-router'
import type { Field } from '@app/eclipse/fields'
import { layout, seamPath, sectorPath } from '@app/eclipse/geometry'
import { FIELD } from '@app/eclipse/palette'
import { MARKS } from '@app/eclipse/marks'
import { Icon } from './Icon'

interface Props {
  fields: Field[]
  disabled: boolean
  onPeek(id: string | null, amount: number): void
}
const unit = { width: 1.5, height: 1.5 }
export function Fields({ fields, disabled, onPeek }: Props) {
  const restoreFocusPeek = () => {
    const id = document.activeElement?.getAttribute('data-field') ?? null
    onPeek(id, id ? 1 : 0)
  }
  const count = fields.length
  const initial = { ...layout({ width: 1280, height: 800 }, count), cx: 0, cy: 0 }
  const still = fields.map(() => 0)
  return (
    <svg
      data-part="fields"
      viewBox="-1 -1 2 2"
      preserveAspectRatio="xMidYMid slice"
      aria-label="Projects"
    >
      <g data-part="sectors">
        {fields.map((field, index) => (
          <Link
            key={field.id}
            to={field.href}
            data-field={field.id}
            aria-label={'Open ' + field.name}
            aria-hidden={disabled || undefined}
            tabIndex={disabled ? -1 : 0}
            onFocus={() => onPeek(field.id, 1)}
            onBlur={() => onPeek(null, 0)}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') onPeek(field.id, 1)
            }}
            onPointerDown={() => onPeek(field.id, 1.5)}
            onPointerUp={() => onPeek(field.id, 1)}
            onPointerLeave={restoreFocusPeek}
            onPointerCancel={restoreFocusPeek}
          >
            <path
              fill={FIELD[field.colour].bg}
              d={sectorPath(unit, initial, index, count, 1, 0, still)}
            />
          </Link>
        ))}
      </g>
      <path
        data-part="seams"
        aria-hidden="true"
        d={seamPath(unit, initial, count, 1, still)}
      />
      {fields.map((field) => (
        <g
          key={field.id}
          data-mark={field.id}
          data-icon-id={field.mark}
          color={FIELD[field.colour].mark}
          aria-hidden="true"
        >
          <Icon def={MARKS[field.mark]} pose={0} />
        </g>
      ))}
    </svg>
  )
}
