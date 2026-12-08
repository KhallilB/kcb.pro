import type { Catalog, PhaseId } from '../portfolio/domain/types'
import { fieldsFor, type Field, type Side } from './fields'

export type SiteRoute =
  | { kind: 'home'; side: Side }
  | { kind: 'bio'; side: 'work' }
  | { kind: 'field'; side: Side; field: Field; view: PhaseId }

export function sideHomePath(side: Side): string {
  return side === 'work' ? '/' : '/studies'
}

export function fieldViewPath(field: Field, view: PhaseId): string {
  return view === field.phases[0] ? field.href : `${field.href}/${view}`
}

export function resolveSiteRoute(
  pathname: string,
  catalog: Catalog
): SiteRoute | null {
  if (pathname === '/') return { kind: 'home', side: 'work' }
  const path = pathname.replace(/\/$/, '')
  if (path === '/about') return { kind: 'bio', side: 'work' }
  const [, side] = path.split('/')
  if (side !== 'work' && side !== 'studies') return null

  const fields = fieldsFor(catalog, side)
  if (path === '/studies' && fields.length) return { kind: 'home', side }
  for (const field of fields) {
    const view = field.phases.find((id) => fieldViewPath(field, id) === path)
    if (view) return { kind: 'field', side, field, view }
  }
  return null
}

export function listPublicPaths(catalog: Catalog): string[] {
  const paths: string[] = []
  for (const side of ['work', 'studies'] as const) {
    const fields = fieldsFor(catalog, side)
    if (side === 'studies' && !fields.length) continue
    paths.push(sideHomePath(side))
    for (const field of fields)
      paths.push(...field.phases.map((view) => fieldViewPath(field, view)))
  }
  return [...paths, '/about']
}
