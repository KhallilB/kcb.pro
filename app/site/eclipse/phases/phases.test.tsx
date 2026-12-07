import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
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
  name: waveboard.name,
  active: true,
  onPlaying: vi.fn(),
}

afterEach(() => vi.restoreAllMocks())

test('Watch leaves playback to the visitor and offers native controls without JavaScript', () => {
  const html = document.createElement('div')
  html.innerHTML = renderToString(<Watch {...watchProps} />)
  expect(html.querySelector('video')).toHaveAttribute('controls')
  const { container } = render(<Watch {...watchProps} />)
  const player = screen.getByLabelText(video.alt)
  expect(player).toHaveAttribute('poster', video.poster)
  expect(player).toHaveAttribute('preload', 'none')
  expect(player).toHaveAttribute('playsinline')
  expect(player).not.toHaveAttribute('controls')
  expect(player).not.toHaveAttribute('autoplay')
  expect(
    [...container.querySelectorAll('source')].map((source) => [
      source.getAttribute('src'),
      source.type,
    ])
  ).toEqual([
    [video.src, 'video/webm'],
    [video.mp4, 'video/mp4'],
  ])
})

test('the play disc starts the video, yields to native controls and pauses on leaving Watch', async () => {
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
  const pause = vi
    .spyOn(HTMLMediaElement.prototype, 'pause')
    .mockImplementation(() => {})
  const onPlaying = vi.fn()
  const { rerender } = render(<Watch {...watchProps} onPlaying={onPlaying} />)
  const player = screen.getByLabelText(video.alt)
  const disc = screen.getByRole('button', {
    name: 'Play the Waveboard walkthrough',
  })
  fireEvent.click(disc)
  expect(play).toHaveBeenCalledTimes(1)
  fireEvent.play(player)
  await waitFor(() => expect(disc).not.toBeInTheDocument())
  expect(player).toHaveAttribute('controls')
  expect(onPlaying).toHaveBeenLastCalledWith(true)
  fireEvent.pause(player)
  expect(onPlaying).toHaveBeenLastCalledWith(false)
  rerender(<Watch {...watchProps} active={false} onPlaying={onPlaying} />)
  expect(pause).toHaveBeenCalled()
})

test('a rejected play request keeps the play disc available', async () => {
  const failure = Promise.reject(new Error('Playback unavailable'))
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockReturnValue(failure)
  render(<Watch {...watchProps} />)
  const disc = screen.getByRole('button', {
    name: 'Play the Waveboard walkthrough',
  })
  fireEvent.click(disc)
  await expect(failure).rejects.toThrow('Playback unavailable')
  expect(disc).toBeInTheDocument()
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
