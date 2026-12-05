/**
 * قواعد استمارة الانضمام كفاحص — **مرآة لـ`lib/inspector-application.ts`**.
 *
 * ── لماذا نسخة لا استيراد ─────────────────────────────────────────────────
 *
 * نفس سبب `capabilities.ts` و`types.ts`: ملف الويب داخل مشروع pnpm مستقلّ،
 * وحزمة Metro لا تعبر حدود مساحة العمل. **مصدر الحقيقة يبقى ملف الويب** —
 * والخادم هو من يقرّر القبول في النهاية (`parseInspectorApplication`).
 *
 * ── فائدة النسخة ──────────────────────────────────────────────────────────
 *
 * الشاشة تفحص الخطوة **قبل** الإرسال، فلا يُرسل المستخدم استمارة كاملة ليُرفض
 * حقل واحد في آخرها. والرسائل هنا حرفية من `APPLICATION_ERRORS` في الويب، حتى
 * لا يرى المستخدم نصًّا مختلفًا بحسب مَن رفض: الجهاز أم الخادم.
 *
 * ⚠️ أي قاعدة تتغيّر في الويب يجب أن تتغيّر هنا، وإلا فالخادم يرفض ما قبله
 * الجهاز — وهو أسوأ من رفضهما معًا، لأن المستخدم يظنّ الاستمارة أُرسلت.
 */

export const SUPPORTED_CITIES = ['الدمام', 'الخبر', 'الجبيل', 'القطيف', 'الأحساء'] as const

export const INSPECTOR_SPECIALTIES = [
  'فحص المحرك وناقل الحركة',
  'فحص الهيكل والدهان',
  'الفحص الكهربائي والإلكتروني',
  'فحص أنظمة التعليق والفرامل',
  'فحص السيارات الهجينة والكهربائية',
] as const

export const INSPECTOR_AVAILABILITIES = ['دوام كامل', 'دوام جزئي', 'حسب المواعيد'] as const

export const LIMITS = {
  ageMin: 18,
  ageMax: 70,
  nameMinWords: 3,
  nameMax: 80,
  experienceYearsMax: 60,
  detailsMin: 2,
  detailsMax: 600,
  certificateMax: 180,
  notesMax: 1000,
} as const

/** نفس نصوص الخادم حرفيًّا. */
export const APPLICATION_ERRORS = {
  fullName: `أدخل الاسم الثلاثي الكامل (${LIMITS.nameMinWords} كلمات على الأقل).`,
  nationalId: 'رقم الهوية يجب أن يكون 10 أرقام ويبدأ بـ 1 (سعودي) أو 2 (مقيم).',
  phone: 'رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام.',
  age: `العمر يجب أن يكون بين ${LIMITS.ageMin} و ${LIMITS.ageMax} سنة.`,
  experienceYears: 'حدد عدد سنوات الخبرة.',
  experienceDetails: `اكتب وصفًا موجزًا لخبرتك (${LIMITS.detailsMin} أحرف على الأقل).`,
  qualification: `حقل الشهادات غير صالح (${LIMITS.certificateMax} حرفًا كحد أقصى).`,
  cities: 'اختر مدينة عمل واحدة على الأقل من المدن المتاحة.',
  specialties: 'اختر مجال خبرة واحدًا على الأقل.',
  availability: 'حدد نوع التفرغ المناسب لك.',
  hasEquipment: 'حدد ما إذا كانت معدات الفحص متوفرة لديك.',
  notes: `حقل الملاحظات غير صالح (${LIMITS.notesMax} حرفًا كحد أقصى).`,
} as const

/**
 * ما تحمله الحقول أثناء الكتابة.
 *
 * الحقول الرقمية نصوص لأن `TextInput` يعطي نصًّا، والسؤال غير المُجاب نصّه
 * `''`. التحويل إلى رقم يحدث في `draftToPayload` وحدها — لأن `Number('')` هي
 * `0` لا `NaN`، وهي الفخّ الذي يجعل «لم يُجب» يُسجَّل «صفر سنوات خبرة».
 */
export type ApplicationDraft = {
  fullName: string
  nationalId: string
  phone: string
  age: string
  experienceYears: string
  experienceDetails: string
  hasCertificates: boolean | null
  qualification: string
  cities: string[]
  specialties: string[]
  availability: string
  hasEquipment: boolean | null
  notes: string
}

