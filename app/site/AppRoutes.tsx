import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { Eclipse } from './eclipse/Eclipse'
import { isTouchLabEnabled, TOUCH_LAB_PATH } from './lab/lab-gate'
import { TouchScrollLab } from './lab/TouchScrollLab'
import { pageMeta } from './meta'
import { useSite } from './site'

export function AppRoutes() {
  const { catalog } = useSite()
  const { pathname } = useLocation()
  useEffect(() => {
    const meta = pageMeta(pathname, catalog)
    document.title = meta.title
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', meta.description)
  }, [pathname, catalog])
  return (
    <Routes>
      {isTouchLabEnabled() && (
        <Route path={TOUCH_LAB_PATH} element={<TouchScrollLab />} />
      )}
      <Route path="*" element={<Eclipse />} />
    </Routes>
  )
}
