import { Link } from 'react-router'
import type { Side } from '@app/eclipse/fields'

export function SideSwitch({
  sides,
  side,
  sideHref,
}: {
  sides: Side[]
  side: Side
  sideHref(side: Side): string
}) {
  if (sides.length < 2) return null
  return (
    <div
      role="group"
      aria-label="Side"
      data-part="switch"
      data-active={side}
    >
      {sides.map((s) => (
        <Link
          key={s}
          to={sideHref(s)}
          aria-current={s === side ? 'page' : undefined}
        >
          {s === 'work' ? 'Work' : 'Studies'}
        </Link>
      ))}
    </div>
  )
}
