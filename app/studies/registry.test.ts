import { describe, expect, it } from 'vitest'
import { pageMeta } from '@app/site/meta'
import { listStudyArticlePaths, resolveStudyArticle } from './registry'

describe('study article registry', () => {
  it('resolves published study articles with or without a trailing slash', () => {
    const a = resolveStudyArticle('/studies/native-touch-baseline')
    const b = resolveStudyArticle('/studies/native-touch-baseline/')
    expect(a).not.toBeNull()
    expect(a?.slug).toBe('native-touch-baseline')
    expect(a?.title).toBe("Five phone gestures pure CSS still can't match")
    expect(b?.slug).toBe(a?.slug)
  })

  it('resolves the Showcast capture study', () => {
    const a = resolveStudyArticle('/studies/showcast-capture')
    expect(a?.title).toBe(
      'Smooth demo video from a headless browser, and the half-second it quietly lost'
    )
    expect(listStudyArticlePaths()).toContain('/studies/showcast-capture')
    expect(pageMeta('/studies/showcast-capture')).toMatchObject({
      status: 200,
      title: expect.stringContaining('Headless demo capture'),
    })
  })

  it('returns null for unknown slugs and non-study paths', () => {
    expect(resolveStudyArticle('/studies/unknown-slug')).toBeNull()
    expect(resolveStudyArticle('/work/waveboard')).toBeNull()
    expect(resolveStudyArticle('/')).toBeNull()
  })

  it('lists published study article paths for prerendering', () => {
    expect(listStudyArticlePaths()).toContain('/studies/native-touch-baseline')
  })

  it('resolves 200 page metadata for published study articles and 404 for unknown slugs', () => {
    const found = pageMeta('/studies/native-touch-baseline')
    expect(found.status).toBe(200)
    expect(found.title).toContain('Native touch baseline')
    expect(pageMeta('/studies/unknown-slug').status).toBe(404)
  })
})
