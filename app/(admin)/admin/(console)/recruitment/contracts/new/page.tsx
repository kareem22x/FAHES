import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { requireAdminPage } from '@/lib/admin/rbac'
import { contractsTableReady, listContractCandidates } from '@/lib/admin/recruitment'
import { riyadhToday } from '@/lib/admin/recruitment-rules'
import { Notice } from '@/components/admin/ui/glass'
import { ContractForm } from '@/components/admin/recruitment/contract-form'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'عقد جديد — فاحص' }

function plusOneYear(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return date
  const next = new Date(parsed)
  next.setUTCFullYear(next.getUTCFullYear() + 1)
  next.setUTCDate(next.getUTCDate() - 1)
  return next.toISOString().slice(0, 10)
}

export default async function AdminNewContractPage({
  searchParams,
}: {
  searchParams: Promise<{ candidate?: string | string[] }>
}) {
  await requireAdminPage()

  const [{ candidate }, ready, candidates] = await Promise.all([
    searchParams,
    contractsTableReady(),
    listContractCandidates(),
  ])

  const today = riyadhToday()
  const initialCandidateKey = typeof candidate === 'string' ? candidate : ''

  return (
    <div className="flex flex-col gap-4">
      <Link
        href="/admin/recruitment"
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[13px] font-semibold text-[#8a5e2b] hover:underline"
      >
        <ArrowRight size={14} /> التوظيف والعقود
      </Link>

      <header className="admin-page-header">
        <div>
          <span className="admin-page-kicker">
            <span className="admin-page-kicker-dot" />
            التوظيف
          </span>
          <h1>عقد جديد</h1>
          <p>اختر فاحصًا أو متقدمًا لتعبئة البيانات، ثم راجع البنود والأتعاب والمدة قبل الحفظ.</p>
        </div>
      </header>

      {!ready && (
        <Notice tone="warn" title="جدول العقود غير مُنشأ بعد">
          الحفظ لن يعمل حتى تشغّل{' '}
          <code className="admin-code" dir="ltr">20261219000000_inspector_contracts.sql</code>{' '}
          في محرر SQL. يمكنك تعبئة النموذج الآن، لكن الحفظ سيرفض برسالة واضحة.
        </Notice>
      )}

      <ContractForm
        mode="create"
        candidates={candidates}
        today={today}
        defaultEndDate={plusOneYear(today)}
        initialCandidateKey={initialCandidateKey}
      />
    </div>
  )
}
