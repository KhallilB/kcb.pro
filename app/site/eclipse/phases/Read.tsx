import { useLayoutEffect, useRef, useState } from 'react'
import type { Story } from '@app/eclipse/phases'

export function Read({ story, name }: { story: Story; name: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scrolls, setScrolls] = useState(false)
  const [more, setMore] = useState(false)
  useLayoutEffect(() => {
    const panel = ref.current
    if (!panel) return
    function measure() {
      if (!panel) return
      const end = panel.scrollHeight - panel.clientHeight
      setScrolls(end > 0)
      setMore(panel.scrollTop + 1 < end)
    }
    measure()
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(panel)
    if (panel.firstElementChild) observer?.observe(panel.firstElementChild)
    panel.addEventListener('scroll', measure, { passive: true })
    return () => {
      observer?.disconnect()
      panel.removeEventListener('scroll', measure)
    }
  }, [story])

  return (
    <div
      data-phase="read"
      data-more={more || undefined}
      ref={ref}
      role="region"
      aria-label={`About ${name}`}
      tabIndex={scrolls ? 0 : undefined}
    >
      <div data-part="story">
        <p data-part="lead">{story.lead}</p>
        {story.sections.map((section) => (
          <section key={section.heading}>
            <h3>{section.heading}</h3>
            {section.body.map((line, index) => (
              <p key={index}>{line}</p>
            ))}
          </section>
        ))}
        <p data-part="credit">{story.credit}</p>
      </div>
    </div>
  )
}
