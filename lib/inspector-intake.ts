import 'server-only'
import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth'
import { getClientIp } from '@/lib/client-ip'
import { assertSameOrigin } from '@/lib/origin'
import { enforceApiRateLimit } from '@/lib/api-rate-limit'
import { parseInspectorApplication } from '@/lib/inspector-application'
import { SupabaseInspectorApplicationsMigrationRequiredError } from '@/lib/supabase/server'
import {
  getUserById,
  saveNationalId,
  submitInspectorApplication,
  submitPublicInspectorApplication,
} from '@/lib/user-store'

/**
 * The one implementation behind both inspector intake endpoints.
 *
 * Recruitment is public now: an applicant fills in a name, an email address, a
 * mobile number and the questionnaire, and submits — no Clerk account, no
 * password, no OTP. There are two paths after validation:
 *
 *  1. **Signed in with a verified phone** — the application is attached to the
 *     account (`submit_inspector_application`), exactly as before. This keeps
 *     the account's `inspector_status` in step with the application.
 *  2. **Everyone else (the normal path)** — `submit_public_inspector_application`
 *     stores the row with `user_id = null`. When an admin approves it, the
 *     applicant is activated the first time they sign in with that verified
 *     email (`claimApprovedInspectorApplication` in `getSession`).
 *
 * Both endpoints stay as thin declarations of their own rate-limit bucket; the
 * behaviour lives here so the two cannot drift.
 */
const PUBLIC_SCHEMA_MIGRATION = 'supabase/migrations/20261218000000_public_inspector_applications.sql'

export async function handleInspectorIntake(
  request: NextRequest,
  rateLimitKey: string,
): Promise<NextResponse> {
  const originError = assertSameOrigin(request)
  if (originError) return originError

  const session = await getSession()

  // Anonymous callers are keyed by IP on both buckets, so the user bucket
  // cannot turn into one global counter shared by every visitor.
  const rateLimitResponse = await enforceApiRateLimit(
    request,
    rateLimitKey,
    session?.sub ?? `ip:${getClientIp(request)}`,
    { user: 5, ip: 10, windowMs: 60_000 },
  )
  if (rateLimitResponse) return rateLimitResponse

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'بيانات الطلب غير صالحة' }, { status: 400 })
  }

  const parsed = parseInspectorApplication(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

  const applicant = session ? await getUserById(session.sub) : null

  // ── Path 1: signed-in account with a verified phone ───────────────────────
  if (session && applicant && applicant.role !== 'admin' && applicant.phone) {
    if (applicant.inspectorStatus === 'approved') {
      return NextResponse.json(
        { error: 'حسابك معتمد بالفعل. يمكنك الانتقال إلى لوحة الفاحص.' },
        { status: 409 },
      )
    }
    if (applicant.inspectorStatus === 'suspended') {
      return NextResponse.json(
        { error: 'لا يمكن إرسال طلب جديد لهذا الحساب حاليًا.' },
        { status: 409 },
      )
    }

    // The national ID is an account-level fact, not merely an application field:
    // `saveNationalId` is what enforces "one ID, one account".
    const nationalIdResult = await saveNationalId(session.sub, parsed.value.nationalId)
    if (!nationalIdResult.ok) {
      if (nationalIdResult.reason === 'duplicate') {
        return NextResponse.json(
          { error: 'رقم الهوية مرتبط بحساب آخر. تواصل مع الدعم للمساعدة.' },
          { status: 409 },
        )
      }
      if (nationalIdResult.reason === 'not_found') {
        return NextResponse.json({ error: 'الحساب غير موجود.' }, { status: 404 })
      }
      return NextResponse.json({ error: 'رقم الهوية غير صالح.' }, { status: 400 })
    }

    try {
      const user = await submitInspectorApplication(session.sub, parsed.value)
      if (!user) return NextResponse.json({ error: 'تعذر تقديم الطلب' }, { status: 400 })
      return NextResponse.json({ success: true, inspectorStatus: user.inspectorStatus })
    } catch (error) {
      if (error instanceof SupabaseInspectorApplicationsMigrationRequiredError) {
        return NextResponse.json(
          { error: `يلزم تحديث قاعدة البيانات أولًا بتشغيل ${PUBLIC_SCHEMA_MIGRATION}` },
          { status: 503 },
        )
      }
      throw error
    }
  }

  // ── Path 2: public application (no account needed) ────────────────────────
  const outcome = await submitPublicInspectorApplication(parsed.value)
  if (!outcome.ok) {
    switch (outcome.reason) {
      case 'application_exists':
        return NextResponse.json(
          { error: 'سبق أن قدّمت طلبًا بهذا البريد الإلكتروني، وهو قيد المراجعة أو معتمد. للاستفسار تواصل مع الدعم.' },
          { status: 409 },
        )
      case 'phone_in_use':
        return NextResponse.json(
          { error: 'رقم الجوال مستخدم في طلب تقديم آخر.' },
          { status: 409 },
        )
      case 'national_id_in_use':
        return NextResponse.json(
          { error: 'رقم الهوية مستخدم في طلب تقديم آخر.' },
          { status: 409 },
        )
      case 'invalid_email':
        return NextResponse.json({ error: 'أدخل بريدًا إلكترونيًا صحيحًا.' }, { status: 400 })
      case 'migration_required':
        return NextResponse.json(
          { error: `يلزم تحديث قاعدة البيانات أولًا بتشغيل ${PUBLIC_SCHEMA_MIGRATION}` },
          { status: 503 },
        )
      default:
        return NextResponse.json({ error: 'تعذر إرسال الطلب. حاول مرة أخرى.' }, { status: 502 })
    }
  }

  return NextResponse.json({
    success: true,
    applicationId: outcome.application.id ?? null,
    inspectorStatus: 'pending',
  })
}
