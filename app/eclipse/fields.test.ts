import { fullCatalog, listedCatalog, profile } from '../portfolio/content'
import {
  image,
  project,
  study,
  withProjectFields,
} from '../portfolio/domain/fixtures'
import { validateCatalog } from '../portfolio/domain/validate'
import { contactLinks, fieldBasePath, fieldsFor, sides } from './fields'
import { fieldViewPath, listPublicPaths, resolveSiteRoute, sideHomePath } from './routes'

test('lists Showcast third after Waveboard and kbui, two studies on Studies', () => {
  expect(
    fieldsFor(listedCatalog, 'work').map((f) => [f.id, f.colour, f.href])
  ).toEqual([
    ['waveboard', 'ultra', '/work/waveboard'],
    ['kbui', 'verm', '/work/kbui'],
    ['showcast', 'gold', '/work/showcast'],
  ])
  expect(sides(listedCatalog)).toEqual(['work', 'studies'])
  expect(
    fieldsFor(listedCatalog, 'studies').map((f) => [f.id, f.colour, f.href])
  ).toEqual([
    ['native-touch-baseline', 'ultra', '/studies/native-touch-baseline'],
    ['showcast-capture', 'verm', '/studies/showcast-capture'],
  ])
})
test('an author can add a third project with an image and publish two studies', () => {
  const screenshot = image({ caption: 'The layout with its grid visible.' })
  const fixture = {
    projects: [
      ...fullCatalog.projects.filter((entry) => entry.slug !== 'showcast'),
      project({
        slug: 'grid',
        field: { colour: 'gold', mark: 'ring' },
        media: [screenshot],
      }),
    ],
    studies: [
      ...fullCatalog.studies,
      ...withProjectFields([], ['gold', 'bone']).studies,
      study({ slug: 'draft-with-field', field: { colour: 'gold', mark: 'ring' } }),
      study({
        slug: 'shipped-without-field',
        status: 'shipped',
        shippedOn: '2026-11-09',
      }),
    ],
  }

  expect(validateCatalog(fixture)).toEqual([])
  expect(
    fieldsFor(fixture, 'work').map(({ id, colour }) => [id, colour])
  ).toEqual([
    ['waveboard', 'ultra'],
    ['kbui', 'verm'],
    ['grid', 'gold'],
  ])
  expect(
    fieldsFor(fixture, 'studies').map(({ id, phases }) => [id, phases])
  ).toEqual([
    ['s0', ['try']],
    ['showcast-capture', ['try']],
    ['s1', ['try']],
    ['native-touch-baseline', ['try']],
  ])
  expect(resolveSiteRoute('/work/grid', fixture)).toMatchObject({
    kind: 'field',
    view: 'look',
    field: { mark: 'ring', phases: ['look', 'read'], shots: [screenshot] },
  })
  expect(resolveSiteRoute('/work/grid/look', fixture)).toBeNull()
  expect(listPublicPaths(fixture)).toEqual([
    '/',
    '/work/waveboard',
    '/work/waveboard/look',
    '/work/waveboard/read',
    '/work/kbui',
    '/work/kbui/look',
    '/work/kbui/read',
    '/work/grid',
    '/work/grid/read',
    '/studies',
    '/studies/s0',
    '/studies/showcast-capture',
    '/studies/s1',
    '/studies/native-touch-baseline',
    '/about',
  ])
})
test.each([
  ['/', { kind: 'home', side: 'work' }],
  ['/work/kbui', { kind: 'field', side: 'work', field: { id: 'kbui' }, view: 'try' }],
  ['/work/kbui/', { kind: 'field', side: 'work', field: { id: 'kbui' }, view: 'try' }],
  ['/about', { kind: 'bio', side: 'work' }],
  ['/studies', { kind: 'home', side: 'studies' }],
] as const)('%s is a place', (path, place) =>
  expect(resolveSiteRoute(path, listedCatalog)).toMatchObject(place)
)
test.each([
  '/work',
  '/work/gallery',
  '/work/nope',
  '/studies/terminal-speed',
  '/anything',
])('%s is not a place', (path) => expect(resolveSiteRoute(path, listedCatalog)).toBeNull())
test('a field base path takes only its side and slug', () => {
  expect(fieldBasePath('work', 'kbui')).toBe('/work/kbui')
})
test('with two study fields the Studies side exists', () => {
  const c = withProjectFields(['ultra', 'verm'], ['ultra', 'verm'])
  expect(sides(c)).toEqual(['work', 'studies'])
  expect(resolveSiteRoute('/studies/s1', c)).toMatchObject({
    side: 'studies',
    kind: 'field',
    field: { id: 's1' },
    view: 'try',
  })
})
test('contact links come from the profile, in a fixed order', () =>
  expect(contactLinks(profile)).toEqual([
    { label: 'Email', href: 'mailto:hi@kcb.pro', glyph: 'email' },
    { label: 'GitHub', href: 'https://github.com/KhallilB', glyph: 'github' },
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/khallilbailey',
      glyph: 'linkedin',
    },
    { label: 'Résumé', href: '/khallil-bailey-resume.pdf', glyph: 'resume' },
  ]))

