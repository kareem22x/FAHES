/**
 * Locale configuration for the bilingual site (Arabic · English).
 *
 * Arabic is the default and the source language: every component writes its
 * copy in Arabic, and English is resolved either from an explicit second
 * argument (`t('نظرة عامة', 'Overview')`) or from the dictionary in
 * `lib/i18n/dictionary`. The choice is stored in a cookie so server
 * components, the root `<html lang dir>` and the client runtime all agree on
 * the first render — no flash of the wrong direction.
 */
export const LOCALES = ['ar', 'en'] as const

export type Locale = (typeof LOCALES)[number]

export const DEFAULT_LOCALE: Locale = 'ar'

/** Readable from server components and from `document.cookie`. */
export const LOCALE_COOKIE = 'fahes_locale'

export type TextDirection = 'rtl' | 'ltr'

export function isLocale(value: unknown): value is Locale {
  return value === 'ar' || value === 'en'
}

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return DEFAULT_LOCALE
  const head = value.trim().toLowerCase().split(/[-_]/)[0]
  return head === 'en' ? 'en' : DEFAULT_LOCALE
}

export function dirOf(locale: Locale): TextDirection {
  return locale === 'en' ? 'ltr' : 'rtl'
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'ar' ? 'en' : 'ar'
}

/** BCP-47 tag used for `Intl` formatting and `<html lang>`. */
export function intlLocale(locale: Locale): string {
  return locale === 'en' ? 'en-SA' : 'ar-SA'
}
