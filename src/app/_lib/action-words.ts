import 'server-only'
import { cookies, headers } from 'next/headers'
import {
  HIDDEN,
  HIDE_COOKIE,
  LANGUAGE_COOKIE,
  pageVersion,
  versionOn,
} from '@/server/language.ts'
import { wordsFor, type Words } from '@/ui/words.ts'

/** The texts for a server action or a route, which do not know the page: the proxy's own rule. */
export async function actionWords(): Promise<Words> {
  const device = await cookies()
  return wordsFor(
    pageVersion(
      versionOn(
        device.get(LANGUAGE_COOKIE)?.value,
        (await headers()).get('accept-language'),
      ),
      device.get(HIDE_COOKIE)?.value === HIDDEN,
    ),
  )
}
