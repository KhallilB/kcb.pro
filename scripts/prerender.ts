// Validate the full catalog before writing any route.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

const BUILD = 'build'
const SSR = 'build-ssr'

const server = await import(join(process.cwd(), SSR, 'entry-server.js'))
const {
  renderPage,
  listPublicPaths,
  fullCatalog,
  listedCatalog,
  validateCatalog,
  escapeAttr,
  socialTags,
} = server

const errors: string[] = validateCatalog(fullCatalog)
if (errors.length > 0) {
  console.error(`Catalog failed validation:\n${errors.join('\n')}`)
  process.exit(1)
}

const template = await readFile(join(BUILD, 'index.html'), 'utf8')
if (!template.includes('<!--app-->')) {
  throw new Error('build/index.html lost its <!--app--> marker')
}

function page(path: string): string {
  const { html, ...meta } = renderPage(path)
  const { title, description } = meta
  const social = socialTags(path, meta)
  return template
    .replace(/<title>.*?<\/title>/s, `<title>${escapeAttr(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content=".*?"\s*\/>/s,
      `<meta name="description" content="${escapeAttr(description)}" />`
    )
    .replace('</head>', social ? `  ${social}\n  </head>` : '</head>')
    .replace('<!--app-->', html)
}

const paths: string[] = [
  ...listPublicPaths(listedCatalog),
  ...(process.env.VITE_TOUCH_LAB === '1' ? ['/__touch-lab'] : []),
]
for (const path of paths) {
  // <path>.html, not <path>/index.html: Pages 308s a folder index to a trailing-slash URL.
  const file =
    path === '/' ? join(BUILD, 'index.html') : join(BUILD, `${path}.html`)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, page(path))
}
// Cloudflare Pages serves 404.html for any unknown path.
await writeFile(join(BUILD, '404.html'), page('/404'))
await rm(SSR, { recursive: true, force: true })

console.log(`Prerendered ${paths.length + 1} pages`)
