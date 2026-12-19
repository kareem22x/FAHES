import { isValidSaudiMobile, normalizePhone } from '@/lib/phone'
import type { Tone } from '@/lib/admin/labels'

/**
 * Pure rules for the recruitment / inspector-contract module.
 *
 * No `server-only`, no Supabase, no React: the contract form (a client
 * component), the server action and the unit tests all import this one module,
 * so the validation the browser shows and the validation the server enforces
 * can never disagree.
 */

export type ContractType = 'service' | 'employment' | 'trial'
export type FeeModel = 'per_inspection' | 'percentage' | 'monthly' | 'fixed'
export type ContractStatus = 'draft' | 'sent' | 'signed' | 'active' | 'terminated' | 'cancelled'

export type ContractClause = { title: string; body: string }

export type ContractValues = {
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
}

export type ContractParse =
  | { ok: true; value: ContractValues }
  | { ok: false; error: string }

export const CONTRACT_TYPES: ContractType[] = ['service', 'employment', 'trial']
export const FEE_MODELS: FeeModel[] = ['per_inspection', 'percentage', 'monthly', 'fixed']
export const CONTRACT_STATUSES: ContractStatus[] = [
  'draft',
  'sent',
  'signed',
  'active',
  'terminated',
  'cancelled',
]

export const contractTypeLabels: Record<ContractType, string> = {
  service: 'عقد تقديم خدمات فحص',
  employment: 'عقد عمل',
  trial: 'عقد فترة تجربة',
}

export const contractTypeHints: Record<ContractType, string> = {
  service: 'فاحص مستقل يقدّم خدمات الفحص مقابل أجر لكل فحص أو نسبة أو مبلغ مقطوع.',
  employment: 'فاحص على رأس العمل براتب شهري والتزامات وظيفية كاملة.',
  trial: 'فترة تجربة محددة المدة قبل تثبيت العلاقة التعاقدية.',
}

export const feeModelLabels: Record<FeeModel, string> = {
  per_inspection: 'مبلغ ثابت لكل فحص',
  percentage: 'نسبة من قيمة كل فحص',
  monthly: 'راتب شهري ثابت',
  fixed: 'مبلغ مقطوع',
}

export const contractStatusLabels: Record<ContractStatus, string> = {
  draft: 'مسودة',
  sent: 'بانتظار التوقيع',
  signed: 'موقّع',
  active: 'نشط',
  terminated: 'منتهٍ',
  cancelled: 'ملغي',
}

export const contractStatusTone: Record<ContractStatus, Tone> = {
  draft: 'neutral',
  sent: 'warn',
  signed: 'good',
  active: 'good',
  terminated: 'neutral',
  cancelled: 'bad',
}

/**
 * Allowed status moves. One table, used by both the UI (which buttons to show)
 * and the server action (what it will accept) — a status that can be reached
 * through the action but not shown, or vice versa, is a bug waiting to happen.
 */
const TRANSITIONS: Record<ContractStatus, ContractStatus[]> = {
  draft: ['sent', 'cancelled'],
  sent: ['signed', 'cancelled'],
  signed: ['active', 'cancelled'],
  active: ['terminated'],
  terminated: [],
  cancelled: [],
}

export function allowedTransitions(from: ContractStatus): ContractStatus[] {
  return TRANSITIONS[from] ?? []
}

export function canTransition(from: ContractStatus, to: ContractStatus): boolean {
  return allowedTransitions(from).includes(to)
}

/** Human label for a transition button, e.g. `sent → signed` = «تسجيل التوقيع». */
export const transitionLabels: Record<string, string> = {
  'draft:sent': 'إرسال للفاحص للتوقيع',
  'sent:signed': 'تسجيل توقيع الفاحص',
  'signed:active': 'تفعيل العقد',
  'draft:cancelled': 'إلغاء المسودة',
  'sent:cancelled': 'إلغاء العقد',
  'signed:cancelled': 'إلغاء العقد',
  'active:terminated': 'إنهاء العقد',
}

export function transitionLabel(from: ContractStatus, to: ContractStatus): string {
  return transitionLabels[`${from}:${to}`] ?? contractStatusLabels[to]
}

/* ── Clause templates ────────────────────────────────────────────────────── */

/**
 * Default clauses for a new contract. The owner edits, removes or reorders
 * them in the form before saving; these are a starting draft, not hidden
 * terms — everything is stored on the contract row as `clauses`.
 */