export const EMPTY_DRAFT: ApplicationDraft = {
  fullName: '',
  nationalId: '',
  phone: '',
  age: '',
  experienceYears: '',
  experienceDetails: '',
  hasCertificates: null,
  qualification: '',
  cities: [],
  specialties: [],
  availability: '',
  hasEquipment: null,
  notes: '',
}

export function countNameWords(name: string): number {
  return name.trim().split(/\s+/).filter(Boolean).length
}

/** `05XXXXXXXX` — الشكل الذي يُخزَّن ويُقارَن في القاعدة. */
export function isValidSaudiPhone(phone: string): boolean {
  return /^05\d{8}$/.test(phone.replace(/\s|-/g, ''))
}

function toNumber(value: string): number {
  const trimmed = value.trim()
  return trimmed === '' ? Number.NaN : Number(trimmed)
}

/** الخطوة الأولى: الهوية والخبرة. `null` = مكتملة. */
export function identityStepError(draft: ApplicationDraft): string | null {
  if (countNameWords(draft.fullName) < LIMITS.nameMinWords || draft.fullName.trim().length > LIMITS.nameMax) {
    return APPLICATION_ERRORS.fullName
  }
  if (!/^[12][0-9]{9}$/.test(draft.nationalId.trim())) return APPLICATION_ERRORS.nationalId
  if (!isValidSaudiPhone(draft.phone)) return APPLICATION_ERRORS.phone

  const age = toNumber(draft.age)
  if (!Number.isInteger(age) || age < LIMITS.ageMin || age > LIMITS.ageMax) return APPLICATION_ERRORS.age

  const years = toNumber(draft.experienceYears)
  if (!Number.isInteger(years) || years < 0 || years > LIMITS.experienceYearsMax) {
    return APPLICATION_ERRORS.experienceYears
  }

  if (
    draft.experienceDetails.trim().length < LIMITS.detailsMin ||
    draft.experienceDetails.length > LIMITS.detailsMax
  ) {
    return APPLICATION_ERRORS.experienceDetails
  }

  if (draft.qualification.length > LIMITS.certificateMax) return APPLICATION_ERRORS.qualification

  return null
}

/** الخطوة الثانية: التغطية والتفرّغ. `null` = مكتملة. */
export function coverageStepError(draft: ApplicationDraft): string | null {
  if (draft.cities.length < 1 || !draft.cities.every((city) => isSupportedCity(city))) {
    return APPLICATION_ERRORS.cities
  }
  if (draft.specialties.length < 1 || !draft.specialties.every((item) => isSpecialty(item))) {
    return APPLICATION_ERRORS.specialties
  }
  if (!isAvailability(draft.availability)) return APPLICATION_ERRORS.availability
  if (typeof draft.hasEquipment !== 'boolean') return APPLICATION_ERRORS.hasEquipment
  if (draft.notes.length > LIMITS.notesMax) return APPLICATION_ERRORS.notes
  return null
}

export function isSupportedCity(value: string): boolean {
  return (SUPPORTED_CITIES as readonly string[]).includes(value)
}

export function isSpecialty(value: string): boolean {
  return (INSPECTOR_SPECIALTIES as readonly string[]).includes(value)
}

export function isAvailability(value: string): boolean {
  return (INSPECTOR_AVAILABILITIES as readonly string[]).includes(value)
}

/** الشكل الذي يقرأه `parseInspectorApplication` على الخادم. */
export function draftToPayload(draft: ApplicationDraft) {
  return {
    fullName: draft.fullName.trim(),
    nationalId: draft.nationalId.trim(),
    phone: draft.phone.replace(/\s|-/g, ''),
    age: toNumber(draft.age),
    experienceYears: toNumber(draft.experienceYears),
    experienceDetails: draft.experienceDetails.trim(),
    hasCertificates: draft.hasCertificates,
    qualification: draft.qualification.trim(),
    cities: [...draft.cities],
    specialties: [...draft.specialties],
    availability: draft.availability,
    hasEquipment: draft.hasEquipment,
    notes: draft.notes.trim(),
  }
}

/** تبديل عنصر في مجموعة اختيار متعدّد بلا تكرار. */
export function toggleIn(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}
