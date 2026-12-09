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
import { contactLinks, fieldsFor, sides, type Field } from '@app/eclipse/fields'
import {
  fieldViewPath,
  resolveSiteRoute,
  sideHomePath,
  type SiteRoute,
} from '@app/eclipse/routes'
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
import { isUATransition } from './ua-transition'
import { useTouchGesture, type Surface } from './useTouchGesture'
import { DEFAULT_SLOP } from '@app/eclipse/gesture'
import { layout, openDrags } from '@app/eclipse/geometry'

const subscribe = () => () => {}
const OWN_TOUCH =
  ".icon-game, iframe, [data-own-touch], [data-part='filmstrip']"
const BIO_CONTROLS = "[data-part='rim'], [data-part='line'] a"
const PHASE_TRAVEL = 0.6
// Native video controls sit along the bottom edge.
const VIDEO_CONTROLS = 56

// Out of the phone layout the strip is display: contents and scrolls nothing.
const scrollsSideways = (strip: Element | null) =>
  !!strip && strip.scrollWidth > strip.clientWidth

function ownsTouch(target: Element, y: number) {
  const video = target.closest('video')
  return (
    !!target.closest(OWN_TOUCH) ||
    scrollsSideways(target.closest("[data-part='strip']")) ||
    (!!video && y > video.getBoundingClientRect().bottom - VIDEO_CONTROLS)
  )
}
function pullDown(
  scroller: HTMLElement | null,
  travel: number,
  begin: () => void,
  commit: () => void
): Surface[] {
  if (scroller && scroller.scrollTop > 0) return []
  return [
    {
      spec: {
        axis: 'y',
        direction: 1,
        travel,
        slop: scroller ? 0 : DEFAULT_SLOP,
      },
      // One-way, so an upward drag is free for the browser or the reverse slide.
      oneWay: true,
      begin,
      commit,
      scroller: scroller ?? undefined,
    },
  ]
}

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
  const isHydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
  const [displayedSide, setDisplayedSide] = useState(route.side)
  const displayedSideRef = useRef(displayedSide)
  useLayoutEffect(() => {
    if (route.side === displayedSideRef.current) return
    function swap() {
      displayedSideRef.current = route.side
      setDisplayedSide(route.side)
    }
    if (reduced || isUATransition(window.location.pathname)) {
      swap()
      return
    }
    const backdrop = root.current?.querySelector('[data-part="fields"]')
    let fadeIn: Animation | undefined
    let raf = 0
    const fadeOut = backdrop?.animate?.([{ opacity: 1 }, { opacity: 0 }], {
      duration: 260,
      easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'forwards',
    })
    const timer = window.setTimeout(() => {
      swap()
      raf = window.requestAnimationFrame(() => {
        fadeOut?.cancel()
        fadeIn = backdrop?.animate?.([{ opacity: 0 }, { opacity: 1 }], {
          duration: 240,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        })
      })
    }, 280)
    return () => {
      window.clearTimeout(timer)
      window.cancelAnimationFrame(raf)
      fadeOut?.cancel()
      fadeIn?.cancel()
    }
  }, [route.side, reduced])

  const fields = useMemo(
    () => fieldsFor(catalog, displayedSide),
    [catalog, displayedSide]
  )
  const ids = useMemo(() => fields.map((field) => field.id), [fields])
  const links = useMemo(() => contactLinks(profile), [profile])
  const availableSides = useMemo(() => sides(catalog), [catalog])
  const [point, setPoint] = useState<{ id: string | null; amount: number }>({
    id: null,
    amount: 0,
  })
  const [activeContactIndex, setActiveContactIndex] = useState<number | null>(
    null
  )
  const [pointedViewIndex, setPointedViewIndex] = useState<number | null>(null)
  const [pressed, setPressed] = useState<'link' | 'moon' | null>(null)
  const [isWatchPlaying, setIsWatchPlaying] = useState(false)
  const active = fields.find((field) => field.id === fieldId)
  const pointedFieldIndex = point.id === null ? -1 : ids.indexOf(point.id)
  const opened = !!active
  const home = sideHomePath(route.side)
  const previous = useRef<string | null>(null)
  const closingSide = route.side !== displayedSide
  const targets = useMemo(
    () => ({
      displayedSide,
      closingSide,
      openFieldIndex: active ? ids.indexOf(active.id) : null,
      selectedViewIndex: active && view ? active.phases.indexOf(view) : null,
      pointedViewIndex,
      isWatchPlaying: view === 'watch' && isWatchPlaying,
      isBioOpen: bioOpen,
      previewFieldIndex: pointedFieldIndex < 0 ? null : pointedFieldIndex,
      isFieldPressed: point.amount > 1,
      isPressing: pressed !== null || point.amount > 1,
      activeContactIndex,
    }),
    [
      displayedSide,
      closingSide,
      active,
      ids,
      view,
      bioOpen,
      pointedFieldIndex,
      point.amount,
      pressed,
      activeContactIndex,
      pointedViewIndex,
      isWatchPlaying,
    ]
  )
  const scrub = useMotion(root, ids, targets)

  useLayoutEffect(() => {
    setPointedViewIndex(null)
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
    setIsWatchPlaying(false)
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
  useTouchGesture(root, {
    enabled: true,
    reduced,
    scrub,
    surfaces(target, { y }) {
      if (ownsTouch(target, y)) return []
      const height = window.innerHeight
      if (active && !root.current?.querySelector('.icon-game')) {
        const read = target.closest<HTMLElement>("[data-phase='read']")
        const surfaces = [
          ...pullDown(read, height * 0.45, () => scrub.begin('close'), close),
          ...sideways(active),
        ]
        return read ? surfaces : [...surfaces, ...slideClosed(active, surfaces)]
      }
      if (
        bioOpen &&
        target.closest("[data-part='disc']") &&
        !target.closest(BIO_CONTROLS)
      )
        return pullDown(
          target.closest<HTMLElement>("[data-part='bio']"),
          height * 0.35,
          () => scrub.begin('bio'),
          close
        )
      if (!active && !bioOpen && !target.closest(BIO_CONTROLS))
        return slideOpen()
      return []
    },
  })
  const openSlides = () =>
    openDrags(
      layout(
        { width: window.innerWidth, height: window.innerHeight },
        fields.length
      )
    )
  function slideOpen(): Surface[] {
    const drags = openSlides()
    const surfaces: Surface[] = drags.map(
      ({ field, axis, direction, travel }) => ({
        spec: { axis, direction, travel, slop: DEFAULT_SLOP },
        oneWay: true,
        begin: () => scrub.begin('open', field),
        handOver: () => scrub.swap(field),
        commit: () => navigate(fields[field].href),
      })
    )
    // Opposite slides on one axis pair up, so one touch can scrub through rest.
    surfaces.forEach((surface, i) => {
      const { axis, direction } = drags[i]
      const j = drags.findIndex(
        (o) => o.axis === axis && o.direction === -direction
      )
      if (j >= 0) surface.reverse = surfaces[j]
    })
    return surfaces
  }
  // The open slide in reverse closes the field, unless that drag already has a job.
  function slideClosed(field: Field, taken: Surface[]): Surface[] {
    const drag = openSlides().find((d) => d.field === fields.indexOf(field))
    if (!drag) return []
    const direction = drag.direction === 1 ? -1 : 1
    if (
      taken.some(
        ({ spec }) => spec.axis === drag.axis && spec.direction === direction
      )
    )
      return []
    return [
      {
        spec: {
          axis: drag.axis,
          direction,
          travel: drag.travel,
          slop: DEFAULT_SLOP,
        },
        oneWay: true,
        begin: () => scrub.begin('close'),
        commit: close,
      },
    ]
  }
  function sideways(field: Field): Surface[] {
    const at = field.phases.indexOf(view ?? field.phases[0])
    const width =
      root.current
        ?.querySelector(`[data-stage="${field.id}"]`)
        ?.getBoundingClientRect().width || window.innerWidth
    const steps = [
      { direction: -1, to: at + 1 },
      { direction: 1, to: at - 1 },
    ] as const
    return steps
      .filter(({ to }) => to >= 0 && to < field.phases.length)
      .map(({ direction, to }) => ({
        spec: {
          axis: 'x',
          direction,
          travel: width * PHASE_TRAVEL,
          slop: DEFAULT_SLOP,
        },
        oneWay: true,
        begin: () => scrub.begin('phase', to),
        commit: () =>
          navigate(fieldViewPath(field, field.phases[to]), { replace: true }),
      }))
  }
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (
        event.key === 'Escape' &&
        !event.defaultPrevented &&
        !document.fullscreenElement
      )
        close()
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
        side={route.side}
        sideHref={sideHomePath}
        inert={opened}
        bioOpen={bioOpen}
        bioHref={bioOpen ? home : '/about'}
        onLight={setActiveContactIndex}
        onPress={(index) => {
          setPressed(index === null ? null : 'link')
          if (index !== null) setActiveContactIndex(index)
        }}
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
        onPoint={setPointedViewIndex}
        onPress={(index) => {
          setPressed(index === null ? null : 'moon')
          if (index !== null) setPointedViewIndex(index)
        }}
        onToggleWatch={toggleWatch}
      />
      {fields.map((field) => (
        <FieldPanel
          key={field.id}
          field={field}
          open={field === active}
          phase={field === active ? view : field.phases[0]}
          interactive={isHydrated}
          onPlaying={setIsWatchPlaying}
        />
      ))}
      {!isHydrated && (bioOpen || opened) && (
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
