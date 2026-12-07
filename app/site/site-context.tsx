import type { ReactNode } from 'react'
import { content, profile } from '@app/portfolio/content'
import type { Catalog } from '@app/portfolio/domain/types'
import { SiteContext } from './site'

export function SiteProvider({
  catalog = content,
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
