import type { Metadata } from 'next'
import { HiddenAsOnDevice } from '@/ui/use-words.client.tsx'
import { getWords } from '@/ui/use-words.server.ts'

import { QuickAddProvider } from '../(app)/_quickadd/QuickAddProvider.tsx'
import { OfflineScreen } from './OfflineScreen.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.outbox.pageTitle, robots: { index: false } }
}

/**
 * What the service worker (public/sw.js) shows when the app cannot be loaded. Open to
 * everyone: it holds no user's data, which it reads from the device (ADR 0012).
 */
export default function OfflinePage() {
  return (
    <HiddenAsOnDevice>
      <QuickAddProvider offlinePage>
        <OfflineScreen />
      </QuickAddProvider>
    </HiddenAsOnDevice>
  )
}
