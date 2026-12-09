import { useEffect, useRef, useState } from 'react'
import { GalleryControls } from './GalleryControls'
import type { VideoMedia } from '@app/portfolio/domain/types'

interface Props {
  videos: VideoMedia[]
  active: boolean
  onPlaying(playing: boolean): void
}

export function Watch({ videos, active, onPlaying }: Props) {
  const [selected, select] = useState(0)
  const video = videos[selected]
  const ref = useRef<HTMLVideoElement>(null)

  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const multiple = videos.length > 1

  function choose(index: number) {
    const next = (index + videos.length) % videos.length
    if (next === selected) return
    onPlaying(false)
    select(next)
  }

  useEffect(() => {
    const player = ref.current
    if (!active || !player) return
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!motion?.matches) {
      if (multiple && player.readyState === 0) {
        // WebKit can suspend a newly selected source until it is explicitly loaded.
        player.preload = 'auto'
        player.load()
      }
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
  }, [active, video, multiple])

  return (
    <div
      data-phase="watch"
      data-own-touch={multiple || undefined}
      className={multiple ? 'media-theater' : undefined}
    >
      <video
        key={video.src}
        ref={ref}
        onTouchStart={(event) => {
          swipeStart.current = null
          if (!multiple || event.touches.length !== 1) return
          const touch = event.touches[0]
          // Reserve the bottom of the player for native seeking and volume.
          if (
            touch.clientY <
            event.currentTarget.getBoundingClientRect().bottom - 64
          )
            swipeStart.current = { x: touch.clientX, y: touch.clientY }
        }}
        onTouchCancel={() => {
          swipeStart.current = null
        }}
        onTouchEnd={(event) => {
          const start = swipeStart.current
          swipeStart.current = null
          if (!start) return
          const touch = event.changedTouches[0]
          const dx = touch.clientX - start.x
          const dy = touch.clientY - start.y
          if (Math.abs(dx) >= 48 && Math.abs(dx) > 1.5 * Math.abs(dy))
            choose(selected + (dx < 0 ? 1 : -1))
        }}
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
        <source
          src={video.src}
          type={video.src.endsWith('.mp4') ? 'video/mp4' : 'video/webm'}
        />
        {video.mp4 && <source src={video.mp4} type="video/mp4" />}
        {video.captions && (
          <track
            kind="captions"
            src={video.captions}
            srcLang="en"
            label="English"
          />
        )}
      </video>
      {multiple && (
        <GalleryControls items={videos} current={selected} onSelect={choose} />
      )}
    </div>
  )
}
