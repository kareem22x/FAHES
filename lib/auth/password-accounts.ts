import { scryptSync, timingSafeEqual } from 'node:crypto'

/**
 * Fixed email + password accounts for the sign-in page's secondary option.
 *
 * ── What this is (and is not) ────────────────────────────────────────────────
 *
 * Clerk on this instance only offers `email_code` (one-time code) as a first
 * factor, so the sign-in page has no password form of its own. This module adds
 * a small, closed list of demo accounts that the user asked for: the visitor
 * types one of these emails and its password, the server verifies it here, and
 * then mints a real Clerk sign-in ticket for the matching Clerk user — the
 * session itself is still a normal Clerk session, so every guard in the app
 * keeps working unchanged.
 *
 * Only hashes are stored in source (scrypt with a per-account salt), never the
 * plain password. The list is closed: an email not present here can never sign
 * in through this path. To add or remove an account, add/remove its entry (or
 * rotate the hash) and redeploy.
 */
export type PasswordAccount = {
  email: string
  name: string
  /** Demo profile values, so the account clears the phone/identity gates. */
  phone: string
  nationalId: string
  salt: string
  hash: string
}

const ACCOUNTS: PasswordAccount[] = [
  {
    email: 'hassan2026@fa.co',
    name: 'حسن',
    phone: '550000001',
    nationalId: '1000000001',
    salt: 'c3eec1feaaaa4ffc1b85671fdff391c6',
    hash: '380b7149ad83ff40987d080c7370f06771f2e5579b3c07f824d01d8495a063ae',
  },
  {
    email: 'ali2026@fa.co',
    name: 'علي',
    phone: '550000002',
    nationalId: '1000000002',
    salt: '5190bf6058c7c3778f1b33f3bb6fad10',
    hash: '98f52bc54d95c6ec58a9bbac586eb0d19ba886e3c6db7cbcfc51434d1d8ebf9e',
  },
]

// Used for unknown emails so a miss costs the same scrypt work as a hit and
// cannot be told apart by timing.
const DUMMY_SALT = '00000000000000000000000000000000'
const DUMMY_HASH = '00'.repeat(32)

export function normalizePasswordLoginEmail(raw: string): string {
  return raw.trim().toLowerCase()
}

/** Returns the matching account, or `null` when the email/password pair is wrong. */
export function verifyPasswordLogin(emailRaw: string, password: string): PasswordAccount | null {
  const email = normalizePasswordLoginEmail(emailRaw)
  const account = ACCOUNTS.find((entry) => entry.email === email) ?? null
  const salt = account?.salt ?? DUMMY_SALT
  const expected = Buffer.from(account?.hash ?? DUMMY_HASH, 'hex')
  let derived: Buffer
  try {
    derived = scryptSync(password, salt, expected.length)
  } catch {
    return null
  }
  const ok = derived.length === expected.length && timingSafeEqual(derived, expected)
  return account && ok ? account : null
}
