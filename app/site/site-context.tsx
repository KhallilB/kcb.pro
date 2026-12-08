import type { ReactNode } from 'react'
import { listedCatalog, profile } from '@app/portfolio/content'
import type { Catalog } from '@app/portfolio/domain/types'
import { SiteContext } from './site'

export function SiteProvider({
  catalog = listedCatalog,
  children,
}: {
  catalog?: Catalog
  children: ReactNode
}) {
  return (
    <SiteContext.Provider value={{ catalog, profile }}>
      {children}
    </SiteContext.Provider>
  )
}
