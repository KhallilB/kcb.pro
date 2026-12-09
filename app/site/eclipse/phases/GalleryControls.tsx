import { useEffect, useId, useRef, useState } from 'react'
import type { Media } from '@app/portfolio/domain/types'

interface Props {
  items: Media[]
  current: number
  onSelect(index: number, wrap: boolean): void
}

const paths = {
  previous: 'm14 6-6 6 6 6',
  next: 'm10 6 6 6-6 6',
  thumbnails: 'M3 6h18v12H3zM9 6v12m6-12v12',
  expand: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  collapse: 'M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5',
  original: 'M13 4h7v7m0-7L10 14M9 6H4v14h14v-5',
}

function Glyph({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

export function GalleryControls({ items, current, onSelect }: Props) {
  const [inlineStrip, setInlineStrip] = useState(true)
  const [fullStrip, setFullStrip] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [canExpand, setCanExpand] = useState(false)
  const controls = useRef<HTMLDivElement>(null)
  const thumbs = useRef<HTMLDivElement>(null)
  const showStrip = expanded ? fullStrip : inlineStrip
  const stripId = useId()
  const item = items[current]
  const demos = item.kind === 'video'
  const noun = demos ? 'demo' : 'shot'
  const expandLabel = expanded ? 'Exit theater' : 'Expand theater'
  const stripLabel = showStrip ? 'Hide thumbnails' : 'Show thumbnails'

  useEffect(() => {
    const theater = controls.current?.closest('[data-phase]')
    const compact = window.matchMedia?.(
      '(max-width: 640px), (max-height: 580px)'
    )
    const fitStrip = () => setInlineStrip(!compact?.matches)
    fitStrip()
    compact?.addEventListener('change', fitStrip)
    setCanExpand(Boolean(document.fullscreenEnabled))
    const change = () => {
      const full = document.fullscreenElement === theater
      setExpanded(full)
      if (full) setFullStrip(false)
    }
    document.addEventListener('fullscreenchange', change)
    return () => {
      compact?.removeEventListener('change', fitStrip)
      document.removeEventListener('fullscreenchange', change)
    }
  }, [])

  function step(index: number, direction: number) {
    const next = (index + direction + items.length) % items.length
    onSelect(next, Math.abs(next - index) > 1)
    return next
  }

  return (
    <div
      data-part="filmstrip"
      className="gallery-controls"
      ref={controls}
      role={demos ? 'navigation' : 'group'}
      aria-label={demos ? 'Product demos' : 'Choose a screenshot'}
      data-collapsed={!showStrip || undefined}
    >
      <p className="gallery-status" role="status" aria-atomic="true">
        <span>
          {current + 1} / {items.length}
        </span>
        <strong title={item.caption ?? item.alt}>
          {item.caption ?? item.alt}
        </strong>
      </p>
      <div className="gallery-paging">
        <button
          type="button"
          aria-label={'Previous ' + noun}
          onClick={() => step(current, -1)}
        >
          <Glyph name="previous" />
        </button>
        <div
          data-part="thumbnails"
          ref={thumbs}
          id={stripId}
          hidden={!showStrip}
          onKeyDown={(event) => {
            if (
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
            )
              return
            const index = Array.from(event.currentTarget.children).indexOf(
              event.target as Element
            )
            if (index < 0) return
            event.preventDefault()
            const next = step(index, event.key === 'ArrowRight' ? 1 : -1)
            const target = thumbs.current?.children[next] as
              | HTMLElement
              | undefined
            target?.focus()
          }}
        >
          {items.map((entry, index) => {
            const name = entry.caption ?? entry.alt
            const image = (
              <img
                src={entry.kind === 'video' ? entry.poster : entry.src}
                alt=""
                width={entry.width}
                height={entry.height}
                loading="lazy"
              />
            )
            return entry.kind === 'video' ? (
              <a
                key={entry.src}
                href={entry.src}
                title={name}
                aria-label={name}
                aria-current={index === current || undefined}
                onClick={(event) => {
                  if (
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  )
                    return
                  event.preventDefault()
                  onSelect(index, false)
                }}
              >
                {image}
              </a>
            ) : (
              <button
                key={entry.src}
                type="button"
                title={name}
                aria-label={`Show screenshot ${index + 1} of ${items.length}. ${name}`}
                aria-current={index === current || undefined}
                onClick={() => onSelect(index, false)}
              >
                {image}
              </button>
            )
          })}
        </div>
        <button
          type="button"
          aria-label={'Next ' + noun}
          onClick={() => step(current, 1)}
        >
          <Glyph name="next" />
        </button>
      </div>
      <div className="gallery-tools">
        {item.kind === 'image' && (
          <a
            href={item.src}
            target="_blank"
            rel="noreferrer"
            aria-label="Full size (opens in a new tab)"
            title="Open original image"
          >
            <Glyph name="original" />
          </a>
        )}
        <button
          type="button"
          aria-controls={stripId}
          aria-expanded={showStrip}
          aria-label={stripLabel}
          title={stripLabel}
          onClick={() =>
            expanded ? setFullStrip(!fullStrip) : setInlineStrip(!inlineStrip)
          }
        >
          {showStrip ? (
            <Glyph name="thumbnails" />
          ) : (
            <img
              className="gallery-preview"
              src={item.kind === 'video' ? item.poster : item.src}
              alt=""
            />
          )}
        </button>
        {canExpand && (
          <button
            type="button"
            aria-label={expandLabel}
            title={expandLabel}
            onClick={() => {
              const theater = controls.current?.closest('[data-phase]')
              const change = expanded
                ? document.exitFullscreen()
                : theater?.requestFullscreen()
              void change?.catch(() => {})
            }}
          >
            <Glyph name={expanded ? 'collapse' : 'expand'} />
          </button>
        )}
      </div>
    </div>
  )
}
