import type { ReactNode } from 'react'
import { content, profile } from '@app/portfolio/content'
import type { PublicProgress } from '@app/portfolio/domain/progress'
import type { Catalog, IsoDay } from '@app/portfolio/domain/types'
import { SiteContext } from './site'

const NO_PROGRESS: Record<string, PublicProgress> = {}

export function SiteProvider({
  asOf,
  catalog = content,
  progress = NO_PROGRESS,
  children,
}: {
  asOf: IsoDay
  catalog?: Catalog
  progress?: Record<string, PublicProgress>
  children: ReactNode
}) {
  return (
    <SiteContext.Provider value={{ asOf, catalog, profile, progress }}>
      {children}
    </SiteContext.Provider>
  )
}