export function defaultClauses(type: ContractType): ContractClause[] {
  const scopeBody =
    type === 'employment'
      ? 'يُكلَّف الفاحص بتنفيذ فحوصات السيارات الموكلة إليه عبر منصة «فاحص» في مدن تغطيته، ورفع تقرير فحص مصوّر ومكتمل لكل طلب خلال المدة المتفق عليها، والالتزام بمعايير الفحص المعتمدة في المنصة.'
      : type === 'trial'
        ? 'تُحدَّد فترة تجربة أولية يُكلَّف خلالها الفاحص بتنفيذ فحوصات السيارات الموكلة إليه عبر منصة «فاحص» في مدن تغطيته، ورفع تقرير فحص مصوّر لكل طلب، ويُقيَّم الأداء في نهايتها قبل تثبيت العلاقة التعاقدية.'
        : 'يقدّم الفاحص خدمات فحص السيارات المستعملة للعملاء المحالين إليه عبر منصة «فاحص» في مدن تغطيته، ويشمل ذلك زيارة موقع السيارة وتنفيذ بنود الفحص ورفع التقرير المصوّر عبر المنصة.'

  const feesBody =
    type === 'employment'
      ? 'يستحق الفاحص الراتب الشهري المتفق عليه في هذا العقد، ويُصرف في موعده المحدد وفق إجراءات المنصة، مع مراعاة أحكام نظام العمل السعودي.'
      : 'تكون أتعاب الفاحص عن كل فحص مكتمل ومعتمد وفق النموذج المتفق عليه في هذا العقد، وتُحتسب بعد إرسال التقرير واعتماده، وتُحوَّل عبر وسيلة الدفع المعتمدة في المنصة خلال المدة المتفق عليها.'

  const typeSpecific: ContractClause[] =
    type === 'employment'
      ? [
          {
            title: 'أوقات العمل والإجازات',
            body: 'يلتزم الفاحص بأوقات العمل المتفق عليها مع إدارة المنصة، وتُمنح الإجازات وفقًا لنظام العمل في المملكة العربية السعودية.',
          },
          {
            title: 'عدم المنافسة',
            body: 'يلتزم الفاحص خلال مدة العقد وبعد انتهائه لمدة (٦) أشهر بعدم تقديم خدمات فحص مماثلة لحساب جهة منافسة لمنصة «فاحص»، وبعدم التواصل مع عملاء المنصة خارجها بقصد تقديم خدمات مباشرة.',
          },
        ]
      : [
          {
            title: 'استقلالية الفاحص',
            body: 'يعمل الفاحص بصفة مستقلة ولا تربطه بالمنصة علاقة عمل أو تبعية وظيفية، ويتحمّل مسؤوليته تجاه التزاماته النظامية والضريبية الخاصة به.',
          },
        ]

  return [
    {
      title: 'نطاق العمل',
      body: scopeBody,
    },
    {
      title: 'التزامات الفاحص',
      body: 'يلتزم الفاحص بالحضور في الموعد المحدد، وتنفيذ الفحص بكل مهنية وأمانة، ورفع تقرير مصوّر مطابق للواقع خلال (٢٤) ساعة من إتمام الفحص، وعدم إفشاء أي بيانات تخص العميل أو الطلب، وعدم استلام أي مبالغ من العملاء خارج المنصة.',
    },
    {
      title: 'التزامات المنصة',
      body: 'تلتزم المنصة بعرض الطلبات المناسبة لمدن تغطية الفاحص، وتسهيل التواصل مع العملاء، ومتابعة سداد المستحقات وفق هذا العقد، وتوفير الدعم الفني اللازم.',
    },
    {
      title: 'الأتعاب وطريقة السداد',
      body: feesBody,
    },
    {
      title: 'السرية وحماية البيانات',
      body: 'يحافظ الفاحص على سرية جميع بيانات العملاء والطلبات والتقارير، ولا يجوز له نسخها أو مشاركتها أو استخدامها لغير أغراض تنفيذ الخدمة، ويظل هذا الالتزام قائمًا بعد انتهاء العقد.',
    },
    {
      title: 'مدة العقد',
      body: type === 'trial'
        ? 'تبدأ فترة التجربة من تاريخ بداية العقد وتستمر للمدة المحددة فيه، وتُجدَّد أو تُثبَّت باتفاق الطرفين كتابةً قبل انتهائها.'
        : 'يبدأ نفاذ العقد من تاريخ بدايته ويستمر للمدة المحددة فيه، ويُجدَّد تلقائيًّا لمدة مماثلة ما لم يُشعر أحد الطرفين الآخر برغبته في عدم التجديد قبل انتهاء المدة بـ(٣٠) يومًا على الأقل.',
    },
    {
      title: 'إنهاء العقد',
      body: type === 'employment'
        ? 'يجوز لأي من الطرفين إنهاء العقد وفقًا لما نص عليه نظام العمل السعودي، مع إشعار الطرف الآخر كتابةً قبل المدة النظامية، مع تسوية المستحقات العالقة حتى تاريخ انتهاء العلاقة.'
        : 'يجوز لأي من الطرفين إنهاء هذا العقد بإشعار كتابي للطرف الآخر قبل (٣٠) يومًا، مع استكمال الفحوصات التي تم قبولها قبل تاريخ الإشعار وتسوية مستحقاتها.',
    },
    {
      title: 'الملكية الفكرية',
      body: 'جميع التقارير والصور والبيانات المنتجة أثناء تنفيذ الفحص ملك لمنصة «فاحص»، ويُمنح الفاحص حق الاطلاع عليها لأغراض تنفيذ الخدمة فقط.',
    },
    ...typeSpecific,
    {
      title: 'تسوية الخلافات والقانون المطبّق',
      body: 'يخضع هذا العقد لأنظمة المملكة العربية السعودية، وتُسوَّى أي خلافات تنشأ عنه بالودّ، فإن تعذّر ذلك فتُحال إلى الجهة القضائية المختصة في مدينة الدمام.',
    },
    {
      title: 'أحكام عامة',
      body: 'يُعد هذا العقد كامل الاتفاق بين الطرفين ويُلغي ما سبقه من اتفاقات شفهية أو كتابية بشأن موضوعه، ولا يُعدّل إلا بموافقة كتابية من الطرفين. أي بند يُبطل نظامًا لا يؤثر على سريان بقية البنود.',
    },
  ]
}

