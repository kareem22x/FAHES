'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, X } from 'lucide-react'
import BrandMark from '@/components/brand-mark'
import ScrollProgress from '@/components/scroll-progress'
import LocaleSwitcher from '@/components/locale-switcher'
import { AccountMenu, AccountMenuInline } from '@/components/modules/account/account-menu'
import { useI18n } from '@/lib/i18n/client'

/** One navigation for every public page, so the header never changes between them. */
const navigation = [
  { href: '/#services', label: 'خدمات الفحص', labelEn: 'Inspection services' },
  { href: '/#how-it-works', label: 'دليل الخدمة', labelEn: 'Service guide' },
  { href: '/#checklist', label: 'بنود الفحص', labelEn: 'Inspection checklist' },
  { href: '/#cities', label: 'مناطق التغطية', labelEn: 'Coverage areas' },
  { href: '/#faq', label: 'الأسئلة الشائعة', labelEn: 'FAQ' },
]

/**
 * Public header: the notice line, the brand, the navigation and the account
 * menu. Below 1120px the navigation collapses into a panel that also carries the
 * account links. `compact` drops the navigation inside a task such as booking.
 */
export default function SiteHeader({
  ctaHref = '/requests/new',
  ctaLabel = 'اطلب فحصًا',
  compact = false,
}: {
  ctaHref?: string
  ctaLabel?: string
  compact?: boolean
}) {
  const pathname = usePathname()
  const { t } = useI18n()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  return (
    <>
      <ScrollProgress />
      <div className="gv-top">
        <div className="gv-wrap">
          <span>{t('منصة خاصة مستقلة لفحص السيارات المستعملة، وليست جهة حكومية')}</span>
          <Link href="/help">{t('المساعدة والدعم')}</Link>
        </div>
      </div>
      <header className="gv-header">
        <div className="gv-wrap gv-header-in">
          <Link href="/" className="gv-brand" aria-label={t('فاحص، الصفحة الرئيسية')}>
            <BrandMark className="gv-brand-mark" priority />
            <span><b>فاحص</b><small>{t('فحص السيارات المستعملة')}</small></span>
          </Link>
          {!compact && (
            <nav className="gv-nav" aria-label={t('التنقل الرئيسي')}>
              {[{ href: '/', label: 'الرئيسية', labelEn: 'Home' }, ...navigation].map((item) => {
                const current = item.href === pathname
                return (
                  <Link key={item.href} href={item.href} className={current ? 'is-current' : undefined} aria-current={current ? 'page' : undefined}>
                    {t(item.label, item.labelEn)}
                  </Link>
                )
              })}
            </nav>
          )}
          <div className="gv-header-end">
            <LocaleSwitcher />
            <AccountMenu />
            {compact && <Link href={ctaHref} className="gv-btn">{t(ctaLabel)}</Link>}
          </div>
          <button
            type="button"
            className="gv-menu"
            aria-expanded={open}
            aria-controls="gv-mobile"
            aria-label={open ? t('إغلاق القائمة') : t('فتح القائمة')}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
        <nav id="gv-mobile" className="gv-mobile" aria-label={t('قائمة الجوال')} hidden={!open}>
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>{t(item.label, item.labelEn)}</Link>
          ))}
          <Link href="/help" onClick={() => setOpen(false)}>{t('المساعدة والدعم')}</Link>
          <AccountMenuInline />
        </nav>
      </header>
    </>
  )
}

export function SiteFooter() {
  const { t } = useI18n()
  return (
    <footer className="gv-footer">
      <div className="gv-wrap gv-footer-in">
        <div><h2>{t('الخدمة')}</h2><Link href="/requests/new">{t('طلب فحص سيارة')}</Link><Link href="/#services">{t('أنواع الفحص')}</Link><Link href="/#cities">{t('مناطق التغطية')}</Link></div>
        <div><h2>{t('الدعم والمساعدة')}</h2><Link href="/help">{t('مركز المساعدة')}</Link><Link href="/support/tickets">{t('تذاكر الدعم')}</Link><Link href="/#faq">{t('الأسئلة الشائعة')}</Link></div>
        <div><h2>{t('عن فاحص')}</h2><Link href="/become-inspector">{t('انضم كفاحص')}</Link><Link href="/terms">{t('الشروط والأحكام')}</Link><Link href="/privacy">{t('سياسة الخصوصية')}</Link></div>
      </div>
      <div className="gv-wrap gv-footer-end">
        <span className="gv-footer-brand"><BrandMark className="gv-brand-mark" tone="paper" />{t('فاحص')}</span>
        <span>{t('© 2026 فاحص. جميع الحقوق محفوظة.')}</span>
      </div>
    </footer>
  )
}
