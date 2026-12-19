import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { requireAdminPage } from '@/lib/admin/rbac'
import { getContract, listContractCandidates } from '@/lib/admin/recruitment'
import { riyadhToday } from '@/lib/admin/recruitment-rules'
import { ContractForm } from '@/components/admin/recruitment/contract-form'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'تعديل العقد — فاحص' }

export default async function AdminEditContractPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireAdminPage()
  const { id } = await params
  const [contract, candidates] = await Promise.all([getContract(id), listContractCandidates()])
  if (!contract) notFound()

  return (
    <div className="flex flex-col gap-4">
      <Link
        href={`/admin/recruitment/contracts/${contract.id}`}
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] font-semibold text-[#8a5e2b] hover:underline"
      >
        <ArrowRight size={14} /> العقد {contract.contractNumber}
      </Link>

      <header className="admin-page-header">
        <div>
          <span className="admin-page-kicker">
            <span className="admin-page-kicker-dot" />
            التوظيف
          </span>
          <h1>تعديل العقد <span dir="ltr">{contract.contractNumber}</span></h1>
          <p>عدّل البيانات أو البنود ثم احفظ. التعديل يُسجَّل في سجل التدقيق.</p>
        </div>
      </header>

      <ContractForm
        mode="edit"
        contract={contract}
        candidates={candidates}
        today={riyadhToday()}
        defaultEndDate={contract.endDate ?? ''}
      />
    </div>
  )
}
