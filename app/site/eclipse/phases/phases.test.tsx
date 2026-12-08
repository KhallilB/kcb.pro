import { fireEvent, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, expect, test, vi } from 'vitest'
import { fieldsFor } from '@app/eclipse/fields'
import { listedCatalog } from '@app/portfolio/content'
import { Watch } from './Watch'
import { Look } from './Look'
import { Read } from './Read'

const [waveboard, kbui] = fieldsFor(listedCatalog, 'work')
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

test('Watch renders the WebM source when there is no MP4 fallback', () => {
  const video = waveboard.video!
  const { container } = render(
    <Watch {...watchProps} active={false} video={video} />
  )
  const player = screen.getByLabelText(video.alt)
  expect(player).toHaveAttribute('poster', video.poster)
  const sources = container.querySelectorAll('source')
  expect(sources).toHaveLength(1)
  expect(sources[0]).toHaveAttribute('src', video.src)
  expect(sources[0]).toHaveAttribute('type', 'video/webm')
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

test('Look lets visitors pick a thumbnail, step with arrows, and open the current original', () => {
  const { container } = render(<Look shots={kbui.shots} />)
  const picks = screen.getAllByRole('button', { name: /Show screenshot/ })
  expect(picks).toHaveLength(3)
  const check = (i: number) => {
    const figure = container.querySelector('figure[data-current="true"]')!
    expect(
      within(figure as HTMLElement).getByAltText(kbui.shots[i].alt)
    ).toHaveAttribute('src', kbui.shots[i].src)
    expect(figure.querySelector('figcaption')).toHaveTextContent(
      kbui.shots[i].caption!
    )
    expect(
      within(figure as HTMLElement).getByRole('link', { name: /Full size/ })
    ).toHaveAttribute('href', kbui.shots[i].src)
    expect(
      picks.filter((p) => p.getAttribute('aria-current') === 'true')
    ).toEqual([picks[i]])
  }
  check(0)
  fireEvent.click(picks[2])
  check(2)
  fireEvent.click(screen.getByRole('button', { name: 'Next shot' }))
  check(0)
  fireEvent.click(screen.getByRole('button', { name: 'Previous shot' }))
  check(2)
})

test('figures sit in one strip and keep their captions', () => {
  const { container } = render(<Look shots={kbui.shots} />)
  const strips = container.querySelectorAll("[data-part='strip']")
  expect(strips).toHaveLength(1)
  const figures = strips[0].querySelectorAll('figure')
  expect(figures).toHaveLength(kbui.shots.length)
  expect(container.querySelectorAll('figure')).toHaveLength(figures.length)
  figures.forEach((figure) =>
    expect(figure.querySelector('figcaption')).not.toBeNull()
  )
})

test('the strip returns to the current shot after it was out of layout', () => {
  let observed: (() => void) | undefined
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        observed = cb
      }
      observe() {}
      disconnect() {}
    }
  )
  const { container } = render(<Look shots={kbui.shots} />)
  const strip = container.querySelector<HTMLElement>("[data-part='strip']")!
  const scrollTo = vi.fn()
  strip.scrollTo = scrollTo
  fireEvent.click(screen.getAllByRole('button', { name: /Show screenshot/ })[2])
  Object.defineProperty(strip, 'clientWidth', {
    value: 300,
    configurable: true,
  })
  observed!()
  expect(scrollTo).toHaveBeenLastCalledWith({ left: 600, behavior: 'instant' })
  expect(screen.getByRole('status')).toHaveTextContent('3 / 3')
  vi.unstubAllGlobals()
})

test('a single screenshot has a full-size link and no paging controls', () => {
  render(<Look shots={[kbui.shots[0]]} />)
  expect(screen.getByRole('link', { name: /Full size/ })).toHaveAttribute(
    'href',
    kbui.shots[0].src
  )
  expect(screen.queryByRole('button')).toBeNull()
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
