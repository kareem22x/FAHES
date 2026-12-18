import { NextRequest, NextResponse } from 'next/server'
import { assertSameOrigin } from '@/lib/origin'
import { enforceApiRateLimit } from '@/lib/api-rate-limit'
import { normalizePasswordLoginEmail, verifyPasswordLogin } from '@/lib/auth/password-accounts'
import { ensurePasswordLoginProfile } from '@/lib/auth/password-login'
import { createClerkUser, createSignInToken, findClerkUserByEmail } from '@/lib/clerk-backend'

export const dynamic = 'force-dynamic'

/**
 * POST /api/auth/password-login — the sign-in page's email + password option.
 *
 * Verifies the pair against the closed account list in
 * `lib/auth/password-accounts.ts`, then hands the browser a Clerk sign-in
 * ticket for the matching Clerk user (creating that user on first use). The
 * session that follows is an ordinary Clerk session; nothing in the app has to
 * know this route existed.
 */
export async function POST(request: NextRequest) {
  const originError = assertSameOrigin(request)
  if (originError) return originError

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'بيانات الطلب غير صالحة.' }, { status: 400 })
  }

  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {}
  const email = typeof record.email === 'string' ? record.email.trim().slice(0, 254) : ''
  const password = typeof record.password === 'string' ? record.password.slice(0, 200) : ''
  if (!email || !password) {
    return NextResponse.json({ error: 'أدخل البريد وكلمة المرور.' }, { status: 400 })
  }

  const limited = await enforceApiRateLimit(request, 'password-login', normalizePasswordLoginEmail(email), {
    user: 10,
    ip: 20,
    windowMs: 60_000,
  })
  if (limited) return limited

  const account = verifyPasswordLogin(email, password)
  if (!account) {
    return NextResponse.json({ error: 'البريد أو كلمة المرور غير صحيحة.' }, { status: 401 })
  }

  // Find or create the Clerk identity that owns the session.
  let userId = (await findClerkUserByEmail(account.email))?.userId ?? null
  if (!userId) {
    const created = await createClerkUser({
      email: account.email,
      publicMetadata: { intended_role: 'customer', password_login: true },
    })
    if (created.ok) {
      userId = created.userId
    } else if (created.reason === 'duplicate') {
      userId = (await findClerkUserByEmail(account.email))?.userId ?? null
    } else if (created.reason === 'not_configured') {
      return NextResponse.json({ error: 'الخدمة غير متاحة حاليًا' }, { status: 503 })
    }
  }
  if (!userId) {
    return NextResponse.json({ error: 'تعذر تجهيز الحساب الآن. حاول مرة أخرى.' }, { status: 502 })
  }

  await ensurePasswordLoginProfile(userId, account)

  const ticket = await createSignInToken(userId)
  if (!ticket) {
    return NextResponse.json({ error: 'تعذر تسجيل الدخول. حاول مرة أخرى.' }, { status: 502 })
  }

  return NextResponse.json(
    { redirectUrl: `/sign-in?__clerk_ticket=${encodeURIComponent(ticket.token)}` },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
