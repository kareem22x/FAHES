/**
 * Server-side locale helpers. `cookies()` is async in Next 16 and throws when
 * called outside a request scope (unit tests rendering a server component in
 * node) — in that case we fall back to Arabic instead of failing the render.
 */
import { cookies } from 'next/headers'
import { DEFAULT_LOCALE, LOCALE_COOKIE, dirOf, normalizeLocale, type Locale, type TextDirection } from './config'
import { translatorFor, type Translator } from './translate'

export async function getLocale(): Promise<Locale> {
  try {
    const store = await cookies()
    return normalizeLocale(store.get(LOCALE_COOKIE)?.value)
  } catch {
    return DEFAULT_LOCALE
  }
}

export async function getI18n(): Promise<{ locale: Locale; dir: TextDirection; t: Translator }> {
  const locale = await getLocale()
  return { locale, dir: dirOf(locale), t: translatorFor(locale) }
}
