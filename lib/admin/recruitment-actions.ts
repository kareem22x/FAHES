'use server'

import { revalidatePath } from 'next/cache'
import {
  ADMIN_LIMITS,
  actionError,
  auditAdminAction,
  requireAdminAction,
} from '@/lib/admin/rbac'
import {
  CONTRACT_STATUSES,
  CONTRACT_ERRORS,
  validateContract,
  type ContractStatus,
} from '@/lib/admin/recruitment-rules'
import { createContract, setContractStatus, updateContract } from '@/lib/admin/recruitment'

/**
 * Server actions for the recruitment / contracts module.
 *
 * Each action re-runs the same pure validation as the form, checks the status
 * transition against the shared transition table, and appends an audit entry —
 * a contract is a legal document, so every creation, edit and status change is
 * traceable.
 */

export type ContractActionState = {
  ok: boolean
  message: string
  contractId?: string
} | null

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}

function valuesFromFormData(formData: FormData) {
  return validateContract({
    inspectorName: text(formData, 'inspectorName'),
    nationalId: text(formData, 'nationalId'),
    phone: text(formData, 'phone'),
    email: text(formData, 'email'),
    city: text(formData, 'city'),
    contractType: text(formData, 'contractType'),
    startDate: text(formData, 'startDate'),
    endDate: text(formData, 'endDate'),
    feeModel: text(formData, 'feeModel'),
    feeAmount: text(formData, 'feeAmount'),
    feePercent: text(formData, 'feePercent'),
    cities: text(formData, 'cities'),
    scope: text(formData, 'scope'),
    clauses: text(formData, 'clauses'),
    notes: text(formData, 'notes'),
  })
}

function refreshRecruitment(contractId?: string) {
  for (const path of [
    '/admin/recruitment',
    '/admin/recruitment/contracts/new',
    '/inspector/dashboard',
    '/admin',
    ...(contractId ? [`/admin/recruitment/contracts/${contractId}`] : []),
  ]) {
    revalidatePath(path)
  }
}

export async function createContractAction(
  _prev: ContractActionState,
  formData: FormData,
): Promise<ContractActionState> {
  try {
    const { session } = await requireAdminAction('admin.contract_create', ADMIN_LIMITS.sensitive)
    const parsed = valuesFromFormData(formData)
    if (!parsed.ok) return { ok: false, message: parsed.error }

    const inspectorUserIdRaw = text(formData, 'inspectorUserId')
    const applicationIdRaw = text(formData, 'applicationId')

    const outcome = await createContract(parsed.value, {
      actorId: session.sub,
      inspectorUserId: UUID_RE.test(inspectorUserIdRaw) ? inspectorUserIdRaw : null,
      applicationId: UUID_RE.test(applicationIdRaw) ? applicationIdRaw : null,
    })

    if (!outcome.ok) {
      if (outcome.reason === 'migration_required') {
        return {
          ok: false,
          message: 'جدول العقود غير مُنشأ بعد. شغّل الترحيل 20261219000000_inspector_contracts.sql في محرر SQL.',
        }
      }
      return { ok: false, message: 'تعذر حفظ العقد. حاول مرة أخرى.' }
    }

    await auditAdminAction(session, 'admin.contract_created', 'contract', outcome.contract.id, {
      contractNumber: outcome.contract.contractNumber,
      inspectorName: outcome.contract.inspectorName,
      contractType: outcome.contract.contractType,
      feeModel: outcome.contract.feeModel,
      feeAmount: outcome.contract.feeAmount,
    })
    refreshRecruitment(outcome.contract.id)
    return {
      ok: true,
      message: `تم إنشاء العقد ${outcome.contract.contractNumber}`,
      contractId: outcome.contract.id,
    }
  } catch (error) {
    return actionError(error) ?? { ok: false, message: 'تعذر تنفيذ الإجراء' }
  }
}

export async function updateContractAction(
  _prev: ContractActionState,
  formData: FormData,
): Promise<ContractActionState> {
  try {
    const { session } = await requireAdminAction('admin.contract_update', ADMIN_LIMITS.sensitive)
    const contractId = text(formData, 'contractId')
    if (!UUID_RE.test(contractId)) return { ok: false, message: 'معرّف العقد غير صالح' }

    const parsed = valuesFromFormData(formData)
    if (!parsed.ok) return { ok: false, message: parsed.error }

    const outcome = await updateContract(contractId, parsed.value)
    if (!outcome.ok) {
      if (outcome.reason === 'migration_required') {
        return { ok: false, message: 'جدول العقود غير مُنشأ بعد. شغّل الترحيل 20261219000000_inspector_contracts.sql.' }
      }
      if (outcome.reason === 'not_found') return { ok: false, message: 'العقد غير موجود' }
      return { ok: false, message: 'تعذر تحديث العقد. حاول مرة أخرى.' }
    }

    await auditAdminAction(session, 'admin.contract_updated', 'contract', contractId, {
      contractNumber: outcome.contract.contractNumber,
      inspectorName: outcome.contract.inspectorName,
    })
    refreshRecruitment(contractId)
    return { ok: true, message: 'تم حفظ التعديلات', contractId }
  } catch (error) {
    return actionError(error) ?? { ok: false, message: 'تعذر تنفيذ الإجراء' }
  }
}

export async function setContractStatusAction(
  _prev: ContractActionState,
  formData: FormData,
): Promise<ContractActionState> {
  try {
    const { session } = await requireAdminAction('admin.contract_status', ADMIN_LIMITS.sensitive)
    const contractId = text(formData, 'contractId')
    const to = text(formData, 'to') as ContractStatus
    if (!UUID_RE.test(contractId)) return { ok: false, message: 'معرّف العقد غير صالح' }
    if (!CONTRACT_STATUSES.includes(to)) return { ok: false, message: 'حالة غير صالحة' }

    const outcome = await setContractStatus({
      id: contractId,
      to,
      actorId: session.sub,
      signedByName: text(formData, 'signedByName'),
    })
    if (!outcome.ok) {
      if (outcome.reason === 'migration_required') {
        return { ok: false, message: 'جدول العقود غير مُنشأ بعد. شغّل الترحيل 20261219000000_inspector_contracts.sql.' }
      }
      if (outcome.reason === 'not_found') return { ok: false, message: 'العقد غير موجود' }
      if (outcome.reason === 'invalid_transition') return { ok: false, message: 'لا يمكن نقل العقد إلى هذه الحالة' }
      return { ok: false, message: 'تعذر تحديث حالة العقد.' }
    }

    await auditAdminAction(session, `admin.contract_${to}`, 'contract', contractId, {
      contractNumber: outcome.contract.contractNumber,
      from: outcome.contract.status,
      to,
    })
    refreshRecruitment(contractId)
    return { ok: true, message: `تم تحديث حالة العقد إلى «${outcome.contract.status}»`, contractId }
  } catch (error) {
    return actionError(error) ?? { ok: false, message: 'تعذر تنفيذ الإجراء' }
  }
}
