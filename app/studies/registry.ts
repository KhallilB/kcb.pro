import type { ComponentType } from 'react'
import type { IsoDay } from '@app/portfolio/domain/types'
import { NativeTouchBaseline } from './native-touch-baseline/NativeTouchBaseline'
import { ShowcastCapture } from './showcast-capture/ShowcastCapture'

export interface StudyArticle {
  slug: string
  title: string
  summary: string
  publishedOn: IsoDay
  status: 'draft' | 'published'
  Component: ComponentType
}

/** Add new interactive studies here to publish them at `/studies/<slug>` and prerender them. */
export const STUDY_ARTICLES: readonly StudyArticle[] = [
  {
    slug: 'native-touch-baseline',
    title: "Five phone gestures pure CSS still can't match",
    summary:
      'An interactive baseline comparing Default HTML, Pure CSS, and Our Engine across five everyday phone gestures on Chrome Android and iOS Safari.',
    publishedOn: '2026-12-09',
    status: 'published',
    Component: NativeTouchBaseline,
  },
  {
    slug: 'showcast-capture',
    title:
      'Smooth demo video from a headless browser, and the half-second it quietly lost',
    summary:
      "Measuring Showcast's recorder: frame cadence against Playwright's screencast, audio drift over a minute, and a keyframe bug, since fixed, that shifted video up to two-thirds of a second on a Mac without FFmpeg.",
    publishedOn: '2026-12-09',
    status: 'published',
    Component: ShowcastCapture,
  },
]

const STUDY_PREFIX = '/studies/'

export function resolveStudyArticle(pathname: string): StudyArticle | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  if (!clean.startsWith(STUDY_PREFIX)) return null
  const slug = clean.slice(STUDY_PREFIX.length)
  if (!slug || slug.includes('/')) return null
  return (
    STUDY_ARTICLES.find((a) => a.status === 'published' && a.slug === slug) ??
    null
  )
}

export function listStudyArticlePaths(): string[] {
  return STUDY_ARTICLES.filter((a) => a.status === 'published').map(
    (a) => `${STUDY_PREFIX}${a.slug}`
  )
}
