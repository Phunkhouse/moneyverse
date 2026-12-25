import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { Appearance } from './appearance/Appearance.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.settings.title }
}

/** The list alone on a phone; from 760 px its first setting is open beside it. */
export default function SettingsPage() {
  return <Appearance besideList />
}
