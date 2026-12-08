import { useState } from 'react'
import type { ImageMedia } from '@app/portfolio/domain/types'

export function Look({ shots }: { shots: ImageMedia[] }) {
  const [current, setCurrent] = useState(0)
  const multiple = shots.length > 1
  function step(by: number) {
    setCurrent((index) => (index + by + shots.length) % shots.length)
  }
  return (
    <div data-phase="look">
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
                onClick={() => setCurrent(i)}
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
