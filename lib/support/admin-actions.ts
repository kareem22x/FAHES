'use server'

import { revalidatePath } from 'next/cache'
import { requireAdminAction, actionError, auditAdminAction } from '@/lib/admin/rbac'
import { createNotification } from '@/lib/notifications/store'
import { getSupabaseAdmin } from '@/lib/supabase/server'
import { getUserById } from '@/lib/user-store'
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  addMessage,
  assignTicket,
  claimTicket,
  createCannedResponse,
  deleteCannedResponse,
  escalateTicket,
  getTicket,
  listCannedResponses,
  markFirstResponse,
  recordEvent,
  unassignTicket,
  updateCannedResponse,
  updateTicketPriority,
  updateTicketStatus,
  type CannedMutationOutcome,
  type EscalationTarget,
  type TicketPriority,
  type TicketStatus,
} from '@/lib/support/store'
import { validateCannedInput } from '@/lib/support/canned-rules'

/**
 * Admin support-console server actions.
 *
 * Every action runs through `requireAdminAction`, which resolves the session,
 * enforces the admin tier and applies the shared rate limit — the console has no
 * unguarded mutation. Each one also writes to `audit_events` (feature 28), so a
 * re-assignment or a message deletion leaves a trail outside the ticket itself.
 */

export type SupportActionState = { ok: boolean; message: string }

/** `actionError` is shared with the rest of the console and may return null. */
function toState(result: { ok: boolean; message: string } | null): SupportActionState {
  return result ?? { ok: false, message: 'تعذر تنفيذ الإجراء' }
}

function ticketIdFrom(formData: FormData): string {
  return String(formData.get('ticketId') ?? '')
}

export async function setTicketStatusAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:status')
    const ticketId = ticketIdFrom(formData)
    const status = String(formData.get('status') ?? '') as TicketStatus
    if (!ticketId || !TICKET_STATUSES.includes(status)) return { ok: false, message: 'بيانات غير صالحة' }

    const changed = await updateTicketStatus(ticketId, session.sub, status)
    if (!changed) return { ok: false, message: 'التذكرة غير موجودة' }

    await auditAdminAction(session, 'support.ticket_status_changed', 'support_ticket', ticketId, { status })
    revalidatePath('/admin/support')
    revalidatePath(`/admin/support/${ticketId}`)
    return { ok: true, message: 'تم تحديث الحالة' }
  } catch (error) {
    return toState(actionError(error))
  }
}

/**
 * Re-triages a ticket.
 *
 * The requester no longer picks a priority — urgency is a judgement the support
 * team makes after reading the ticket, not something a customer should be able to
 * inflate. This is therefore the only way the field changes after creation, and
 * it is why the console needs it: without it every ticket would sit at the
 * `medium` default and the priority filter, the distribution bar and the red SLA
 * highlight would all be inert.
 */
export async function setTicketPriorityAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:priority')
    const ticketId = ticketIdFrom(formData)
    const priority = String(formData.get('priority') ?? '') as TicketPriority
    if (!ticketId || !TICKET_PRIORITIES.includes(priority)) return { ok: false, message: 'بيانات غير صالحة' }

    const changed = await updateTicketPriority(ticketId, session.sub, priority)
    if (!changed) return { ok: false, message: 'التذكرة غير موجودة' }

    await auditAdminAction(session, 'support.ticket_priority_changed', 'support_ticket', ticketId, { priority })
    revalidatePath('/admin/support')
    revalidatePath(`/admin/support/${ticketId}`)
    return { ok: true, message: 'تم تحديث الأولوية' }
  } catch (error) {
    return toState(actionError(error))
  }
}

export async function claimTicketAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:claim')
    const ticketId = ticketIdFrom(formData)
    if (!ticketId) return { ok: false, message: 'بيانات غير صالحة' }

    const verdict = await claimTicket(ticketId, session.sub)
    if (verdict !== 'ok') {
      const messages: Record<string, string> = {
        already_assigned: 'التذكرة مسندة إلى موظف آخر',
        closed: 'التذكرة مغلقة',
        not_found: 'التذكرة غير موجودة',
        unavailable: 'نظام التذاكر غير مهيأ',
      }
      return { ok: false, message: messages[verdict] ?? 'تعذر إسناد التذكرة' }
    }

    await auditAdminAction(session, 'support.ticket_claimed', 'support_ticket', ticketId, {})
    revalidatePath('/admin/support')
    revalidatePath(`/admin/support/${ticketId}`)
    return { ok: true, message: 'تم إسناد التذكرة إليك' }
  } catch (error) {
    return toState(actionError(error))
  }
}

