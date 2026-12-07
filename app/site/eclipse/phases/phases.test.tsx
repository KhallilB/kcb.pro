import { fireEvent, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'
import { fieldsFor } from '@app/eclipse/fields'
import { content } from '@app/portfolio/content'
import { Watch } from './Watch'
import { Look } from './Look'
import { Read } from './Read'

const [waveboard, kbui] = fieldsFor(content, 'work')
const video = { ...waveboard.video!, mp4: '/media/backup.mp4' }
const watchProps = {
  video,
  active: true,
  onPlaying: vi.fn(),
}

afterEach(() => vi.restoreAllMocks())

test('Watch offers a poster and native playback controls before hydration', () => {
  const html = document.createElement('div')
  html.innerHTML = renderToString(<Watch {...watchProps} />)
  const player = html.querySelector('video')!
  expect(player).toHaveAttribute('controls')
  expect(player).toHaveAttribute('preload', 'none')
  expect(player).toHaveAttribute('playsinline')
  expect(player).toHaveAttribute('poster', video.poster)
  expect([...player.querySelectorAll('source')].map((s) => s.type)).toEqual([
    'video/webm',
    'video/mp4',
  ])
})

test('only entering Watch starts muted playback and leaving pauses it', () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  const pause = vi
    .spyOn(HTMLMediaElement.prototype, 'pause')
    .mockImplementation(() => {})
  const onPlaying = vi.fn()
  const { rerender } = render(
    <Watch {...watchProps} active={false} onPlaying={onPlaying} />
  )
  expect(play).not.toHaveBeenCalled()
  rerender(<Watch {...watchProps} onPlaying={onPlaying} />)
  expect(play).toHaveBeenCalledOnce()
  const player = screen.getByLabelText(video.alt)
  expect(player).toHaveProperty('muted', true)
  fireEvent.play(player)
  expect(onPlaying).toHaveBeenLastCalledWith(true)
  fireEvent.pause(player)
  expect(onPlaying).toHaveBeenLastCalledWith(false)
  rerender(<Watch {...watchProps} active={false} onPlaying={onPlaying} />)
  expect(pause).toHaveBeenCalled()
})

test('native controls remain available when autoplay is blocked', () => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(
    new Error('NotAllowedError')
  )
  render(<Watch {...watchProps} />)
  expect(screen.getByLabelText(video.alt)).toHaveAttribute('controls')
})

test('Look shows each shot and caption, wraps in both directions, and marks the current dot', () => {
  const { container } = render(<Look shots={kbui.shots} />)
  const figures = [...container.querySelectorAll('figure')]
  const dots = [...container.querySelectorAll('[data-part="dots"] > *')]
  expect(dots).toHaveLength(kbui.shots.length)
  figures.forEach((figure, index) => {
    expect(within(figure).getByAltText(kbui.shots[index].alt)).toHaveAttribute(
      'loading',
      'lazy'
    )
    expect(figure.querySelector('figcaption')).toHaveTextContent(
      kbui.shots[index].caption!
    )
  })
  const expectShot = (index: number) => {
    expect(
      figures.filter((figure) => figure.dataset.current === 'true')
    ).toEqual([figures[index]])
    expect(
      dots.filter((dot) => dot.getAttribute('aria-current') === 'true')
    ).toEqual([dots[index]])
  }
  expectShot(0)
  fireEvent.click(screen.getByRole('button', { name: 'Previous shot' }))
  expectShot(kbui.shots.length - 1)
  fireEvent.click(screen.getByRole('button', { name: 'Next shot' }))
  expectShot(0)
  fireEvent.click(screen.getByRole('button', { name: 'Next shot' }))
  expectShot(1)
})

test('Read presents the project lead, ordered brief, and credit', () => {
  const story = waveboard.story!
  const { rerender } = render(<Read story={story} name="Waveboard" />)
  const region = screen.getByRole('region', { name: 'About Waveboard' })
  expect(region.querySelector('p')).toHaveTextContent(story.lead)
  expect(
    within(region)
      .getAllByRole('heading')
      .map((h) => h.textContent)
  ).toEqual(story.sections.map((section) => section.heading))
  expect([...region.querySelectorAll('p')].at(-1)).toHaveTextContent(
    story.credit
  )
  expect(region).not.toHaveAttribute('tabindex')
  Object.defineProperties(region, {
    scrollHeight: { value: 400 },
    clientHeight: { value: 100 },
  })
  rerender(<Read story={{ ...story }} name="Waveboard" />)
  expect(region).toHaveAttribute('tabindex', '0')
})
