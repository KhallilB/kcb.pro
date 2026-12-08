import { Link } from 'react-router'
import type { ContactLink, Side } from '@app/eclipse/fields'
import { Bio } from './Bio'
import { ContactLinks } from './ContactLinks'
import { SideSwitch } from './SideSwitch'

interface Props {
  name: string
  line: string
  bio: string[]
  links: ContactLink[]
  sides: Side[]
  side: Side
  inert: boolean
  bioOpen: boolean
  bioHref: string
  sideHref(side: Side): string
  onLight(index: number | null): void
  onPress?(index: number | null): void
}
export function Disc({
  name,
  line,
  bio,
  links,
  sides,
  side,
  inert,
  bioOpen,
  bioHref,
  sideHref,
  onLight,
  onPress,
}: Props) {
  return (
    <div data-part="disc">
      <div data-part="coin">
        <div data-part="plate" />
        <div data-part="face" inert={inert}>
          <SideSwitch sides={sides} side={side} sideHref={sideHref} />
          <h1>{name}</h1>
          <p data-part="line">
            <Link
              to={bioHref}
              tabIndex={0}
              aria-expanded={bioOpen}
              aria-controls="bio"
              aria-label={bioOpen ? 'Less about me' : 'More about me'}
            >
              {line} <span aria-hidden="true">+</span>
            </Link>
          </p>
          <Bio paragraphs={bio} open={bioOpen} />
        </div>
        <ContactLinks
          links={links}
          inert={inert}
          onLight={onLight}
          onPress={onPress}
        />
      </div>
    </div>
  )
}
