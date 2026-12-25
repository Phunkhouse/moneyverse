import type { Metadata } from 'next'
import { useWords } from '#words'
import { getWords } from '@/ui/use-words.server.ts'
import { LanguageSetting } from '../../../_language/LanguageSetting.tsx'
import { SettingScreen } from '../../_parts/SettingScreen.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.settings.language }
}

export default function LanguagePage() {
  const { t } = useWords()
  return (
    <SettingScreen title={t.settings.language} intro={t.settings.languageIntro}>
      <LanguageSetting />
    </SettingScreen>
  )
}
