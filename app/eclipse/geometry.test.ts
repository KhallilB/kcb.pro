import {
  layout,
  theaterLayout,
  phaseWindow,
  sectorPath,
  seamPath,
  markBox,
  rimLayout,
  rimArc,
  rimPoint,
  bioRoom,
  orbit,
  wipeCircle,
  readRoom,
  openDrags,
} from './geometry'

const wide = { width: 1280, height: 800 },
  phone = { width: 375, height: 812 },
  still = [0, 0]
test('wide, two fields', () => {
  const l = layout(wide, 2)
  expect(l).toMatchObject({
    tall: false,
    cx: 640,
    cy: 400,
    r: 328,
    a0: Math.PI / 2,
  })
  expect(l.stageW).toBeCloseTo(716.8, 1)
  expect(l.moon).toBeCloseTo(49.2, 2)
  const s = l.slots[0] // left field: disc exits right
  expect(s.dx).toBeCloseTo(1)
  expect(s.dy).toBeCloseTo(0)
  expect(s.exitX).toBeCloseTo(843.36, 2)
  expect(s.turn).toBeCloseTo(2.5712, 3)
  expect(s.stageX).toBeCloseTo(577.68, 2)
})
test('phone, two fields stack and the disc exits down for the top field', () => {
  const l = layout(phone, 2)
  expect(l).toMatchObject({ tall: true, a0: Math.PI, moon: 44 })
  expect(l.r).toBeCloseTo(243.75, 2)
  expect(l.slots[0].dy).toBeCloseTo(1)
  expect(l.slots[0].exitY).toBeCloseTo(557.125, 2)
  expect(l.slots[1].turn).toBeCloseTo(-2.2856, 3)
})
test('five fields on a narrow phone expose a 44px touch target on both sides', () => {
  const l = layout({ width: 320, height: 730 }, 5)
  for (const [index, dx] of [
    [2, 136],
    [4, -136],
  ]) {
    const mid = l.slots[index].mid
    for (let i = 0; i < 64; i++) {
      const angle = (i * Math.PI) / 32
      const x = dx + 22 * Math.cos(angle)
      const y = 148 + 22 * Math.sin(angle)
      expect(Math.hypot(x, y)).toBeGreaterThan(l.r)
      expect(Math.cos(Math.atan2(y, x) - mid)).toBeGreaterThan(
        Math.cos(Math.PI / 5)
      )
    }
  }
})
test('mid-width tall window caps the disc by height', () =>
  expect(layout({ width: 638, height: 866 }, 2).r).toBeCloseTo(311.76, 2))
test('a fully open field is the whole viewport', () =>
  expect(sectorPath(wide, layout(wide, 2), 0, 2, 1, 1, still)).toBe(
    'M0,0H1280V800H0Z'
  ))
test('a closed field is a fan from the centre', () =>
  expect(sectorPath(wide, layout(wide, 2), 0, 2, 1, 0, still)).toMatch(
    /^M640,400L640\.0,2480\.0.*Z$/
  ))
test('nothing is drawn before the fan starts', () =>
  expect(sectorPath(wide, layout(wide, 2), 1, 2, 0, 0, still)).toMatch(
    /^M640,400(L640\.0,2480\.0)+Z$/
  ))
