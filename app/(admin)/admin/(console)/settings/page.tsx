import { redirect } from 'next/navigation'
import { currentUser as clerkCurrentUser } from '@clerk/nextjs/server'
import { requireAdminPage, tierOf } from '@/lib/admin/rbac'
import { listSystemSettings } from '@/lib/admin/extended-store'
import { GlassPanel, GlassCard, GlassBadge, EmptyState, Notice } from '@/components/admin/ui/glass'
import { KillSwitchToggle } from '@/components/admin/kill-switch-toggle'
import { StaffProfile } from '@/components/admin/staff-profile'
import { getUserById } from '@/lib/user-store'
import { Settings as SettingsIcon, Power, IdCard } from 'lucide-react'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'الإعدادات — فاحص' }

/**
 * Platform settings, plus the signed-in admin's own profile.
 *
 * ── Why the profile lives here ─────────────────────────────────────────────
 *
 * «ملفي الشخصي» in the admin console used to send the admin to `/account`, the
 * *public* account screen on the marketing shell — a dead end dressed up as a
 * working link. This page is the console's settings surface and is already
 * admin-gated, so it is where an admin looks for their own account. The two are
 * sectioned rather than merged: «حسابي» answers "who am I signed in as", and
 * «إعدادات المنصة» answers "what is the platform doing".
 */
export default async function AdminSettingsPage() {
  const session = await requireAdminPage()

  const [{ settings, migrationPending }, user, clerkUser] = await Promise.all([
    listSystemSettings(),
    getUserById(session.sub),
    clerkCurrentUser(),
  ])

  // No `user_profiles` row means the account was never provisioned. Redirect
  // rather than substituting a placeholder date: `Date.now()` in a render body
  // violates `react-hooks/purity`, and a fabricated `createdAt` would report a
  // long-standing admin's account age as «أقل من يوم».
  if (!user) redirect('/auth/complete')

  const killSwitch = settings.find((s) => s.key === 'kill_switch')

  const isKilled = killSwitch ? Boolean((killSwitch.value as { global_disabled?: boolean })?.global_disabled) : false
  const disabledCities = killSwitch ? ((killSwitch.value as { disabled_cities?: string[] })?.disabled_cities ?? []) : []

  return (
    <div className="flex flex-col gap-4">
      {/* ── حسابي ────────────────────────────────────────────────────────── */}
      <header className="flex items-center gap-2">
        <IdCard size={16} className="text-[#8a5e2b]" />
        <h1 className="text-sm font-bold text-[#0c1c21]">حسابي</h1>
      </header>

      <StaffProfile
        name={user.name}
        email={clerkUser?.primaryEmailAddress?.emailAddress ?? null}
        phone={session.phone}
        phoneVerified={session.phoneVerified}
        role={session.role}
        tier={tierOf(session)}
        createdAt={user.createdAt}
        lastLoginAt={user.lastLoginAt}
        surface={session.surface}
      />

      {/* ── إعدادات المنصة ───────────────────────────────────────────────── */}
      <header className="mt-2 flex items-center gap-2 border-t border-[#e2e1d7] pt-4">
        <SettingsIcon size={16} className="text-[#8a5e2b]" />
        <h1 className="text-sm font-bold text-[#0c1c21]">إعدادات المنصة</h1>
      </header>

      {migrationPending && (
        <Notice tone="warn" title="الترحيل معلَّق">
          جدول <code className="admin-code">system_settings</code> غير موجود. طبّق ترحيل الـ40 وحدة.
        </Notice>
      )}

      {/* Kill switch — most prominent */}
      <GlassPanel className={`p-5 ${isKilled ? 'border-rose-300 bg-rose-50' : 'border-emerald-200 bg-emerald-50'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`flex size-10 items-center justify-center rounded-lg ${isKilled ? 'bg-rose-100' : 'bg-emerald-100'}`}>
              <Power size={20} className={isKilled ? 'text-rose-600' : 'text-emerald-600'} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#0c1c21]">مفتاح الطوارئ</h2>
              <p className="text-[13px] text-[#5c6c71]">
                {isKilled ? 'الطلبات الجديدة متوقفة — العملاء لا يستطيعون نشر طلب فحص' : 'النظام يعمل — بإمكان العملاء نشر طلبات جديدة'}
              </p>
            </div>
          </div>
          <KillSwitchToggle current={isKilled} />
        </div>
        {disabledCities.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {disabledCities.map((city) => (
              <span key={city} className="rounded bg-rose-100 px-2 py-0.5 text-[13px] text-rose-700">{city}</span>
            ))}
          </div>
        )}
      </GlassPanel>

      {/* All settings table */}
      <GlassCard title="جميع الإعدادات">
        {settings.length === 0 ? (
          <EmptyState>لا إعدادات — الجدول غير مُهيّأ</EmptyState>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>المفتاح</th>
                  <th>القيمة</th>
                  <th>الوصف</th>
                  <th>آخر تحديث</th>
                </tr>
              </thead>
              <tbody>
                {settings.map((s) => (
                  <tr key={s.key}>
                    <td><span className="admin-cell-label">المفتاح</span><code className="admin-code">{s.key}</code></td>
                    <td className="text-xs text-[#0c1c21]"><span className="admin-cell-label">القيمة</span>{JSON.stringify(s.value)}</td>
                    <td className="text-xs text-[#5c6c71]"><span className="admin-cell-label">الوصف</span>{s.description}</td>
                    <td className="text-[13px] text-[#5c6c71]"><span className="admin-cell-label">آخر تحديث</span>
                      {new Date(s.updated_at).toLocaleDateString('ar-SA', { dateStyle: 'short' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  )
}
