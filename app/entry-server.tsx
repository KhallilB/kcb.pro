import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { AppRoutes } from './site/AppRoutes'
import { pageMeta, type PageMeta } from './site/meta'
import { SiteProvider } from './site/site-context'
import { content } from './portfolio/content'

export { listPublicPaths } from './eclipse/routes'
export { validateCatalog } from './portfolio/domain/validate'
export { catalog, content } from './portfolio/content'
export { escapeAttr, socialTags } from './site/meta'

export function renderPage(path: string, catalog = content): PageMeta & { html: string } {
  const html = renderToString(
    <SiteProvider catalog={catalog}>
      <StaticRouter location={path}>
        <AppRoutes />
      </StaticRouter>
    </SiteProvider>
  )
  return { html, ...pageMeta(path, catalog) }
}
