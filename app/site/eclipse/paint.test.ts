import { createElement as h } from 'react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import { measureGalleryControls, measureScene } from './measureScene'
import { paintScene } from './paint'
import { layout, phaseWindow, theaterLayout } from '@app/eclipse/geometry'
import { contactLinks, fieldsFor } from '@app/eclipse/fields'
import { listedCatalog, profile } from '@app/portfolio/content'
import { Fields } from './Fields'
import { Disc } from './Disc'
import { ProjectViewNav } from './ProjectViewNav'
import { FieldPanel } from './FieldPanel'
import { BackButton } from './BackButton'

function demoFields() {
  const fields = fieldsFor(listedCatalog, 'work').slice(0, 2)
  fields[0] = {
    ...fields[0],
    phases: ['try', 'watch', 'read'],
  }
  return fields
}

function homeDom(fields = demoFields()) {
  return render(
    h(
      MemoryRouter,
      {},
      h(
        'div',
        {},
        h(Fields, { fields, disabled: false, onPeek: () => {} }),
        h(Disc, {
          name: 'Khallil Bailey',
          line: profile.headline,
          bio: profile.bio,
          links: contactLinks(profile),
          sides: ['work'],
          side: 'work',
          inert: false,
          bioOpen: false,
          bioHref: '/about',
          sideHref: () => '/',
          onLight: () => {},
        }),
        h(ProjectViewNav, {
          field: fields[0],
          phase: 'try',
          onPoint: () => {},
        }),
        ...fields.map((field) =>
          h(FieldPanel, { field, key: field.id, open: false })
        ),
        h(BackButton, { to: '/' })
      )
    )
  ).container.firstElementChild as HTMLElement
}
const view = { width: 1280, height: 800 },
  l = layout(view, 2),
  ids = ['waveboard', 'kbui']
const sizes = {
  rest: 143,
  full: 565,
  faceW: 537.92,
  labels: [47, 62, 74, 70],
  below: [0, 0],
}
const rest = {
  wipe: [1, 1],
  grow: [0, 0],
  moon: [0, 0, 0, 0],
  label: 1,
  play: 0,
  fan: 1,
  about: 0,
  leanX: 0,
  leanY: 0,
  open: [0, 0],
  peek: [0, 0],
  wink: [0, 0],
  link: [0, 0, 0, 0],
}
const q = <T extends Element = HTMLElement>(root: Element, sel: string) =>
  root.querySelector<T>(sel)!
