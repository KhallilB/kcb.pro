import { useId } from 'react'
import type { ContactLink } from '@app/eclipse/fields'
import { rimLayout, rimPoint, rimArc } from '@app/eclipse/geometry'
import { GLYPHS } from '@app/eclipse/marks'
import { Icon } from './Icon'

interface Props {
  links: ContactLink[]
  inert: boolean
  onLight(index: number | null): void
  onPress?(index: number | null): void
}
export function ContactLinks({ links, inert, onLight, onPress }: Props) {
  const arcId = useId()
  const rim = 0.86,
    diameter = 0.15
  const zeros = links.map(() => 0)
  const moons = rimLayout(diameter, zeros, zeros)
  return (
    <nav
      data-part="rim"
      aria-label="Contact"
      inert={inert}
      onPointerLeave={(event) => {
        const index = [...event.currentTarget.querySelectorAll('a')].findIndex(
          (a) => a === document.activeElement
        )
        onLight(index < 0 ? null : index)
      }}
    >
      <svg viewBox="-1 -1 2 2">
        <defs>
          <path
            id={arcId}
            data-part="arc"
            d={rimArc(rim, -rim * 1.55, rim * 1.55)}
          />
        </defs>
        {links.map(({ label, glyph, href }, i) => {
          const { c0, c1 } = moons[i]
          const d = rimArc(rim, c0, c1)
          const [x, y] = rimPoint(rim, c0)
          return (
            <a
              key={glyph}
              data-link={glyph}
              href={href}
              aria-label={label}
              tabIndex={inert ? -1 : 0}
              onPointerEnter={(event) => {
                if (event.pointerType !== 'touch') onLight(i)
              }}
              onPointerDown={() => onPress?.(i)}
              onPointerUp={() => onPress?.(null)}
              onPointerCancel={() => onPress?.(null)}
              onPointerLeave={() => onPress?.(null)}
              onFocus={() => onLight(i)}
              onBlur={() => onLight(null)}
            >
              <title>{label}</title>
              <g fill="none" strokeLinecap="round">
                <path
                  data-part="hit"
                  d={d}
                  stroke="transparent"
                  strokeWidth={diameter + 0.025}
                />
                <path
                  data-part="moon"
                  d={d}
                  stroke="var(--bone)"
                  strokeOpacity=".5"
                  strokeWidth={diameter}
                />
                <path
                  data-part="core"
                  d={d}
                  stroke="var(--ink)"
                  strokeWidth={diameter - 0.012}
                />
              </g>
              <g
                data-part="glyph"
                transform={`translate(${x},${y}) scale(${diameter / 48}) translate(-12,-12)`}
              >
                <Icon def={GLYPHS[glyph]} pose={0} />
              </g>
              <text aria-hidden="true" opacity="0" dominantBaseline="central">
                <textPath href={'#' + arcId}>{label}</textPath>
              </text>
            </a>
          )
        })}
      </svg>
    </nav>
  )
}
