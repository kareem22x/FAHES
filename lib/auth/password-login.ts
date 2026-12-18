import 'server-only'
import { getSupabaseAdmin } from '@/lib/supabase/server'
import type { PasswordAccount } from '@/lib/auth/password-accounts'

/**
 * Makes sure a password-login account has a ready profile row.
 *
 * The sign-in ticket creates a real Clerk session, but the app's gates read
 * `user_profiles`: a fresh account has no phone (phone gate blocks it) and no
 * national ID (`isVerified` is false, so `postAuthPath` sends it to
 * /verify-identity). The two demo accounts are meant to land straight in the
 * dashboard, so the profile is seeded here with verified demo values.
 *
 * Best-effort by design: a failure is logged and never blocks the login — the
 * visitor simply meets the normal verification screens.
 */
export async function ensurePasswordLoginProfile(clerkUserId: string, account: PasswordAccount): Promise<void> {
  try {
    const supabase = getSupabaseAdmin()
    const { data: existing } = await supabase
      .from('user_profiles')
      .select('id, phone, phone_verified, national_id, national_id_verified_at')
      .eq('clerk_user_id', clerkUserId)
      .maybeSingle()

    const now = new Date().toISOString()

    if (!existing) {
      const { error } = await supabase.from('user_profiles').insert({
        clerk_user_id: clerkUserId,
        name: account.name,
        role: 'customer',
        inspector_status: 'none',
        phone: account.phone,
        phone_verified: true,
        phone_verified_at: now,
        national_id: account.nationalId,
        national_id_verified_at: now,
        last_login_at: now,
      })
      if (error) console.error('password_login_profile_insert_failed', error.message)
      return
    }

    // Only fill what is missing; never overwrite a real phone or a national ID
    // the account already verified by itself.
    const patch: {
      phone?: string
      phone_verified?: boolean
      phone_verified_at?: string
      national_id?: string
      national_id_verified_at?: string
    } = {}
    if (!existing.phone) {
      patch.phone = account.phone
      patch.phone_verified = true
      patch.phone_verified_at = now
    } else if (!existing.phone_verified) {
      patch.phone_verified = true
      patch.phone_verified_at = now
    }
    if (!existing.national_id) {
      patch.national_id = account.nationalId
      patch.national_id_verified_at = now
    }
    if (Object.keys(patch).length === 0) return

    const { error } = await supabase.from('user_profiles').update(patch).eq('id', existing.id)
    if (error) console.error('password_login_profile_update_failed', error.message)
  } catch (error) {
    console.error('password_login_profile_failed', error)
  }
}
