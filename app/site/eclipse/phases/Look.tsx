import { useState } from 'react'
import type { Media } from '@app/portfolio/domain/types'

export function Look({ shots }: { shots: Media[] }) {
  const [current, setCurrent] = useState(0)
  function step(by: number) {
    setCurrent((index) => (index + by + shots.length) % shots.length)
  }
  return (
    <div data-phase="look">
      {shots.map((shot, i) => (
        <figure key={shot.src} data-current={i === current}>
          <img
            src={shot.src}
            alt={shot.alt}
            width={shot.width}
            height={shot.height}
            loading="lazy"
          />
          {shot.caption && <figcaption>{shot.caption}</figcaption>}
        </figure>
      ))}
      {shots.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous shot"
            data-step="previous"
            onClick={() => step(-1)}
          />
          <button
            type="button"
            aria-label="Next shot"
            data-step="next"
            onClick={() => step(1)}
          />
        </>
      )}
      <div data-part="dots" aria-hidden="true">
        {shots.map((shot, index) => (
          <i key={shot.src} aria-current={index === current || undefined} />
        ))}
      </div>
    </div>
  )
}