/**
 * Transfers a ticket to another staff member — or back to the unassigned pool
 * when `adminId` is empty.
 *
 * This is the "تحويل إلى موظف آخر" control in the ticket workspace. It existed
 * only as a server action with no UI, so in practice a ticket could be claimed
 * but never handed to a colleague. Three guards keep the hand-off honest:
 * the target must be an existing admin account, the transfer is recorded in the
 * audit log, and the new assignee receives an in-app notification pointing at
 * the ticket.
 */
export async function assignTicketAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:assign')
    const ticketId = ticketIdFrom(formData)
    const adminId = String(formData.get('adminId') ?? '')
    if (!ticketId) return { ok: false, message: 'بيانات غير صالحة' }

    const ticket = await getTicket(ticketId)
    if (!ticket) return { ok: false, message: 'التذكرة غير موجودة' }

    // Empty target = hand the ticket back to the unassigned pool.
    if (!adminId) {
      if (ticket.assignedTo === null) return { ok: false, message: 'التذكرة غير مسندة أصلًا' }
      await unassignTicket(ticketId, session.sub)
      await auditAdminAction(session, 'support.ticket_unassigned', 'support_ticket', ticketId, {
        previousAssignee: ticket.assignedTo,
      })
      revalidatePath('/admin/support')
      revalidatePath(`/admin/support/${ticketId}`)
      return { ok: true, message: 'أُعيدت التذكرة إلى قائمة غير المسندة' }
    }

    if (ticket.assignedTo === adminId) {
      return { ok: false, message: 'التذكرة مسندة إلى هذا الموظف بالفعل' }
    }

    const target = await getUserById(adminId)
    if (!target || target.role !== 'admin') {
      return { ok: false, message: 'الموظف المحدد غير موجود أو ليس من فريق الإدارة' }
    }

    const ok = await assignTicket(ticketId, session.sub, adminId)
    if (!ok) return { ok: false, message: 'التذكرة غير موجودة' }

    await auditAdminAction(session, 'support.ticket_assigned', 'support_ticket', ticketId, { adminId })

    if (adminId !== session.sub) {
      await createNotification({
        userId: adminId,
        kind: 'support',
        severity: ticket.priority === 'critical' || ticket.priority === 'high' ? 'warning' : 'info',
        title: 'حُوّلت إليك تذكرة دعم فني',
        body: `${ticket.ticketNumber} — ${ticket.subject}`,
        href: `/admin/support/${ticketId}`,
        metadata: { ticketId, transferredBy: session.sub },
      })
    }

    revalidatePath('/admin/support')
    revalidatePath(`/admin/support/${ticketId}`)
    return { ok: true, message: `تم تحويل التذكرة إلى ${target.name}` }
  } catch (error) {
    return toState(actionError(error))
  }
}

export async function escalateTicketAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:escalate')
    const ticketId = ticketIdFrom(formData)
    const target = String(formData.get('target') ?? '') as EscalationTarget
    const note = String(formData.get('note') ?? '')
    if (!ticketId || (target !== 'admin' && target !== 'operations')) {
      return { ok: false, message: 'بيانات غير صالحة' }
    }

    const ok = await escalateTicket(ticketId, session.sub, target, note)
    if (!ok) return { ok: false, message: 'التذكرة غير موجودة' }

    await auditAdminAction(session, 'support.ticket_escalated', 'support_ticket', ticketId, { target })
    revalidatePath('/admin/support')
    revalidatePath(`/admin/support/${ticketId}`)
    return { ok: true, message: 'تم تصعيد التذكرة' }
  } catch (error) {
    return toState(actionError(error))
  }
}

