import 'server-only'
import { cookies, headers } from 'next/headers'
import { LANGUAGE_COOKIE, languageFor } from '@/server/language.ts'
import { wordsFor, type Words } from '@/ui/words.ts'

/** The texts for a server action or a route, which do not know the page: the proxy's own rule. */
export async function actionWords(): Promise<Words> {
  return wordsFor(
    languageFor(
      (await cookies()).get(LANGUAGE_COOKIE)?.value,
      (await headers()).get('accept-language'),
    ),
  )
}
