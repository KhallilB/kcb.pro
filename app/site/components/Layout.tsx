import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { formatDay } from '@app/portfolio/domain/dates'
import type { TomeHandle } from '@app/tome/engine.js'
import { placeOfPath, type TomePlace } from '@app/tome/place'
import { usePageNavigation, focusPageHeading } from '../page-navigation'
import { pageMeta } from '../meta'
import { useSite } from '../site'
import { ContactLinks } from './ContactLinks'
import { TomeStage } from './TomeStage'
import type { TomeAccess } from './TomeEntry'

const NAV = [
  { to: '/work', label: 'Work' },
  { to: '/about', label: 'About' },
]

export function Layout() {
  const { asOf, profile, tome } = useSite()
  const { pathname, key } = useLocation()
  const navigate = useNavigate()
  const main = useRef<HTMLElement>(null)
  usePageNavigation(main)
  const [canTome, setCanTome] = useState(false)
  const [built, setBuilt] = useState(false)
  const [readerKey, setReaderKey] = useState<string | null>(null)
  const stageOn = canTome && readerKey === key
  const engine = useRef<TomeHandle | null>(null)
  const arrival = useRef<TomePlace | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)

  useEffect(() => setCanTome(tome.supportsWebGL()), [tome])
  useEffect(() => {
    if (readerKey !== null && readerKey !== key) setReaderKey(null)
  }, [key, readerKey])

  const wasOn = useRef(false)
  useEffect(() => {
    const flags = document.documentElement.dataset
    if (stageOn) flags.tome = 'open'
    else delete flags.tome
    const left = wasOn.current && !stageOn
    wasOn.current = stageOn
    if (!left) return
    flags.tomeLeft = ''
    const done = setTimeout(() => delete flags.tomeLeft, 900)
    return () => {
      clearTimeout(done)
      delete flags.tomeLeft
    }
  }, [stageOn])

  const closeBook = () => {
    setReaderKey(null)
    requestAnimationFrame(() => {
      if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true })
      else focusPageHeading(main.current)
    })
  }

  const chapter = placeOfPath(pathname)
  const access: TomeAccess | null = canTome
    ? {
        chapter,
        warm: () => {
          if (!built) void tome.load().catch(() => {})
        },
        open: (button) => {
          trigger.current = button
          arrival.current = chapter
          setBuilt(true)
          setReaderKey(key)
        },
      }
    : null

  useEffect(() => {
    document.title = pageMeta(pathname).title
  }, [pathname])

  return (
    <>
      {built && canTome && (
        <TomeStage
          shown={stageOn}
          engine={engine}
          arrival={() => {
            const place = arrival.current
            arrival.current = null
            return place
          }}
          onList={closeBook}
          onNavigate={(path) => {
            setReaderKey(null)
            navigate(path)
          }}
          onFail={() => {
            setCanTome(false)
            closeBook()
          }}
        />
      )}
      {!stageOn && (
        <a className="skip" href="#content">
          Skip to content
        </a>
      )}
      <div className="shell" inert={stageOn ? true : undefined}>
        <header className="header">
          <Link to="/" className="wordmark">
            {profile.name}
            <span className="wordmark__dot" aria-hidden="true" />
          </Link>
          <nav aria-label="Primary">
            <ul className="nav">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className="nav__link">
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </header>
        <main ref={main} id="content" className="main" tabIndex={-1}>
          <Outlet context={access} />
        </main>
        <footer className="footer" data-place="contact">
          <span>
            Last updated{' '}
            <time dateTime={asOf} className="mono">
              {formatDay(asOf)}
            </time>
          </span>
          <ContactLinks className="footer__links" />
        </footer>
      </div>
    </>
  )
}