test('a pointed field takes 0.09 rad from each neighbour', () => {
  const l = layout(wide, 2)
  expect(
    sectorPath(wide, l, 0, 2, 1, 0, [1, 0]).startsWith('M640,400L826.9,2471.6')
  ).toBe(true)
  expect(
    sectorPath(wide, l, 1, 2, 1, 0, [1, 0]).startsWith('M640,400L826.9,-1671.6')
  ).toBe(true)
})
test('a pointed mark steps forward and grows', () => {
  const l = layout(wide, 2),
    at = (p: number) => markBox(l, l.slots[0], p)
  expect(at(0).x).toBeCloseTo(75.84, 2)
  expect(at(0).y).toBeCloseTo(256.18, 2)
  expect(at(0).scale).toBeCloseTo(0.7569, 4)
  expect(at(1).x).toBeCloseTo(49.6, 2)
  expect(at(1).scale).toBeCloseTo(0.7948, 4)
  expect(at(3)).toEqual(at(1.2))
})
test('a mark orbits along its sector midpoint and emerges from behind the disc during fan', () => {
  const l = layout(wide, 2)
  const slot = l.slots[0]
  const start = markBox(l, slot, 0, 0)
  const mid = markBox(l, slot, 0, 0.5)
  const settled = markBox(l, slot, 0, 1)
  const center = (b: { x: number; y: number; scale: number }) => ({
    x: b.x + 260 * b.scale,
    y: b.y + 190 * b.scale,
  })
  const angleOf = (b: { x: number; y: number; scale: number }) => {
    const c = center(b)
    return Math.atan2(c.y - l.cy, c.x - l.cx)
  }
  const radiusOf = (b: { x: number; y: number; scale: number }) => {
    const c = center(b)
    return Math.hypot(c.x - l.cx, c.y - l.cy)
  }
  // At fan = 0, tucked behind the black disc along a0.
  expect(radiusOf(start)).toBeLessThan(l.r)
  expect(angleOf(start)).toBeCloseTo(l.a0, 4)
  // At fan = 0.5, halfway along the sector's orbit and emerging outward.
  expect(angleOf(mid)).toBeCloseTo(l.a0 + 0.5 * (slot.mid - l.a0), 4)
  expect(radiusOf(mid)).toBeGreaterThan(radiusOf(start))
  expect(radiusOf(mid)).toBeLessThan(radiusOf(settled))
  expect(mid.scale).toBeGreaterThan(start.scale)
  expect(mid.scale).toBeLessThan(settled.scale)
  // Subtle growth stays visible across the revealed window (fan 0.5 -> 1).
  expect(mid.scale / settled.scale).toBeGreaterThan(0.75)
  expect(mid.scale / settled.scale).toBeLessThan(0.88)
  // At fan = 1, matches default resting markBox and clamps overshoot.
  expect(settled).toEqual(markBox(l, slot, 0))
  expect(markBox(l, slot, 0, 1.4)).toEqual(settled)
  expect(markBox(l, slot, 0, -0.2)).toEqual(start)
})
test('four closed moons sit centred on the bottom of the rim', () => {
  const m = rimLayout(49.2, [47, 62, 74, 70], [0, 0, 0, 0])
  expect(m.map((x) => +x.c0.toFixed(3))).toEqual([
    -92.988, -30.996, 30.996, 92.988,
  ])
  expect(m[0].c1 - m[0].c0).toBeCloseTo(0.492, 3)
})
test('an open moon takes room and its neighbours slide aside', () => {
  const m = rimLayout(49.2, [47, 62, 74, 70], [0, 1, 0, 0])
  expect(m[1].c0).toBeCloseTo(-74.788, 3)
  expect(m[1].c1).toBeCloseTo(12.796, 3)
  expect(m[1].labelAt).toBeCloseTo(-53.14, 2)
  expect(m[0].c0).toBeCloseTo(-136.78, 2)
  expect(m[3].c0).toBeCloseTo(136.78, 2)
  expect(rimArc(282.08, m[1].c0, m[1].c1)).toBe(
    'M-73.91,272.22A282.08,282.08 0 0 0 12.79,281.79'
  )
  expect(rimPoint(282.08, 0)).toEqual([0, 282.08])
})
test('Review 4: a long bio is capped, scrolls, and the rim stays on screen', () => {
  const room = bioRoom(layout(wide, 2), wide, {
    rest: 143,
    full: 565,
    faceW: 537.92,
    labels: [],
  })
  expect(room.scrolls).toBe(true)
  expect(room.height).toBeCloseTo(419.016, 2)
  expect(room.rimOpen).toBeCloseTo(347.4, 2)
  expect(room.grow).toBeCloseTo(1.2774, 4)
  expect(400 + room.rimOpen + 49.2 / 2).toBeLessThanOrEqual(800 - 28) // lowest moon clears the bottom edge
  const small = bioRoom(layout(phone, 2), phone, {
    rest: 100,
    full: 597,
    faceW: 343,
    labels: [],
  })
  expect(small.scrolls).toBe(true)
  expect(small.height).toBeCloseTo(483.04, 2)
  expect(small.rimOpen).toBeCloseTo(356, 2)
})
test('a short bio is shown whole with a small breath', () =>
  expect(
    bioRoom(layout(wide, 2), wide, {
      rest: 143,
      full: 60,
      faceW: 537.92,
      labels: [],
    })
  ).toEqual({
    height: 60,
    scrolls: false,
    rimOpen: expect.closeTo(282.08, 2),
    grow: 1.1,
  }))

test('a seam runs from the centre along each edge between fields', () =>
  expect(seamPath(wide, layout(wide, 2), 2, 1, still)).toBe(
    'M640,400L640.0,2480.0M640,400L640.0,-1680.0'
  ))
test('seams follow a pointed field', () =>
  expect(seamPath(wide, layout(wide, 2), 2, 1, [1, 0])).toBe(
    'M640,400L826.9,2471.6M640,400L826.9,-1671.6'
  ))
