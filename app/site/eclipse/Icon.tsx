import { posed, type IconDef } from '@app/eclipse/marks'

export function Icon({ def, pose }: { def: IconDef; pose: number }) {
  const attrs = posed(def, pose)
  return (
    <g
      data-icon=""
      stroke="currentColor"
      fill="currentColor"
      strokeWidth={def.weight}
      strokeLinecap={def.round ? 'round' : 'butt'}
      strokeLinejoin={def.round ? 'round' : 'miter'}
    >
      {def.parts.map(({ shape: Shape, d }, index) => {
        const { f, ...geometry } = attrs[index]
        return (
          <Shape
            key={index}
            {...geometry}
            d={d}
            fill={f === undefined ? 'none' : undefined}
            fillOpacity={f}
          />
        )
      })}
    </g>
  )
}
