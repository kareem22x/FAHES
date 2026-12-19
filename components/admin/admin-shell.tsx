'use client'

import { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Activity,
  CarFront,
  ClipboardCheck,
  ClipboardList,
  Gavel,
  FileSignature,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  MapPinned,
  Megaphone,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Sparkles,
  Settings,
  ShieldCheck,
  Store,
  Tag,
  TrendingUp,
  TriangleAlert,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import BrandMark from '@/components/brand-mark'
import { LogoutButton } from '@/components/logout-button'
import { CommandPalette, CommandPaletteTrigger } from '@/components/admin/ui/command-palette'
import { SurfaceSwitcher } from '@/components/admin/surface-switcher'
import LocaleSwitcher from '@/components/locale-switcher'
import { useI18n } from '@/lib/i18n/client'
import { NavPending } from '@/components/ui/nav-pending'
import { formatArabicNumber } from '@/lib/inspection-status'
import { SURFACE_LABEL, type Surface } from '@/lib/surfaces'
import { cn } from '@/lib/utils'

export type AdminNavKey =
  | 'overview'
  | 'assistant'
  | 'analytics'
  | 'inspections'
  | 'inspector-map'
  | 'violations'
  | 'inspector-applications'
  | 'recruitment'
  | 'inspectors'
  | 'users'
  | 'reports'
  | 'support'
  | 'audit'
  | 'security'
  | 'settings'

type NavItem = { key: AdminNavKey; href: string; label: string; icon: typeof LayoutDashboard }
type NavGroup = { caption: string; items: NavItem[] }

/**
 * Every page under `app/(admin)/admin/(console)/` appears here exactly once.
 *
 * This is not decoration. Every console section is linked here once, grouped by
 * domain, so a page can never exist without a way to reach it. Adding a page
 * means adding it here; `navGroups` is the single source of truth for both
 * the sidebar and the phone sheet.
 *
 * Adding a page means adding it here; `navGroups` is the single source of
 * truth for both the sidebar and the phone sheet.
 */
const navGroups: NavGroup[] = [
  {
    caption: 'نظرة عامة',
    items: [
      { key: 'overview', href: '/admin', label: 'النظرة العامة', icon: LayoutDashboard },
      { key: 'assistant', href: '/admin/assistant', label: 'المساعد الذكي', icon: Sparkles },
      { key: 'analytics', href: '/admin/analytics', label: 'التحليلات', icon: TrendingUp },
    ],
  },
  {
    caption: 'العمليات',
    items: [
      { key: 'inspections', href: '/admin/inspections', label: 'طلبات الفحص', icon: CarFront },
      { key: 'inspector-map', href: '/admin/inspector-map', label: 'خريطة الفاحصين', icon: MapPinned },
      { key: 'violations', href: '/admin/violations', label: 'المخالفات', icon: TriangleAlert },
    ],
  },
  {
    caption: 'الحسابات',
    items: [
      { key: 'inspector-applications', href: '/admin/inspector-applications', label: 'طلبات التقديم', icon: ClipboardList },
      { key: 'recruitment', href: '/admin/recruitment', label: 'التوظيف والعقود', icon: FileSignature },
      { key: 'inspectors', href: '/admin/inspectors', label: 'الفاحصون', icon: ShieldCheck },
      { key: 'users', href: '/admin/users', label: 'المستخدمون', icon: UsersRound },
    ],
  },
  {
    caption: 'المحتوى',
    items: [
      { key: 'reports', href: '/admin/reports', label: 'التقارير', icon: FileText },
    ],
  },
  {
    caption: 'النظام',
    items: [
      { key: 'support', href: '/admin/support', label: 'الدعم الفني', icon: LifeBuoy },
      { key: 'audit', href: '/admin/audit-logs', label: 'سجل التدقيق', icon: ScrollText },
      { key: 'security', href: '/admin/security', label: 'الأمان', icon: Activity },
      { key: 'settings', href: '/admin/settings', label: 'الإعدادات', icon: Settings },
    ],
  },
]

const navItems = navGroups.flatMap((group) => group.items)

/**
 * What the bottom bar carries on phones. Declared by key rather than taken from
 * `navItems.slice(0, 4)`: the flat order is now grouped, so a positional slice
 * would silently hand the bar «التحليلات» and «خريطة الفاحصين» and drop
 * «المستخدمون». Everything not listed here stays reachable through «المزيد».
 *
 * «طلبات التقديم» earns its place over «الفاحصون» because it is the only entry
 * on this bar that asks for a decision — the rest are read-only views.
 */
const mobileKeys: AdminNavKey[] = ['overview', 'inspector-applications', 'inspections', 'users']

/** Collapsed rail preference survives navigation and reloads. */
const COLLAPSE_KEY = 'fahes:admin-sidebar-collapsed'
const COLLAPSE_EVENT = 'fahes:admin-sidebar-collapse'

function subscribeCollapse(onChange: () => void) {
  window.addEventListener(COLLAPSE_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(COLLAPSE_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === '1'
  } catch {
    return false
  }
}

/** Server snapshot: the full sidebar is what the markup is rendered with. */
function serverCollapsed(): boolean {
  return false
}

export type ShellQuickStats = {
  users: number
  openInspections: number
  pendingInspectors: number
  flagged: number
}

/**
 * The pending-applications count belongs on «طلبات التقديم», not on
 * «الفاحصون»: that page lists accounts, so a badge there read as "N inspectors"
 * when it actually meant "N people waiting". The count is the same number —
 * `inspector_status = 'pending'` — but the label now matches what it counts.
 */
function badgeFor(key: AdminNavKey, stats: ShellQuickStats): number | null {
  if (key === 'inspector-applications' && stats.pendingInspectors > 0) return stats.pendingInspectors
  if (key === 'inspections' && stats.openInspections > 0) return stats.openInspections
  return null
}

/**
 * Admin console shell — «المكتب القيادي» (الشكل أ من `design-preview/admin-options`).
 *
 * Dark grouped sidebar (236px, collapsible to a 68px icon rail), a quiet topbar
 * with the palette trigger and the live pill, and the same phone bottom bar +
 * «المزيد» sheet as before. The look comes from `app/admin-theme.css`, which
 * re-skins the `admin-*` design system without touching the inspector panel.
 */
export function AdminShell({
  tier,
  adminName,
  surface = null,
  quickStats,
  today,
  children,
}: {
  tier: 'admin' | 'super_admin'
  adminName: string
  /**
   * The surface the owner is standing in, or `null` for the console itself.
   *
   * The console is still rendered while a surface is active whenever the
   * surface *is* an admin route — the support surface is `/admin/support`, so
   * the switcher must show "دعم فني" as current rather than claiming the owner
   * is in the console. Passed down rather than read from the session here
   * because this is a client component and the session is server-side.
   */
  surface?: Surface | null
  quickStats: ShellQuickStats
  /** Pre-formatted «الأربعاء، ١٦ ديسمبر ٢٠٢٦» from the server (Riyadh time). */
  today?: string
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const { t } = useI18n()
  const [lastPathname, setLastPathname] = useState(pathname)
  const [moreOpen, setMoreOpen] = useState(false)
  // localStorage is an external store: subscribing keeps the first client
  // render identical to the server HTML and still restores the preference.
  const collapsed = useSyncExternalStore(subscribeCollapse, readCollapsed, serverCollapsed)

  function toggleCollapsed() {
    try {
      window.localStorage.setItem(COLLAPSE_KEY, collapsed ? '0' : '1')
    } catch {
      /* private mode / storage disabled — the toggle just is not remembered */
    }
    window.dispatchEvent(new Event(COLLAPSE_EVENT))
  }

  if (lastPathname !== pathname) {
    setLastPathname(pathname)
    // The sheet covers the viewport, so leaving it open across a navigation
    // would hide the page the tap just requested.
    if (moreOpen) setMoreOpen(false)
  }

  // Longest matching href wins, so `/admin/users/<id>` resolves to `users`
  const current =
    [...navItems]
      .sort((left, right) => right.href.length - left.href.length)
      .find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)) ?? navItems[0]

  const currentGroup = navGroups.find((group) =>
    group.items.some((item) => item.key === current.key),
  )

  const stats: { label: string; value: number }[] = [
    { label: 'المستخدمون', value: quickStats.users },
    { label: 'طلبات مفتوحة', value: quickStats.openInspections },
    { label: 'بانتظار الاعتماد', value: quickStats.pendingInspectors },
    { label: 'تقارير معلَّمة', value: quickStats.flagged },
  ]

  return (
    <main className={cn('admin-root', collapsed && 'is-side-collapsed')}>
      <CommandPalette />

      <div className="admin-layout">
        {/* ── Sidebar ── */}
        <aside className="admin-sidebar" aria-label={t('التنقل في لوحة الإدارة')}>
          <div className="admin-logo-row">
            <Link href="/" className="admin-logo">
              <BrandMark className="admin-logo-mark" tone="paper" />
              <span className="admin-logo-text">
                فاحص
                <small>لوحة الإدارة</small>
              </span>
            </Link>
            <button
              type="button"
              className="admin-side-toggle"
              onClick={toggleCollapsed}
              aria-label={collapsed ? t('توسيع الشريط الجانبي') : t('طيّ الشريط الجانبي')}
              aria-expanded={!collapsed}
              title={collapsed ? t('توسيع الشريط') : t('طيّ الشريط')}
            >
              {collapsed ? <PanelLeftOpen size={14} /> : <PanelLeftClose size={14} />}
            </button>
          </div>

          {/* Scrollable: five groups of nav plus the footer block do not fit a
              laptop viewport, and the sidebar is `height: 100vh`, so without
              this the last group and the user block would be unreachable. */}
          <div className="admin-sidebar-scroll">
            {navGroups.map((group) => (
              <div key={group.caption}>
                <p className="admin-nav-section">{t(group.caption)}</p>
                <nav className="admin-nav">
                  {group.items.map(({ key, href, label, icon: Icon }) => {
                    const badge = badgeFor(key, quickStats)
                    return (
                      <Link
                        key={key}
                        href={href}
                        title={t(label)}
                        className={current.key === key ? 'is-current' : ''}
                        aria-current={current.key === key ? 'page' : undefined}
                      >
                        <Icon size={16} />
                        <span className="admin-nav-label">{t(label)}</span>
                        <NavPending />
                        {badge !== null && <span className="admin-nav-count">{badge}</span>}
                      </Link>
                    )
                  })}
                </nav>
              </div>
            ))}
          </div>

          <div className="admin-sidebar-footer">
            <div className="admin-side-stats" aria-label="ملخص سريع">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <b>{formatArabicNumber(stat.value)}</b>
                  <span>{t(stat.label)}</span>
                </div>
              ))}
            </div>

            <div className="admin-sidebar-help">
              <strong>{tier === 'super_admin' ? t('صلاحيات المالك') : t('جلسة إدارية')}</strong>
              <p>{t('تتحكم هذه اللوحة في جميع جوانب المنصة. التغييرات تُسجَّل في سجل التدقيق.')}</p>
              {/* `Link`, not `<a>`: a bare anchor forces a full document reload, so
                  the console tore down and re-rendered on every visit to the audit
                  log — the exact "route freezing" feel, from the one control in
                  the shell that bypassed client-side routing. */}
              <Link href="/admin/audit-logs">
                {t('سجل التدقيق')} <ScrollText size={12} />
              </Link>
              {/* «الملف الشخصي» and «الأمان» are deliberately two links. The
                  profile is a screen inside this console; credentials, password
                  and national-ID verification are account-level facts that only
                  `/account` can change. Sending both to `/account` is what made
                  the console's profile menu a dead end — the admin left the
                  console to read their own name. */}
              <Link href="/admin/support/agent-profile">
                {t('ملفي الشخصي')} <UserRound size={12} />
              </Link>
              <Link href="/account">
                {t('الأمان والتحقق')} <ShieldCheck size={12} />
              </Link>
            </div>

            <div className="admin-sidebar-user">
              <span className="admin-user-avatar">{adminName.slice(0, 1)}</span>
              <span>
                <strong>{adminName}</strong>
                <small>
                  {tier === 'super_admin'
                    ? surface
                      ? `مالك · واجهة ${SURFACE_LABEL[surface]}`
                      : t('مالك المنصة')
                    : t('مدير')}
                </small>
              </span>
              <LogoutButton />
            </div>
          </div>
        </aside>

        {/* ── Workspace ── */}
        <div className="admin-workspace">
          <header className="admin-topbar">
            <div className="admin-breadcrumb">
              <span>{t('الإدارة')}</span>
              <span>/</span>
              {currentGroup && currentGroup.caption !== current.label && (
                <>
                  <span>{t(currentGroup.caption)}</span>
                  <span>/</span>
                </>
              )}
              <strong>{t(current.label)}</strong>
            </div>
            <div className="admin-topbar-actions">
              {tier === 'super_admin' && <SurfaceSwitcher current={surface} />}
              <CommandPaletteTrigger />
              <LocaleSwitcher />
              <span className="admin-status-pill">
                <span />
                {t('مباشر')}
              </span>
              {today && <span className="admin-topbar-date">{today}</span>}
            </div>
          </header>

          <div className="admin-content">{children}</div>

          <nav className="admin-mobile-nav" aria-label={t('التنقل السريع')}>
            {mobileKeys.map((key) => {
              const item = navItems.find((candidate) => candidate.key === key)
              if (!item) return null
              const Icon = item.icon
              return (
                <Link
                  key={key}
                  href={item.href}
                  className={current.key === key ? 'is-current' : ''}
                >
                  <Icon size={18} />
                  <span>{t(item.label)}</span>
                  <NavPending />
                </Link>
              )
            })}
            <button
              type="button"
              className={moreOpen ? 'is-current' : ''}
              onClick={() => setMoreOpen(true)}
              aria-expanded={moreOpen}
            >
              <MoreHorizontal size={18} />
              <span>{t('المزيد')}</span>
            </button>
          </nav>
        </div>
      </div>

      {/* ── Phone sheet: the groups the bottom bar cannot carry ── */}
      {moreOpen && (
        <>
          <div
            className="admin-more-backdrop"
            role="presentation"
            onClick={() => setMoreOpen(false)}
          />
          <div className="admin-more-sheet" role="dialog" aria-modal="true" aria-label={t('كل الأقسام')}>
            <div className="admin-more-head">
              <strong>{t('كل الأقسام')}</strong>
              <button type="button" onClick={() => setMoreOpen(false)} aria-label={t('إغلاق')}>
                <X size={16} />
              </button>
            </div>
            {navGroups.map((group) => (
              <div key={group.caption}>
                <p className="admin-nav-section">{t(group.caption)}</p>
                <nav className="admin-nav">
                  {group.items.map(({ key, href, label, icon: Icon }) => {
                    const badge = badgeFor(key, quickStats)
                    return (
                      <Link
                        key={key}
                        href={href}
                        className={current.key === key ? 'is-current' : ''}
                        onClick={() => setMoreOpen(false)}
                      >
                        <Icon size={16} />
                        {t(label)}
                        {badge !== null && <span className="admin-nav-count">{badge}</span>}
                      </Link>
                    )
                  })}
                </nav>
              </div>
            ))}
          </div>
        </>
      )}
    </main>
  )
}
