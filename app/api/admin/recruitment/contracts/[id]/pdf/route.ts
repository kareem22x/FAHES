import { NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { getContract } from '@/lib/admin/recruitment'
import { buildContractPdf } from '@/lib/admin/contract-pdf'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * GET /api/admin/recruitment/contracts/[id]/pdf
 * Downloads the contract as an A4 PDF. Admin/owner only.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  if (!session) return NextResponse.json({ error: 'سجّل الدخول أولًا.', reason: 'unauthenticated' }, { status: 401 })
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'غير مصرح', reason: 'forbidden' }, { status: 403 })
  }

  const { id } = await context.params
  const contract = await getContract(id)
  if (!contract) return NextResponse.json({ error: 'العقد غير موجود', reason: 'not_found' }, { status: 404 })

  try {
    const bytes = await buildContractPdf(contract)
    const safeName = `fahes-contract-${contract.contractNumber.replace(/[^A-Za-z0-9-]/g, '')}.pdf`
    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(`عقد-${contract.contractNumber}.pdf`)}`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('contract_pdf_failed', error)
    return NextResponse.json({ error: 'تعذر توليد ملف العقد', reason: 'pdf_failed' }, { status: 500 })
  }
}
