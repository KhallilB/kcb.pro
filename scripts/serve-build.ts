// Serves build/ the way Cloudflare Pages does: file, then <path>.html, then a 308 to <path>/
// for a folder index, else 404.html with 404.
import { join, normalize } from 'node:path'
import { gameEventPath } from '../app/eclipse/game-events'
import { localGameEvent } from './local-game-events'
import { fileResponse } from './serve-file'

const root = join(process.cwd(), 'build')
const port = Number(process.env.PORT ?? 4173)

// The portfolio uses only exact, root-relative redirect rules.
const redirects = new Map<string, { location: string; status: number }>()
for (const line of (await Bun.file(join(root, '_redirects')).text()).split(
  '\n'
)) {
  const [from, location, status] = line.trim().split(/\s+/)
  if (from && location)
    redirects.set(from, { location, status: Number(status) })
}

async function file(path: string) {
  const f = Bun.file(path)
  return (await f.exists()) ? f : null
}

Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(request) {
    const { pathname } = new URL(request.url)
    if (pathname === gameEventPath) return localGameEvent(request)
    const redirect = redirects.get(pathname)
    if (redirect)
      return new Response(null, {
        status: redirect.status,
        headers: { location: redirect.location },
      })
    const safe = normalize(decodeURIComponent(pathname)).replace(
      /^(\.\.[/\\])+/,
      ''
    )
    const isDir = safe.endsWith('/')
    const found = isDir
      ? await file(join(root, safe, 'index.html'))
      : ((await file(join(root, safe))) ??
        (await file(join(root, `${safe}.html`))))
    if (found && !safe.endsWith('/404.html'))
      return fileResponse(found, request.headers.get('range'))
    if (!isDir && (await file(join(root, safe, 'index.html')))) {
      return new Response(null, {
        status: 308,
        headers: { location: `${pathname}/` },
      })
    }
    return new Response(Bun.file(join(root, '404.html')), {
      status: 404,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    })
  },
})

console.log(`Serving build/ on http://127.0.0.1:${port}`)
