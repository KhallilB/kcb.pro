import { finishedStudies, published } from '../portfolio/domain/catalog'
import type {
  Catalog,
  FieldSpec,
  GlyphId,
  Link,
} from '../portfolio/domain/types'
import { ORDER } from './palette'

export type Side = 'work' | 'studies'

export interface Field extends FieldSpec {
  id: string
  side: Side
  name: string
  line: string
  href: string
  links: Link[]
}

export interface Place {
  side: Side
  open: string | null
  bio: boolean
}

export function fieldsFor(catalog: Catalog, side: Side): Field[] {
  const entries =
    side === 'work'
      ? published(catalog).projects
      : finishedStudies(catalog.studies)
  const fields = entries.flatMap((entry): Field[] => {
    if (!entry.field) return []
    return [
      {
        ...entry.field,
        id: entry.slug,
        side,
        name: entry.title,
        line: 'summary' in entry ? entry.summary : entry.question,
        href: pathOf({ side, open: entry.slug, bio: false }),
        links: 'links' in entry ? entry.links : [],
      },
    ]
  })
  const order = ORDER[fields.length as keyof typeof ORDER]
  if (!order) return []
  return fields.sort(
    (a, b) => order.indexOf(a.colour) - order.indexOf(b.colour)
  )
}

export function sides(catalog: Catalog): Side[] {
  return fieldsFor(catalog, 'studies').length ? ['work', 'studies'] : ['work']
}

export function placeOf(pathname: string, catalog: Catalog): Place | null {
  if (pathname === '/') return { side: 'work', open: null, bio: false }
  const path = pathname.replace(/\/$/, '')
  if (path === '/about') return { side: 'work', open: null, bio: true }

  const [, side] = path.split('/')
  if (side !== 'work' && side !== 'studies') return null
  const fields = fieldsFor(catalog, side)
  if (path === '/studies' && fields.length)
    return { side, open: null, bio: false }
  const field = fields.find((item) => item.href === path)
  return field ? { side, open: field.id, bio: false } : null
}

export function pathOf(place: Place): string {
  if (place.bio) return '/about'
  if (place.open !== null) return `/${place.side}/${place.open}`
  return place.side === 'work' ? '/' : '/studies'
}

export interface ContactLink extends Link {
  glyph: GlyphId
}

export function contactLinks(p: {
  email: string
  github: string
  linkedin: string
  resume: string
}): ContactLink[] {
  return [
    { label: 'Email', href: `mailto:${p.email}`, glyph: 'email' },
    { label: 'GitHub', href: p.github, glyph: 'github' },
    { label: 'LinkedIn', href: p.linkedin, glyph: 'linkedin' },
    { label: 'Résumé', href: p.resume, glyph: 'resume' },
  ]
}

export function sitePaths(catalog: Catalog): string[] {
  const work = fieldsFor(catalog, 'work')
  const studies = fieldsFor(catalog, 'studies')
  return [
    '/',
    ...work.map((f) => f.href),
    ...(studies.length ? ['/studies', ...studies.map((f) => f.href)] : []),
    '/about',
  ]
}
