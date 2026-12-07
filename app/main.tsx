import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/inter'
import './styles/eclipse.css'
import { AppRoutes } from './site/AppRoutes'
import { SiteProvider } from './site/site-context'
import { builtProgress } from './site/progress-data'

const root = document.getElementById('root')

if (root) {
  const app = (
    <StrictMode>
      <SiteProvider
        asOf={__BUILD_DAY__}
        progress={builtProgress(__BUILD_DAY__)}
      >
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </SiteProvider>
    </StrictMode>
  )
  // Prerendered pages hydrate; the dev server starts empty.
  if (root.hasChildNodes()) hydrateRoot(root, app)
  else createRoot(root).render(app)
}
