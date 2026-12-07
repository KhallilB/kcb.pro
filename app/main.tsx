import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/inter'
import './styles/eclipse.css'
import { AppRoutes } from './site/AppRoutes'
import { watchUATransitions } from './site/eclipse/ua-transition'
import { SiteProvider } from './site/site-context'

// Empty passive listener opts iOS Safari into instant :active feedback.
document.addEventListener('touchstart', () => {}, { passive: true })
watchUATransitions(window)

const root = document.getElementById('root')

if (root) {
  const app = (
    <StrictMode>
      <SiteProvider>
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
