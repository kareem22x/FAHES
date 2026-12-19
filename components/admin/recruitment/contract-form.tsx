'use client'

import { useActionState, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileSignature, Loader2, Plus, RotateCcw, Save, Trash2, UserRound } from 'lucide-react'
import {
  CONTRACT_TYPES,
  FEE_MODELS,
  contractTypeHints,
  contractTypeLabels,
  defaultClauses,
  feeModelLabels,
  type ContractClause,
  type ContractType,
  type FeeModel,
} from '@/lib/admin/recruitment-rules'
import {
  createContractAction,
  updateContractAction,
  type ContractActionState,
} from '@/lib/admin/recruitment-actions'
import type { ContractCandidate, ContractRecord } from '@/lib/admin/recruitment'

const inputClass = 'admin-input'
const labelClass = 'mb-1.5 block text-[13px] font-semibold text-[#0c1c21]'
const hintClass = 'mt-1 block text-[12px] leading-5 text-[#5c6c71]'

export function ContractForm({
  mode,
  contract,
  candidates,
  today,
  defaultEndDate,
  initialCandidateKey = '',
}: {
  mode: 'create' | 'edit'
  contract?: ContractRecord
  candidates: ContractCandidate[]
  today: string
  defaultEndDate: string
  initialCandidateKey?: string
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState<ContractActionState, FormData>(
    mode === 'create' ? createContractAction : updateContractAction,
    null,
  )

  const initialCandidate = candidates.find((candidate) => candidate.key === initialCandidateKey) ?? null

  const [inspectorName, setInspectorName] = useState(contract?.inspectorName ?? initialCandidate?.inspectorName ?? '')
  const [nationalId, setNationalId] = useState(contract?.nationalId ?? initialCandidate?.nationalId ?? '')
  const [phone, setPhone] = useState(contract?.phone ?? initialCandidate?.phone ?? '')
  const [email, setEmail] = useState(contract?.email ?? initialCandidate?.email ?? '')
  const [city, setCity] = useState(contract?.city ?? initialCandidate?.city ?? '')
  const [citiesText, setCitiesText] = useState(
    contract ? contract.cities.join('، ') : (initialCandidate?.cities ?? []).join('، '),
  )
  const [contractType, setContractType] = useState<ContractType>(contract?.contractType ?? 'service')
  const [startDate, setStartDate] = useState(contract?.startDate ?? today)
  const [endDate, setEndDate] = useState(contract?.endDate ?? defaultEndDate)
  const [feeModel, setFeeModel] = useState<FeeModel>(contract?.feeModel ?? 'per_inspection')
  const [feeAmount, setFeeAmount] = useState(String(contract?.feeAmount ?? 0))
  const [feePercent, setFeePercent] = useState(contract?.feePercent === null || contract?.feePercent === undefined ? '' : String(contract.feePercent))
  const [scope, setScope] = useState(contract?.scope ?? initialCandidate?.scope ?? '')
  const [notes, setNotes] = useState(contract?.notes ?? '')
  const [clauses, setClauses] = useState<ContractClause[]>(
    contract?.clauses?.length ? contract.clauses : defaultClauses(contract?.contractType ?? 'service'),
  )
  const [candidateKey, setCandidateKey] = useState(initialCandidateKey)

  const selectedCandidate = useMemo(
    () => candidates.find((candidate) => candidate.key === candidateKey) ?? null,
    [candidates, candidateKey],
  )

  useEffect(() => {
    if (state?.ok && state.contractId && mode === 'create') {
      router.push(`/admin/recruitment/contracts/${state.contractId}`)
    }
  }, [state, mode, router])

  function applyCandidate(key: string) {
    setCandidateKey(key)
    const candidate = candidates.find((item) => item.key === key)
    if (!candidate) return
    setInspectorName(candidate.inspectorName)
    setNationalId(candidate.nationalId)
    setPhone(candidate.phone)
    setEmail(candidate.email)
    setCity(candidate.city)
    setCitiesText(candidate.cities.join('، '))
    if (candidate.scope) setScope(candidate.scope)
  }

  function changeType(next: ContractType) {
    setContractType(next)
    // Only replace the clause set when the owner has not customised it beyond
    // the previous type's default — avoids wiping hand-written clauses.
    setClauses((current) => {
      const previousDefaults = JSON.stringify(defaultClauses(contractType))
      return JSON.stringify(current) === previousDefaults ? defaultClauses(next) : current
    })
  }

  function updateClause(index: number, patch: Partial<ContractClause>) {
    setClauses((current) => current.map((clause, i) => (i === index ? { ...clause, ...patch } : clause)))
  }

  function removeClause(index: number) {
    setClauses((current) => current.filter((_, i) => i !== index))
  }

  function addClause() {
    setClauses((current) => [...current, { title: '', body: '' }])
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {mode === 'edit' && contract && <input type="hidden" name="contractId" value={contract.id} />}
      <input type="hidden" name="inspectorUserId" value={selectedCandidate?.userId ?? contract?.inspectorUserId ?? ''} />
      <input type="hidden" name="applicationId" value={selectedCandidate?.applicationId ?? contract?.applicationId ?? ''} />
      <input type="hidden" name="clauses" value={JSON.stringify(clauses)} />

      {/* ── Candidate picker (create only) ── */}
      {mode === 'create' && candidates.length > 0 && (
        <section className="admin-panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#0c1c21]">
                <UserRound size={15} className="text-[#8a5e2b]" />
                ابدأ من فاحص أو متقدم
              </h2>
              <p className={hintClass}>اختر شخصًا لتعبئة بياناته تلقائيًا، أو اكتب البيانات يدويًّا بالأسفل.</p>
            </div>
          </div>
          <div className="mt-3">
            <select
              value={candidateKey}
              onChange={(event) => applyCandidate(event.target.value)}
              className={inputClass}
              aria-label="اختيار فاحص أو متقدم"
            >
              <option value="">— تعبئة يدوية —</option>
              {candidates.some((candidate) => candidate.source === 'inspector') && (
                <optgroup label="الفاحصون المعتمدون">
                  {candidates
                    .filter((candidate) => candidate.source === 'inspector')
                    .map((candidate) => (
                      <option key={candidate.key} value={candidate.key}>
                        {candidate.label} · {candidate.statusLabel}
                      </option>
                    ))}
                </optgroup>
              )}
              {candidates.some((candidate) => candidate.source === 'application') && (
                <optgroup label="طلبات التقديم">
                  {candidates
                    .filter((candidate) => candidate.source === 'application')
                    .map((candidate) => (
                      <option key={candidate.key} value={candidate.key}>
                        {candidate.label} · {candidate.statusLabel}
                      </option>
                    ))}
                </optgroup>
              )}
            </select>
          </div>
        </section>
      )}

      {/* ── Party details ── */}
      <section className="admin-panel p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-[#0c1c21]">
          <FileSignature size={15} className="text-[#8a5e2b]" />
          بيانات الطرف الثاني (الفاحص)
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className={labelClass}>الاسم الكامل</span>
            <input
              name="inspectorName"
              value={inspectorName}
              onChange={(event) => setInspectorName(event.target.value)}
              className={inputClass}
              placeholder="مثال: حسن عبدالله الأحمد"
              required
              maxLength={120}
            />
          </label>
          <label className="block">
            <span className={labelClass}>رقم الهوية الوطنية / الإقامة</span>
            <input
              name="nationalId"
              value={nationalId}
              onChange={(event) => setNationalId(event.target.value)}
              className={inputClass}
              inputMode="numeric"
              placeholder="10 أرقام (اختياري)"
              maxLength={10}
              dir="ltr"
            />
          </label>
          <label className="block">
            <span className={labelClass}>رقم الجوال</span>
            <input
              name="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className={inputClass}
              inputMode="tel"
              placeholder="05XXXXXXXX"
              dir="ltr"
            />
          </label>
          <label className="block">
            <span className={labelClass}>البريد الإلكتروني</span>
            <input
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
              type="email"
              placeholder="name@example.com"
              dir="ltr"
            />
          </label>
          <label className="block">
            <span className={labelClass}>المدينة الرئيسية</span>
            <input
              name="city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              className={inputClass}
              placeholder="مثال: الدمام"
              maxLength={60}
              required
            />
          </label>
          <label className="block sm:col-span-2">
            <span className={labelClass}>مدن التغطية</span>
            <input
              name="cities"
              value={citiesText}
              onChange={(event) => setCitiesText(event.target.value)}
              className={inputClass}
              placeholder="الدمام، الخبر، الجبيل (افصل بفاصلة)"
            />
          </label>
        </div>
      </section>

      {/* ── Contract terms ── */}
      <section className="admin-panel p-4 sm:p-5">
        <h2 className="text-sm font-bold text-[#0c1c21]">نوع العقد والمدة والأتعاب</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>نوع العقد</span>
            <select
              name="contractType"
              value={contractType}
              onChange={(event) => changeType(event.target.value as ContractType)}
              className={inputClass}
            >
              {CONTRACT_TYPES.map((type) => (
                <option key={type} value={type}>{contractTypeLabels[type]}</option>
              ))}
            </select>
            <span className={hintClass}>{contractTypeHints[contractType]}</span>
          </label>
          <label className="block">
            <span className={labelClass}>نموذج الأتعاب</span>
            <select
              name="feeModel"
              value={feeModel}
              onChange={(event) => setFeeModel(event.target.value as FeeModel)}
              className={inputClass}
            >
              {FEE_MODELS.map((model) => (
                <option key={model} value={model}>{feeModelLabels[model]}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>تاريخ البداية</span>
            <input
              name="startDate"
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className={inputClass}
              required
              dir="ltr"
            />
          </label>
          <label className="block">
            <span className={labelClass}>تاريخ النهاية (اختياري)</span>
            <input
              name="endDate"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className={inputClass}
              dir="ltr"
            />
            <span className={hintClass}>اتركه فارغًا لعقد غير محدد المدة.</span>
          </label>
          <label className="block">
            <span className={labelClass}>
              {feeModel === 'percentage' ? 'قيمة الفحص المرجعية (ر.س)' : 'قيمة الأتعاب (ر.س)'}
            </span>
            <input
              name="feeAmount"
              type="number"
              min={0}
              step="0.01"
              value={feeAmount}
              onChange={(event) => setFeeAmount(event.target.value)}
              className={inputClass}
              inputMode="decimal"
              dir="ltr"
            />
          </label>
          {feeModel === 'percentage' && (
            <label className="block">
              <span className={labelClass}>النسبة من قيمة كل فحص (%)</span>
              <input
                name="feePercent"
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={feePercent}
                onChange={(event) => setFeePercent(event.target.value)}
                className={inputClass}
                inputMode="decimal"
                dir="ltr"
              />
            </label>
          )}
          <label className="block sm:col-span-2">
            <span className={labelClass}>نطاق العمل (ملخص يظهر في صدر العقد)</span>
            <textarea
              name="scope"
              value={scope}
              onChange={(event) => setScope(event.target.value)}
              className={`${inputClass} min-h-[92px] resize-y leading-6`}
              maxLength={2000}
              placeholder="وصف موجز لنطاق عمل الفاحص في هذا العقد"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className={labelClass}>ملاحظات داخلية (لا تُطبع في العقد)</span>
            <textarea
              name="notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={`${inputClass} min-h-[76px] resize-y leading-6`}
              maxLength={1000}
              placeholder="ملاحظات تخص فريق الإدارة فقط"
            />
          </label>
        </div>
      </section>

      {/* ── Clauses ── */}
      <section className="admin-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#0c1c21]">بنود العقد</h2>
            <p className={hintClass}>عدّل الصياغة أو احذف بندًا أو أضف بندًا جديدًا — كل بند يُطبع بعنوانه ونصه.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setClauses(defaultClauses(contractType))}
              className="admin-btn admin-btn-sm"
            >
              <RotateCcw size={13} /> استعادة البنود الافتراضية
            </button>
            <button type="button" onClick={addClause} className="admin-btn admin-btn-sm">
              <Plus size={13} /> إضافة بند
            </button>
          </div>
        </div>

        <ol className="mt-4 flex flex-col gap-3">
          {clauses.map((clause, index) => (
            <li key={index} className="rounded-xl border border-[#e2e1d7] bg-[#fbfaf6] p-3">
              <div className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#f6efe3] text-[12px] font-bold text-[#8a5e2b]">
                  {index + 1}
                </span>
                <input
                  value={clause.title}
                  onChange={(event) => updateClause(index, { title: event.target.value })}
                  className={`${inputClass} flex-1`}
                  placeholder="عنوان البند"
                  aria-label={`عنوان البند ${index + 1}`}
                  maxLength={120}
                />
                <button
                  type="button"
                  onClick={() => removeClause(index)}
                  className="admin-row-action is-bad shrink-0"
                  aria-label={`حذف البند ${index + 1}`}
                  title="حذف البند"
                >
                  <Trash2 size={14} />
                </button>
              </div>
              <textarea
                value={clause.body}
                onChange={(event) => updateClause(index, { body: event.target.value })}
                className={`${inputClass} mt-2 min-h-[84px] resize-y leading-6`}
                placeholder="نص البند"
                aria-label={`نص البند ${index + 1}`}
                maxLength={4000}
              />
            </li>
          ))}
        </ol>
        {clauses.length === 0 && (
          <p className="mt-3 rounded-xl border border-dashed border-[#e2e1d7] px-4 py-6 text-center text-[13px] text-[#5c6c71]">
            لا توجد بنود. أضف بندًا أو استعد البنود الافتراضية.
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="admin-btn admin-btn-solid min-h-11 px-5">
          {pending ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {pending ? 'جارٍ الحفظ…' : mode === 'create' ? 'إنشاء العقد' : 'حفظ التعديلات'}
        </button>
        <button type="button" onClick={() => router.back()} className="admin-btn min-h-11">
          رجوع
        </button>
        {state && (
          <span
            role={state.ok ? 'status' : 'alert'}
            className={`text-[13px] font-semibold ${state.ok ? 'text-[#146b4a]' : 'text-[#a8372a]'}`}
          >
            {state.message}
          </span>
        )}
      </div>
    </form>
  )
}
