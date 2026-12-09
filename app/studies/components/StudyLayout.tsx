import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import '@app/styles/study.css'

export function ConfidenceTag({
  level,
}: {
  level: 'verified' | 'likely' | 'unverified'
}) {
  return <span className={`study-tag level-${level}`}>{level}</span>
}

export function Callout({
  tone = 'note',
  children,
}: {
  tone?: 'note' | 'caveat'
  children: ReactNode
}) {
  return <div className={`study-callout tone-${tone}`}>{children}</div>
}

export function StudyLayout({
  kicker,
  title,
  lede,
  publishedOn,
  children,
}: {
  kicker: string
  title: string
  lede: string
  publishedOn: string
  children: ReactNode
}) {
  const [fullscreen, setFullscreen] = useState(false)
  const articleRef = useRef<HTMLElement>(null)
  const prevRectRef = useRef<DOMRect | null>(null)

  const toggleFullscreen = () => {
    const win = articleRef.current?.closest<HTMLElement>("[data-part='window']")
    if (win) prevRectRef.current = win.getBoundingClientRect()
    setFullscreen((v) => !v)
  }

  useLayoutEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-part='root']")
    if (!root) return
    if (fullscreen) root.dataset.studyFullscreen = 'true'
    else delete root.dataset.studyFullscreen

    const prev = prevRectRef.current
    prevRectRef.current = null
    const win = articleRef.current?.closest<HTMLElement>("[data-part='window']")
    const reduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (prev && win && !reduced) {
      const next = win.getBoundingClientRect()
      if (next.width > 0 && next.height > 0) {
        const dx =
          prev.left + prev.width / 2 - (next.left + next.width / 2)
        const dy =
          prev.top + prev.height / 2 - (next.top + next.height / 2)
        const sx = prev.width / next.width
        const sy = prev.height / next.height
        win.animate(
          [
            {
              transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
            },
            { transform: 'translate3d(0, 0, 0) scale(1, 1)' },
          ],
          {
            duration: 460,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }
        )
      }
    }

    return () => {
      delete root.dataset.studyFullscreen
    }
  }, [fullscreen])

  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        const win = articleRef.current?.closest<HTMLElement>(
          "[data-part='window']"
        )
        if (win) prevRectRef.current = win.getBoundingClientRect()
        setFullscreen(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [fullscreen])

  return (
    <article className="study-article" ref={articleRef}>
      <div className="study-meta-row">
        <span className="study-kicker">{kicker}</span>
        <div className="study-meta-actions">
          <time dateTime={publishedOn} className="study-date">
            {publishedOn}
          </time>
          <button
            type="button"
            className="study-expand-btn"
            aria-label={fullscreen ? 'Exit full screen' : 'Expand full screen'}
            title={fullscreen ? 'Exit full screen' : 'Expand full screen'}
            aria-pressed={fullscreen}
            onClick={toggleFullscreen}
          >
            {fullscreen ? (
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 2v4H2M10 14v-4h4M14 6h-4V2M2 10h4v4" />
              </svg>
            ) : (
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M2 6V2h4M14 10v4h-4M10 2h4v4M6 14H2v-4" />
              </svg>
            )}
          </button>
        </div>
      </div>
      <h1>{title}</h1>
      <p className="study-lede">{lede}</p>
      {children}
    </article>
  )
}