test('a lone field has no seam', () =>
  expect(seamPath(wide, layout(wide, 1), 1, 1, [0])).toBe(''))

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
const pullAt = (count: number, open: number[]) => {
  const l = layout(wide, count)
  const top = open.indexOf(Math.max(...open))
  return {
    l,
    pull: {
      open,
      discX: l.cx + open[top] * l.slots[top].exitX,
      discY: l.cy + open[top] * l.slots[top].exitY,
      radius: l.r,
    },
  }
}
test('at rest each seam starts at the disc rim', () => {
  const { l, pull } = pullAt(2, [0, 0])
  expect(seamPath(wide, l, 2, 1, still, pull)).toBe(
    'M640.0,728.0L640.0,2480.0M640.0,72.0L640.0,-1680.0'
  )
})
test('the seams ride the edges of an opening field and stay on the disc rim', () => {
  const { l, pull } = pullAt(2, [0.5, 0])
  const seams = numbers(seamPath(wide, l, 2, 1, still, pull))
  const sector = numbers(sectorPath(wide, l, 0, 2, 1, 0.5, still))
  expect([seams.slice(2, 4), seams.slice(6, 8)]).toEqual([
    sector.slice(2, 4),
    sector.slice(-2),
  ])
  for (const [x, y] of [seams.slice(0, 2), seams.slice(4, 6)])
    expect(Math.hypot(x - pull.discX, y - pull.discY)).toBeCloseTo(l.r, 0)
})
test('seams the opening edge passes are carried along with it', () => {
  const { l, pull } = pullAt(4, [0.8, 0, 0, 0])
  const seams = numbers(seamPath(wide, l, 4, 1, [0, 0, 0, 0], pull))
  const ends = new Set(
    [0, 1, 2, 3].map((j) => seams.slice(4 * j + 2, 4 * j + 4).join())
  )
  expect(ends.size).toBe(2)
})
test.each([2, 3])('a fully open field leaves no seam on screen with %i projects', (count) => {
  const rest = Array<number>(count).fill(0)
  const { l, pull } = pullAt(count, [1, ...rest.slice(1)])
  const seams = numbers(seamPath(wide, l, count, 1, rest, pull))
  expect(seams.length).toBeGreaterThan(0)
  for (let i = 0; i < seams.length; i += 2)
    expect(seams[i]).toBeGreaterThan(wide.width)
})

function phaseOrbit(view: typeof phone, index = 0, open = 1) {
  const l = layout(view, 2)
  const slot = l.slots[index]
  const disc = { x: l.cx + slot.exitX, y: l.cy + slot.exitY }
  return { ...orbit(l, slot, disc.x, disc.y, 3, open), disc, l }
}

test('three phase moons sit on the exposed side of the wide disc', () => {
  const { moons, label } = phaseOrbit({ width: 1024, height: 768 })
  expect(moons.map(({ x, y }) => [Math.round(x), Math.round(y)])).toEqual([
    [877, 326],
    [872, 384],
    [877, 442],
  ])
  expect(label.anchor).toBe('middle')
  expect(label.y).toBeLessThan(moons[0].y)
})

test.each([0, 1])(
  'phone field %i orders phases left to right around the disc',
  (i) => {
    const {
      moons: [first, middle, last],
      label,
      l,
    } = phaseOrbit(phone, i)
    expect(first.x).toBeLessThan(middle.x)
    expect(middle.x).toBeLessThan(last.x)
    expect(middle.x - first.x).toBeCloseTo(last.x - middle.x)
    expect(first.y).toBeCloseTo(last.y)
    expect(label).toMatchObject({ anchor: 'end', y: first.y })
    expect(first.x - label.x).toBeCloseTo(l.moon / 2 + 12)
  }
)

test('each moon swings 0.9 radians into its open position', () => {
  const { moons: closed, disc } = phaseOrbit(phone, 0, 0)
  const { moons: open } = phaseOrbit(phone)
  const angle = ({ x, y }: typeof disc) => Math.atan2(y - disc.y, x - disc.x)
  closed.forEach((start, i) =>
    expect(angle(start) - angle(open[i])).toBeCloseTo(0.9)
  )
})

test('the wipe crosses the nearest edge and reaches the farthest corner', () => {
  expect(
    wipeCircle({ x: 700, y: 100 }, { left: 0, top: 0, width: 400, height: 250 })
  ).toEqual({
    ox: 700,
    oy: 100,
    r0: 300,
    r1: Math.hypot(700, 150),
  })
  expect(
    wipeCircle(
      { x: 320, y: 210 },
      { left: 300, top: 200, width: 45, height: 30 }
    )
  ).toEqual({
    ox: 20,
    oy: 10,
    r0: 0,
    r1: Math.hypot(25, 20),
  })
})

