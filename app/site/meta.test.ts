import { escapeAttr, pageMeta, socialTags } from './meta'

describe('pageMeta', () => {
  it('titles the home page with the name alone', () => {
    expect(pageMeta('/')).toMatchObject({
      title: 'Khallil Bailey',
      status: 200,
    })
  })

  it('describes the site by who I am, not by how it is dated', () => {
    expect(pageMeta('/').description).toBe(
      'Frontend engineer in Los Angeles with more than five years of building product interfaces.'
    )
  })

  it('titles a project page with its name and summary', () => {
    expect(pageMeta('/work/kbui')).toEqual({
      title: 'kbui · Khallil Bailey',
      description: 'A React library for forms, tables, and dialogs.',
      status: 200,
    })
  })

  it('titles the Studies side once a study is shipped', () => {
    expect(pageMeta('/studies')).toMatchObject({
      title: 'Studies · Khallil Bailey',
      status: 200,
    })
  })

  it.each(['/studies/safe-fixes', '/work/gallery', '/work'])(
    'reports %s as retired',
    (path) => {
      expect(pageMeta(path).status).toBe(404)
    }
  )
  it('reports a missing page as 404', () => {
    expect(pageMeta('/work/ghost')).toMatchObject({
      title: 'Not found · Khallil Bailey',
      status: 404,
    })
    expect(pageMeta('/nowhere').status).toBe(404)
  })

  it('ignores a trailing slash', () => {
    expect(pageMeta('/work/kbui/').title).toBe('kbui · Khallil Bailey')
  })
})

describe('socialTags', () => {
  const tag = (html: string, key: string) =>
    html.match(new RegExp(`<meta property="${key}" content="([^"]*)" />`))?.[1]

  it('previews a project page as Eclipse, under its own title', () => {
    const html = socialTags('/work/kbui')
    expect(tag(html, 'og:title')).toBe('kbui · Khallil Bailey')
    expect(tag(html, 'og:description')).toBe(
      'A React library for forms, tables, and dialogs.'
    )
    expect(tag(html, 'og:url')).toBe('https://kcb.pro/work/kbui')
    expect(tag(html, 'og:image')).toBe('https://kcb.pro/og.png')
    expect(tag(html, 'og:image:width')).toBe('1200')
    expect(tag(html, 'og:image:height')).toBe('630')
    expect(tag(html, 'og:image:alt')).toBeTruthy()
  })

  it('carries Open Graph only, since no site is posted to', () => {
    expect(socialTags('/work/kbui')).not.toContain('twitter:')
  })

  it('points home at the bare domain and drops a trailing slash', () => {
    expect(tag(socialTags('/'), 'og:url')).toBe('https://kcb.pro/')
    expect(tag(socialTags('/work/kbui/'), 'og:url')).toBe(
      'https://kcb.pro/work/kbui'
    )
  })

  it('gives a missing page nothing to share', () => {
    expect(socialTags('/work/ghost')).toBe('')
  })
})

describe('escapeAttr', () => {
  it('keeps text from ending an attribute or opening a tag', () => {
    expect(escapeAttr('Tom & "Jerry" <b>')).toBe(
      'Tom &amp; &quot;Jerry&quot; &lt;b>'
    )
  })
})

test('a phase shares its project title and description', () => {
  expect(pageMeta('/work/waveboard/read')).toEqual(pageMeta('/work/waveboard'))
})
