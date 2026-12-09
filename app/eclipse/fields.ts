import { finishedStudies, published } from '../portfolio/domain/catalog'
import type {
  Catalog,
  FieldSpec,
  GlyphId,
  ImageMedia,
  Link,
  PhaseId,
  VideoMedia,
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
  videos: VideoMedia[]
  shots: ImageMedia[]
  story: Story | null
}

export function fieldBasePath(side: Side, slug: string): string {
  return `/${side}/${slug}`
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
        href: fieldBasePath(side, entry.slug),
        links: project?.links ?? [],
        phases,
        videos: project?.media?.filter((item) => item.kind === 'video') ?? [],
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
