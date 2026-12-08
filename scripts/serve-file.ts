// Single byte ranges as Cloudflare Pages serves them; WebKit's media stack
// needs 206 to seek to a WebM's index. Anything else unparseable gets the whole file.
export function fileResponse(file: Blob, range: string | null): Response {
  const size = file.size
  const headers: Record<string, string> = { 'accept-ranges': 'bytes' }
  if (file.type) headers['content-type'] = file.type
  const match = range?.match(/^bytes=(\d*)-(\d*)$/)
  if (!match || (!match[1] && !match[2])) return new Response(file, { headers })
  let start: number
  let end: number
  if (match[1]) {
    start = Number(match[1])
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  } else {
    const suffix = Number(match[2])
    if (suffix === 0) return new Response(file, { headers })
    start = Math.max(size - suffix, 0)
    end = size - 1
  }
  if (start >= size)
    return new Response(null, {
      status: 416,
      headers: { ...headers, 'content-range': `bytes */${size}` },
    })
  if (end < start) return new Response(file, { headers })
  return new Response(file.slice(start, end + 1, file.type), {
    status: 206,
    headers: { ...headers, 'content-range': `bytes ${start}-${end}/${size}` },
  })
}
