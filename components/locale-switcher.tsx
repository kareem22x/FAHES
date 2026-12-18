'use client'

import { Languages } from 'lucide-react'
import { useI18n } from '@/lib/i18n/client'

/**
 * Language toggle (Arabic ⇄ English). One click writes the locale cookie,
 * flips `<html lang dir>` and refreshes the server components.
 *
 * `tone="dark"` is for the ink sidebars and topbars; the default suits the
 * paper surfaces.
 */
export default function LocaleSwitcher({
  tone = 'light',
  className,
}: {
  tone?: 'light' | 'dark'
  className?: string
}) {
  const { locale, toggleLocale } = useI18n()
  const next = locale === 'ar' ? 'en' : 'ar'
  const label = locale === 'ar' ? 'التبديل إلى الإنجليزية' : 'Switch to Arabic'
  const short = locale === 'ar' ? 'EN' : 'ع'

  return (
    <button
      type="button"
      className={`locale-switch${tone === 'dark' ? ' is-dark' : ''}${className ? ` ${className}` : ''}`}
      onClick={toggleLocale}
      aria-label={label}
      title={label}
      data-no-i18n=""
      data-i18n-skip=""
    >
      <Languages size={15} aria-hidden="true" />
      <span lang={next === 'en' ? 'en' : 'ar'}>{short}</span>
    </button>
  )
}
