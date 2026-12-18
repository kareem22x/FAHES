import { normalizePhone } from '@/lib/phone'
import { logAuditEvent } from '@/lib/audit'
import {
  isAdminClerkId,
  isAdminPhone,
  isOwnerClerkId,
  isOwnerPhone,
  isPlatformAdmin,
  isPlatformOwner,
} from '@/lib/identity-predicates'
import {
  getSupabaseAdmin,
  isMissingRelationError,
  SupabaseInspectorApplicationsMigrationRequiredError,
  SupabaseMigrationRequiredError,
} from '@/lib/supabase/server'
import type { UserProfileRow } from '@/lib/supabase/database.types'
import type { AppUser, InspectorApplicationInput, InspectorApplicationRow, InspectorStatus } from '@/types/domain'

function toAppUser(row: UserProfileRow): AppUser {
  return {
    id: row.id,
    clerkUserId: row.clerk_user_id,
    phone: row.phone,
    name: row.name,
    role: row.role,
    inspectorStatus: row.inspector_status,
    nationalId: row.national_id,
    nationalIdVerifiedAt: row.national_id_verified_at ? Date.parse(row.national_id_verified_at) : null,
    isVerified: row.phone !== null && row.national_id !== null && row.national_id_verified_at !== null,
    // Migration 05 adds `phone_verified`. Until it is applied the column is
    // absent from the row, and a bare `Boolean(undefined)` would read as "phone
    // not verified" for every account — locking the whole platform out behind
    // the new gate. Falling back to "has a phone" (which only ever holds a
    // Clerk-verified number) keeps behaviour correct both before and after the
    // migration, and the explicit flag takes precedence once it exists.
    phoneVerified: row.phone_verified ?? row.phone !== null,
    phoneVerifiedAt: row.phone_verified_at ? Date.parse(row.phone_verified_at) : null,
    inspectorProfile: row.inspector_profile_updated_at ? {
      isOnline: row.is_online,
      cities: row.inspector_cities,
      updatedAt: Date.parse(row.inspector_profile_updated_at),
    } : undefined,
    createdAt: Date.parse(row.created_at),
    lastLoginAt: Date.parse(row.last_login_at),
  }
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(`Supabase user operation failed: ${error.message}`)
}

/**
 * Identity predicates live in `lib/identity-predicates.ts` — pure, and therefore
 * importable from unit tests and Client Components, which this `server-only`
 * module is not. Re-exported here so callers keep importing from the store.
 */
export {
  clearsPhoneGate,
  isAdminClerkId,
  isAdminPhone,
  isApprovedInspector,
  isOwnerClerkId,
  isOwnerEmail,
  isOwnerPhone,
  isPlatformAdmin,
  isPlatformOwner,
  ownerEmailAllowlist,
  ownerEmails,
} from '@/lib/identity-predicates'

export async function getUserByPhone(phone: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .select('*')
    .eq('phone', normalizePhone(phone))
    .maybeSingle()
  throwIfError(error)
  return data ? toAppUser(data) : null
}

export async function getUserById(id: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  throwIfError(error)
  return data ? toAppUser(data) : null
}

export async function getUserByClerkId(clerkUserId: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .select('*')
    .eq('clerk_user_id', clerkUserId)
    .maybeSingle()
  throwIfError(error)
  return data ? toAppUser(data) : null
}

export async function listUsers() {
  const { data, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500)
  throwIfError(error)
  return (data ?? []).map(toAppUser)
}

export async function upsertUserFromClerk(
  clerkUserId: string,
  phone: string | null,
  name: string,
  /**
   * بريد Clerk — مسند الملكية الثالث.
   *
   * اختياري لأن منادين قدامى لا يملكونه، لكن `getSession()` يمرّره دائمًا.
   * وبلا تمريره يُنشأ صفّ المالك بـ`is_admin = false`، فتتباعد قاعدة البيانات
   * عن `getSession()` في أول حساب مالكٍ بالبريد.
   */
  email: string | null = null,
): Promise<AppUser> {
  const normalizedPhone = phone ? normalizePhone(phone) : null
  if (normalizedPhone && !/^5\d{8}$/.test(normalizedPhone)) throw new Error('A verified Saudi mobile number is required')

  const { data, error } = await getSupabaseAdmin()
    .rpc('upsert_clerk_user', {
      p_clerk_user_id: clerkUserId,
      p_phone: normalizedPhone,
      p_name: name.trim().slice(0, 80),
      p_is_admin: isPlatformAdmin({ phone: normalizedPhone, clerkUserId, email }),
    })
    .single()
  if (!normalizedPhone && error?.message.includes('Invalid verified Saudi phone number')) {
    throw new SupabaseMigrationRequiredError()
  }
  throwIfError(error)
  if (!data) throw new Error('Supabase did not return the Clerk-linked user')
  return toAppUser(data)
}

