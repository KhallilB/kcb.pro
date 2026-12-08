import type { Catalog, Study } from './types'

export function published(catalog: Catalog): Catalog {
  return {
    projects: catalog.projects.filter((p) => p.listed !== false),
    studies: catalog.studies,
  }
}

// Home lists finished studies only; planned ones read as a to-do list.
export function finishedStudies(studies: Study[]): Study[] {
  return studies
    .filter((s) => s.status === 'shipped')
    .sort((a, b) => (b.shippedOn ?? '').localeCompare(a.shippedOn ?? ''))
}
