import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Media } from '@app/portfolio/domain/types'

const subscribe = () => () => {}

interface Props {
  video: Media
  name: string
  active: boolean
  onPlaying(playing: boolean): void
}

export function Watch({ video, name, active, onPlaying }: Props) {
  const ref = useRef<HTMLVideoElement>(null)
  const started = useRef(false)
  const [controls, setControls] = useState(false)
  const live = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
  useEffect(() => {
    const player = ref.current
    if (!active || !player) return
    return () => {
      if (started.current || !player.paused) player.pause()
      started.current = false
    }
  }, [active])

  return (
    <div data-phase="watch">
      <video
        ref={ref}
        playsInline
        preload="none"
        poster={video.poster}
        aria-label={video.alt}
        controls={!live || controls}
        onPlay={(event) => {
          if (!active) {
            event.currentTarget.pause()
            return
          }
          started.current = true
          setControls(true)
          onPlaying(true)
        }}
        onPause={() => {
          if (active) onPlaying(false)
        }}
        onEnded={() => {
          if (active) onPlaying(false)
        }}
      >
        <source src={video.src} type="video/webm" />
        {video.mp4 && <source src={video.mp4} type="video/mp4" />}
      </video>
      {live && !controls && (
        <button
          data-part="play"
          type="button"
          aria-label={`Play the ${name} walkthrough`}
          onClick={() => {
            const player = ref.current
            if (!active || !player) return
            started.current = true
            void player.play().catch(() => {
              started.current = false
            })
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 3.5v17L21 12z" fill="currentColor" />
          </svg>
        </button>
      )}
    </div>
  )
}
