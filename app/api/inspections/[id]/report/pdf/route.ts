import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { getLocale } from '@/lib/i18n/server'
import { getOrBuildReportPdf } from '@/lib/report-pdf/service'

// pdf-lib + sharp need the Node.js runtime.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Serves the complete inspection report as an A4 PDF document.
 * `?download=1` adds Content-Disposition: attachment; otherwise the file opens
 * inline in the browser's PDF viewer.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'يجب تسجيل الدخول لعرض التقرير' }, { status: 401 })
  }

  try {
    const { id } = await context.params
    const locale = await getLocale()
    const result = await getOrBuildReportPdf({
      inspectionId: id,
      requesterId: session.sub,
      locale,
    })
    if (!result) {
      return NextResponse.json({ error: 'التقرير غير متاح لهذا الحساب أو لم يصدر بعد' }, { status: 404 })
    }
    const download = request.nextUrl.searchParams.get('download') === '1'
    const disposition = `${download ? 'attachment' : 'inline'}; filename="${result.asciiFileName}"; filename*=UTF-8''${encodeURIComponent(result.fileName)}`
    return new NextResponse(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(result.bytes.byteLength),
        'Content-Disposition': disposition,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('Error generating inspection report PDF:', error)
    return NextResponse.json({ error: 'تعذر تجهيز التقرير بصيغة PDF' }, { status: 503 })
  }
}