test('home at rest', () => {
  const root = homeDom()
  paintScene(root, view, l, ids, rest, sizes)
  expect(root.style.getPropertyValue('--r')).toBe('328px')
  expect(q(root, '[data-part="fields"]').getAttribute('viewBox')).toBe(
    '0 0 1280 800'
  )
  expect(q(root, '[data-part="disc"]').style.transform).toBe(
    'translate(312px, 72px) rotate(0rad)'
  )
  expect(q(root, '[data-stage="waveboard"]').style.visibility).toBe('hidden')
  expect(q(root, '[data-part="bio"]').style.height).toBe('0px')
  expect(root.querySelectorAll('[data-on]')).toHaveLength(0)
  const seams = q(root, '[data-part="seams"]')
  expect(seams.getAttribute('d')).toBe(
    'M640.0,728.0L640.0,2480.0M640.0,72.0L640.0,-1680.0'
  )
  expect(seams.getAttribute('opacity')).toBe('1')
})
test('Waveboard open: its field covers the screen and is drawn last', () => {
  const root = homeDom()
  paintScene(root, view, l, ids, { ...rest, open: [1, 0] }, sizes)
  const links = [...root.querySelectorAll('[data-field]')]
  expect(links.at(-1)?.getAttribute('data-field')).toBe('waveboard')
  expect(links.at(-1)?.querySelector('path')?.getAttribute('d')).toBe(
    'M0,0H1280V800H0Z'
  )
  expect(
    q(root, '[data-stage="waveboard"]').style.getPropertyValue('--o')
  ).toBe('1')
  expect(q(root, '[data-part="back"]').style.opacity).toBe('1')
  const seams = q(root, '[data-part="seams"]')
  expect(seams.getAttribute('opacity')).toBe('1')
  const xs = (seams.getAttribute('d')!.match(/[ML](-?[\d.]+)/g) ?? []).map(
    (point) => Number(point.slice(1))
  )
  expect(Math.min(...xs)).toBeGreaterThan(view.width)
})
test('after closing, the fields are back in clockwise order', () => {
  const root = homeDom()
  paintScene(root, view, l, ids, { ...rest, open: [1, 0] }, sizes)
  paintScene(root, view, l, ids, rest, sizes)
  expect(
    [...root.querySelectorAll('[data-field]')].map((a) =>
      a.getAttribute('data-field')
    )
  ).toEqual(ids)
})
test('a pointed field takes room and its icon reaches its second pose', () => {
  const root = homeDom()
  const paths = () =>
    Array.from(root.querySelectorAll('[data-mark="waveboard"] path'), (path) =>
      path.getAttribute('d')
    )
  paintScene(root, view, l, ids, rest, sizes)
  const still = paths()
  expect(still).toHaveLength(3)
  paintScene(root, view, l, ids, { ...rest, peek: [0.5, 0] }, sizes)
  const moving = paths()
  paintScene(root, view, l, ids, { ...rest, peek: [1, 0] }, sizes)
  expect(
    q(root, '[data-field="waveboard"] path')
      .getAttribute('d')!
      .startsWith('M640,400L826.9,2471.6')
  ).toBe(true)
  paths().forEach((end, i) => {
    expect(moving[i]).not.toBe(still[i])
    expect(end).not.toBe(moving[i])
  })
  paintScene(root, view, l, ids, rest, sizes)
  expect(paths()).toEqual(still)
  expect(
    root.querySelectorAll('[data-mark="kbui"] circle')[0].getAttribute('cx')
  ).toBe('130.00')
})
test('marks orbit with the fan instead of sitting stationary at rest', () => {
  const root = homeDom()
  paintScene(root, view, l, ids, { ...rest, fan: 0.5 }, sizes)
  const midTransform = q(root, '[data-mark="waveboard"]').getAttribute(
    'transform'
  )
  paintScene(root, view, l, ids, rest, sizes)
  const restTransform = q(root, '[data-mark="waveboard"]').getAttribute(
    'transform'
  )
  expect(midTransform).not.toBe(restTransform)
})
test('a lit link widens along the rim, fills and shows its name', () => {
  const root = homeDom()
  paintScene(root, view, l, ids, { ...rest, link: [0, 1, 0, 0] }, sizes)
  const gh = q(root, '[data-link="github"]')
  expect(gh.hasAttribute('data-on')).toBe(true)
  expect(root.querySelectorAll('[data-on]')).toHaveLength(1)
  expect(q(gh, '[data-part="moon"]').getAttribute('d')).toBe(
    'M-73.91,272.22A282.08,282.08 0 0 0 12.79,281.79'
  )
  expect(q(gh, 'text').getAttribute('opacity')).toBe('1')
  expect(q(gh, '[data-part="core"]').getAttribute('stroke-opacity')).toBe('0')
})
test('Review 4: a long bio is capped, marked as scrolling and reachable by keyboard', () => {
  const root = homeDom()
  paintScene(root, view, l, ids, { ...rest, about: 1 }, sizes)
  const bio = q(root, '[data-part="bio"]')
  expect(parseFloat(bio.style.height)).toBeCloseTo(419.02, 1)
  expect(bio.hasAttribute('data-long')).toBe(true)
  expect(bio.tabIndex).toBe(0)
  expect(
    parseFloat(q(root, '[data-part="plate"]').style.transform.slice(6))
  ).toBeCloseTo(1.2774, 3)
  expect(
    q(root, '[data-link="email"] [data-part="moon"]').getAttribute('d')
  ).toContain('A347.40,347.40')
})
test('a short bio is whole and not a tab stop', () => {
  const root = homeDom()
  paintScene(root, view, l, ids, { ...rest, about: 1 }, { ...sizes, full: 60 })
  const bio = q(root, '[data-part="bio"]')
  expect(bio.style.height).toBe('60px')
  expect(bio.hasAttribute('data-long')).toBe(false)
  expect(bio.tabIndex).toBe(-1)
})

test('the native Try-only stage centre is in viewport coordinates', () => {
  const fields = demoFields()
  fields[0] = { ...fields[0], phases: ['try'] }
  const root = homeDom(fields)
  paintScene(root, view, l, ids, rest, sizes)
  const stage = q(root, '[data-stage="waveboard"]')
  expect(parseFloat(stage.style.left)).toBeCloseTo(577.68, 2)
  expect(parseFloat(stage.style.top)).toBeCloseTo(400, 2)
  expect(parseFloat(stage.style.width)).toBeCloseTo(716.8, 2)
})

