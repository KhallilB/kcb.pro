import { content, profile } from '../portfolio/content'
import { withProjectFields } from '../portfolio/domain/fixtures'
import { contactLinks, fieldBasePath, fieldsFor, sides } from './fields'
import { fieldViewPath, listPublicPaths, resolveSiteRoute, sideHomePath } from './routes'

test('launch: Waveboard then kbui, Work side only', () => {
  expect(
    fieldsFor(content, 'work').map((f) => [f.id, f.colour, f.href])
  ).toEqual([
    ['waveboard', 'ultra', '/work/waveboard'],
    ['kbui', 'verm', '/work/kbui'],
  ])
  expect(sides(content)).toEqual(['work'])
  expect(fieldsFor(content, 'studies')).toEqual([])
})
test('fields follow the colour order, not content order', () =>
  expect(
    fieldsFor(withProjectFields(['ultra', 'verm', 'gold']), 'work').map(
      (f) => f.colour
    )
  ).toEqual(['gold', 'verm', 'ultra']))
test.each([
  ['/', { kind: 'home', side: 'work' }],
  ['/work/kbui', { kind: 'field', side: 'work', field: { id: 'kbui' }, view: 'try' }],
  ['/work/kbui/', { kind: 'field', side: 'work', field: { id: 'kbui' }, view: 'try' }],
  ['/about', { kind: 'bio', side: 'work' }],
] as const)('%s is a place', (path, place) =>
  expect(resolveSiteRoute(path, content)).toMatchObject(place)
)
test.each([
  '/work',
  '/work/gallery',
  '/work/nope',
  '/studies',
  '/studies/terminal-speed',
  '/anything',
])('%s is not a place', (path) => expect(resolveSiteRoute(path, content)).toBeNull())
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
    video: null,
    shots: [],
  })
})

test('a project field carries its summary and links', () => {
  const entry = content.projects.find((project) => project.slug === 'kbui')!
  expect(fieldsFor(content, 'work')[1]).toEqual({
    id: entry.slug,
    side: 'work',
    name: entry.title,
    line: entry.summary,
    href: '/work/kbui',
    ...entry.field,
    links: entry.links,
    phases: ['try', 'look', 'read'],
    video: null,
    shots: entry.media,
    story: {
      lead: entry.about,
      sections: entry.brief,
      credit: [entry.role, entry.stack.join(', ')].join(' · '),
    },
  })
})

test('ignores draft studies and unlisted projects even when they have fields', () => {
  const c = withProjectFields(
    ['ultra', 'verm', 'gold'],
    ['ultra', 'verm', 'gold']
  )
  c.projects[2].listed = false
  c.studies[2].status = 'planned'
  expect(fieldsFor(c, 'work').map((entry) => entry.id)).toEqual(['p0', 'p1'])
  expect(fieldsFor(c, 'studies').map((entry) => entry.id)).toEqual(['s0', 's1'])
  expect(resolveSiteRoute('/work/p2', c)).toBeNull()
  expect(resolveSiteRoute('/studies/s2', c)).toBeNull()
})

test.each([content, withProjectFields(['ultra', 'verm'], ['ultra', 'verm'])])(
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
  const [waveboard] = fieldsFor(content, 'work')
  expect(fieldViewPath(waveboard, 'watch')).toBe('/work/waveboard')
  expect(fieldViewPath(waveboard, 'read')).toBe('/work/waveboard/read')
  expect(resolveSiteRoute('/work/waveboard', content)).toMatchObject({ kind: 'field', view: 'watch' })
  expect(resolveSiteRoute('/work/waveboard/read', content)).toMatchObject({ kind: 'field', view: 'read' })
  expect(waveboard.video?.src).toBe('/media/waveboard-walkthrough.webm')
})

test.each([
  '/work/kbui/watch',
  '/work/waveboard/try',
  '/work/waveboard/nope',
  '/work/kbui/look/more',
])('%s has no phase', (path) => expect(resolveSiteRoute(path, content)).toBeNull())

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
