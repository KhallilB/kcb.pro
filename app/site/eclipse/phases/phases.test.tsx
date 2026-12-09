import { fireEvent, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fieldsFor } from '@app/eclipse/fields'
import { listedCatalog } from '@app/portfolio/content'
import { FieldPanel } from '../FieldPanel'
import { Watch } from './Watch'
import { Look } from './Look'
import { Read } from './Read'

const [waveboard, kbui] = fieldsFor(listedCatalog, 'work')
const video = { ...waveboard.videos[0], mp4: '/media/backup.mp4' }
const watchProps = {
  videos: [video],
  active: true,
  onPlaying: vi.fn(),
}

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {})
})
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
  const video = waveboard.videos[0]
  const { container } = render(
    <Watch {...watchProps} active={false} videos={[video]} />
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

test('Showcast lets visitors select each original recording with its own captions', () => {
  const field = fieldsFor(listedCatalog, 'work').find(
    (entry) => entry.id === 'showcast'
  )
  expect(field).toBeDefined()
  const { container } = render(<FieldPanel field={field!} open />)
  for (const [name, slug] of [
    ['Pulse', 'api-monitor'],
    ['Plot', 'room-planner'],
    ['Trek', 'trail-guide'],
  ]) {
    const link = screen.getByRole('link', { name: new RegExp(name) })
    fireEvent.click(link)
    expect(link).toHaveAttribute('aria-current', 'true')
    const player = container.querySelector('video')!
    expect(player).toHaveAttribute('controls')
    expect(player.querySelector('source')).toHaveAttribute(
      'src',
      link.getAttribute('href')
    )
    expect(player.querySelector('track[kind="captions"]')).toHaveAttribute(
      'src',
      '/media/showcast/' + slug + '.vtt'
    )
  }
})

test('the demo reel wraps in both directions and uses opening posters as thumbnails', () => {
  const demos = fieldsFor(listedCatalog, 'work').find(
    (entry) => entry.id === 'showcast'
  )!.videos
  const { container } = render(<Watch {...watchProps} videos={demos} />)
  const picker = screen.getByRole('navigation', { name: 'Product demos' })
  const links = within(picker).getAllByRole('link')
  links.forEach((link, index) => {
    expect(link.querySelector('img')).toHaveAttribute(
      'src',
      demos[index].poster
    )
  })
  const next = screen.getByRole('button', { name: 'Next demo' })
  const previous = screen.getByRole('button', { name: 'Previous demo' })
  fireEvent.click(previous)
  expect(screen.getByRole('status')).toHaveTextContent('Trek Trail Guide')
  expect(links[2]).toHaveAttribute('aria-current', 'true')
  fireEvent.click(next)
  expect(screen.getByRole('status')).toHaveTextContent('Pulse API Monitor')
  expect(container.querySelectorAll('video')).toHaveLength(1)
})

test('swiping the film and using arrow keys on thumbnails switch demos', () => {
  const demos = fieldsFor(listedCatalog, 'work').find(
    (entry) => entry.id === 'showcast'
  )!.videos
  const { container } = render(<Watch {...watchProps} videos={demos} />)
  const player = container.querySelector('video')!
  vi.spyOn(player, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 320, 220)
  )
  fireEvent.touchStart(player, { touches: [{ clientX: 250, clientY: 70 }] })
  fireEvent.touchEnd(player, { changedTouches: [{ clientX: 65, clientY: 80 }] })
  expect(screen.getByRole('status')).toHaveTextContent('Plot Room Planner')
  const plot = screen.getByRole('link', { name: 'Plot Room Planner' })
  plot.focus()
  fireEvent.keyDown(plot, { key: 'ArrowRight' })
  expect(screen.getByRole('link', { name: 'Trek Trail Guide' })).toHaveFocus()
  expect(screen.getByRole('status')).toHaveTextContent('Trek Trail Guide')
})

test.each(['video', 'screenshot'])(
  '%s theater can hide thumbnails without losing the current item or paging controls',
  (kind) => {
    const demos = fieldsFor(listedCatalog, 'work').find(
      (entry) => entry.id === 'showcast'
    )!.videos
    const { container } = render(
      kind === 'video' ? (
        <Watch {...watchProps} videos={demos} />
      ) : (
        <Look shots={kbui.shots} />
      )
    )
    const item = container.querySelector(
      kind === 'video' ? 'video' : 'figure[data-current="true"]'
    )
    const hide = screen.getByRole('button', { name: 'Hide thumbnails' })
    fireEvent.click(hide)
    expect(
      screen.getByRole('button', { name: 'Show thumbnails' })
    ).toHaveAttribute('aria-expanded', 'false')
    expect(
      container.querySelector(
        kind === 'video' ? 'video' : 'figure[data-current="true"]'
      )
    ).toBe(item)
    fireEvent.click(
      screen.getByRole('button', {
        name: kind === 'video' ? 'Next demo' : 'Next shot',
      })
    )
    expect(screen.getByRole('status')).toHaveTextContent('2 / 3')
    fireEvent.click(screen.getByRole('button', { name: 'Show thumbnails' }))
    expect(container.querySelector('[aria-current="true"]')).toBeVisible()
  }
)
