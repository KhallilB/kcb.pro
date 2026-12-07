import { finishedStudies, published } from '../portfolio/domain/catalog'
import type {
  Catalog,
  FieldSpec,
  GlyphId,
  Link,
  Media,
  PhaseId,
} from '../portfolio/domain/types'
import { phasesFor, storyFor, type Story } from './phases'
import { ORDER } from './palette'

export type Side = 'work' | 'studies'

export interface Field extends FieldSpec {
  id: string
  side: Side
  name: string
  line: string
  href: string
  links: Link[]
  phases: PhaseId[]
  video: Media | null
  shots: Media[]
  story: Story | null
}

export interface Place {
  side: Side
  open: string | null
  bio: boolean
  phase: PhaseId | null
}

export function fieldsFor(catalog: Catalog, side: Side): Field[] {
  const entries =
    side === 'work'
      ? published(catalog).projects
      : finishedStudies(catalog.studies)
  const fields = entries.flatMap((entry): Field[] => {
    if (!entry.field) return []
    const project = 'kind' in entry ? entry : null
    const phases: PhaseId[] = project ? phasesFor(project) : ['try']
    return [
      {
        ...entry.field,
        id: entry.slug,
        side,
        name: entry.title,
        line: 'summary' in entry ? entry.summary : entry.question,
        href: pathOf({ side, open: entry.slug, bio: false, phase: phases[0] }),
        links: project?.links ?? [],
        phases,
        video: project?.media?.find((item) => item.kind === 'video') ?? null,
        shots: project?.media?.filter((item) => item.kind === 'image') ?? [],
        story: project?.brief.length ? storyFor(project) : null,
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
  if (pathname === '/')
    return { side: 'work', open: null, bio: false, phase: null }
  const path = pathname.replace(/\/$/, '')
  if (path === '/about')
    return { side: 'work', open: null, bio: true, phase: null }

  const [, side] = path.split('/')
  if (side !== 'work' && side !== 'studies') return null
  const fields = fieldsFor(catalog, side)
  if (path === '/studies' && fields.length)
    return { side, open: null, bio: false, phase: null }
  for (const field of fields) {
    const phase = field.phases.find((id) => phasePath(field, id) === path)
    if (phase) return { side, open: field.id, bio: false, phase }
  }
  return null
}

export function phasePath(field: Field, phase: PhaseId): string {
  return phase === field.phases[0] ? field.href : `${field.href}/${phase}`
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
    ...work.flatMap((field) => field.phases.map((id) => phasePath(field, id))),
    ...(studies.length ? ['/studies', ...studies.map((f) => f.href)] : []),
    '/about',
  ]
}
