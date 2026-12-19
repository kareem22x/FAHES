import Link from 'next/link'
import { ArrowLeft, FileSignature, ShieldCheck } from 'lucide-react'
import { InspectorShell } from '@/components/modules/inspector/inspector-shell'
import { ContractDocument } from '@/components/admin/recruitment/contract-document'
import { InspectorContractPrintButton } from '@/components/admin/recruitment/contract-print-button'
import { requireRoles } from '@/lib/auth'
import { countUnreadNotifications, listNotifications } from '@/lib/notifications/store'
import { getLatestContractForInspector } from '@/lib/admin/recruitment'
import { contractStatusLabels, contractStatusTone } from '@/lib/admin/recruitment-rules'
import { GlassBadge } from '@/components/admin/ui/glass'
import { getUserById } from '@/lib/user-store'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'عقدي — فاحص' }

/**
 * The inspector's own contract: read-only view of the latest contract linked to
 * their account, with print/PDF. Data comes from `inspector_contracts` (owner
 * console); when no contract exists or the migration is pending this renders a
 * clear empty state instead of an error.
 */
export default async function InspectorContractPage() {
  const session = await requireRoles(['inspector'])
  const [user, contract, notifications, unread] = await Promise.all([
    getUserById(session.sub),
    getLatestContractForInspector(session.sub),
    listNotifications(session.sub),
    countUnreadNotifications(session.sub),
  ])

  const name = user?.name || 'موظف الفحص'
  const inspectorProfile = user?.inspectorProfile
  const isOnline = inspectorProfile?.isOnline ?? false

  return (
    <InspectorShell
      active="contract"
      breadcrumb="عقدي"
      description="عقد العمل المبرم بينك وبين منصة فاحص."
      name={name}
      phone={session.phone}
      phoneVerified={session.phoneVerified}
      isOnline={isOnline}
      notifications={notifications}
      unread={unread}
      ownerSurface={session.surface === 'inspector'}
    >
      <section className="inspector-welcome">
        <div>
          <span className="inspector-section-kicker"><span className="inspector-kicker-dot" /> التوظيف</span>
          <h1>عقدي مع منصة فاحص</h1>
          <p>راجع تفاصيل عقدك وبنوده، واطبعه أو احفظ نسخة PDF منه في أي وقت.</p>
        </div>
        {contract && (
          <span className="inspector-approved-badge">
            <ShieldCheck size={17} />
            {contractStatusLabels[contract.status]}
          </span>
        )}
      </section>

      {!contract ? (
        <section className="inspector-empty-state">
          <span><FileSignature size={24} /></span>
          <h3>لا يوجد عقد مرتبط بحسابك بعد</h3>
          <p>عند إصدار إدارة المنصة لعقدك سيظهر هنا كاملًا مع بنوده، ويمكنك طباعته أو حفظه PDF.</p>
          <Link href="/inspector/dashboard" className="inspector-details-link">
            العودة إلى لوحة الفحص <ArrowLeft size={15} />
          </Link>
        </section>
      ) : (
        <>
          <section className="inspector-panel inspector-contract-bar no-print">
            <div className="inspector-contract-bar-main">
              <span className="inspector-section-kicker"><FileSignature size={14} /> رقم العقد</span>
              <h2 dir="ltr">{contract.contractNumber}</h2>
            </div>
            <div className="inspector-contract-bar-actions">
              <GlassBadge tone={contractStatusTone[contract.status]}>
                {contractStatusLabels[contract.status]}
              </GlassBadge>
              <InspectorContractPrintButton />
            </div>
          </section>

          <section className="inspector-panel inspector-contract-sheet">
            <ContractDocument contract={contract} />
          </section>
        </>
      )}
    </InspectorShell>
  )
}
