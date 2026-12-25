import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { ButtonLink } from '@/ui/kit/index.ts'
import { DownloadIcon, UploadIcon } from '@/ui/kit/icons.tsx'
import { useWords } from '#words'
import { SettingScreen } from '../_parts/SettingScreen.tsx'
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
    <SettingScreen title={t.data.title} intro={t.data.subtitle}>
      <div className={styles.cards}>
        <section className={styles.card}>
          <DownloadIcon />
          <h3>{t.data.exportTitle}</h3>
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
        </section>
        <section className={styles.card}>
          <UploadIcon />
          <h3>{t.data.importTitle}</h3>
          <ImportForm />
        </section>
      </div>
    </SettingScreen>
  )
}
