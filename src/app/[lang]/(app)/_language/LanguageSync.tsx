'use client'

import { useEffect } from 'react'
import { useWords } from '#words'
import { LANGUAGE_COOKIE, type Language } from '@/server/language.ts'
import { rememberLanguageAction } from './actions.ts'

/**
 * The account's language wins over the device's: when a page came in another one, the device
 * learns the right one and the page loads again (ADR 0016).
 */
export function LanguageSync({ account }: { account: Language }) {
  const { language } = useWords()
  useEffect(() => {
    if (language === account) return
    // Once only: if the device already remembers it, loading again would change nothing.
    if (document.cookie.split('; ').includes(`${LANGUAGE_COOKIE}=${account}`))
      return
    rememberLanguageAction().then(
      () => location.reload(),
      // No connection: the next page tries again.
      () => {},
    )
  }, [account, language])
  return null
}
