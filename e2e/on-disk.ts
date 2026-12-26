import { test as base } from '@playwright/test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * For tests that close the app and open it again without a connection. Playwright's browser keeps
 * its storage in memory, and WebKit empties that about ten seconds after the app's last window has
 * closed, the offline page with it: on a busy computer the app then could not open (MON-116). An
 * iPhone keeps it on disk, so in WebKit these tests do too.
 */
export const test = base.extend({
  context: async ({ context, playwright, browserName, storageState }, run) => {
    if (browserName !== 'webkit') return run(context)
    const folder = await mkdtemp(join(tmpdir(), 'moneyverse-e2e-'))
    // It takes the project's options, but no saved session.
    const onDisk = await playwright.webkit.launchPersistentContext(folder)
    const { cookies } = JSON.parse(await readFile(String(storageState), 'utf8'))
    await onDisk.addCookies(cookies)
    await run(onDisk)
    await onDisk.close()
    await rm(folder, { recursive: true, force: true })
  },
})
