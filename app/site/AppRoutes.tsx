import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { Eclipse } from './eclipse/Eclipse'
import { pageMeta } from './meta'

export function AppRoutes() {
  const { pathname } = useLocation()
  useEffect(() => {
    const meta = pageMeta(pathname)
    document.title = meta.title
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', meta.description)
  }, [pathname])
  return (
    <Routes>
      <Route path="*" element={<Eclipse />} />
    </Routes>
  )
}
