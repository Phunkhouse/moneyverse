import { createServer, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, type Page } from '@playwright/test'
import { E2E_URL } from './env.ts'

// MON-107: a page arrives in parts, in the order the server finishes them. When a list comes after
// quick add's data, React must still find it as the server drew it: without the data.

let server: Server | undefined
test.afterEach(() => {
  server?.closeAllConnections()
  server?.close()
})

/**
 * Opens the page through a server of the test's own, which sends the part with `marker` only once
 * `release` is called, after everything else.
 */
async function openWithLatePart(page: Page, path: string, marker: string) {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  server = createServer((incoming, outgoing) => {
    const headers = { ...incoming.headers, 'accept-encoding': 'identity' }
    const { method, url } = incoming
    const forwarded = request(E2E_URL + url, { method, headers }, (answer) => {
      outgoing.writeHead(answer.statusCode!, answer.headers)
      if (incoming.headers['sec-fetch-dest'] !== 'document')
        return void answer.pipe(outgoing)
      let html = ''
      answer.setEncoding('utf8')
      answer.on('data', (chunk: string) => (html += chunk))
      answer.on('end', async () => {
        // React sends a late part as `<div hidden id="S:1">…</div>` and a script that places it.
        const start = html.lastIndexOf(
          '<div hidden id="S:',
          html.indexOf(marker),
        )
        const [, id] = /id="S:(\w+)"/.exec(html.slice(start)) ?? []
        const placed = html.indexOf(`$RC("B:${id}"`, start)
        const end = html.indexOf('</script>', placed) + '</script>'.length
        if (html.includes(marker) && start > 0 && placed > 0) {
          outgoing.write(html.slice(0, start) + html.slice(end))
          await released
          outgoing.end(html.slice(start, end))
        } else outgoing.end(`No late part with ${marker}`)
      })
    })
    incoming.pipe(forwarded)
  })
  await new Promise<void>((resolve) => server!.listen(0, resolve))
  const { port } = server.address() as AddressInfo
  await page.goto(`http://localhost:${port}${path}`, { waitUntil: 'commit' })
  // Quick add has its data, and the late part is not there yet.
  await expect(
    page
      .getByRole('navigation')
      .getByRole('button', { name: 'Add transaction' }),
  ).not.toHaveAttribute('aria-disabled')
  return release
}

test('transactions that arrive late are taken over as they are, then open for editing', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const release = await openWithLatePart(page, '/transactions', 'role="table"')
  const list = page.getByRole('main').getByRole('table')
  await expect(list).toHaveCount(0)

  release()
  await list.getByRole('button').first().click()
  await expect(
    page.getByRole('dialog', { name: 'Edit transaction' }),
  ).toBeVisible()
  expect(errors).toEqual([])
})

test('a payment can be added when the calendar arrives late', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const release = await openWithLatePart(
    page,
    '/plan?view=calendar',
    'Add payment',
  )
  const add = page
    .getByRole('main')
    .getByRole('button', { name: 'Add payment' })
  // Only the server's drawing is late here, not its data, so React may draw the calendar before it
  // comes. The late one must then neither add a second calendar nor leave a dead button.
  release()
  await page.waitForLoadState('load')
  await expect(add).toHaveCount(1)
  await add.click({ timeout: 5000 })
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(errors).toEqual([])
})
