import { listedCatalog } from '../portfolio/content'
import { image } from '../portfolio/domain/fixtures'
import { phasesFor, storyFor } from './phases'

const waveboard = listedCatalog.projects.find((entry) => entry.slug === 'waveboard')!
const kbui = listedCatalog.projects.find((entry) => entry.slug === 'kbui')!

test('projects get phases in reading order from their content', () => {
  expect(phasesFor(waveboard)).toEqual(['watch', 'look', 'read'])
  expect(phasesFor(kbui)).toEqual(['try', 'look', 'read'])
  expect(
    phasesFor({
      field: { colour: 'ultra', mark: 'ring' },
      media: [image()],
    })
  ).toEqual(['look'])
  expect(phasesFor({})).toEqual(['try'])
})

test('the story ends with the project role and stack', () => {
  expect(storyFor(waveboard)).toEqual({
    lead: waveboard.about,
    sections: waveboard.brief,
    credit: 'Design and engineering · TypeScript, Node.js, React, Git, MCP',
  })
})

test('an embedded playground adds Try alongside the image gallery', () => {
  expect(phasesFor({
    field: { colour: 'verm', mark: 'ring', playground: 'https://example.org/' },
    media: [image()],
  })).toEqual(['try', 'look'])
})
