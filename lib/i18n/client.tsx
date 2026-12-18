'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { DEFAULT_LOCALE, LOCALE_COOKIE, dirOf, normalizeLocale, otherLocale, type Locale, type TextDirection } from './config'
import { translate, type Translator } from './translate'

type I18nValue = {
  locale: Locale
  dir: TextDirection
  t: Translator
  setLocale: (next: Locale) => void
  toggleLocale: () => void
}

const I18nContext = createContext<I18nValue | null>(null)

/** Safe default for components rendered outside the provider (tests, previews). */
const fallbackValue: I18nValue = {
  locale: DEFAULT_LOCALE,
  dir: 'rtl',
  t: (ar) => ar,
  setLocale: () => {},
  toggleLocale: () => {},
}

export function I18nProvider({
  locale: initialLocale,
  children,
}: {
  locale: Locale
  children: React.ReactNode
}) {
  const router = useRouter()
  const serverLocale = normalizeLocale(initialLocale)
  // `override` is the choice made in this tab. The server prop is the source of
  // truth after `router.refresh()`, so deriving the value (instead of syncing it
  // in an effect) avoids a cascading render and keeps hydration identical.
  const [override, setOverride] = useState<Locale | null>(null)
  const locale = override ?? serverLocale

  const applyLocale = useCallback(
    (next: Locale) => {
      setOverride(next)
      try {
        document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`
      } catch {
        /* cookies disabled — the in-memory switch still works for this tab */
      }
      try {
        document.documentElement.lang = next
        document.documentElement.dir = dirOf(next)
      } catch {
        /* non-browser render */
      }
      router.refresh()
    },
    [router],
  )

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      dir: dirOf(locale),
      t: (ar, en) => (locale === 'en' ? (en ?? translate(ar, 'en')) : ar),
      setLocale: applyLocale,
      toggleLocale: () => applyLocale(otherLocale(locale)),
    }),
    [locale, applyLocale],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  return useContext(I18nContext) ?? fallbackValue
}
