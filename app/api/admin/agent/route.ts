import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { enforceApiRateLimit } from '@/lib/api-rate-limit'
import { assertSameOrigin } from '@/lib/origin'
import { askAgent, buildAgentSnapshot } from '@/lib/admin/agent'
import { getLocale } from '@/lib/i18n/server'

export const dynamic = 'force-dynamic'

/**
 * POST /api/admin/agent — the admin console's AI assistant.
 *
 * Guarded twice: the session must resolve to `admin` (not merely be signed in,
 * and not `admin_pending`), and the caller is rate limited per admin and per IP.
 * The snapshot is rebuilt on every request so answers reflect live data.
 */
export async function POST(request: NextRequest) {
  const originError = assertSameOrigin(request)
  if (originError) return originError

  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: 'سجّل الدخول أولًا.' }, { status: 401 })
  }
  if (session.role !== 'admin') {
    return NextResponse.json({ error: 'المساعد الذكي متاح لفريق الإدارة فقط.' }, { status: 403 })
  }

  const limited = await enforceApiRateLimit(request, 'admin-agent', session.sub, {
    user: 20,
    ip: 40,
    windowMs: 60_000,
  })
  if (limited) return limited

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'بيانات الطلب غير صالحة.' }, { status: 400 })
  }
  const question =
    typeof body === 'object' && body !== null && typeof (body as { question?: unknown }).question === 'string'
      ? (body as { question: string }).question.trim().slice(0, 500)
      : ''
  if (!question) {
    return NextResponse.json({ error: 'اكتب سؤالك أولًا.' }, { status: 400 })
  }

  try {
    const snapshot = await buildAgentSnapshot()
    const answer = await askAgent(question, snapshot, await getLocale())
    return NextResponse.json({
      answer: answer.text,
      links: answer.links,
      suggestions: answer.suggestions,
      source: answer.source,
      generatedAt: snapshot.generatedAt,
    })
  } catch (error) {
    console.error('admin_agent_request_failed', error)
    return NextResponse.json({ error: 'تعذر جلب بيانات المنصة الآن. حاول مرة أخرى.' }, { status: 502 })
  }
}