/* ── Validation ──────────────────────────────────────────────────────────── */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const NATIONAL_ID_RE = /^[12]\d{9}$/

export const CONTRACT_ERRORS = {
  malformed: 'بيانات العقد غير صالحة.',
  name: 'أدخل اسم الفاحص (حرفان على الأقل).',
  nationalId: 'رقم الهوية يجب أن يكون 10 أرقام ويبدأ بـ 1 (سعودي) أو 2 (مقيم).',
  phone: 'رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام.',
  email: 'أدخل بريدًا إلكترونيًا صحيحًا.',
  city: 'أدخل المدينة الرئيسية للفاحص.',
  contractType: 'نوع العقد غير صالح.',
  startDate: 'حدد تاريخ بداية صحيحًا.',
  endDate: 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية أو مساويًا له.',
  feeModel: 'نموذج الأتعاب غير صالح.',
  feeAmount: 'قيمة الأتعاب يجب أن تكون صفرًا أو أكثر.',
  feePercent: 'نسبة الأتعاب يجب أن تكون بين 0 و 100.',
  cities: 'قائمة المدن غير صالحة.',
  scope: 'نطاق العمل طويل جدًا (2000 حرف كحد أقصى).',
  clauses: 'بنود العقد غير صالحة (20 بندًا كحد أقصى، وكل بند عنوانه ونصه).',
  notes: 'الملاحظات طويلة جدًا (1000 حرف كحد أقصى).',
} as const

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseClauses(raw: unknown): ContractClause[] | null {
  if (raw === undefined || raw === null || raw === '') return []
  let value: unknown = raw
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!Array.isArray(value)) return null
  if (value.length > 20) return null
  const out: ContractClause[] = []
  for (const item of value) {
    if (!isPlainObject(item)) return null
    const title = text(item.title)
    const body = text(item.body)
    if (title.length < 2 || title.length > 120) return null
    if (body.length < 2 || body.length > 4000) return null
    out.push({ title, body })
  }
  return out
}

function parseCities(raw: unknown): string[] | null {
  if (raw === undefined || raw === null || raw === '') return []
  const list = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[،,\n]/) : null
  if (!list) return null
  if (list.length > 20) return null
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of list) {
    const city = text(item)
    if (!city) continue
    if (city.length > 60) return null
    if (!seen.has(city)) {
      seen.add(city)
      out.push(city)
    }
  }
  return out
}

function isValidDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
}

