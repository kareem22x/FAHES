import { NextResponse, type NextRequest } from 'next/server'

import { enforceApiRateLimit } from '@/lib/api-rate-limit'
import { createClerkUser } from '@/lib/clerk-backend'
import { assertSameOrigin } from '@/lib/origin'

/**
 * Creates the account for a first-time user of the app.
 *
 * ── Why this endpoint exists instead of Clerk's `signUp` ────────────────────
 *
 * The Clerk instance requires a password at sign-up **and** enables smart
 * CAPTCHA. A native client can satisfy neither: there is no CAPTCHA widget to
 * render, so `signUp.create()` fails on the device with
 * `captcha_missing_token` — measured against `GET /v1/environment`
 * (`sign_up.captcha_enabled: true`, `password.required: true`).
 *
 * Creating the user through the Backend API with `skip_password_requirement`
 * avoids both, and does not weaken anything: this route creates an account, it
 * does **not** create a session. The app signs in immediately afterwards with
 * the emailed code, so the address is proven before anyone is let in. The
 * account is inert until then.
 *
 * ── What it deliberately does not do ────────────────────────────────────────
 *
 * It does not touch `user_profiles`. Our own row is created on first sign-in by
 * `upsertUserFromClerk`, which is the single place that knows how to build one;
 * a second creator here would drift.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export async function POST(request: NextRequest) {
  const originError = assertSameOrigin(request)
  if (originError) return originError

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'بيانات الطلب غير صالحة' }, { status: 400 })
  }

  const { email, role } = (body ?? {}) as { email?: unknown; role?: unknown }

  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    return NextResponse.json({ error: 'أدخل بريدًا إلكترونيًا صحيحًا.' }, { status: 400 })
  }
  if (role !== 'customer' && role !== 'inspector') {
    return NextResponse.json({ error: 'اختر نوع الحساب أولًا.' }, { status: 400 })
  }

  const normalizedEmail = email.trim().toLowerCase()

  // Keyed by the address itself: the useful limit is "how often may this
  // identity be registered", and the IP bucket below still covers spraying.
  const rateLimitResponse = await enforceApiRateLimit(request, 'auth-register', normalizedEmail, {
    user: 3,
    ip: 10,
    windowMs: 60_000,
  })
  if (rateLimitResponse) return rateLimitResponse

  const result = await createClerkUser({
    email: normalizedEmail,
    publicMetadata: { intended_role: role },
  })

  if (result.ok) {
    return NextResponse.json({ ok: true, created: true })
  }

  switch (result.reason) {
    case 'duplicate':
      // Not an error: the app continues straight to the code step, which is
      // exactly what an existing user needs. Saying "exists" here is the only
      // way to give that person a sensible next step.
      return NextResponse.json({ ok: true, created: false })
    case 'invalid_email':
      return NextResponse.json({ error: 'البريد الإلكتروني غير مقبول. جرّب بريدًا آخر.' }, { status: 400 })
    case 'not_configured':
      return NextResponse.json(
        { error: 'إنشاء الحسابات غير مهيَّأ على الخادم. تواصل مع الدعم.' },
        { status: 503 },
      )
    default:
      return NextResponse.json({ error: 'تعذّر إنشاء الحساب. أعد المحاولة.' }, { status: 502 })
  }
}
