import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowRight,
  CalendarClock,
  FilePenLine,
  FileText,
  History,
  StickyNote,
  UserRound,
} from 'lucide-react'
import { requireAdminPage } from '@/lib/admin/rbac'
import { getContract } from '@/lib/admin/recruitment'
import {
  contractStatusLabels,
  contractStatusTone,
  contractTermText,
  contractTypeLabels,
  feeSummary,
} from '@/lib/admin/recruitment-rules'
import { GlassBadge, GlassPanel } from '@/components/admin/ui/glass'
import { ContractDocument } from '@/components/admin/recruitment/contract-document'
import { ContractStatusActions } from '@/components/admin/recruitment/contract-status-actions'
import { ContractPdfLink, ContractPrintButton } from '@/components/admin/recruitment/contract-print-button'
import { formatArabicDate } from '@/lib/inspection-status'

export const dynamic = 'force-dynamic'

export default async function AdminContractPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireAdminPage()
  const { id } = await params
  const contract = await getContract(id)
  if (!contract) notFound()

  const editable = !['terminated', 'cancelled'].includes(contract.status)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link
          href="/admin/recruitment"
          className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-[#8a5e2b] hover:underline"
        >
          <ArrowRight size={14} /> التوظيف والعقود
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <ContractPrintButton />
          <ContractPdfLink href={`/api/admin/recruitment/contracts/${contract.id}/pdf`} />
          {editable && (
            <Link
              href={`/admin/recruitment/contracts/${contract.id}/edit`}
              className="admin-btn min-h-11 no-print"
            >
              <FilePenLine size={15} /> تعديل العقد
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <GlassPanel className="min-w-0 overflow-hidden p-3 sm:p-5">
          <ContractDocument contract={contract} />
        </GlassPanel>

        <aside className="flex min-w-0 flex-col gap-3 no-print">
          <GlassPanel className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0c1c21]">حالة العقد</h2>
              <GlassBadge tone={contractStatusTone[contract.status]}>
                {contractStatusLabels[contract.status]}
              </GlassBadge>
            </div>
            <p className="mt-2 text-[12px] leading-5 text-[#5c6c71]">
              {contract.status === 'draft' && 'المسودة قابلة للتعديل. أرسلها للفاحص للتوقيع عندما تكون جاهزة.'}
              {contract.status === 'sent' && 'أُرسل العقد للفاحص. سجّل توقيعه بعد موافقته.'}
              {contract.status === 'signed' && 'العقد موقّع. فعّله ليبدأ سريانه.'}
              {contract.status === 'active' && 'العقد سارٍ. يمكنك إنهاؤه عند الحاجة.'}
              {contract.status === 'terminated' && 'انتهى العقد — لا توجد إجراءات إضافية.'}
              {contract.status === 'cancelled' && 'العقد ملغي — لا توجد إجراءات إضافية.'}
            </p>
            <div className="mt-3">
              <ContractStatusActions
                contractId={contract.id}
                status={contract.status}
                inspectorName={contract.inspectorName}
              />
            </div>
          </GlassPanel>

          <GlassPanel className="p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0c1c21]">
              <FileText size={14} className="text-[#8a5e2b]" />
              ملخص العقد
            </h2>
            <dl className="mt-3 flex flex-col gap-2 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#5c6c71]">النوع</dt>
                <dd className="font-semibold text-[#0c1c21]">{contractTypeLabels[contract.contractType]}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#5c6c71]">المدة</dt>
                <dd className="text-end font-semibold text-[#0c1c21]">
                  {contractTermText(contract.startDate, contract.endDate)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#5c6c71]">الأتعاب</dt>
                <dd className="text-end font-semibold text-[#0c1c21]">
                  {feeSummary(contract.feeModel, contract.feeAmount, contract.feePercent)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#5c6c71]">مدن التغطية</dt>
                <dd className="text-end font-semibold text-[#0c1c21]">
                  {contract.cities.length ? contract.cities.join('، ') : contract.city || '—'}
                </dd>
              </div>
            </dl>
          </GlassPanel>

          <GlassPanel className="p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0c1c21]">
              <History size={14} className="text-[#8a5e2b]" />
              التواريخ
            </h2>
            <dl className="mt-3 flex flex-col gap-2 text-[13px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#5c6c71]"><CalendarClock size={13} /> أُنشئ</dt>
                <dd className="text-[#0c1c21]">{formatArabicDate(contract.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="flex items-center gap-1.5 text-[#5c6c71]"><CalendarClock size={13} /> آخر تحديث</dt>
                <dd className="text-[#0c1c21]">{formatArabicDate(contract.updatedAt)}</dd>
              </div>
              {contract.signedAt && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#5c6c71]">وُقّع</dt>
                  <dd className="text-[#146b4a]">{formatArabicDate(contract.signedAt)}</dd>
                </div>
              )}
              {contract.signedByName && (
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[#5c6c71]">الموقّع</dt>
                  <dd className="text-[#0c1c21]">{contract.signedByName}</dd>
                </div>
              )}
            </dl>
            {contract.inspectorUserId && (
              <Link
                href={`/admin/users/${contract.inspectorUserId}`}
                className="admin-btn admin-btn-sm mt-3 min-h-11 w-full justify-center"
              >
                <UserRound size={13} /> حساب الفاحص
              </Link>
            )}
          </GlassPanel>

          {contract.notes && (
            <GlassPanel className="p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#0c1c21]">
                <StickyNote size={14} className="text-[#8a5e2b]" />
                ملاحظات داخلية
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-[#5c6c71]">{contract.notes}</p>
              <p className="mt-2 text-[11px] text-[#8b958f]">لا تظهر هذه الملاحظات في العقد المطبوع.</p>
            </GlassPanel>
          )}
        </aside>
      </div>
    </div>
  )
}
