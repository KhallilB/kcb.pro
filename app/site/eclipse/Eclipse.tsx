import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { contactLinks, fieldsFor, sides } from '@app/eclipse/fields'
import { fieldViewPath, resolveSiteRoute, sideHomePath, type SiteRoute } from '@app/eclipse/routes'
import { PHASE_NAME } from '@app/eclipse/phases'
import { ProjectViewNav } from './ProjectViewNav'
import { FIELD } from '@app/eclipse/palette'
import { useSite } from '../site'
import { NotFound } from '../pages/NotFound'
import { Disc } from './Disc'
import { Fields } from './Fields'
import { FieldPanel } from './FieldPanel'
import { BackButton } from './BackButton'
import { useMotion, useReducedMotion } from './useMotion'

const subscribe = () => () => {}

export function Eclipse() {
  const { catalog } = useSite()
  const { pathname } = useLocation()
  const route = resolveSiteRoute(pathname, catalog)
  return route ? <Scene route={route} /> : <NotFound />
}

function Scene({ route }: { route: SiteRoute }) {
  const bioOpen = route.kind === 'bio'
  const fieldId = route.kind === 'field' ? route.field.id : null
  const view = route.kind === 'field' ? route.view : null
  const { catalog, profile } = useSite()
  const navigate = useNavigate()
  const root = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const live = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
  const [shown, setShown] = useState(route.side)
  const visibleSide = useRef(shown)
  useLayoutEffect(() => {
    if (route.side === visibleSide.current) return
    function swap() {
      visibleSide.current = route.side
      setShown(route.side)
    }
    if (reduced) {
      swap()
      return
    }
    const coin = root.current?.querySelector('[data-part="coin"]')
    const flip = coin?.animate?.(
      [
        { transform: 'scaleX(1)' },
        { transform: 'scaleX(0)' },
        { transform: 'scaleX(1)' },
      ],
      { duration: 560, easing: 'cubic-bezier(.5, 0, .5, 1)' }
    )
    const timer = window.setTimeout(swap, 280)
    return () => {
      window.clearTimeout(timer)
      flip?.cancel()
    }
  }, [route.side, reduced])

  const fields = useMemo(() => fieldsFor(catalog, shown), [catalog, shown])
  const ids = useMemo(() => fields.map((field) => field.id), [fields])
  const links = useMemo(() => contactLinks(profile), [profile])
  const availableSides = useMemo(() => sides(catalog), [catalog])
  const [point, setPoint] = useState<{ id: string | null; amount: number }>({
    id: null,
    amount: 0,
  })
  const [link, light] = useState<number | null>(null)
  const [moon, pointAtMoon] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const active = fields.find((field) => field.id === fieldId)
  const peek = point.id === null ? -1 : ids.indexOf(point.id)
  const opened = !!active
  const home = sideHomePath(route.side)
  const previous = useRef<string | null>(null)
  const targets = useMemo(
    () => ({
      deal: shown,
      open: active ? ids.indexOf(active.id) : null,
      phase: active && view ? active.phases.indexOf(view) : null,
      moon,
      playing: view === 'watch' && playing,
      about: bioOpen,
      peek: peek < 0 ? null : peek,
      press: point.amount > 1,
      link,
    }),
    [
      shown,
      active,
      ids,
      view,
      bioOpen,
      peek,
      point.amount,
      link,
      moon,
      playing,
    ]
  )
  useMotion(root, ids, targets)

  useLayoutEffect(() => {
    pointAtMoon(null)
    const closed = previous.current
    previous.current = active?.id ?? null
    if (active) {
      root.current
        ?.querySelector<HTMLAnchorElement>('[data-part="back"]')
        ?.focus({ preventScroll: true })
    } else if (closed) {
      const fields = root.current?.querySelectorAll<SVGAElement>('[data-field]')
      Array.from(fields ?? [])
        .find((field) => field.dataset.field === closed)
        ?.focus({ preventScroll: true })
    }
  }, [active])

  useLayoutEffect(() => {
    setPlaying(false)
  }, [active, view])

  function toggleWatch() {
    const video = root.current?.querySelector<HTMLVideoElement>(
      '[data-stage]:not([inert]) [data-layer="watch"]:not([inert]) video'
    )
    if (!video) return
    if (video.paused) void video.play().catch(() => {})
    else video.pause()
  }

  const close = useCallback(() => {
    if (fieldId || bioOpen) navigate(home)
  }, [fieldId, bioOpen, navigate, home])
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) close()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [close])

  const colours = active && FIELD[active.colour]
  return (
    <main
      ref={root}
      data-part="root"
      data-field-count={fields.length}
      data-place={opened ? 'field' : bioOpen ? 'bio' : 'home'}
      style={
        colours
          ? ({ '--bg': colours.bg, '--fg': colours.text } as CSSProperties)
          : undefined
      }
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('[data-part="plate"]')
        )
          close()
      }}
    >
      <Disc
        name={profile.name}
        line={profile.headline}
        bio={profile.bio}
        links={links}
        sides={availableSides}
        side={shown}
        sideHref={sideHomePath}
        inert={opened}
        bioOpen={bioOpen}
        bioHref={bioOpen ? home : '/about'}
        onLight={light}
      />
      <div inert={opened}>
        <Fields
          fields={fields}
          disabled={opened}
          onPeek={(id, amount) => setPoint({ id, amount })}
        />
      </div>
      <BackButton to={home} active={opened} />
      <ProjectViewNav
        field={active ?? null}
        phase={view}
        onPoint={pointAtMoon}
        onToggleWatch={toggleWatch}
      />
      {fields.map((field) => (
        <FieldPanel
          key={field.id}
          field={field}
          open={field === active}
          phase={field === active ? view : field.phases[0]}
          interactive={live}
          onPlaying={setPlaying}
        />
      ))}
      {!live && (bioOpen || opened) && (
        <nav data-part="plain">
          {bioOpen &&
            links.map((link) => (
              <a key={link.glyph} href={link.href}>
                {link.label}
              </a>
            ))}
          {active &&
            active.phases.length > 1 &&
            active.phases.map((id) => (
              <Link
                key={id}
                to={fieldViewPath(active, id)}
                replace
                aria-current={id === view ? 'page' : undefined}
              >
                {PHASE_NAME[id]}
              </Link>
            ))}
          <Link to={home}>Back</Link>
        </nav>
      )}
    </main>
  )
}
