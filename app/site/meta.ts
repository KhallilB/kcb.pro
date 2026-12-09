import { listedCatalog, profile } from '@app/portfolio/content'
import { resolveSiteRoute } from '@app/eclipse/routes'
import { isTouchLabEnabled, TOUCH_LAB_PATH } from './lab/lab-gate'

export interface PageMeta {
  title: string
  description: string
  status: 200 | 404
}

const DEFAULT_DESCRIPTION =
  'Frontend engineer in Los Angeles with more than five years of building product interfaces.'

const titled = (name: string) => `${name} · ${profile.name}`
const withoutTrailingSlash = (path: string) =>
  path.length > 1 ? path.replace(/\/+$/, '') : path

export const escapeAttr = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

const ORIGIN = 'https://kcb.pro'
// public/og.png, captured by scripts/capture-og.ts.
const SHARE_IMAGE = { path: '/og.png', width: 1200, height: 630 }
const SHARE_ALT =
  'A black disc reading Khallil Bailey, frontend engineer, with blue, orange and gold project sectors around it.'

// Open Graph only: link previews in chat apps and email read it; no site is posted to.
export function socialTags(path: string, meta = pageMeta(path)): string {
  if (meta.status !== 200) return ''
  const tags: [string, string | number][] = [
    ['og:type', 'website'],
    ['og:site_name', profile.name],
    ['og:title', meta.title],
    ['og:description', meta.description],
    ['og:url', ORIGIN + withoutTrailingSlash(path)],
    ['og:image', ORIGIN + SHARE_IMAGE.path],
    ['og:image:width', SHARE_IMAGE.width],
    ['og:image:height', SHARE_IMAGE.height],
    ['og:image:alt', SHARE_ALT],
  ]
  return tags
    .map(
      ([key, value]) =>
        `<meta property="${key}" content="${escapeAttr(String(value))}" />`
    )
    .join('\n    ')
}

export function pageMeta(path: string, catalog = listedCatalog): PageMeta {
  if (withoutTrailingSlash(path) === TOUCH_LAB_PATH && isTouchLabEnabled()) {
    return {
      title: titled('Native interaction lab'),
      description: DEFAULT_DESCRIPTION,
      status: 200,
    }
  }
  const route = resolveSiteRoute(path, catalog)
  if (!route)
    return {
      title: titled('Not found'),
      description: DEFAULT_DESCRIPTION,
      status: 404,
    }
  const field = route.kind === 'field' ? route.field : null
  const name =
    field?.name ??
    (route.kind === 'bio' ? 'About' : route.side === 'studies' ? 'Studies' : '')
  return {
    title: name ? titled(name) : profile.name,
    description: field?.line ?? DEFAULT_DESCRIPTION,
    status: 200,
  }
}
