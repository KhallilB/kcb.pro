import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { AppRoutes } from './site/AppRoutes'
import { pageMeta, type PageMeta } from './site/meta'
import { SiteProvider } from './site/site-context'
export { sitePaths } from './eclipse/fields'
export { validateCatalog } from './portfolio/domain/validate'
export { catalog, content } from './portfolio/content'
export { escapeAttr, socialTags } from './site/meta'

export function renderPage(path: string): PageMeta & { html: string } {
  const html = renderToString(
    <SiteProvider>
      <StaticRouter location={path}>
        <AppRoutes />
      </StaticRouter>
    </SiteProvider>
  )
  return { html, ...pageMeta(path) }
}
