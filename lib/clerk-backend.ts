import 'server-only'

/**
 * The few Clerk Backend API calls this project needs.
 *
 * ── Why the Backend API at all ──────────────────────────────────────────────
 *
 * Sign-up from the app cannot go through Clerk's own `signUp` flow: the instance
 * requires a password **and** has smart bot-protection enabled, and the CAPTCHA
 * widget that protection expects has no native equivalent — `signUp.create()`
 * would fail with `captcha_missing_token` on every real phone. Creating the
 * account server-side with `skip_password_requirement` sidesteps both, and the
 * account is still unusable until the owner proves the address with the emailed
 * code: the app signs in with `email_code` immediately afterwards, so ownership
 * is verified before the session exists.
 *
 * A password is never set, because no sign-in path here uses one. That is a
 * deliberate simplification, not an oversight: `email_code` is the only enabled
 * first factor on this instance.
 */

const CLERK_API = 'https://api.clerk.com/v1'

export type CreateUserResult =
  | { ok: true; userId: string }
  | { ok: false; reason: 'duplicate' | 'invalid_email' | 'not_configured' | 'unknown' }

type ClerkError = {
  errors?: { code?: string; message?: string; long_message?: string; meta?: unknown }[]
}

function secretKey(): string | null {
  const key = process.env.CLERK_SECRET_KEY?.trim()
  return key ? key : null
}

/**
 * Creates a Clerk user with a verified-by-email-only account.
 *
 * `skip_password_requirement` is what makes this work on an instance that
 * otherwise demands a password; the resulting user simply has none, which is
 * fine because `email_code` is the only first factor enabled here.
 *
 * `public_metadata` carries the role the applicant picked at sign-up. The app
 * reads it back from `useUser()` to decide whether to open the inspector
 * questionnaire — metadata is readable by the signed-in client, so it must not
 * hold anything secret. It holds an intention, not a permission: the server
 * still decides the real role from `user_profiles`.
 */
export async function createClerkUser(input: {
  email: string
  publicMetadata?: Record<string, unknown>
}): Promise<CreateUserResult> {
  const key = secretKey()
  if (!key) return { ok: false, reason: 'not_configured' }

  let response: Response
  try {
    response = await fetch(`${CLERK_API}/users`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        email_address: [input.email],
        skip_password_requirement: true,
        public_metadata: input.publicMetadata ?? {},
      }),
      // A hung identity provider must not hold the request open indefinitely.
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    return { ok: false, reason: 'unknown' }
  }

  if (response.ok) {
    const body = (await response.json().catch(() => null)) as { id?: string } | null
    return body?.id ? { ok: true, userId: body.id } : { ok: false, reason: 'unknown' }
  }

  const body = (await response.json().catch(() => null)) as ClerkError | null
  const code = body?.errors?.[0]?.code ?? ''

  if (code === 'form_identifier_exists' || response.status === 422) {
    return { ok: false, reason: 'duplicate' }
  }
  if (code.includes('email_address') || response.status === 400) {
    return { ok: false, reason: 'invalid_email' }
  }
  return { ok: false, reason: 'unknown' }
}

/**
 * Reads the role intention stored at sign-up.
 *
 * Returns `null` when the metadata is missing or carries an unknown value —
 * callers treat that as «لم يختر دورًا» rather than guessing.
 */
export function intendedRoleOf(publicMetadata: unknown): 'customer' | 'inspector' | null {
  if (!publicMetadata || typeof publicMetadata !== 'object') return null
  const value = (publicMetadata as Record<string, unknown>).intended_role
  return value === 'customer' || value === 'inspector' ? value : null
}

/**
 * Looks up a Clerk user by email address. Returns `null` when absent, when the
 * key is missing, or when Clerk cannot be reached.
 */
export async function findClerkUserByEmail(email: string): Promise<{ userId: string } | null> {
  const key = secretKey()
  if (!key) return null
  try {
    const response = await fetch(
      `${CLERK_API}/users?email_address=${encodeURIComponent(email)}&limit=1`,
      { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(10_000) },
    )
    if (!response.ok) return null
    const list = (await response.json().catch(() => null)) as
      | { id?: string; email_addresses?: { email_address?: string }[] }[]
      | null
    if (!Array.isArray(list)) return null
    const lower = email.toLowerCase()
    const match = list.find((user) =>
      (user.email_addresses ?? []).some((address) => address.email_address?.toLowerCase() === lower),
    )
    return match?.id ? { userId: match.id } : null
  } catch {
    return null
  }
}

/**
 * Mints a short-lived sign-in ticket for a user. The browser exchanges it for a
 * real Clerk session by visiting `/sign-in?__clerk_ticket=<token>`.
 */
export async function createSignInToken(userId: string): Promise<{ token: string } | null> {
  const key = secretKey()
  if (!key) return null
  try {
    const response = await fetch(`${CLERK_API}/sign_in_tokens`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ user_id: userId, expires_in_seconds: 300 }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) return null
    const body = (await response.json().catch(() => null)) as { token?: string } | null
    return body?.token ? { token: body.token } : null
  } catch {
    return null
  }
}