export async function submitInspectorApplication(userId: string, application: InspectorApplicationInput) {
  const { data, error } = await getSupabaseAdmin()
    .rpc('submit_inspector_application', {
      p_user_id: userId,
      p_full_name: application.fullName,
      p_national_id: application.nationalId,
      p_phone: application.phone,
      p_age: application.age,
      p_experience_years: application.experienceYears,
      p_experience_details: application.experienceDetails,
      p_has_certificates: application.hasCertificates,
      p_qualification: application.qualification,
      p_cities: application.cities,
      p_specialties: application.specialties,
      p_availability: application.availability,
      p_has_equipment: application.hasEquipment,
      p_notes: application.notes,
      p_email: application.email,
    })
    .single()
  if (error?.code === 'PGRST202' && error.message.includes('submit_inspector_application')) {
    throw new SupabaseInspectorApplicationsMigrationRequiredError()
  }
  throwIfError(error)
  if (!data) return null
  return toAppUser(data)
}

/**
 * Public (account-less) inspector application — the recruitment path.
 *
 * The applicant only provides an email address and a mobile number; no Clerk
 * account is created at submit time. The row lands with `user_id = null`, and
 * the account is linked later when someone signs in with the same *verified*
 * email after the application is approved (`claimApprovedInspectorApplication`).
 *
 * Known business-rule failures come back from the RPC as raised exception
 * messages; they are mapped to a typed reason instead of thrown so the route can
 * answer with a specific Arabic message and the right status code.
 */
export type PublicApplicationOutcome =
  | { ok: true; application: InspectorApplicationRow }
  | {
      ok: false
      reason: 'application_exists' | 'phone_in_use' | 'national_id_in_use' | 'invalid_email' | 'migration_required' | 'failed'
    }

export async function submitPublicInspectorApplication(
  application: InspectorApplicationInput,
): Promise<PublicApplicationOutcome> {
  const { data, error } = await getSupabaseAdmin()
    .rpc('submit_public_inspector_application', {
      p_full_name: application.fullName,
      p_email: application.email,
      p_phone: application.phone,
      p_national_id: application.nationalId,
      p_age: application.age,
      p_experience_years: application.experienceYears,
      p_experience_details: application.experienceDetails,
      p_has_certificates: application.hasCertificates,
      p_qualification: application.qualification,
      p_cities: application.cities,
      p_specialties: application.specialties,
      p_availability: application.availability,
      p_has_equipment: application.hasEquipment,
      p_notes: application.notes,
    })
    .single()

  if (error) {
    const message = error.message ?? ''
    if (message.includes('application_exists')) return { ok: false, reason: 'application_exists' }
    if (message.includes('phone_in_use')) return { ok: false, reason: 'phone_in_use' }
    if (message.includes('national_id_in_use')) return { ok: false, reason: 'national_id_in_use' }
    if (message.includes('invalid_email')) return { ok: false, reason: 'invalid_email' }
    // PGRST202 = function absent from the schema cache; 42703 = column absent.
    // Both mean the migration that introduces the public path has not run yet.
    if (
      error.code === 'PGRST202' ||
      error.code === '42703' ||
      /could not find the function|submit_public_inspector_application|column .* does not exist/i.test(message)
    ) {
      return { ok: false, reason: 'migration_required' }
    }
    console.error('submit_public_inspector_application_failed', error)
    return { ok: false, reason: 'failed' }
  }
  if (!data) return { ok: false, reason: 'failed' }
  return { ok: true, application: data as InspectorApplicationRow }
}

/**
 * Inspector applications, newest first.
 *
 * The table only exists once `20261001000004_inspector_applications.sql` has
 * been applied. Until then this returns an empty list rather than throwing, so
 * the admin console renders normally and can tell the operator what is missing.
 */
