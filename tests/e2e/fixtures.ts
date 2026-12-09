import { test as base, expect } from '@playwright/test'

// Specs never reach the internet: the live kbui playground iframe could hold a
// page's load event open until page.goto timed out.
export const test = base.extend<{ noInternet: void }>({
  noInternet: [
    async ({ context }, use) => {
      await context.route(
        (url) => url.hostname !== '127.0.0.1',
        (route) => route.fulfill({ contentType: 'text/html', body: '' })
      )
      await use()
    },
    { auto: true },
  ],
})

export { expect }
