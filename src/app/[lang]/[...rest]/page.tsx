import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getWords } from '@/ui/use-words.server.ts'

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getWords()
  return { title: t.notFound.title }
}

/** Every address without a page of its own, so not-found.tsx answers inside the app's document. */
export default function UnknownPage() {
  notFound()
}
