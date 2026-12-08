import { Blob } from 'node:buffer'
import { expect, test } from 'vitest'
import { fileResponse } from './serve-file'

const file = new Blob(['0123456789'], { type: 'video/webm' })
const send = async (range: string | null) => {
  const response = fileResponse(file as globalThis.Blob, range)
  return {
    status: response.status,
    range: response.headers.get('content-range'),
    type: response.headers.get('content-type'),
    accepts: response.headers.get('accept-ranges'),
    body: await response.text(),
  }
}

test('a plain request gets the whole file and learns ranges are served', async () => {
  expect(await send(null)).toEqual({
    status: 200,
    range: null,
    type: 'video/webm',
    accepts: 'bytes',
    body: '0123456789',
  })
})

test('single byte ranges get 206 with the slice, as Cloudflare Pages serves them', async () => {
  expect(await send('bytes=2-4')).toMatchObject({
    status: 206,
    range: 'bytes 2-4/10',
    type: 'video/webm',
    body: '234',
  })
  expect(await send('bytes=7-')).toMatchObject({
    range: 'bytes 7-9/10',
    body: '789',
  })
  expect(await send('bytes=-3')).toMatchObject({
    range: 'bytes 7-9/10',
    body: '789',
  })
  expect(await send('bytes=8-99')).toMatchObject({
    range: 'bytes 8-9/10',
    body: '89',
  })
})

test('a range past the end is 416 and malformed or multi-part ranges get the whole file', async () => {
  expect(await send('bytes=10-')).toMatchObject({
    status: 416,
    range: 'bytes */10',
    body: '',
  })
  for (const range of ['bytes=4-2', 'items=0-1', 'bytes=0-1,4-5', 'bytes=-0'])
    expect(await send(range)).toMatchObject({ status: 200, body: '0123456789' })
})
