import 'server-only'
import { getSupabaseAdmin, isMissingRelationError } from '@/lib/supabase/server'
import { listUsers } from '@/lib/user-store'
import { listInspectorApplications } from '@/lib/user-store'
import {
  canTransition,
  normalizeClauses,
  type ContractClause,
  type ContractStatus,
  type ContractType,
  type ContractValues,
  type FeeModel,
} from '@/lib/admin/recruitment-rules'

/**
 * Server data access for the recruitment / inspector-contract module.
 *
 * Everything here is server-only and uses the service-role client. The page
 * and the server actions guard access (`requireAdminPage` / `requireAdminAction`);
 * this module does not re-check roles, exactly like the other admin stores.
 */

export type ContractRecord = {
  id: string
  contractNumber: string
  inspectorUserId: string | null
  applicationId: string | null
  inspectorName: string
  nationalId: string
  phone: string
  email: string
  city: string
  contractType: ContractType
  startDate: string
  endDate: string | null
  feeModel: FeeModel
  feeAmount: number
  feePercent: number | null
  cities: string[]
  scope: string
  clauses: ContractClause[]
  notes: string
  status: ContractStatus
  signedAt: string | null
  signedByName: string
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export type ContractCandidate = {
  /** Stable option value: `inspector:<userId>` or `application:<applicationId>`. */
  key: string
  source: 'inspector' | 'application'
  label: string
  statusLabel: string
  userId: string | null
  applicationId: string | null
  inspectorName: string
  nationalId: string
  phone: string
  email: string
  city: string
  cities: string[]
  scope: string
}

type ContractRow = {
  id: string
  contract_number: string
  inspector_user_id: string | null
  application_id: string | null
  inspector_name: string
  national_id: string | null
  phone: string | null
  email: string | null
  city: string | null
  contract_type: string
  start_date: string
  end_date: string | null
  fee_model: string
  fee_amount: number | string | null
  fee_percent: number | string | null
  cities: string[] | null
  scope: string | null
  clauses: unknown
  notes: string | null
  status: string
  signed_at: string | null
  signed_by_name: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isMissingContractSchema(error: { code?: string | null; message?: string | null } | null | undefined) {
  if (!error) return false
  if (isMissingRelationError(error)) return true
  return error.code === '42703' || /column .* does not exist/i.test(error.message ?? '')
}

function toRecord(row: ContractRow): ContractRecord {
  return {
    id: row.id,
    contractNumber: row.contract_number,
    inspectorUserId: row.inspector_user_id,
    applicationId: row.application_id,
    inspectorName: row.inspector_name,
    nationalId: row.national_id ?? '',
    phone: row.phone ?? '',
    email: row.email ?? '',
    city: row.city ?? '',
    contractType: (row.contract_type as ContractType) ?? 'service',
    startDate: row.start_date,
    endDate: row.end_date,
    feeModel: (row.fee_model as FeeModel) ?? 'per_inspection',
    feeAmount: Number(row.fee_amount ?? 0),
    feePercent: row.fee_percent === null || row.fee_percent === undefined ? null : Number(row.fee_percent),
    cities: row.cities ?? [],
    scope: row.scope ?? '',
    clauses: normalizeClauses(row.clauses),
    notes: row.notes ?? '',
    status: (row.status as ContractStatus) ?? 'draft',
    signedAt: row.signed_at,
    signedByName: row.signed_by_name ?? '',
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** True once `20261219000000_inspector_contracts.sql` is applied. */
export async function contractsTableReady(): Promise<boolean> {
  const { error } = await getSupabaseAdmin()
    .from('inspector_contracts')
    .select('id', { count: 'exact', head: true })
  return !isMissingContractSchema(error)
}

/** Contracts newest first; empty when the migration is still pending. */
export async function listContracts(limit = 200): Promise<ContractRecord[]> {
  const { data, error } = await getSupabaseAdmin()
    .from('inspector_contracts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (isMissingContractSchema(error)) return []
  if (error) throw new Error(`contracts_read_failed: ${error.message}`)
  return ((data ?? []) as ContractRow[]).map(toRecord)
}

export async function getContract(id: string): Promise<ContractRecord | null> {
  if (!UUID_RE.test(id)) return null
  const { data, error } = await getSupabaseAdmin()
    .from('inspector_contracts')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (isMissingContractSchema(error)) return null
  if (error) throw new Error(`contract_read_failed: ${error.message}`)
  return data ? toRecord(data as ContractRow) : null
}

/** The latest contract for an inspector account (used by the inspector panel). */
export async function getLatestContractForInspector(userId: string): Promise<ContractRecord | null> {
  if (!UUID_RE.test(userId)) return null
  const { data, error } = await getSupabaseAdmin()
    .from('inspector_contracts')
    .select('*')
    .eq('inspector_user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (isMissingContractSchema(error)) return null
  if (error) {
    console.error('contract_for_inspector_failed', error.message)
    return null
  }
  return data ? toRecord(data as ContractRow) : null
}

export type ContractMutationOutcome =
  | { ok: true; contract: ContractRecord }
  | { ok: false; reason: 'migration_required' | 'not_found' | 'invalid_transition' | 'failed'; message?: string }

export async function createContract(
  values: ContractValues,
  options: { actorId: string; inspectorUserId?: string | null; applicationId?: string | null },
): Promise<ContractMutationOutcome> {
  const { data, error } = await getSupabaseAdmin()
    .from('inspector_contracts')
    .insert({
      inspector_user_id: options.inspectorUserId ?? null,
      application_id: options.applicationId ?? null,
      inspector_name: values.inspectorName,
      national_id: values.nationalId,
      phone: values.phone,
      email: values.email,
      city: values.city,
      contract_type: values.contractType,
      start_date: values.startDate,
      end_date: values.endDate,
      fee_model: values.feeModel,
      fee_amount: values.feeAmount,
      fee_percent: values.feePercent,
      cities: values.cities,
      scope: values.scope,
      clauses: values.clauses,
      notes: values.notes,
      status: 'draft',
      created_by: options.actorId,
    })
    .select('*')
    .single()

  if (error) {
    if (isMissingContractSchema(error)) return { ok: false, reason: 'migration_required' }
    console.error('contract_create_failed', error.message)
    return { ok: false, reason: 'failed', message: error.message }
  }
  return { ok: true, contract: toRecord(data as ContractRow) }
}

export async function updateContract(
  id: string,
  values: ContractValues,
): Promise<ContractMutationOutcome> {
  if (!UUID_RE.test(id)) return { ok: false, reason: 'not_found' }
  const { data, error } = await getSupabaseAdmin()
    .from('inspector_contracts')
    .update({
      inspector_name: values.inspectorName,
      national_id: values.nationalId,
      phone: values.phone,
      email: values.email,
      city: values.city,
      contract_type: values.contractType,
      start_date: values.startDate,
      end_date: values.endDate,
      fee_model: values.feeModel,
      fee_amount: values.feeAmount,
      fee_percent: values.feePercent,
      cities: values.cities,
      scope: values.scope,
      clauses: values.clauses,
      notes: values.notes,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .maybeSingle()

  if (error) {
    if (isMissingContractSchema(error)) return { ok: false, reason: 'migration_required' }
    console.error('contract_update_failed', error.message)
    return { ok: false, reason: 'failed', message: error.message }
  }
  if (!data) return { ok: false, reason: 'not_found' }
  return { ok: true, contract: toRecord(data as ContractRow) }
}

export async function setContractStatus(input: {
  id: string
  to: ContractStatus
  actorId: string
  signedByName?: string
}): Promise<ContractMutationOutcome> {
  const current = await getContract(input.id)
  if (!current) return { ok: false, reason: 'not_found' }
  if (!canTransition(current.status, input.to)) return { ok: false, reason: 'invalid_transition' }

  const now = new Date().toISOString()
  const patch: {
    status: ContractStatus
    updated_at: string
    signed_at?: string
    signed_by_name?: string
  } = {
    status: input.to,
    updated_at: now,
  }
  if (input.to === 'signed') {
    patch.signed_at = now
    patch.signed_by_name = (input.signedByName ?? '').trim().slice(0, 120) || current.inspectorName
  }

  const { data, error } = await getSupabaseAdmin()
    .from('inspector_contracts')
    .update(patch)
    .eq('id', input.id)
    .select('*')
    .maybeSingle()

  if (error) {
    if (isMissingContractSchema(error)) return { ok: false, reason: 'migration_required' }
    console.error('contract_status_failed', error.message)
    return { ok: false, reason: 'failed', message: error.message }
  }
  if (!data) return { ok: false, reason: 'not_found' }
  return { ok: true, contract: toRecord(data as ContractRow) }
}

/**
 * People a contract can be drafted for: approved inspectors first, then every
 * application row that has not been rejected. Used to prefill the contract form.
 */
export async function listContractCandidates(): Promise<ContractCandidate[]> {
  const [users, applications] = await Promise.all([
    listUsers().catch(() => []),
    listInspectorApplications().catch(() => []),
  ])

  const candidates: ContractCandidate[] = []
  const seenInspector = new Set<string>()

  for (const user of users) {
    const isInspector = user.inspectorStatus === 'approved' || user.role === 'inspector'
    if (!isInspector) continue
    const cities = user.inspectorProfile?.cities ?? []
    candidates.push({
      key: `inspector:${user.id}`,
      source: 'inspector',
      label: user.name,
      statusLabel: user.inspectorStatus === 'approved' ? 'فاحص معتمد' : 'فاحص',
      userId: user.id,
      applicationId: null,
      inspectorName: user.name,
      nationalId: user.nationalId ?? '',
      phone: user.phone ?? '',
      email: '',
      city: cities[0] ?? '',
      cities,
      scope: '',
    })
    seenInspector.add(user.id)
  }

  for (const application of applications) {
    if (application.status === 'rejected') continue
    if (application.user_id && seenInspector.has(application.user_id)) continue
    const cities = application.cities ?? []
    candidates.push({
      key: `application:${application.id ?? application.user_id ?? ''}`,
      source: 'application',
      label: application.full_name || 'متقدم بدون اسم',
      statusLabel: application.status === 'approved' ? 'طلب معتمد' : 'طلب تقديم',
      userId: application.user_id ?? null,
      applicationId: application.id ?? null,
      inspectorName: application.full_name || '',
      nationalId: application.national_id ?? '',
      phone: application.phone ?? '',
      email: application.email ?? '',
      city: cities[0] ?? '',
      cities,
      scope: '',
    })
  }

  return candidates
}
