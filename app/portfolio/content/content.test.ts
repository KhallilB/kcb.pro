import { existsSync } from 'node:fs'
import { fullCatalog, listedCatalog, profile } from './index'
import { validateCatalog } from '../domain/validate'

// `%` sits outside `\b`: a word boundary never follows it before a space.
const MEASUREMENT =
  /\d[\s-]?(?:(?:ms|[kmgt]i?b|s|secs?|seconds?|mins?|minutes?|x)\b|%)/i
const TEST_COUNT = /\d+ (component )?(tests|stories)\b/i
// Studies stand on their own; the project they help is never named in them.
const PROJECT_NAMES = /bezl|waveboard|kbui|live ?league|mugen|deck workshop/i
// Wording that claimed more than the experiments showed.
const OVERCLAIMS = [
  'instantly',
  'accurate text snapshot',
  'builds quickly',
  'Releases are versioned',
]

describe('published content', () => {
  it('passes every catalog rule, hidden entries included', () => {
    expect(validateCatalog(fullCatalog)).toEqual([])
  })

  // Outcomes only: test numbers stay in each project's own record.
  it.each(['waveboard', 'kbui'])('keeps measurements out of the %s copy', (slug) => {
    const p = listedCatalog.projects.find((project) => project.slug === slug)!
    const text = [
      p.title,
      p.summary,
      p.about,
      p.goal,
      p.domain,
      p.signature,
      ...p.stack,
      ...p.brief.flatMap((s) => [s.heading, ...s.body]),
    ].join('\n')
    expect(text).not.toMatch(MEASUREMENT)
    expect(text).not.toMatch(TEST_COUNT)
    for (const phrase of [
      'Zig',
      'pass mark',
      'no version numbers',
      ...OVERCLAIMS,
    ]) {
      expect(text).not.toContain(phrase)
    }
  })

  // The thing you can use comes first, then the source behind it.
  it('links Waveboard to its public quickstart, architecture and source', () => {
    const repo = 'https://github.com/KhallilB/waveboard-community'
    const waveboard = listedCatalog.projects.find((p) => p.slug === 'waveboard')
    expect(waveboard?.links).toEqual([
      { label: 'Quickstart', href: repo + '#30-second-quick-start' },
      { label: 'Architecture', href: repo + '/blob/main/docs/architecture.md' },
      { label: 'Source', href: repo },
    ])
  })

  it('links kbui to the components you can try, the package and the source', () => {
    const kbui = listedCatalog.projects.find((p) => p.slug === 'kbui')!
    expect(kbui.links).toEqual([
      { label: 'Playground', href: 'https://kbui.kcb.pro/playground/#playground' },
      { label: 'Package', href: 'https://www.npmjs.com/package/@kb.ui/react' },
      { label: 'Source', href: 'https://github.com/KhallilB/kbui' },
    ])
  })

  it('ships every media asset it names', () => {
    for (const p of listedCatalog.projects) {
      for (const media of p.media ?? []) {
        const sources =
          media.kind === 'video'
            ? [media.src, media.poster, media.mp4, media.captions]
            : [media.src]
        for (const src of sources) {
          if (src === undefined) continue
          expect(existsSync(`public${src}`), `${p.slug}: ${src}`).toBe(true)
        }
      }
    }
  })

  it('names no project a reader cannot find, and does not keep saying it is dated', () => {
    const text = JSON.stringify(listedCatalog)
    // loupe uses kbui but has no page on the site.
    expect(text).not.toMatch(/loupe|bezl/i)
    expect(text).not.toMatch(/is dated|polish alone|the site you are reading/i)
  })

  it('keeps the earlier endeavors in the catalog but off the site', () => {
    const hidden = ['deck-workshop', 'mugen-arena', 'wander']
    const all = fullCatalog.projects.map((p) => p.slug)
    const shown = listedCatalog.projects.map((p) => p.slug)
    expect(all).toEqual(expect.arrayContaining(hidden))
    expect(shown.filter((slug) => hidden.includes(slug))).toEqual([])
  })

  it('carries nine studies, in the order they start', () => {
    expect(listedCatalog.studies.map((s) => s.slug)).toEqual([
      'terminal-speed',
      'review-signal',
      'safe-fixes',
      'read-only',
      'trusted-checker',
      'decision-or-luck',
      'native-touch-baseline',
      'showcast-capture',
      'merge-queue',
    ])
  })

  it('names no project in a study, so each reads as its own problem', () => {
    for (const s of listedCatalog.studies) {
      const text = [s.title, s.question, s.about, s.builtSlice, s.kitPiece]
        .concat(s.brief.flatMap((b) => [b.heading, ...b.body]))
        .join('\n')
      expect(text, s.slug).not.toMatch(PROJECT_NAMES)
    }
  })

  it('aims every attached study at a listed project', () => {
    const shown = listedCatalog.projects.map((p) => p.slug)
    for (const s of listedCatalog.studies) {
      for (const fed of s.feeds) expect(shown, s.slug).toContain(fed)
    }
    expect(
      listedCatalog.studies.filter((s) => s.feeds.length === 0).map((s) => s.slug)
    ).toEqual([
      'terminal-speed',
      'review-signal',
      'read-only',
      'decision-or-luck',
      'native-touch-baseline',
      'showcast-capture',
      'merge-queue',
    ])
  })
})

test('every listed field draws its own mark', () => {
  const marks = [...listedCatalog.projects, ...listedCatalog.studies].flatMap(
    (entry) => (entry.field ? [entry.field.mark] : [])
  )
  expect(marks.length).toBeGreaterThan(1)
  expect(new Set(marks).size).toBe(marks.length)
})

test('launch content: waveboard and kbui carry fields', () => {
  const f = (slug: string) =>
    fullCatalog.projects.find((p) => p.slug === slug)?.field
  expect(f('waveboard')).toEqual({
    colour: 'ultra',
    mark: 'wave',
  })
  expect(f('kbui')).toEqual({
    colour: 'verm', mark: 'switch',
    playground: 'https://kbui.kcb.pro/playground/?embed=compact',
  })
  expect(profile.bio).toHaveLength(5)
  expect(profile.bio[0]).toMatch(/^I grew up in Jamaica/)
  expect(profile.bio.join(' ')).not.toMatch(/a book/)
})