test('measure reads untransformed content and full labels even before the arc is painted', () => {
  const root = homeDom()
  const stage = q(root, '[data-stage="waveboard"]')
  const bounds = stage.getBoundingClientRect()
  const expectedWidth = phaseWindow(l, view, l.slots[0], 0).width
  vi.spyOn(stage, 'getBoundingClientRect').mockImplementation(() => {
    expect(stage.style.width).toBe(`${expectedWidth}px`)
    return bounds
  })
  const bio = q(root, '[data-part="bio"]')
  const face = q(root, '[data-part="face"]')
  Object.defineProperties(face, {
    offsetHeight: { value: 193 },
    offsetWidth: { value: 538 },
  })
  Object.defineProperty(bio, 'offsetHeight', { value: 50 })
  Object.defineProperty(bio.firstElementChild, 'offsetHeight', { value: 565 })
  const length = vi.fn(function (this: SVGElement) {
    return this.querySelector('textPath') ? 0 : this.textContent!.length * 10
  })
  const getLength = Object.getOwnPropertyDescriptor(
    SVGElement.prototype,
    'getComputedTextLength'
  )
  Object.defineProperty(SVGElement.prototype, 'getComputedTextLength', {
    configurable: true,
    value: length,
  })
  try {
    expect(measureScene(root, l, view)).toEqual({
      rest: 143,
      full: 565,
      faceW: 538,
      labels: [50, 60, 80, 60],
      below: [0, 0],
    })
    expect(root.querySelectorAll('[data-link] text')).toHaveLength(4)
  } finally {
    if (getLength)
      Object.defineProperty(
        SVGElement.prototype,
        'getComputedTextLength',
        getLength
      )
    else Reflect.deleteProperty(SVGElement.prototype, 'getComputedTextLength')
  }
})

const onTry = {
  fieldIndex: 0,
  currentViewIndex: 0,
  previousViewIndex: 0,
  labelViewIndex: 0,
}
const opened = { ...rest, open: [1, 0], moon: [1, 0, 0, 0] }

