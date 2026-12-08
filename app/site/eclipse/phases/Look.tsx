import { useEffect, useRef, useState } from 'react'
import type { ImageMedia } from '@app/portfolio/domain/types'

export function Look({ shots }: { shots: ImageMedia[] }) {
  const [current, setCurrent] = useState(0)
  const multiple = shots.length > 1
  const stripRef = useRef<HTMLDivElement>(null)
  // Index a button press is scrolling to; scroll-derived updates wait for it.
  const pending = useRef<number | null>(null)
  const count = shots.length
  const currentRef = useRef(current)
  currentRef.current = current
  const reduced = () =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  function goTo(index: number, wrap = false) {
    setCurrent(index)
    const strip = stripRef.current
    if (!strip || !strip.clientWidth) return
    pending.current = index
    strip.scrollTo({
      left: index * strip.clientWidth,
      behavior: wrap || reduced() ? 'instant' : 'smooth',
    })
  }
  function step(by: number) {
    const next = (current + by + count) % count
    goTo(next, Math.abs(next - current) > 1)
  }

  useEffect(() => {
    const strip = stripRef.current
    if (!strip || count < 2) return
    const release = () => {
      pending.current = null
    }
    strip.addEventListener('touchstart', release, { passive: true })
    // Back in layout after display: contents: scroll to the shot `current` names.
    let width = strip.clientWidth
    const resize =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(() => {
            const was = width
            width = strip.clientWidth
            if (!was && width)
              strip.scrollTo({
                left: currentRef.current * width,
                behavior: 'instant',
              })
          })
    resize?.observe(strip)
    let cleanup = () => {}
    if ('onscrollend' in window) {
      const onEnd = () => {
        release()
        if (strip.clientWidth)
          setCurrent(Math.round(strip.scrollLeft / strip.clientWidth))
      }
      strip.addEventListener('scrollend', onEnd)
      cleanup = () => strip.removeEventListener('scrollend', onEnd)
    } else if (typeof IntersectionObserver !== 'undefined') {
      const figures = Array.from(strip.children)
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.intersectionRatio < 0.6) continue
            const index = figures.indexOf(entry.target)
            if (pending.current !== null && index !== pending.current) continue
            release()
            setCurrent(index)
          }
        },
        { root: strip, threshold: 0.6 }
      )
      figures.forEach((figure) => observer.observe(figure))
      cleanup = () => observer.disconnect()
    }
    return () => {
      strip.removeEventListener('touchstart', release)
      resize?.disconnect()
      cleanup()
    }
  }, [count])
  return (
    <div data-phase="look">
      <div data-part="strip" ref={stripRef}>
        {shots.map((shot, i) => (
          <figure
            key={shot.src}
            data-current={i === current}
            data-aspect={shot.width / shot.height}
          >
            <img
              src={shot.src}
              alt={shot.alt}
              width={shot.width}
              height={shot.height}
              loading="lazy"
            />
            <figcaption>
              <span>{shot.caption}</span>
              <a
                href={shot.src}
                target="_blank"
                rel="noreferrer"
                aria-label="Full size (opens in a new tab)"
              >
                Full size ↗
              </a>
            </figcaption>
          </figure>
        ))}
      </div>
      {multiple && (
        <div
          data-part="filmstrip"
          role="group"
          aria-label="Choose a screenshot"
        >
          <button
            type="button"
            aria-label="Previous shot"
            onClick={() => step(-1)}
          >
            ‹
          </button>
          <div data-part="thumbnails">
            {shots.map((shot, i) => (
              <button
                key={shot.src}
                type="button"
                aria-label={`Show screenshot ${i + 1} of ${shots.length}. ${shot.caption ?? shot.alt}`}
                aria-current={i === current || undefined}
                onClick={() => goTo(i)}
              >
                <img src={shot.src} loading="lazy" alt="" />
              </button>
            ))}
          </div>
          <button type="button" aria-label="Next shot" onClick={() => step(1)}>
            ›
          </button>
          <span role="status">
            {current + 1} / {shots.length}
          </span>
        </div>
      )}
    </div>
  )
}