export async function listInspectorApplications() {
  const { data, error } = await getSupabaseAdmin()
    .from('inspector_applications')
    .select('*')
    .order('submitted_at', { ascending: false })
    .limit(500)
  if (isMissingRelationError(error)) return [] as InspectorApplicationRow[]
  throwIfError(error)
  return (data ?? []) as InspectorApplicationRow[]
}

/** True when the inspector-applications migration has not been applied yet. */
export async function inspectorApplicationsTableExists(): Promise<boolean> {
  const { error } = await getSupabaseAdmin()
    .from('inspector_applications')
    .select('user_id', { count: 'exact', head: true })
  return !isMissingRelationError(error)
}

/**
 * True once the public-recruitment migration
 * (`20261218000000_public_inspector_applications.sql`) is applied: the table
 * has `email` and `status`, and the account-less RPC exists.
 *
 * The admin inbox uses this to explain why guest applications cannot be shown
 * or reviewed instead of silently rendering empty columns.
 */
export async function inspectorApplicationsPublicSchemaReady(): Promise<boolean> {
  const { error } = await getSupabaseAdmin()
    .from('inspector_applications')
    .select('id, email, status', { count: 'exact', head: true })
  if (!error) return true
  if (error.code === '42703' || /column .* does not exist/i.test(error.message ?? '')) return false
  return !isMissingRelationError(error)
}

export type ReviewApplicationOutcome =
  | { ok: true; linkedUserId: string | null }
  | { ok: false; reason: 'not_found' | 'migration_required' | 'failed' }

/**
 * Records a decision on an application row and, when the row is linked to an
 * account, applies the same decision to that account.
 *
 * Guest applications (`user_id` is null) are decided on the row alone: approval
 * authorises the email address, and the account is created/approved later when
 * the applicant signs in with that verified email — see
 * `claimApprovedInspectorApplication`.
 */
export async function reviewInspectorApplication(input: {
  applicationId: string
  decision: 'approved' | 'rejected'
  actorId: string
  note?: string
}): Promise<ReviewApplicationOutcome> {
  const admin = getSupabaseAdmin()
  const { data: application, error } = await admin
    .from('inspector_applications')
    .select('id, user_id')
    .eq('id', input.applicationId)
    .maybeSingle()

  if (error) {
    if (error.code === '42703' || /column .* does not exist/i.test(error.message ?? '') || isMissingRelationError(error)) {
      return { ok: false, reason: 'migration_required' }
    }
    throwIfError(error)
  }
  if (!application) return { ok: false, reason: 'not_found' }

  const linkedUserId = application.user_id ?? null
  if (linkedUserId) {
    // `setInspectorStatus` refuses admin rows and returns null for them; the
    // decision is still recorded on the application row below.
    await setInspectorStatus(linkedUserId, input.decision, input.actorId)
  }

  const { error: updateError } = await admin
    .from('inspector_applications')
    .update({
      status: input.decision,
      reviewed_at: new Date().toISOString(),
      reviewed_by: input.actorId,
      decision_note: (input.note ?? '').trim().slice(0, 500),
    })
    .eq('id', input.applicationId)

  if (updateError) {
    if (updateError.code === '42703' || /column .* does not exist/i.test(updateError.message ?? '')) {
      return { ok: false, reason: 'migration_required' }
    }
    throwIfError(updateError)
  }

  return { ok: true, linkedUserId }
}

/**
 * Auto-activation on first sign-in.
 *
 * Recruitment no longer creates an account: an applicant submits an email and a
 * mobile number, and — once approved — is activated the first time they sign in
 * with that same **verified** email. The link is deliberately conservative:
 *
 *  - only `approved` applications qualify (a pending or rejected one never
 *    promotes an account);
 *  - the email must be one Clerk verified (`emailOfClerkUser`), never a typed
 *    address;
 *  - an application already linked to a different account is left alone;
 *  - admins are skipped, so an owner/admin row can never be rewritten by a
 *    matching application.
 *
 * Returns the updated user when a link happened, otherwise the user unchanged.
 * Every failure path degrades to "no link" so a missing migration cannot break
 * sign-in.
 */