test('a study field carries its question and no links', () => {
  const c = withProjectFields(['ultra', 'verm'], ['verm', 'ultra'])
  const entry = c.studies[1]
  expect(fieldsFor(c, 'studies')[0]).toEqual({
    id: entry.slug,
    side: 'studies',
    name: entry.title,
    line: entry.question,
    href: '/studies/s1',
    ...entry.field,
    links: [],
    phases: ['try'],
    story: null,
    videos: [],
    shots: [],
  })
})

test('a project field carries its summary and links', () => {
  const entry = listedCatalog.projects.find((project) => project.slug === 'kbui')!
  expect(fieldsFor(listedCatalog, 'work')[1]).toEqual({
    id: entry.slug,
    side: 'work',
    name: entry.title,
    line: entry.summary,
    href: '/work/kbui',
    ...entry.field,
    links: entry.links,
    phases: ['try', 'look', 'read'],
    videos: [],
    shots: entry.media,
    story: {
      lead: entry.about,
      sections: entry.brief,
      credit: [entry.role, entry.stack.join(', ')].join(' · '),
    },
  })
})

test('a hidden project has no public route but its content still gets validated', () => {
  const c = withProjectFields(
    ['ultra', 'verm', 'gold'],
    ['ultra', 'verm', 'gold']
  )
  c.projects[2].listed = false
  c.projects[2].about = ''
  c.studies[2].status = 'planned'

  expect(validateCatalog(c)).toEqual(['"p2" needs an about paragraph'])
  expect(listPublicPaths(c)).not.toContain('/work/p2')
  expect(resolveSiteRoute('/work/p2', c)).toBeNull()
  expect(resolveSiteRoute('/studies/s2', c)).toBeNull()
})

test.each([listedCatalog, withProjectFields(['ultra', 'verm'], ['ultra', 'verm'])])(
  'every emitted route formats back to the same URL',
  (catalog) => {
    for (const path of listPublicPaths(catalog)) {
      const route = resolveSiteRoute(path, catalog)
      if (!route) throw new Error('Unrecognized public path ' + path)
      const url = route.kind === 'field' ? fieldViewPath(route.field, route.view)
        : route.kind === 'bio' ? '/about' : sideHomePath(route.side)
      expect(url).toBe(path)
    }
  }
)

test('the first phase uses the project address and the rest use their names', () => {
  const [waveboard] = fieldsFor(listedCatalog, 'work')
  expect(fieldViewPath(waveboard, 'watch')).toBe('/work/waveboard')
  expect(fieldViewPath(waveboard, 'read')).toBe('/work/waveboard/read')
  expect(resolveSiteRoute('/work/waveboard', listedCatalog)).toMatchObject({ kind: 'field', view: 'watch' })
  expect(resolveSiteRoute('/work/waveboard/read', listedCatalog)).toMatchObject({ kind: 'field', view: 'read' })
  expect(waveboard.videos[0]?.src).toBe('/media/waveboard-walkthrough.webm')
})

test.each([
  '/work/kbui/watch',
  '/work/waveboard/try',
  '/work/waveboard/nope',
  '/work/kbui/look/more',
])('%s has no phase', (path) => expect(resolveSiteRoute(path, listedCatalog)).toBeNull())

test('a single phase has only its existing path', () => {
  const c = withProjectFields(['ultra', 'verm'])
  c.projects[0].brief = []
  expect(fieldsFor(c, 'work')[0].phases).toEqual(['try'])
  expect(listPublicPaths(c)).toContain('/work/p0')
  expect(listPublicPaths(c).some((path) => path.startsWith('/work/p0/'))).toBe(false)
  expect(resolveSiteRoute('/work/p0/read', c)).toBeNull()
})

test('a first phase other than Try also uses only the project address', () => {
  const c = withProjectFields(['ultra', 'verm'])
  expect(resolveSiteRoute('/work/p0', c)).toMatchObject({ kind: 'field', view: 'read' })
  expect(resolveSiteRoute('/work/p0/read', c)).toBeNull()
})
