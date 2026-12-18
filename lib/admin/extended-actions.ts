'use server'

import { requireAdminAction, requireSuperAdminAction, actionError } from '@/lib/admin/rbac'
import type { AdminTier } from '@/lib/admin/rbac'
import type { AppSession } from '@/lib/auth'
import { getSupabaseAdmin } from '@/lib/supabase/server'
import { logAuditEvent } from '@/lib/audit'
import { isMissingRelationError } from '@/lib/supabase/server'

export type ExtActionState = {
  ok: boolean
  message: string
  reason?: string
  migrationPending?: boolean
}

/**
 * `requireAdminAction` / `requireSuperAdminAction` throw on refusal, but every
 * console form renders `state.message`, so each action needs a value back
 * rather than a rejection. This wraps the throw into a discriminated result and
 * flattens the session down to the `userId` the audit trail wants:
 *
 *   const guard = await adminGuard(() => requireAdminAction('createShowroom'))
 *   if (!guard.ok) return guard.state
 *   … actorId: guard.userId …
 */
async function adminGuard(
  guard: () => Promise<{ session: AppSession; isOwner: boolean; tier: AdminTier }>,
): Promise<
  | { ok: true; userId: string; isOwner: boolean; tier: AdminTier }
  | { ok: false; state: ExtActionState }
> {
  try {
    const { session, isOwner, tier } = await guard()
    return { ok: true, userId: session.sub, isOwner, tier }
  } catch (error) {
    return { ok: false, state: actionError(error) ?? { ok: false, message: 'تعذر تنفيذ الإجراء' } }
  }
}

function missingTable(state: ExtActionState): ExtActionState {
  return { ...state, ok: false, reason: 'migration_pending', message: 'الترحيل لم يُطبّق بعد على قاعدة البيانات', migrationPending: true }
}

/* ════════════════════════════════════════════════════════════════════
 * Violation resolution (Module 9)
 * ════════════════════════════════════════════════════════════════════ */

export async function resolveViolationAction(
  _prev: ExtActionState,
  formData: FormData,
): Promise<ExtActionState> {
  const guard = await adminGuard(() => requireAdminAction('resolveViolation'))
  if (!guard.ok) return guard.state

  const violationId = String(formData.get('violationId') ?? '')
  const note = String(formData.get('note') ?? '').slice(0, 1000)

  if (!violationId) return { ok: false, reason: 'invalid', message: 'معرّف المخالفة مطلوب' }

  const { error } = await getSupabaseAdmin()
    .from('inspector_violations')
    .update({ resolved: true, resolution_note: note, resolved_at: new Date().toISOString() })
    .eq('id', violationId)

  if (isMissingRelationError(error)) return missingTable({ ok: false, reason: 'invalid', message: '' })
  if (error) return { ok: false, reason: 'unknown', message: error.message }

  await logAuditEvent({
    eventType: 'admin.violation_resolved',
    actorId: guard.userId,
    resourceType: 'violation',
    resourceId: violationId,
    metadata: { note },
  })

  return { ok: true, message: 'تم حلّ المخالفة' }
}

/* ════════════════════════════════════════════════════════════════════
 * Kill switch toggle (Module 37) — super admin only
 * ════════════════════════════════════════════════════════════════════ */

export async function toggleKillSwitchAction(
  _prev: ExtActionState,
  formData: FormData,
): Promise<ExtActionState> {
  const guard = await adminGuard(() => requireSuperAdminAction('toggleKillSwitch'))
  if (!guard.ok) return guard.state

  const globalDisabled = formData.get('globalDisabled') === 'true'

  const { error } = await getSupabaseAdmin()
    .from('system_settings')
    .update({
      value: { global_disabled: globalDisabled, disabled_cities: [] },
      updated_at: new Date().toISOString(),
      updated_by: guard.userId,
    })
    .eq('key', 'kill_switch')

  if (isMissingRelationError(error)) return missingTable({ ok: false, reason: 'invalid', message: '' })
  if (error) return { ok: false, reason: 'unknown', message: error.message }

  await logAuditEvent({
    eventType: 'admin.kill_switch_toggled',
    actorId: guard.userId,
    resourceType: 'setting',
    resourceId: 'kill_switch',
    metadata: { globalDisabled },
  })

  return { ok: true, message: globalDisabled ? 'تم تعطيل النظام' : 'تم تفعيل النظام' }
}

