import { layout } from './geometry'
import { frame } from './frame'
import { TUNING, tune } from './spring'

const l = layout({ width: 1280, height: 800 }, 2),
  room = { height: 419.016, scrolls: true, rimOpen: 347.4, grow: 1.2774 }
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
test('home at rest', () => {
  const f = frame(l, rest, room)
  expect(f).toMatchObject({
    discX: 640,
    discY: 400,
    discTurn: 0,
    plateScale: 1,
    faceOpacity: 1,
    markOpacity: 1,
    bioHeight: 0,
    bioOpacity: 0,
    backOpacity: 0,
    top: null,
  })
  expect(f.rim).toBeCloseTo(282.08, 2)
})
test('first field open', () => {
  const f = frame(l, { ...rest, open: [1, 0] }, room)
  expect(f.discX).toBeCloseTo(1483.36, 2)
  expect(f.discTurn).toBeCloseTo(2.5712, 3)
  expect(f.backX).toBeCloseTo(1220.96, 2)
  expect(f.backTurn).toBeCloseTo(0, 5)
  expect(f).toMatchObject({
    faceOpacity: 0,
    markOpacity: 0,
    seamOpacity: 1,
    backOpacity: 1,
    top: 0,
  })
})
test('the disc never passes its rest positions', () => {
  const at = (value: number) => {
    const f = frame(l, { ...rest, open: [value, 0] }, room)
    return [f.discX, f.discY, f.discTurn]
  }
  expect(at(1.4)).toEqual(at(1))
  expect(at(-0.3)).toEqual(at(0))
})
test('half-way through the fan the words are still hidden', () => {
  const f = frame(l, { ...rest, fan: 0.5 }, room)
  expect(f.faceOpacity).toBe(0)
  expect(f.markOpacity).toBeCloseTo(0.2, 5)
  expect(f.seamOpacity).toBeCloseTo(0.2, 5)
})
test('side-switch fan keeps the disc face visible while sectors close and open', () => {
  const f = frame(l, { ...rest, fan: 0.2, faceFan: 1 }, room)
  expect(f.faceOpacity).toBe(1)
  expect(f.markOpacity).toBe(0)
  expect(f.seamOpacity).toBe(0)
})
test('bio open: the disc grows to the room, the rim moves out, the words stay', () => {
  const f = frame(l, { ...rest, about: 1 }, room)
  expect(f.plateScale).toBeCloseTo(1.2774, 4)
  expect(f.rim).toBeCloseTo(347.4, 2)
  expect(f.bioHeight).toBeCloseTo(419.016, 3)
  expect(f).toMatchObject({ bioOpacity: 1, faceOpacity: 1 })
})
test('bio half open', () => {
  const f = frame(l, { ...rest, about: 0.5 }, room)
  expect(f.rim).toBeCloseTo(314.74, 2)
  expect(f.bioOpacity).toBeCloseTo(0.2308, 4)
})
test('an icon plays when its field is pointed at or winks, never past its end pose', () =>
  expect(
    frame(l, { ...rest, peek: [1.4, 0], wink: [0, 0.6] }, room).pose
  ).toEqual([1, 0.6]))
test('springs that overshoot are clamped', () => {
  const f = frame(
    l,
    { ...rest, open: [1.08, 0], peek: [0, 2], link: [1.3, -0.1, 0, 0] },
    room
  )
  expect(f.open[0]).toBe(1)
  expect(f.peek[1]).toBe(1.6)
  expect(f.link.slice(0, 2)).toEqual([1.08, 0])
})

test.each([
  [0, 0],
  [0.375, 0],
  [0.5, 0.2],
  [1, 1],
])('the most open field at %s gives orbit opacity %s', (value, opacity) => {
  const f = frame(l, { ...rest, open: [0, value] }, room)
  expect(f.orbitOpacity).toBeCloseTo(opacity)
})

test('phase springs retain intermediate values and clamp overshoot', () => {
  const f = frame(
    l,
    {
      ...rest,
      wipe: [1.05, -0.3],
      grow: [0.4, 1.1],
      moon: [-0.3, 1.1, 0.4, 0],
      label: 1.1,
      play: 0.7,
    },
    room
  )
  expect(f).toMatchObject({
    wipe: [1, 0],
    grow: [0.4, 1],
    moon: [0, 1, 0.4, 0],
    label: 1,
    play: 0.7,
  })
})

test('phase motions use the specified spring profiles', () => {
  expect(TUNING).toMatchObject({
    navigate: tune(0.45, 1),
    moon: [90, 17],
    label: [120, 20],
    play: [90, 17],
  })
})
