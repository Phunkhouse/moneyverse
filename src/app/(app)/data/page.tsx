import type { Metadata } from 'next'
import { ButtonLink, Card } from '@/ui/kit/index.ts'
import { DownloadIcon, UploadIcon } from '@/ui/kit/icons.tsx'
import { cs } from '@/ui/messages.ts'
import { Screen } from '../_shell/Screen.tsx'
import styles from './data.module.scss'
import { ImportForm } from './ImportForm.tsx'

export const metadata: Metadata = { title: cs.data.title }

// The import action runs here; a large file may take a while against Turso.
export const maxDuration = 60

// Static: the download route and the import action each check the session themselves.
export default function DataPage() {
  return (
    <Screen
      title={cs.data.title}
      subtitle={cs.data.subtitle}
      back={{ href: '/nastaveni', label: cs.settings.backTo }}
    >
      <div className={styles.cards}>
        <Card hero icon={<DownloadIcon />} title={cs.data.exportTitle}>
          <div className={styles.stack}>
            <p className={styles.muted}>{cs.data.exportBody}</p>
            <ButtonLink
              href="/api/export"
              download
              external
              className={styles.start}
            >
              {cs.data.exportButton}
            </ButtonLink>
          </div>
        </Card>
        <Card icon={<UploadIcon />} title={cs.data.importTitle}>
          <ImportForm />
        </Card>
      </div>
    </Screen>
  )
}