/** Validates a contract payload (already flattened from FormData). */
export function validateContract(raw: unknown): ContractParse {
  if (!isPlainObject(raw)) return { ok: false, error: CONTRACT_ERRORS.malformed }

  const inspectorName = text(raw.inspectorName)
  if (inspectorName.length < 2 || inspectorName.length > 120) {
    return { ok: false, error: CONTRACT_ERRORS.name }
  }

  const nationalId = text(raw.nationalId)
  if (nationalId && !NATIONAL_ID_RE.test(nationalId)) {
    return { ok: false, error: CONTRACT_ERRORS.nationalId }
  }

  const phoneRaw = text(raw.phone)
  if (phoneRaw && !isValidSaudiMobile(phoneRaw)) {
    return { ok: false, error: CONTRACT_ERRORS.phone }
  }
  const phone = phoneRaw ? `0${normalizePhone(phoneRaw)}` : ''

  const email = text(raw.email).toLowerCase()
  if (email && (email.length > 254 || !EMAIL_RE.test(email))) {
    return { ok: false, error: CONTRACT_ERRORS.email }
  }

  const city = text(raw.city)
  if (!city || city.length > 60) {
    return { ok: false, error: CONTRACT_ERRORS.city }
  }

  const contractType = text(raw.contractType) as ContractType
  if (!CONTRACT_TYPES.includes(contractType)) {
    return { ok: false, error: CONTRACT_ERRORS.contractType }
  }

  const startDate = text(raw.startDate)
  if (!isValidDate(startDate)) return { ok: false, error: CONTRACT_ERRORS.startDate }

  const endRaw = text(raw.endDate)
  let endDate: string | null = null
  if (endRaw) {
    if (!isValidDate(endRaw) || endRaw < startDate) {
      return { ok: false, error: CONTRACT_ERRORS.endDate }
    }
    endDate = endRaw
  }

  const feeModel = text(raw.feeModel) as FeeModel
  if (!FEE_MODELS.includes(feeModel)) {
    return { ok: false, error: CONTRACT_ERRORS.feeModel }
  }

  const amountNumber = typeof raw.feeAmount === 'number' ? raw.feeAmount : Number(text(raw.feeAmount))
  if (!Number.isFinite(amountNumber) || amountNumber < 0) {
    return { ok: false, error: CONTRACT_ERRORS.feeAmount }
  }
  const feeAmount = Math.round(amountNumber * 100) / 100

  let feePercent: number | null = null
  if (feeModel === 'percentage') {
    const percentRaw = typeof raw.feePercent === 'number' ? raw.feePercent : Number(text(raw.feePercent))
    if (!Number.isFinite(percentRaw) || percentRaw < 0 || percentRaw > 100) {
      return { ok: false, error: CONTRACT_ERRORS.feePercent }
    }
    feePercent = Math.round(percentRaw * 100) / 100
  }

  const cities = parseCities(raw.cities)
  if (cities === null) return { ok: false, error: CONTRACT_ERRORS.cities }

  const scope = text(raw.scope)
  if (scope.length > 2000) return { ok: false, error: CONTRACT_ERRORS.scope }

  const clauses = parseClauses(raw.clauses)
  if (clauses === null) return { ok: false, error: CONTRACT_ERRORS.clauses }

  const notes = text(raw.notes)
  if (notes.length > 1000) return { ok: false, error: CONTRACT_ERRORS.notes }

  return {
    ok: true,
    value: {
      inspectorName,
      nationalId,
      phone,
      email,
      city,
      contractType,
      startDate,
      endDate,
      feeModel,
      feeAmount,
      feePercent,
      cities,
      scope,
      clauses,
      notes,
    },
  }
}

/* ── Presentation helpers ────────────────────────────────────────────────── */

const numberFormat = new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 2 })

export function formatContractAmount(value: number): string {
  return numberFormat.format(Number.isFinite(value) ? value : 0)
}

/** «1,500 ر.س لكل فحص» / «15% من قيمة كل فحص» — one phrasing for UI and print. */
export function feeSummary(feeModel: FeeModel, feeAmount: number, feePercent: number | null): string {
  const amount = formatContractAmount(feeAmount)
  switch (feeModel) {
    case 'per_inspection':
      return `${amount} ر.س لكل فحص`
    case 'percentage':
      return `${formatContractAmount(feePercent ?? 0)}% من قيمة كل فحص`
    case 'monthly':
      return `${amount} ر.س شهريًّا`
    case 'fixed':
      return `${amount} ر.س مبلغ مقطوع`
  }
}

/** Duration wording for the contract header: «من 2026-12-19 إلى 2027-12-18». */
export function contractTermText(startDate: string, endDate: string | null): string {
  return endDate ? `من ${startDate} إلى ${endDate}` : `تبدأ من ${startDate} وغير محددة المدة`
}

/** «CTR-2026-0001» — display fallback when a row has no number yet. */
export function contractNumberFallback(id: string): string {
  return `CTR-${id.slice(0, 8).toUpperCase()}`
}

/** Maps a stored clause JSON value into typed clauses, dropping anything malformed. */
export function normalizeClauses(raw: unknown): ContractClause[] {
  if (!Array.isArray(raw)) return []
  const out: ContractClause[] = []
  for (const item of raw) {
    if (!isPlainObject(item)) continue
    const title = text(item.title)
    const body = text(item.body)
    if (title && body) out.push({ title, body })
  }
  return out
}

/** Today's date in Riyadh as `YYYY-MM-DD` — the default start date for a new contract. */
export function riyadhToday(now: number = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(now))
}