test('an open orbit lights and names Try, with no reveal at rest', () => {
  const root = homeDom()
  paintScene(root, view, l, ids, opened, sizes, onTry)
  expect(
    [...root.querySelectorAll('[data-moon] [data-part="fill"]')].map((fill) =>
      fill.getAttribute('opacity')
    )
  ).toEqual(['1', '0', '0'])
  expect(q(root, '[data-part="phase-name"]').textContent).toBe('Try')
  expect(q(root, '[data-part="orbit"]').style.opacity).toBe('1')
  expect(q(root, '[data-moon="try"]').getAttribute('transform')).toMatch(
    /^translate\(/
  )
  expect(q(root, '[data-layer="try"]').style.clipPath).toBe('')
})

test('the moon reveals Watch above Try until the wipe finishes', () => {
  const root = homeDom()
  const onWatch = { ...onTry, currentViewIndex: 1, labelViewIndex: 1 }
  const win = q(root, '[data-part="window"]')
  const box = vi.spyOn(win, 'getBoundingClientRect')
  paintScene(root, view, l, ids, { ...opened, wipe: [0.5, 1] }, sizes, onWatch)
  const watch = q(root, '[data-layer="watch"]')
  const demo = q(root, '[data-layer="try"]')
  expect(watch.style.clipPath).toMatch(
    /^circle\([\d.]+px at [-\d.]+px [-\d.]+px\)$/
  )
  expect(Number(watch.style.zIndex)).toBeGreaterThan(Number(demo.style.zIndex))
  expect(demo.style.visibility).toBe('visible')
  expect(q(root, '[data-part="phase-name"]').textContent).toBe('Watch')
  paintScene(root, view, l, ids, { ...opened, wipe: [0.75, 1] }, sizes, onWatch)
  expect(box).not.toHaveBeenCalled()
  paintScene(root, view, l, ids, opened, sizes, onWatch)
  expect(demo.style.visibility).toBe('hidden')
  expect(watch.style.clipPath).toBe('')
})

test('nothing open leaves the orbit dark', () => {
  const root = homeDom()
  paintScene(root, view, l, ids, rest, sizes)
  expect(q(root, '[data-part="orbit"]').style.opacity).toBe('0')
})

test('on a phone Read grows into the room above the moons', () => {
  const root = homeDom()
  const phone = { width: 375, height: 812 }
  const layoutPhone = layout(phone, 2)
  paintScene(
    root,
    phone,
    layoutPhone,
    ids,
    { ...opened, grow: [1, 0] },
    { ...sizes, below: [100, 100] },
    { ...onTry, currentViewIndex: 2 }
  )
  expect(
    parseFloat(q(root, '[data-part="window"]').style.height)
  ).toBeGreaterThan(layoutPhone.stageW * 0.625)
})

test('a Try-only window keeps its native aspect ratio at fractional pixel widths', () => {
  const fields = fieldsFor(listedCatalog, 'work').slice(0, 2)
  fields[0] = { ...fields[0], phases: ['try'] }
  const root = homeDom(fields)
  paintScene(root, view, l, ids, opened, sizes, onTry)
  expect(q(root, '[data-part="window"]').style.height).toBe('')
})

test.each([
  { width: 1280, height: 800 },
  { width: 1024, height: 768 },
  { width: 375, height: 812 },
  { width: 320, height: 568 },
])(
  'both projects keep the same window size through every phase at $width × $height',
  (view) => {
    const fields = fieldsFor(listedCatalog, 'work').slice(0, 2)
    const root = homeDom(fields)
    const layoutView = layout(view, fields.length)
    let sharedSize: number[] | undefined
    fields.forEach((field, i) => {
      const stage = q(root, `[data-stage="${field.id}"]`)
      const win = q(stage, '[data-part="window"]')
      let position: string[] | undefined
      field.phases.forEach((_, current) => {
        for (const progress of [0, 0.4, 1]) {
          const motion = {
            ...opened,
            open: fields.map((_, j) => Number(j === i)),
            wipe: fields.map(() => progress),
          }
          paintScene(
            root,
            view,
            layoutView,
            ids,
            motion,
            { ...sizes, below: [140, 120] },
            {
              fieldIndex: i,
              currentViewIndex: current,
              previousViewIndex: Math.max(0, current - 1),
              labelViewIndex: current,
            }
          )
          const size = [
            parseFloat(stage.style.width),
            parseFloat(win.style.height),
          ]
          sharedSize ??= size
          expect(size).toEqual(sharedSize)
          const at = [stage.style.left, stage.style.top]
          position ??= at
          expect(at).toEqual(position)
        }
      })
    })
  }
)

test('a third selection and a reversal preserve what is already visible', () => {
  const root = homeDom()
  const stage = q(root, '[data-stage="waveboard"]')
  const demo = q(stage, '[data-layer="try"]')
  const watch = q(stage, '[data-layer="watch"]')
  const read = q(stage, '[data-layer="read"]')
  const show = (
    currentViewIndex: number,
    previousViewIndex: number,
    progress: number
  ) =>
    paintScene(root, view, l, ids, { ...opened, wipe: [progress, 1] }, sizes, {
      ...onTry,
      currentViewIndex,
      previousViewIndex,
    })
  show(0, 0, 1)
  show(1, 0, 0.4)
  const partialWatch = watch.style.clipPath
  expect(partialWatch).toMatch(/^circle/)
  show(2, 1, 0)
  expect(demo.style.visibility).toBe('visible')
  expect(watch.style.clipPath).toBe(partialWatch)
  show(2, 1, 0.25)
  const partialRead = read.style.clipPath
  show(0, 2, 0)
  expect(read.style.clipPath).toBe(partialRead)
  expect(Number(read.style.zIndex)).toBeGreaterThan(Number(watch.style.zIndex))
  show(0, 2, 1)
  expect(demo.style.clipPath).toBe('')
  expect([watch, read].map((layer) => layer.style.visibility)).toEqual([
    'hidden',
    'hidden',
  ])
})

test('a wipe at 0 shows only the previous layer', () => {
  const root = homeDom()
  const stage = q(root, '[data-stage="waveboard"]')
  paintScene(root, view, l, ids, { ...opened, wipe: [0, 1] }, sizes, {
    ...onTry,
    currentViewIndex: 1,
  })
  expect(
    ['try', 'watch', 'read'].map(
      (id) => q(stage, `[data-layer="${id}"]`).style.visibility
    )
  ).toEqual(['visible', 'hidden', 'hidden'])
  expect(q(stage, '[data-layer="try"]').style.clipPath).toBe('')
})

test('a Look-only panel uses measured gallery controls when fitting its image', () => {
  const fields = fieldsFor(listedCatalog, 'work').slice(0, 2)
  fields[0] = { ...fields[0], phases: ['look'] }
  const root = homeDom(fields)
  const win = q(root, '[data-part="window"]')
  const layer = q(win, '[data-layer="look"]')
  const shot = q(layer, 'figure[data-current="true"]')
  const image = q<HTMLImageElement>(shot, 'img')
  const readHeight = vi.fn(() => 336)
  Object.defineProperty(layer, 'clientHeight', { get: readHeight })
  Object.defineProperty(image, 'clientHeight', { value: 280 })

  const controlsHeight = measureGalleryControls(layer)
  expect(controlsHeight).toBe(56)
  paintScene(root, view, l, ids, opened, sizes, onTry, controlsHeight)
  const bounds = theaterLayout(
    l,
    view,
    l.slots[0],
    0,
    Number(shot.dataset.aspect),
    56
  )
  expect(win.style.height).toBe(`${bounds.height}px`)
  expect(readHeight).toHaveBeenCalledTimes(1)
})