test('a wide Read window keeps its resting height', () => {
  const l = layout(wide, 2)
  expect(readRoom(l, wide, l.slots[0], 90)).toBe(0)
})

test.each([phone, { width: 320, height: 568 }])(
  'Read stays between the moons and the screen edge at $width × $height',
  (view) => {
    const l = layout(view, 2)
    for (const slot of l.slots) {
      const below = 90
      const extra = readRoom(l, view, slot, below)
      expect(extra).toBeGreaterThan(0)
      const halfStage = ((l.stageW * 5) / 8 + below + extra) / 2
      const discY = l.cy + slot.exitY
      const toMoonEdge = Math.abs(discY - slot.stageY) - (l.r + l.moon + 12)
      expect(halfStage).toBeLessThanOrEqual(toMoonEdge - 18 + 1e-10)
      expect(slot.stageY - halfStage).toBeGreaterThanOrEqual(12 - 1e-10)
      expect(slot.stageY + halfStage).toBeLessThanOrEqual(
        view.height - 12 + 1e-10
      )
    }
  }
)

test.each([
  [1280, 800, 1000],
  [1024, 768, 790],
  [375, 812, 350],
  [320, 568, 300],
])(
  'theater fits a widescreen video and its controls at %i × %i',
  (width, height, minimum) => {
    const view = { width, height }
    const l = layout(view, 2)
    const box = theaterLayout(l, view, l.slots[0], 90, 16 / 9)
    expect(box.width).toBeGreaterThan(minimum)
    expect(box.width / box.height).toBeCloseTo(16 / 9)
    expect(box.x - box.width / 2).toBeGreaterThanOrEqual(8)
    expect(box.x + box.width / 2).toBeLessThanOrEqual(width - 8)
    expect(box.y - (box.height + 90) / 2).toBeGreaterThanOrEqual(8)
    expect(box.y + (box.height + 90) / 2).toBeLessThanOrEqual(height - 8)
  }
)

const openViews = [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]

test('a phone slides the first field open downward and the second upward', () => {
  const drags = openDrags(layout({ width: 390, height: 844 }, 2))
  expect(drags).toHaveLength(2)
  expect(drags[0]).toMatchObject({ field: 0, axis: 'y', direction: 1 })
  expect(drags[1]).toMatchObject({ field: 1, axis: 'y', direction: -1 })
  expect(drags[0].travel).toBeCloseTo(579.17, 1)
  expect(drags[1].travel).toBeCloseTo(579.17, 1)
})

test('a wide screen slides the first field open rightward and the second leftward', () => {
  const drags = openDrags(layout({ width: 1280, height: 800 }, 2))
  expect(drags[0]).toMatchObject({ field: 0, axis: 'x', direction: 1 })
  expect(drags[1]).toMatchObject({ field: 1, axis: 'x', direction: -1 })
  expect(drags[0].travel).toBeCloseTo(843.36, 1)
  expect(drags[1].travel).toBeCloseTo(843.36, 1)
})

test("a drag always follows the disc's own travel", () => {
  for (const view of openViews)
    for (let count = 2; count <= 6; count++) {
      const l = layout(view, count)
      const seen = new Set<string>()
      for (const d of openDrags(l)) {
        const slot = l.slots[d.field]
        const exit = d.axis === 'x' ? slot.exitX : slot.exitY
        expect(d.direction).toBe(Math.sign(exit))
        expect(d.travel).toBeCloseTo(Math.abs(exit), 6)
        const key = `${d.axis}${d.direction}`
        expect(seen.has(key)).toBe(false)
        seen.add(key)
      }
    }
})

test('three fields each get their own direction', () => {
  for (const view of openViews)
    expect(openDrags(layout(view, 3))).toHaveLength(3)
})

test('fields that share a direction stay tap-only', () => {
  for (const view of openViews) expect(openDrags(layout(view, 4))).toEqual([])
  const fields = openDrags(layout({ width: 390, height: 844 }, 5)).map(
    (d) => d.field
  )
  expect(fields).not.toContain(0)
  expect(fields).not.toContain(1)
})

test.each([320, 390])('a third project leaves room for a landscape demo on a %ipx phone', (width) => {
  const view = { width, height: width === 320 ? 568 : 844 }
  const scene = layout(view, 3)
  const box = phaseWindow(scene, view, scene.slots[2], 130)
  expect(box.width).toBeGreaterThanOrEqual(width - 16)
  expect(box.height).toBeGreaterThanOrEqual(box.width * 9 / 16 + 52)
})
