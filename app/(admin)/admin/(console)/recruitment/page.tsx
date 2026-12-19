import Link from 'next/link'
import {
  ArrowLeft,
  BriefcaseBusiness,
  Clock3,
  FileCheck2,
  FilePlus2,
  FileSignature,
  PenLine,
  UserRoundPlus,
} from 'lucide-react'
import { requireAdminPage } from '@/lib/admin/rbac'
import { listContractCandidates, listContracts, contractsTableReady } from '@/lib/admin/recruitment'
import {
  contractStatusLabels,
  contractStatusTone,
  contractTermText,
  contractTypeLabels,
  feeSummary,
} from '@/lib/admin/recruitment-rules'
import { GlassBadge, GlassPanel, Notice } from '@/components/admin/ui/glass'
import { KpiCard, KpiGrid } from '@/components/admin/kpi-cards'
import { formatArabicDate } from '@/lib/inspection-status'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'التوظيف والعقود — فاحص' }

export default async function AdminRecruitmentPage() {
  await requireAdminPage()

  const [ready, contracts, candidates] = await Promise.all([
    contractsTableReady(),
    listContracts(),
    listContractCandidates(),
  ])

  const active = contracts.filter((contract) => contract.status === 'active').length
  const awaitingSignature = contracts.filter((contract) => contract.status === 'sent').length
  const drafts = contracts.filter((contract) => contract.status === 'draft').length
  const signed = contracts.filter((contract) => contract.status === 'signed').length

  const contractedApplicationIds = new Set(
    contracts.map((contract) => contract.applicationId).filter(Boolean) as string[],
  )
  const pendingCandidates = candidates.filter(
    (candidate) =>
      candidate.source === 'application' &&
      candidate.applicationId &&
      !contractedApplicationIds.has(candidate.applicationId),
  )

  return (
    <div className="flex flex-col gap-4">
      <header className="admin-page-header">
        <div>
          <span className="admin-page-kicker">
            <span className="admin-page-kicker-dot" />
            التوظيف
          </span>
          <h1>التوظيف وعقود الفاحصين</h1>
          <p>أنشئ العقود، أرسلها للفاحصين للتوقيع، فعّلها، وتابع حالتها — كل شيء في مكان واحد.</p>
        </div>
        <div className="ov-head-actions">
          <Link href="/admin/recruitment/contracts/new" className="ov-head-btn is-ink">
            <FilePlus2 size={14} /> عقد جديد
          </Link>
          <Link href="/admin/inspector-applications" className="ov-head-btn is-ghost">
            <UserRoundPlus size={14} /> طلبات التقديم
          </Link>
        </div>
      </header>

      {!ready && (
        <Notice tone="warn" title="جدول العقود غير مُنشأ بعد">
          شغّل ملف الترحيل{' '}
          <code className="admin-code" dir="ltr">20261219000000_inspector_contracts.sql</code>{' '}
          في محرر SQL بمحرر Supabase لتفعيل إنشاء العقود وحفظها. الصفحة تعمل الآن للاستعراض فقط.
        </Notice>
      )}

      <KpiGrid>
        <KpiCard label="عقود نشطة" value={active} tone="emerald" hint="فاحصون يعملون بعقد سارٍ" />
        <KpiCard label="بانتظار التوقيع" value={awaitingSignature} tone="amber" hint="أُرسلت للفاحص ولم تُوقَّع" />
        <KpiCard label="موقّعة" value={signed} tone="sky" hint="تنتظر التفعيل" />
        <KpiCard label="مسودات" value={drafts} tone="violet" hint="قيد الإعداد" />
      </KpiGrid>

      {/* ── Pending applicants without a contract ── */}
      {pendingCandidates.length > 0 && (
        <GlassPanel className="p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0c1c21]">
              <UserRoundPlus size={15} className="text-[#8a5e2b]" />
              متقدمون بانتظار عقد
            </h2>
            <span className="admin-section-count">{pendingCandidates.length}</span>
          </div>
          <ul className="flex flex-col divide-y divide-[#edece4]">
            {pendingCandidates.slice(0, 8).map((candidate) => (
              <li key={candidate.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <strong className="block truncate text-[13px] font-semibold text-[#0c1c21]">
                    {candidate.label}
                  </strong>
                  <span className="text-[12px] text-[#5c6c71]">
                    {[candidate.city, candidate.phone, candidate.email].filter(Boolean).join(' · ') || 'بيانات ناقصة'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <GlassBadge tone="neutral">{candidate.statusLabel}</GlassBadge>
                  <Link
                    href={`/admin/recruitment/contracts/new?candidate=${encodeURIComponent(candidate.key)}`}
                    className="admin-btn admin-btn-sm admin-btn-solid min-h-11"
                  >
                    <FileSignature size={13} /> إنشاء عقد
                  </Link>
                </div>
              </li>
            ))}
          </ul>
          {pendingCandidates.length > 8 && (
            <p className="mt-2 text-[12px] text-[#5c6c71]">تظهر أول ٨ متقدمين — اختر الباقين من نموذج العقد الجديد.</p>
          )}
        </GlassPanel>
      )}

      {/* ── Contracts list ── */}
      <GlassPanel className="overflow-hidden">
        <div className="ov-panel-head">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#0c1c21]">
            <BriefcaseBusiness size={15} className="text-[#8a5e2b]" />
            العقود
          </h2>
          <span className="admin-section-count">{contracts.length} عقد</span>
        </div>

        {contracts.length === 0 ? (
          <div className="admin-empty">
            <span>
              <FileSignature size={22} />
            </span>
            <h3>لا توجد عقود بعد</h3>
            <p>أنشئ أول عقد لفاحص من قائمة الفاحصين أو من طلبات التقديم.</p>
            <Link href="/admin/recruitment/contracts/new" className="admin-btn admin-btn-solid mt-4 min-h-11">
              <FilePlus2 size={14} /> إنشاء عقد جديد
            </Link>
          </div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>العقد</th>
                  <th>الفاحص</th>
                  <th>المدة</th>
                  <th>الأتعاب</th>
                  <th>الحالة</th>
                  <th>إجراء</th>
                </tr>
              </thead>
              <tbody>
                {contracts.map((contract) => (
                  <tr key={contract.id}>
                    <td>
                      <span className="admin-cell-label">العقد</span>
                      <span className="admin-cell-stack">
                        <Link
                          href={`/admin/recruitment/contracts/${contract.id}`}
                          className="admin-table-strong"
                          dir="ltr"
                        >
                          {contract.contractNumber}
                        </Link>
                        <span className="admin-table-sub">{contractTypeLabels[contract.contractType]}</span>
                      </span>
                    </td>
                    <td>
                      <span className="admin-cell-label">الفاحص</span>
                      <span className="admin-cell-stack">
                        <span className="admin-table-strong">{contract.inspectorName}</span>
                        <span className="admin-table-sub">{contract.city || '—'}</span>
                      </span>
                    </td>
                    <td>
                      <span className="admin-cell-label">المدة</span>
                      <span className="text-[12px] text-[#5c6c71]">
                        {contractTermText(contract.startDate, contract.endDate)}
                      </span>
                    </td>
                    <td>
                      <span className="admin-cell-label">الأتعاب</span>
                      <span className="text-[12px] text-[#0c1c21]">
                        {feeSummary(contract.feeModel, contract.feeAmount, contract.feePercent)}
                      </span>
                    </td>
                    <td>
                      <span className="admin-cell-label">الحالة</span>
                      <GlassBadge tone={contractStatusTone[contract.status]}>
                        {contractStatusLabels[contract.status]}
                      </GlassBadge>
                    </td>
                    <td>
                      <span className="admin-cell-label">إجراء</span>
                      <Link
                        href={`/admin/recruitment/contracts/${contract.id}`}
                        className="admin-btn admin-btn-sm"
                      >
                        فتح <ArrowLeft size={12} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassPanel>

      <p className="admin-footnote">
        آخر تحديث: {formatArabicDate(new Date().getTime())}. كل إنشاء أو تعديل أو تغيير حالة يُسجَّل في{' '}
        <Link href="/admin/audit-logs" className="text-[#8a5e2b] hover:underline">سجل التدقيق</Link>.
        إنشاء العقود وتعديلها متاح للمالك والمدير المصرّح؛ وتُطبع العقود أو تُحمَّل PDF من صفحة العقد.
      </p>
    </div>
  )
}
