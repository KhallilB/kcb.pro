import { useEffect, useRef } from 'react'
import type { VideoMedia } from '@app/portfolio/domain/types'

interface Props {
  video: VideoMedia
  active: boolean
  onPlaying(playing: boolean): void
}

export function Watch({ video, active, onPlaying }: Props) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const player = ref.current
    if (!active || !player) return
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!motion?.matches) {
      player.muted = true
      void player.play().catch(() => {})
    }
    const pauseIfReduced = () => {
      if (motion?.matches) player.pause()
    }
    motion?.addEventListener('change', pauseIfReduced)
    return () => {
      motion?.removeEventListener('change', pauseIfReduced)
      player.pause()
    }
  }, [active])

  return (
    <div data-phase="watch">
      <video
        ref={ref}
        controls
        muted
        playsInline
        tabIndex={0}
        width={video.width}
        height={video.height}
        preload="none"
        poster={video.poster}
        aria-label={video.alt}
        onPlay={(event) => {
          if (active) onPlaying(true)
          else event.currentTarget.pause()
        }}
        onPause={() => active && onPlaying(false)}
        onEnded={() => active && onPlaying(false)}
      >
        <source src={video.src} type="video/webm" />
        {video.mp4 && <source src={video.mp4} type="video/mp4" />}
      </video>
    </div>
  )
}
