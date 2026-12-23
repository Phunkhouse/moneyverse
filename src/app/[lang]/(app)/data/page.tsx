import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { ButtonLink, Card } from '@/ui/kit/index.ts'
import { DownloadIcon, UploadIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { Screen } from '../_shell/Screen.tsx'
import styles from './data.module.scss'
import { ImportForm } from './ImportForm.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.data.title }
}

// The import action runs here; a large file may take a while against Turso.
export const maxDuration = 60

// Static: the download route and the import action each check the session themselves.
export default function DataPage() {
  const { t } = useWords()

  return (
    <Screen
      title={t.data.title}
      subtitle={t.data.subtitle}
      back={{ href: '/nastaveni', label: t.settings.backTo }}
    >
      <div className={styles.cards}>
        <Card hero icon={<DownloadIcon />} title={t.data.exportTitle}>
          <div className={styles.stack}>
            <p className={styles.muted}>{t.data.exportBody}</p>
            <ButtonLink
              href="/api/export"
              download
              external
              className={styles.start}
            >
              {t.data.exportButton}
            </ButtonLink>
          </div>
        </Card>
        <Card icon={<UploadIcon />} title={t.data.importTitle}>
          <ImportForm />
        </Card>
      </div>
    </Screen>
  )
}