/** Sends a free-text public reply from an agent, stamping the first response. */
export async function replyToTicketAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:reply')
    const ticketId = ticketIdFrom(formData)
    const body = String(formData.get('body') ?? '').trim()
    if (!ticketId || !body) return { ok: false, message: 'اكتب الرد أولًا' }

    const message = await addMessage({
      ticketId,
      authorId: session.sub,
      authorRole: 'admin',
      body,
      isInternal: false,
    })
    if (!message) return { ok: false, message: 'نظام التذاكر غير مهيأ' }

    await markFirstResponse(ticketId)
    await auditAdminAction(session, 'support.reply_sent', 'support_ticket', ticketId, {})
    revalidatePath(`/admin/support/${ticketId}`)
    return { ok: true, message: 'أُرسل الرد' }
  } catch (error) {
    return toState(actionError(error))
  }
}

export async function addInternalNoteAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:note')
    const ticketId = ticketIdFrom(formData)
    const body = String(formData.get('body') ?? '').trim()
    if (!ticketId || !body) return { ok: false, message: 'اكتب الملاحظة أولًا' }

    const message = await addMessage({
      ticketId,
      authorId: session.sub,
      authorRole: 'admin',
      body,
      isInternal: true,
    })
    if (!message) return { ok: false, message: 'نظام التذاكر غير مهيأ' }

    revalidatePath(`/admin/support/${ticketId}`)
    return { ok: true, message: 'أُضيفت الملاحظة الداخلية' }
  } catch (error) {
    return toState(actionError(error))
  }
}

export async function replyWithCannedAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:reply')
    const ticketId = ticketIdFrom(formData)
    const cannedId = String(formData.get('cannedId') ?? '')
    if (!ticketId || !cannedId) return { ok: false, message: 'بيانات غير صالحة' }

    const canned = await listCannedResponses()
    const selected = canned.find((item) => item.id === cannedId)
    if (!selected) return { ok: false, message: 'الرد الجاهز غير موجود' }

    const message = await addMessage({
      ticketId,
      authorId: session.sub,
      authorRole: 'admin',
      body: selected.body,
      isInternal: false,
    })
    if (!message) return { ok: false, message: 'نظام التذاكر غير مهيأ' }

    await markFirstResponse(ticketId)
    await auditAdminAction(session, 'support.canned_reply_sent', 'support_ticket', ticketId, {
      label: selected.label,
    })
    revalidatePath(`/admin/support/${ticketId}`)
    return { ok: true, message: `أُرسل: ${selected.label}` }
  } catch (error) {
    return toState(actionError(error))
  }
}

/** Bulk operation (feature 35): close, mark read or re-assign many at once. */
export async function bulkTicketAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:bulk')
    const ids = formData.getAll('ids').map(String).filter(Boolean)
    const operation = String(formData.get('operation') ?? '')
    if (ids.length === 0) return { ok: false, message: 'اختر تذكرة واحدة على الأقل' }
    if (ids.length > 50) return { ok: false, message: 'الحد الأقصى ٥٠ تذكرة في العملية' }

    let affected = 0
    for (const id of ids) {
      if (operation === 'close') {
        if (await updateTicketStatus(id, session.sub, 'closed')) affected += 1
      } else if (operation === 'resolve') {
        if (await updateTicketStatus(id, session.sub, 'resolved')) affected += 1
      } else if (operation === 'assign_me') {
        if ((await claimTicket(id, session.sub)) === 'ok') affected += 1
      }
    }

    await auditAdminAction(session, 'support.bulk_operation', 'support_ticket', null, {
      operation,
      requested: ids.length,
      affected,
    })
    revalidatePath('/admin/support')
    return { ok: true, message: `تم تحديث ${affected} تذكرة` }
  } catch (error) {
    return toState(actionError(error))
  }
}

/**
 * Soft-deletes a message. The row is kept with `deleted_at` set so the deletion
 * stays auditable (feature 28) rather than vanishing from the trail.
 */
export async function deleteMessageAction(
  _prev: SupportActionState,
  formData: FormData,
): Promise<SupportActionState> {
  try {
    const { session } = await requireAdminAction('support:delete_message')
    const ticketId = ticketIdFrom(formData)
    const messageId = String(formData.get('messageId') ?? '')
    if (!ticketId || !messageId) return { ok: false, message: 'بيانات غير صالحة' }

    const { error } = await getSupabaseAdmin()
      .from('support_ticket_messages')
      .update({ deleted_at: new Date().toISOString(), deleted_by: session.sub })
      .eq('id', messageId)
      .eq('ticket_id', ticketId)
    if (error) throw new Error(error.message)

    await recordEvent(ticketId, session.sub, 'message_deleted', null, messageId)
    await auditAdminAction(session, 'support.message_deleted', 'support_ticket', ticketId, { messageId })
    revalidatePath(`/admin/support/${ticketId}`)
    return { ok: true, message: 'حُذفت الرسالة' }
  } catch (error) {
    return toState(actionError(error))
  }
}

