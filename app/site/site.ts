import { createContext, useContext } from 'react'
import type { profile } from '@app/portfolio/content'
import type { Catalog } from '@app/portfolio/domain/types'

export interface Site {
  catalog: Catalog
  profile: typeof profile
}

export const SiteContext = createContext<Site | null>(null)

export function useSite(): Site {
  const site = useContext(SiteContext)
  if (!site) throw new Error('useSite needs a SiteProvider')
  return site
}
