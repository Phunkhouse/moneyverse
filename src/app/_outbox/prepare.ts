import type { Version } from '@/server/language.ts'
import type { QuickAddData } from '../_lib/money.ts'
import { writeForm } from './store.ts'

/**
 * Gets this device ready to open without a connection (ADR 0012): keeps the names quick add needs
 * and installs the service worker, which holds the offline page in the page's version (its language
 * and number format). Best effort: the app works without either.
 */
export async function prepareOffline(data: QuickAddData, version: Version) {
  try {
    // Only what a new entry needs: saved ones are corrected with a connection.
    const form = { ...data }
    delete form.archived
    delete form.automaticNext
    await writeForm(form)
    // Not in development, where the page's files change all the time.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      await navigator.serviceWorker.register(
        `/sw.js?v=${process.env.BUILD_VERSION}&lang=${version}`,
        { updateViaCache: 'none' },
      )
  } catch (error) {
    console.warn('Opening without a connection is not ready:', error)
  }
}