export async function claimApprovedInspectorApplication(user: AppUser, email: string): Promise<AppUser> {
  if (!email || user.role === 'admin' || user.inspectorStatus === 'approved') return user
  const normalized = email.trim().toLowerCase()
  if (!normalized) return user

  const admin = getSupabaseAdmin()
  const { data: application, error } = await admin
    .from('inspector_applications')
    .select('id, user_id, status')
    .eq('email', normalized)
    .eq('status', 'approved')
    .order('submitted_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error || !application) return user
  if (application.user_id && application.user_id !== user.id) return user

  if (!application.user_id) {
    const { error: linkError } = await admin
      .from('inspector_applications')
      .update({ user_id: user.id })
      .eq('id', application.id)
      .is('user_id', null)
    // 23505 = the account already has its own application row; approving the
    // account below still works because `setInspectorStatus` reads by user_id.
    if (linkError && linkError.code !== '23505') return user
  }

  try {
    const updated = await setInspectorStatus(user.id, 'approved', user.id)
    return updated ?? user
  } catch (error) {
    console.error('claimApprovedInspectorApplication_failed', error)
    return user
  }
}

/**
 * Applies an inspector decision to an account.
 *
 * ── `'none'` is a decision, not a no-op ─────────────────────────────────────
 *
 * This used to open with `if (status === 'none') return null`, which made the
 * removal operation unreachable: the caller saw `null`, reported «المستخدم غير
 * موجود أو محمي», and the account stayed on the roster forever. There was no
 * way — in the console or in SQL — to take a decided account off the roster.
 * `'none'` now performs that removal: the account returns to `customer` and
 * drops out of `isRosterMember`. It is reversible, because the application row
 * is left untouched and the account can re-apply.
 *
 * The `.neq('role', 'admin')` guard below is what makes any of this safe, and
 * it is why the roster must never list an admin: a rule that refuses an action
 * should not be shown a row it refuses. It also means `'none'` cannot be used
 * to demote the last admin.
 */
export async function setInspectorStatus(userId: string, status: InspectorStatus, actorId: string) {
  let applicationCities: string[] | undefined
  if (status === 'approved') {
    const { data: application, error: applicationError } = await getSupabaseAdmin()
      .from('inspector_applications')
      .select('cities')
      .eq('user_id', userId)
      .maybeSingle()
    // Approving must still work when the applications table is absent — the
    // cities are simply carried over from the profile instead.
    if (!isMissingRelationError(applicationError)) {
      throwIfError(applicationError)
      applicationCities = application?.cities
    }
  }

  const updates = {
    inspector_status: status,
    role: status === 'approved' ? 'inspector' as const : 'customer' as const,
    is_online: false,
    ...(applicationCities ? { inspector_cities: applicationCities } : {}),
  }
  const { data, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .update(updates)
    .eq('id', userId)
    .neq('role', 'admin')
    .select('*')
    .maybeSingle()
  throwIfError(error)
  if (!data) return null

  const { error: auditError } = await getSupabaseAdmin().from('audit_events').insert({
    actor_id: actorId,
    event_type: 'inspector.status_changed',
    resource_type: 'user',
    resource_id: userId,
    metadata: { status },
  })
  throwIfError(auditError)
  return toAppUser(data)
}

export type AssignableRole = 'customer' | 'inspector' | 'admin'

export type RoleChangeOutcome =
  | { ok: true; user: AppUser }
  | {
      ok: false
      reason: 'invalid_role' | 'not_found' | 'self' | 'protected_target' | 'owner_only' | 'last_admin'
    }

async function countAdmins() {
  const { count, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .select('*', { count: 'exact', head: true })
    .eq('role', 'admin')
  throwIfError(error)
  return count ?? 0
}

async function applicationCities(userId: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('inspector_applications')
    .select('cities')
    .eq('user_id', userId)
    .maybeSingle()
  if (isMissingRelationError(error)) return undefined
  throwIfError(error)
  return data?.cities as string[] | undefined
}

/**
 * Changes an account's role from the admin console.
 *
 * The guardrails here are the difference between a useful tool and a foot-gun:
 *  - an admin cannot change their own role, so nobody can demote themselves out
 *    of the panel by accident;
 *  - owner accounts (from ADMIN_OWNER_*) are untouchable through the UI;
 *  - granting or revoking `admin` is restricted to owners;
 *  - the last remaining admin can never be demoted, so the platform cannot end
 *    up with nobody able to administer it.
 */
export async function setUserRole(input: {
  userId: string
  role: AssignableRole
  actor: { id: string; isOwner: boolean }
}): Promise<RoleChangeOutcome> {
  const { userId, role, actor } = input
  if (role !== 'customer' && role !== 'inspector' && role !== 'admin') {
    return { ok: false, reason: 'invalid_role' }
  }
  if (userId === actor.id) return { ok: false, reason: 'self' }

  const { data: target, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  throwIfError(error)
  if (!target) return { ok: false, reason: 'not_found' }

  /**
   * ⚠️ الحماية هنا **لا تغطّي المالك بالبريد**، وهذا حدّ معروف لا سهو.
   *
   * `user_profiles` لا تحمل عمود بريد (تحقّق: لا ذكر لـ`email` في
   * `supabase/`)، فصفّ المالك لا يمكن مطابقته بالبريد من قاعدة البيانات.
   * والأثر محدود ومقصود: تغيير `role` في الصفّ لا ينزع عنه الملكية، لأن
   * `getSession()` يشتقّ الدور من **الهوية الحيّة** لا من الصفّ. يبقى الصفّ
   * مصدرًا لـ`inspector_status` والاسم فقط.
   */
  if (isPlatformOwner({ phone: target.phone, clerkUserId: target.clerk_user_id })) {
    return { ok: false, reason: 'protected_target' }
  }

  const touchesAdmin = target.role === 'admin' || role === 'admin'
  if (touchesAdmin && !actor.isOwner) return { ok: false, reason: 'owner_only' }

  if (target.role === 'admin' && role !== 'admin') {
    if ((await countAdmins()) <= 1) return { ok: false, reason: 'last_admin' }
  }

  const updates: Partial<{
    role: AssignableRole
    is_online: boolean
    inspector_status: InspectorStatus
    inspector_cities: string[]
  }> = { role, is_online: false }
  if (role === 'inspector') {
    // Promoting to inspector without an approved status would hand them a
    // dashboard that cannot load, so approval is implied by the promotion.
    updates.inspector_status = 'approved'
    const cities = await applicationCities(userId)
    if (cities && cities.length > 0) updates.inspector_cities = cities
  } else if (role === 'customer') {
    updates.inspector_status = 'none'
  }

  const { data, error: updateError } = await getSupabaseAdmin()
    .from('user_profiles')
    .update(updates)
    .eq('id', userId)
    .select('*')
    .maybeSingle()
  throwIfError(updateError)
  if (!data) return { ok: false, reason: 'not_found' }

  await logAuditEvent({
    actorId: actor.id,
    eventType: 'admin.user_role_changed',
    resourceType: 'user',
    resourceId: userId,
    metadata: { from: target.role, to: role, actorIsOwner: actor.isOwner },
  })

  return { ok: true, user: toAppUser(data) }
}

/**
 * Saves an inspector's availability toggle and work cities.
 *
 * ── Why the guard is `inspector_status`, not `role` ─────────────────────────
 *
 * This used to filter on `role = 'inspector'` as well. That excluded the one
 * account that most needs it: a platform owner. An owner's row is always
 * `role = 'admin'` — `getSession()` resolves the role with
 * `isAdmin ? … : inspectorStatus === 'approved' ? 'inspector' : 'customer'`, so
 * the admin branch always wins and an owner can never be `'inspector'`.
 *
 * The visible effect was a dashboard that loaded and then refused to save with
 * «غير مصرح»: the route authenticated fine, the UPDATE matched zero rows, this
 * function returned `null`, and the route reported that as a 403.
 *
 * `inspector_status = 'approved'` is the correct and sufficient guard — it is
 * exactly the condition that lets a session use the inspector surface, and it is
 * the same field `isApprovedInspector()` reads for that reason. Keeping `role`
 * as well would re-introduce the exclusion for no gain: a row cannot hold an
 * inspector's profile data without being approved.
 */
export async function updateInspectorProfile(
  userId: string,
  profile: { isOnline: boolean; cities: string[] },
) {
  const { data, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .update({
      is_online: profile.isOnline,
      inspector_cities: profile.cities,
      inspector_profile_updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .eq('inspector_status', 'approved')
    .select('*')
    .maybeSingle()
  throwIfError(error)
  return data ? toAppUser(data) : null
}

export async function platformStats() {
  const users = await listUsers()
  return {
    users: users.length,
    inspectors: users.filter((user) => user.role === 'inspector').length,
    pendingInspectors: users.filter((user) => user.inspectorStatus === 'pending').length,
    admins: users.filter((user) => user.role === 'admin').length,
  }
}

/** Saudi national ID: 10 digits, starts with 1 (citizen) or 2 (resident). */
export function isValidSaudiNationalId(id: string): boolean {
  return /^[12][0-9]{9}$/.test(id)
}

/**
 * Saves the customer's national ID and marks it as verified.
 *
 * The national ID is a soft verification — the user enters it, we store it,
 * and we stamp `national_id_verified_at`. There is no external authority to
 * check it against, and since the OTP wall was removed that is now true of the
 * phone as well: both fields are "verified" on entry, and the only real check
 * either one carries is the uniqueness of the stored value.
 *
 * A unique-partial index on `national_id` prevents duplicates: if another
 * account already holds this ID, the INSERT/UPDATE will fail with a 23505
 * unique violation, which we translate to a `duplicate` reason.
 */
export type NationalIdResult =
  | { ok: true; user: AppUser }
  | { ok: false; reason: 'invalid' | 'duplicate' | 'not_found' }

export async function saveNationalId(userId: string, nationalId: string): Promise<NationalIdResult> {
  const cleaned = nationalId.replace(/\D/g, '')
  if (!isValidSaudiNationalId(cleaned)) return { ok: false, reason: 'invalid' }

  const { data, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .update({
      national_id: cleaned,
      national_id_verified_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select('*')
    .maybeSingle()

  if (error) {
    if (error.code === '23505') return { ok: false, reason: 'duplicate' }
    throwIfError(error)
  }
  if (!data) return { ok: false, reason: 'not_found' }

  await logAuditEvent({
    actorId: userId,
    eventType: 'user.national_id_set',
    resourceType: 'user',
    resourceId: userId,
    metadata: {},
  })

  return { ok: true, user: toAppUser(data) }
}

/**
 * Saves the account's phone number and marks it verified in the same write.
 *
 * ── Why there is no code to check ────────────────────────────────────────────
 *
 * This replaces the OTP wall. The product decision is that typing the number is
 * the whole step: it is stored and `phone_verified` flips in the same UPDATE, so
 * the route gatekeeper (`clearsPhoneGate`) opens on the very next request and no
 * redirect loop is possible.
 *
 * The trade-off is deliberate and worth stating plainly: **nothing here proves
 * the caller owns the number.** Anyone signed in can claim any Saudi mobile that
 * is not already taken. What survives is the property the rest of the product
 * actually leans on — the unique index on `user_profiles.phone` means one number
 * belongs to exactly one account, so an inspector dialling the number on an
 * order still reaches the person who placed it. If ownership ever needs to be
 * real again, it has to come back as device attestation or an OTP, not as a flag.
 *
 * Re-saving the same number is idempotent, and the audit row records that this
 * account cleared the wall without a code.
 */
export type AccountPhoneResult =
  | { ok: true; user: AppUser }
  | { ok: false; reason: 'invalid_phone' | 'duplicate' | 'not_found' }

export async function saveAccountPhone(userId: string, phone: string): Promise<AccountPhoneResult> {
  const normalized = normalizePhone(phone)
  if (!/^5\d{8}$/.test(normalized)) return { ok: false, reason: 'invalid_phone' }

  // `ADMIN_PHONES` / `ADMIN_OWNER_PHONES` turn a stored number into a role, and
  // nothing in this function proves the caller owns the number. So a listed number
  // can never be *claimed* here: it only reaches a profile from a phone Clerk
  // itself verified (`upsertUserFromClerk`). An account that already holds it may
  // re-save it. The reply is the ordinary "taken" one, so it does not reveal which
  // numbers are privileged.
  if (isOwnerPhone(normalized) || isAdminPhone(normalized)) {
    const current = await getUserById(userId)
    if (!current) return { ok: false, reason: 'not_found' }
    if (current.phone !== normalized) return { ok: false, reason: 'duplicate' }
  }

  const { data, error } = await getSupabaseAdmin()
    .from('user_profiles')
    .update({
      phone: normalized,
      phone_verified: true,
      phone_verified_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select('*')
    .maybeSingle()

  if (error) {
    // 23505 = unique_violation, here always the unique index on `phone`.
    if (error.code === '23505') return { ok: false, reason: 'duplicate' }
    throwIfError(error)
  }
  if (!data) return { ok: false, reason: 'not_found' }

  await logAuditEvent({
    actorId: userId,
    eventType: 'user.phone_saved',
    resourceType: 'user',
    resourceId: userId,
    metadata: { verifiedWithoutOtp: true },
  })

  return { ok: true, user: toAppUser(data) }
}
