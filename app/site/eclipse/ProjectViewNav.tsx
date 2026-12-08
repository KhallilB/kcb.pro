import { Link } from 'react-router'
import type { Field } from '@app/eclipse/fields'
import { fieldViewPath } from '@app/eclipse/routes'
import { PHASE_GLYPHS } from '@app/eclipse/marks'
import { PHASE_NAME } from '@app/eclipse/phases'
import type { PhaseId } from '@app/portfolio/domain/types'
import { Icon } from './Icon'

interface Props {
  field: Field | null
  phase: PhaseId | null
  onPoint(index: number | null): void
  onPress?(index: number | null): void
  onToggleWatch?(): void
}

export function ProjectViewNav({
  field,
  phase,
  onPoint,
  onPress,
  onToggleWatch,
}: Props) {
  if (!field || field.phases.length < 2) return null
  return (
    <nav data-part="orbit" aria-label={`${field.name} views`}>
      <svg>
        {field.phases.map((id, index) => (
          <Link
            key={id}
            to={fieldViewPath(field, id)}
            replace
            role="link"
            data-moon={id}
            aria-label={PHASE_NAME[id]}
            aria-current={id === phase ? 'page' : undefined}
            tabIndex={0}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') onPoint(index)
            }}
            onPointerDown={() => onPress?.(index)}
            onPointerUp={() => onPress?.(null)}
            onPointerCancel={() => onPress?.(null)}
            onPointerLeave={(event) => {
              onPress?.(null)
              const focused = event.currentTarget
                .closest('svg')
                ?.querySelector('[data-moon]:focus')
              const focusedIndex = field.phases.findIndex(
                (p) => p === focused?.getAttribute('data-moon')
              )
              onPoint(focusedIndex < 0 ? null : focusedIndex)
            }}
            onFocus={() => onPoint(index)}
            onBlur={() => onPoint(null)}
            onClick={(event) => {
              if (
                id !== 'watch' ||
                phase !== id ||
                !onToggleWatch ||
                event.button !== 0 ||
                event.altKey ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey
              )
                return
              event.preventDefault()
              onToggleWatch()
            }}
          >
            <circle data-part="hit" fill="transparent" />
            <circle data-part="fill" fill="currentColor" />
            <circle
              data-part="ring"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
            />
            <g data-part="glyph">
              <Icon def={PHASE_GLYPHS[id]} pose={0} />
            </g>
          </Link>
        ))}
        <text
          data-part="phase-name"
          aria-hidden="true"
          dominantBaseline="central"
        >
          {phase && PHASE_NAME[phase]}
        </text>
      </svg>
    </nav>
  )
}