/* ── Canned responses (saved replies) CRUD ─────────────────────────────────
 * Agents previously could only pick from whatever rows the migration seeded —
 * there was no way to add a reply for a recurring question. These three
 * actions back the manager at /admin/support/canned-responses. Validation runs
 * twice: here (authoritative) and in the client form (instant feedback).
 */

export type CannedActionState = { ok: boolean; message: string; savedId?: string } | null

function cannedOutcomeMessage(outcome: CannedMutationOutcome, success: string): { ok: boolean; message: string } {
  if (outcome.ok) return { ok: true, message: success }
  switch (outcome.reason) {
    case 'not_found':
      return { ok: false, message: 'الرد الجاهز غير موجود' }
    case 'duplicate':
      return { ok: false, message: 'يوجد رد جاهز بالعنوان نفسه' }
    case 'migration_required':
      return { ok: false, message: 'جدول الردود الجاهزة غير مُنشأ بعد. شغّل ترحيل الدعم الفني أولًا.' }
    default:
      return { ok: false, message: 'تعذر حفظ الرد الجاهز' }
  }
}

export async function createCannedResponseAction(
  _prev: CannedActionState,
  formData: FormData,
): Promise<CannedActionState> {
  try {
    const { session } = await requireAdminAction('support:canned_manage')
    const parsed = validateCannedInput({
      label: formData.get('label'),
      body: formData.get('body'),
      category: formData.get('category'),
    })
    if (!parsed.ok) return { ok: false, message: parsed.error }

    const outcome = await createCannedResponse(parsed.value)
    const result = cannedOutcomeMessage(outcome, 'أُضيف الرد الجاهز')
    if (!outcome.ok) return result

    await auditAdminAction(session, 'support.canned_created', 'support_canned_response', outcome.id, {
      label: parsed.value.label,
    })
    revalidatePath('/admin/support/canned-responses')
    revalidatePath('/admin/support')
    return { ...result, savedId: outcome.id }
  } catch (error) {
    return toState(actionError(error))
  }
}

export async function updateCannedResponseAction(
  _prev: CannedActionState,
  formData: FormData,
): Promise<CannedActionState> {
  try {
    const { session } = await requireAdminAction('support:canned_manage')
    const id = String(formData.get('id') ?? '')
    if (!id) return { ok: false, message: 'بيانات غير صالحة' }
    const parsed = validateCannedInput({
      label: formData.get('label'),
      body: formData.get('body'),
      category: formData.get('category'),
    })
    if (!parsed.ok) return { ok: false, message: parsed.error }

    const outcome = await updateCannedResponse(id, parsed.value)
    const result = cannedOutcomeMessage(outcome, 'حُفظ التعديل')
    if (!outcome.ok) return result

    await auditAdminAction(session, 'support.canned_updated', 'support_canned_response', id, {
      label: parsed.value.label,
    })
    revalidatePath('/admin/support/canned-responses')
    revalidatePath('/admin/support')
    return result
  } catch (error) {
    return toState(actionError(error))
  }
}

export async function deleteCannedResponseAction(
  _prev: CannedActionState,
  formData: FormData,
): Promise<CannedActionState> {
  try {
    const { session } = await requireAdminAction('support:canned_manage')
    const id = String(formData.get('id') ?? '')
    if (!id) return { ok: false, message: 'بيانات غير صالحة' }

    const outcome = await deleteCannedResponse(id)
    const result = cannedOutcomeMessage(outcome, 'حُذف الرد الجاهز')
    if (!outcome.ok) return result

    await auditAdminAction(session, 'support.canned_deleted', 'support_canned_response', id, {})
    revalidatePath('/admin/support/canned-responses')
    revalidatePath('/admin/support')
    return result
  } catch (error) {
    return toState(actionError(error))
  }
}
