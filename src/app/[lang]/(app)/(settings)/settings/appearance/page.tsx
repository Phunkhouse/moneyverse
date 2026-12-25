import type { Metadata } from 'next'
import { getWords } from '@/ui/use-words.server.ts'
import { Appearance } from './Appearance.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.theme.label }
}

export default function AppearancePage() {
  return <Appearance />
}
