import { finishedStudies, published } from './catalog'
import { listPublicPaths } from '../../eclipse/routes'
import { listedCatalog } from '../content'
import { catalog, project, study, withProjectFields } from './fixtures'

describe('catalog', () => {
  it('prerenders only the canonical launch places and phases', () => {
    expect(listPublicPaths(listedCatalog)).toEqual([
      '/',
      '/work/waveboard',
      '/work/waveboard/look',
      '/work/waveboard/read',
      '/work/kbui',
      '/work/kbui/look',
      '/work/kbui/read',
      '/work/showcast',
      '/work/showcast/read',
      '/studies',
      '/studies/native-touch-baseline',
      '/studies/showcast-capture',
      '/about',
    ])
  })
  it('prerenders a populated Studies side', () => {
    expect(
      listPublicPaths(withProjectFields(['ultra', 'verm'], ['ultra', 'verm']))
    ).toEqual([
      '/',
      '/work/p0',
      '/work/p1',
      '/studies',
      '/studies/s0',
      '/studies/s1',
      '/about',
    ])
  })

  it('publishes listed projects only, and every study', () => {
    const shown = published(
      catalog(
        [project(), project({ slug: 'hidden', listed: false })],
        [
          study({ slug: 'draft' }),
          study({
            slug: 'shipped',
            status: 'shipped',
            shippedOn: '2026-11-09',
          }),
        ]
      )
    )
    expect(shown.projects.map((p) => p.slug)).toEqual(['alpha'])
    expect(shown.studies.map((s) => s.slug)).toEqual(['draft', 'shipped'])
  })

  it('lists finished studies only, most recently shipped first', () => {
    const studies = [
      study({ slug: 'planned' }),
      study({ slug: 'older', status: 'shipped', shippedOn: '2026-11-08' }),
      study({ slug: 'started', status: 'in-progress' }),
      study({ slug: 'newer', status: 'shipped', shippedOn: '2026-12-13' }),
    ]
    expect(finishedStudies(studies).map((s) => s.slug)).toEqual([
      'newer',
      'older',
    ])
  })
})
