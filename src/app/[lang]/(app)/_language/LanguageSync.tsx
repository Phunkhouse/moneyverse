'use client'

import { useEffect } from 'react'
import { useWords } from '#words'
import { LANGUAGE_COOKIE, type Language } from '@/server/language.ts'
import { rememberLanguageAction } from './actions.ts'

/** The language this tab last loaded a page again for. */
const TRIED = 'mv-lang-tried'

/**
 * The account's language wins over the device's: when a page came in another one, the device
 * learns the right one and the page loads again (ADR 0016).
 */
export function LanguageSync({ account }: { account: Language }) {
  const { language } = useWords()
  useEffect(() => {
    // Once per tab: a browser that does not keep the cookie would load the page again forever.
    // One that does not allow this storage either stays in the device's language.
    try {
      if (language === account) return sessionStorage.removeItem(TRIED)
      if (sessionStorage.getItem(TRIED) === account) return
    } catch {
      return
    }
    // If the device already remembers it, loading again would change nothing.
    if (document.cookie.split('; ').includes(`${LANGUAGE_COOKIE}=${account}`))
      return
    rememberLanguageAction().then(
      () => {
        sessionStorage.setItem(TRIED, account)
        location.reload()
      },
      // No connection: the next page tries again.
      () => {},
    )
  }, [account, language])
  return null
}
