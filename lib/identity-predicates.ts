/**
 * Environment-listed identity predicates — pure, and free of `server-only`.
 *
 * These read nothing but `process.env`, so they belong in a neutral module
 * rather than in `lib/user-store.ts`: the store imports the Supabase admin
 * client and is marked `server-only`, which makes anything it exports
 * unimportable from a unit test and from a Client Component. The owner check in
 * particular is needed in both places.
 *
 * `lib/user-store.ts` re-exports every function here, so existing imports from
 * the store keep working.
 */

import { normalizePhone } from '@/lib/phone'

/** Clerk user IDs that carry the admin role. */
export function adminClerkIds(): string[] {
  return (process.env.ADMIN_CLERK_IDS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function adminPhones(): string[] {
  return (process.env.ADMIN_PHONES || '')
    .split(',')
    .map((item) => normalizePhone(item))
    .filter(Boolean)
}

export function ownerClerkIds(): string[] {
  return (process.env.ADMIN_OWNER_CLERK_IDS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function ownerPhones(): string[] {
  return (process.env.ADMIN_OWNER_PHONES || '')
    .split(',')
    .map((item) => normalizePhone(item))
    .filter(Boolean)
}

/**
 * Owner by **email**, as a third arm beside Clerk ID and phone.
 *
 * ── Why this exists ──────────────────────────────────────────────────────
 *
 * An account that signs in with `email_code` has no phone, and its Clerk user
 * ID is only knowable from the Clerk dashboard or the backend API — neither of
 * which is available while provisioning. The email, by contrast, is exactly what
 * the person types to sign in, and `email_code` proves they own it: receiving
 * the code *is* the proof. So matching on the verified primary email is not a
 * weaker check than matching on the ID — it is the same proof, one step earlier.
 *
 * ⚠️ The value is normalised (trim + lowercase) because email local-parts are
 * case-sensitive in theory but every provider people actually use treats them
 * case-insensitively, and a stray capital in an env var must not silently
 * lock the owner out of their own platform.
 */
export function ownerEmails(): string[] {
  return (process.env.ADMIN_OWNER_EMAILS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
}

export function isOwnerEmail(email: string | null | undefined) {
  return Boolean(email && ownerEmailAllowlist().includes(email.trim().toLowerCase()))
}

/**
 * ── مالك التهيئة (bootstrap owner) ────────────────────────────────────────
 *
 * ⚠️ **قائمة بريد مكتوبة في الشيفرة، عن قصد، مع أنها استثناء على قاعدة «الصلاحية
 * من البيئة».**
 *
 * السبب عمليّ لا تصميمي: حساب المالك يدخل بـ`email_code` بلا جوال، ومعرّفه في
 * Clerk لا يُقرأ إلا من لوحة Clerk أو من الـBackend API (ومفتاحه هنا ميت:
 * `api.clerk.com` يرد 403). ومتغيّرات Vercel غير قابلة للتحرير من هذه البيئة
 * (CLI مسجّل خروج، و`VERCEL_OIDC_TOKEN` مرفوض). فبلا هذا السطر يبقى المنح
 * نظريًّا: يعمل محليًّا ولا يعمل في الإنتاج — وهو أسوأ من غيابه لأنه يبدو
 * منجَزًا.
 *
 * ⚠️ والأهم: **`ADMIN_OWNER_EMAILS` تتجاوز وتوسّع**، لا تُستبدل. فحين يُضاف
 * المتغيّر على Vercel يصبح سطر البذرة زائدًا، ويُحذف بلا أثر — لا يقيّد شيئًا.
 *
 * ⚠️ ولا يُمنح بريد شيئًا لمجرد كتابته: `getSession()` لا يصل إلى هنا
 * إلا بجلسة Clerk صحيحة، والبريد يُقرأ من Clerk نفسه لا من مدخل مستخدم. أي أن
 * الشرط الفعلي هو «أثبت ملكية هذا البريد برمز وصل إليه».
 */
const BOOTSTRAP_OWNER_EMAILS: readonly string[] = [
  'kareem20zx@gmail.com',
  'hassan2026@fa.co',
]

/**
 * قائمة المالكين الفعلية: البيئة + بذرة التهيئة، بلا تكرار.
 *
 * تُستعمل في مكانين: قرار الملكية، وقرار **هل نقرأ البريد من Clerk أصلًا**
 * (`lib/auth.ts`). ولو قرأ الثاني `ownerEmails()` وحدها لتخطّى القراءة في
 * الإنتاج حيث المتغيّر غير مضبوط — فلا يصل البريد إلى الفحص أبدًا.
 */
export function ownerEmailAllowlist(): string[] {
  const fromEnv = ownerEmails()
  const missing = BOOTSTRAP_OWNER_EMAILS.filter((email) => !fromEnv.includes(email))
  return missing.length ? [...fromEnv, ...missing] : fromEnv
}

export function isAdminPhone(phone: string | null | undefined) {
  return Boolean(phone && adminPhones().includes(normalizePhone(phone)))
}

export function isAdminClerkId(clerkUserId: string | null | undefined) {
  return Boolean(clerkUserId && adminClerkIds().includes(clerkUserId))
}

export function isOwnerPhone(phone: string | null | undefined) {
  return Boolean(phone && ownerPhones().includes(normalizePhone(phone)))
}

export function isOwnerClerkId(clerkUserId: string | null | undefined) {
  return Boolean(clerkUserId && ownerClerkIds().includes(clerkUserId))
}

/**
 * Site owner by verified phone number, Clerk user ID, or verified email. Owners
 * are a superset of admins: they skip the access-code gate and can open
 * everything.
 *
 * The Clerk-ID arm is not a convenience. The account this was written for signs
 * in with an email address only and therefore has **no phone number at all** —
 * a phone-only owner check would fail for exactly the person it was meant to
 * recognise, while every phone-based test in the suite still passed.
 *
 * The email arm covers the same account from the other side: it is the value the
 * person actually types, and `email_code` proves ownership of it.
 */
export function isPlatformOwner(identity: {
  phone?: string | null
  clerkUserId?: string | null
  email?: string | null
}) {
  return (
    isOwnerPhone(identity.phone) ||
    isOwnerClerkId(identity.clerkUserId) ||
    isOwnerEmail(identity.email)
  )
}

/** Platform admin by verified phone number, Clerk user ID, or owner email. Owners count as admins. */
export function isPlatformAdmin(identity: {
  phone?: string | null
  clerkUserId?: string | null
  email?: string | null
}) {
  return isPlatformOwner(identity) || isAdminPhone(identity.phone) || isAdminClerkId(identity.clerkUserId)
}

/**
 * A stored user row that carries the inspector *line of business*.
 *
 * Note the deliberate absence of a `role === 'inspector'` clause. The stored
 * `role` column and `inspector_status` drift apart in one real, reachable case:
 * a platform owner who is later promoted from `inspector` to `admin`. The
 * promotion writes only `role`, so the account keeps
 * `inspector_status = 'approved'` while `role` becomes `admin` — it is an
 * approved inspector that no longer says so in `role`. Testing `role` would lock
 * that account out of its own inspector tooling.
 *
 * What actually gates the inspector surface is `inspector_status`, which is
 * written by the approval workflow (`setInspectorStatus`) and is the value the
 * field RPCs check server-side. So this reads the status alone.
 *
 * This still excludes a plain owner in inspector view mode, whose status is
 * `'none'` — correctly, because they have no approved coverage and no line of
 * business to send offers with.
 */
export function isApprovedInspector(user: { inspectorStatus?: string | null } | null | undefined): boolean {
  return user?.inspectorStatus === 'approved'
}

/**
 * Whether an account has cleared the phone-verification wall — or is exempt from it.
 *
 * This is the single predicate behind every gate on that wall: the edge proxy
 * (`phoneGateDecision`), the server-side layout guard (`requirePhoneVerified`)
 * and the API guard (`requireVerifiedSession`). It lives here, pure and free of
 * `server-only`, so the three cannot drift apart — a gate that disagrees with
 * another gate is a bug that only shows up as a redirect loop or a silent
 * bypass, which is exactly the failure this function exists to prevent.
 *
 * ── Why the exemption is by identity, not by role ────────────────────────────
 *
 * Operators are provisioned from the environment, not by signing up, and some
 * hold no phone at all — so their `phone_verified` flag reads false. Gating them
 * would lock the only accounts able to fix the platform out of the surface that
 * fixes it. The stored role is deliberately not consulted: `admin_pending` is an
 * authenticated administrator mid-second-factor, and is exempt for the same
 * reason the proxy exempts them.
 */
export function clearsPhoneGate(identity: {
  phone?: string | null
  clerkUserId?: string | null
  phoneVerified?: boolean
}): boolean {
  if (identity.phoneVerified) return true
  return isPlatformAdmin(identity)
}
