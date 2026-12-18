'use client'

import { GraduationCap, IdCard, Mail, Phone, User } from 'lucide-react'
import { ChipGroup, FormField, fieldClassName } from '@/components/modules/inspector/application/fields'
import {
  AGE_MAX,
  AGE_MIN,
  CERTIFICATE_MAX,
  EXPERIENCE_DETAILS_MAX,
  EXPERIENCE_YEARS_MAX,
  FULL_NAME_MAX,
  type InspectorApplicationDraft,
} from '@/lib/inspector-application'

const CERTIFICATE_ANSWERS = [
  { value: true, label: 'نعم، لديّ شهادات' },
  { value: false, label: 'لا توجد' },
] as const

/**
 * Step 1 — who the applicant is.
 *
 * Every field here is required except the certificate question, which is
 * explicitly optional: the applicant may answer «نعم» / «لا», or skip it
 * entirely. Skipping stores `null`, not `false` — see `hasCertificates` in
 * `types/domain.ts`.
 *
 * The application is public: email and mobile are the two contact channels the
 * admin uses to review and activate the account, so both are collected here.
 */
export function IdentityStep({
  draft,
  onChange,
  showPhone = true,
}: {
  draft: InspectorApplicationDraft
  onChange: (patch: Partial<InspectorApplicationDraft>) => void
  showPhone?: boolean
}) {
  return (
    <div className="mt-8 space-y-7">
      <FormField label="الاسم الثلاثي الكامل" hint="اكتب اسمك كما في الهوية — ثلاث كلمات على الأقل.">
        <input
          className={fieldClassName}
          value={draft.fullName}
          onChange={(event) => onChange({ fullName: event.target.value })}
          placeholder="مثال: محمد عبدالله القحطاني"
          maxLength={FULL_NAME_MAX}
          autoComplete="name"
        />
      </FormField>

      <FormField
        label="رقم الهوية"
        hint="10 أرقام — يبدأ بـ 1 للسعوديين أو 2 للمقيمين."
      >
        <input
          className={`${fieldClassName} text-center font-mono tracking-[0.2em]`}
          dir="ltr"
          inputMode="numeric"
          maxLength={10}
          value={draft.nationalId}
          onChange={(event) => onChange({ nationalId: event.target.value.replace(/\D/g, '') })}
          placeholder="1XXXXXXXXX"
        />
      </FormField>

      {showPhone && (
        <FormField label="رقم الجوال" hint="يبدأ بـ 05 ويتكون من 10 أرقام — سنتواصل معك عليه.">
          <div className="mt-2 flex items-center gap-2">
            <span className="shrink-0 rounded-xl border border-[#e2e1d7] bg-[#f8f7f2] px-3 py-3 text-sm font-bold text-[#5c6c71]">
              <Phone className="inline size-4" />
            </span>
            <input
              className={`${fieldClassName} mt-0 text-center font-mono tracking-[0.15em]`}
              dir="ltr"
              inputMode="numeric"
              maxLength={10}
              value={draft.phone}
              onChange={(event) => onChange({ phone: event.target.value.replace(/\D/g, '').slice(0, 10) })}
              placeholder="05XXXXXXXX"
              autoComplete="tel"
            />
          </div>
        </FormField>
      )}

      <FormField
        label="البريد الإلكتروني"
        hint="نراجع طلبك ونتواصل معك عبر هذا البريد، وعليه يُفعَّل حساب الفاحص بعد الاعتماد."
      >
        <div className="mt-2 flex items-center gap-2">
          <span className="shrink-0 rounded-xl border border-[#e2e1d7] bg-[#f8f7f2] px-3 py-3 text-sm font-bold text-[#5c6c71]">
            <Mail className="inline size-4" />
          </span>
          <input
            className={`${fieldClassName} mt-0`}
            dir="ltr"
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={254}
            value={draft.email}
            onChange={(event) => onChange({ email: event.target.value })}
            placeholder="you@example.com"
          />
        </div>
      </FormField>

      <FormField label="العمر" hint={`من ${AGE_MIN} إلى ${AGE_MAX} سنة.`}>
        <input
          className={`${fieldClassName} text-center font-mono`}
          dir="ltr"
          inputMode="numeric"
          maxLength={2}
          value={draft.age}
          onChange={(event) => onChange({ age: event.target.value.replace(/\D/g, '').slice(0, 2) })}
          placeholder="30"
        />
      </FormField>

      <div className="rounded-xl border border-[#e2e1d7] bg-[#f8f7f2] p-5">
        <p className="flex items-center gap-2 text-sm font-bold text-[#0c1c21]">
          <User className="size-4 text-[#8a5e2b]" /> الخبرات
        </p>

        <div className="mt-4 space-y-6">
          <FormField label="عدد سنوات الخبرة في فحص السيارات">
            <select
              className={fieldClassName}
              value={draft.experienceYears}
              onChange={(event) => onChange({ experienceYears: event.target.value })}
            >
              <option value="" disabled>
                اختر عدد السنوات
              </option>
              {Array.from({ length: EXPERIENCE_YEARS_MAX }, (_, years) => (
                <option key={years} value={years}>
                  {years === 0 ? 'أقل من سنة' : `${years} ${years === 1 ? 'سنة' : 'سنوات'}`}
                </option>
              ))}
              <option value={EXPERIENCE_YEARS_MAX}>أكثر من 30 سنة</option>
            </select>
          </FormField>

          <FormField
            label="وصف الخبرة"
            hint="اذكر أين عملت وما الذي تتقنه — يساعدنا في مراجعة طلبك."
          >
            <textarea
              className={fieldClassName}
              rows={4}
              maxLength={EXPERIENCE_DETAILS_MAX}
              value={draft.experienceDetails}
              onChange={(event) => onChange({ experienceDetails: event.target.value })}
              placeholder="مثال: 7 سنوات في فحص المحرك وناقل الحركة بورشة معتمدة في الدمام."
            />
            <span className="mt-1 block text-left text-xs font-normal text-[#5c6c71]">
              {draft.experienceDetails.length}/{EXPERIENCE_DETAILS_MAX}
            </span>
          </FormField>
        </div>
      </div>

      <div className="rounded-xl border border-[#e2e1d7] bg-white p-5">
        <p className="flex items-center gap-2 text-sm font-bold text-[#0c1c21]">
          <GraduationCap className="size-4 text-[#8a5e2b]" /> الشهادات
          <span className="font-normal text-[#5c6c71]">(اختياري)</span>
        </p>
        <p className="mt-1 text-xs leading-6 text-[#5c6c71]">
          هل لديك شهادات أو دورات ذات صلة؟ يمكنك تخطّي هذا السؤال.
        </p>

        <div className="mt-4">
          <ChipGroup
            legend="هل لديك شهادات؟"
            required={false}
            selected={draft.hasCertificates === null ? [] : [String(draft.hasCertificates)]}
            options={CERTIFICATE_ANSWERS.map((answer) => ({
              value: String(answer.value),
              label: answer.label,
            }))}
            onToggle={(value) => {
              const next = value === 'true'
              // Un-tapping the current answer returns the question to "not
              // answered" — the only way back to the optional state.
              onChange({
                hasCertificates: draft.hasCertificates === next ? null : next,
                ...(draft.hasCertificates === next ? { qualification: '' } : {}),
              })
            }}
          />
          <p className="mt-2 text-xs text-[#5c6c71]">
            {draft.hasCertificates === null
              ? 'لم تُجب على هذا السؤال — يمكنك المتابعة.'
              : draft.hasCertificates
                ? 'اذكر أسماء الشهادات أدناه.'
                : 'لا توجد شهادات — يمكنك المتابعة.'}
          </p>
        </div>

        {draft.hasCertificates === true && (
          <div className="mt-5">
            <FormField label="أسماء الشهادات أو الدورات" optional>
              <input
                className={fieldClassName}
                maxLength={CERTIFICATE_MAX}
                value={draft.qualification}
                onChange={(event) => onChange({ qualification: event.target.value })}
                placeholder="مثال: شهادة فحص مركبات أو دورة ميكانيكا"
              />
            </FormField>
          </div>
        )}

        <p className="mt-4 flex items-center gap-1.5 text-xs text-[#5c6c71]">
          <IdCard className="size-3.5" />
          تُراجع الشهادات يدويًا عند الاعتماد.
        </p>
      </div>
    </div>
  )
}
