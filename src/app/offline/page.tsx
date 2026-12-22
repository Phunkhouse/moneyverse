import type { Metadata } from 'next'
import { cs } from '@/ui/messages.ts'
import { QuickAddProvider } from '../(app)/_quickadd/QuickAddProvider.tsx'
import { OfflineScreen } from './OfflineScreen.tsx'

export const metadata: Metadata = {
  title: cs.outbox.pageTitle,
  robots: { index: false },
}

/**
 * What the service worker (public/sw.js) shows when the app cannot be loaded. Static and open to
 * everyone: it holds no user's data, which it reads from the device (ADR 0012).
 */
export default function OfflinePage() {
  return (
    <QuickAddProvider offlinePage>
      <OfflineScreen />
    </QuickAddProvider>
  )
}
