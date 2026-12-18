'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import { useUser } from '@clerk/nextjs'
import confetti from 'canvas-confetti'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  LoaderCircle,
  MapPin,
  Send,
  ShieldAlert,
  Wallet,
} from 'lucide-react'
import { isOperationalCity, saudiCityOptions } from '@/lib/locations/saudi-cities'
import { notifyNavigationStart } from '@/lib/navigation'
import { paymentBookingCopy, paymentKeyMode } from '@/lib/payments/payment-outcomes'
import { SaudiPlateInput } from '@/components/ui/saudi-plate-input'
import {
  EMPTY_SAUDI_PLATE,
  createSaudiPlateValue,
  isSaudiPlateComplete,
  isSaudiPlateEmpty,
  toLatinDigits,
  validateSaudiPlate,
  type SaudiPlateValue,
} from '@/lib/utils/plate-mapper'
import {
  bookingFocusOptions,
  bookingLimits,
  hasValidListingLine,
  inspectionServices,
  inspectionTermsVersion,
  isListingUrl,
  isOptionalMileage,
  isOptionalText,
  isOptionalVin,
  isRequiredText,
  isVehicleYear,
  joinBookingFocus,
  joinBookingNotes,
  splitBookingFocus,
  type BookingFocus,
  type CreateInspectionPayload,
} from '@/types/booking'

const steps = ['السيارة', 'الموقع والموعد', 'نوع الفحص', 'التعهد والمراجعة']
/** A new step starts at its title, not wherever the last one was scrolled to. */
const scrollToTop = () => window.scrollTo({ top: 0 })
const localDate = (date: Date) => {
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}
const subscribeToDateSettings = () => () => {}
const getDateSettings = () => {
  const now = new Date()
  return `${localDate(now)}|${now.getFullYear() + 1}`
}
const getServerDateSettings = () => ''

/** `null` when the plate is empty or complete, otherwise the first thing still missing. */
function plateIssue(value: SaudiPlateValue): string | null {
  if (isSaudiPlateEmpty(value) || isSaudiPlateComplete(value)) return null
  const issues = validateSaudiPlate(value)
  return issues.numbers ?? issues.lettersEn ?? 'أدخل رقم اللوحة كاملًا (١–٤ أرقام و٣ أحرف).'
}

const missing = 'غير مذكور'

/** `null` when left empty, `NaN` when it is not a whole number. Takes «٨٥٠٠٠» and «85,000». */
function parseMileage(value: string): number | null {
  const text = toLatinDigits(value).trim()
  if (!text) return null
  return /^(\d+|\d{1,3}([,٬]\d{3})+)$/.test(text) ? Number(text.replace(/[,٬]/g, '')) : NaN
}

/* ---- Draft ---------------------------------------------------------------
   «حفظ والخروج» used to be a plain link: it saved nothing and the customer came
   back to an empty form. The draft lives in this browser only, under a key that
   includes the account id so a second person on a shared phone is never shown
   someone else's plate or address. It expires, and publishing deletes it. The
   undertaking is deliberately not part of it: consent is given each time. */
const DRAFT_MAX_AGE_MS = 3 * 24 * 60 * 60_000

type RequestDraft = {
  listingUrl: string
  services: string[]
  city: string
  make: string
  model: string
  year: string
  mileage: string
  color: string
  vin: string
  plateNumbers: string
  plateLetters: string
  district: string
  address: string
  scheduledDate: string
  scheduledTime: string
  notes: string
}

const draftKey = (userId: string) => `fahes:request-draft:${userId}`

/** Raw draft JSON, or `''` when there is none, it expired, or storage is blocked. */
function readDraft(userId: string | undefined): string {
  if (!userId) return ''
  try {
    const raw = window.localStorage.getItem(draftKey(userId))
    if (!raw) return ''
    const { savedAt } = JSON.parse(raw) as { savedAt?: unknown }
    if (typeof savedAt === 'number' && Date.now() - savedAt < DRAFT_MAX_AGE_MS) return raw
    window.localStorage.removeItem(draftKey(userId))
  } catch {
    // Private mode or corrupted JSON: behave as if there were no draft.
  }
  return ''
}

function writeDraft(userId: string | undefined, draft: RequestDraft): boolean {
  if (!userId) return false
  try {
    window.localStorage.setItem(draftKey(userId), JSON.stringify({ ...draft, savedAt: Date.now() }))
    return true
  } catch {
    return false
  }
}

function clearDraft(userId: string | undefined) {
  if (!userId) return
  try {
    window.localStorage.removeItem(draftKey(userId))
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
}

/** Storage is user-editable, so every field is re-checked before it is used. */
function parseDraft(raw: string): RequestDraft | null {
  if (!raw) return null
  try {
    const data = JSON.parse(raw) as Record<string, unknown>
    const text = (key: string) => (typeof data[key] === 'string' ? data[key] : '')
    const names: readonly string[] = inspectionServices.map((service) => service.name)
    return {
      services: Array.isArray(data.services)
        ? names.filter((name) => (data.services as unknown[]).includes(name))
        : [],
      // Missing from drafts saved before the field existed; `text` gives ''.
      listingUrl: text('listingUrl'),
      city: text('city'),
      make: text('make'),
      model: text('model'),
      year: text('year'),
      mileage: text('mileage'),
      color: text('color'),
      vin: text('vin'),
      plateNumbers: text('plateNumbers'),
      plateLetters: text('plateLetters'),
      district: text('district'),
      address: text('address'),
      scheduledDate: text('scheduledDate'),
      scheduledTime: text('scheduledTime'),
      notes: text('notes'),
    }
  } catch {
    return null
  }
}

export default function NewRequestWizard({
  initialService,
  initialCity,
}: {
  initialService?: string
  initialCity?: string
}) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const dateSettings = useSyncExternalStore(subscribeToDateSettings, getDateSettings, getServerDateSettings)
  const [today, maximumYear] = dateSettings ? dateSettings.split('|') : ['', '']
  const [selected, setSelected] = useState<string[]>([initialService ?? inspectionServices[0].name])
  const [city, setCity] = useState(initialCity ?? saudiCityOptions[0]?.name ?? '')
  const [listingUrl, setListingUrl] = useState('')
  const [make, setMake] = useState('')
  const [model, setModel] = useState('')
  const [year, setYear] = useState('')
  const [mileage, setMileage] = useState('')
  const [color, setColor] = useState('')
  const [vin, setVin] = useState('')
  const [plate, setPlate] = useState<SaudiPlateValue>({ ...EMPTY_SAUDI_PLATE })
  const [plateError, setPlateError] = useState<string | null>(null)
  const [district, setDistrict] = useState('')
  const [address, setAddress] = useState('')
  const [scheduledDate, setScheduledDate] = useState('')
  const [scheduledTime, setScheduledTime] = useState('')
  const [notes, setNotes] = useState('')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const userId = useUser().user?.id
  const savedDraft = useSyncExternalStore(subscribeToDateSettings, () => readDraft(userId), getServerDateSettings)
  // The offer is made once, on arrival. After that the stored draft is simply
  // this session's own progress and must not be offered back to its author.
  const [draftHandled, setDraftHandled] = useState(false)
  const draft = step === 0 && !draftHandled ? parseDraft(savedDraft) : null

  const mileageValue = parseMileage(mileage)
  const { focus, rest: notesWithoutFocus } = splitBookingFocus(notes)

  const toggleFocus = (name: BookingFocus) => {
    const next = joinBookingFocus(
      focus.includes(name) ? focus.filter((item) => item !== name) : [...focus, name],
      notesWithoutFocus,
    )
    if (joinBookingNotes(listingUrl, next).length > bookingLimits.notes) {
      setError('ملاحظاتك وصلت الحد. ارجع لخطوة السيارة واختصرها.')
      return
    }
    setError('')
    setNotes(next)
  }

  const saveDraft = () => writeDraft(userId, {
    services: selected,
    listingUrl,
    city,
    make,
    model,
    year,
    mileage,
    color,
    vin,
    plateNumbers: plate.numbers,
    plateLetters: plate.lettersEn,
    district,
    address,
    scheduledDate,
    scheduledTime,
    notes,
  })

  const restoreDraft = (saved: RequestDraft) => {
    if (saved.services.length > 0) setSelected(saved.services)
    if (isOperationalCity(saved.city)) setCity(saved.city)
    setListingUrl(saved.listingUrl)
    setMake(saved.make)
    setModel(saved.model)
    setYear(saved.year)
    setMileage(saved.mileage)
    setColor(saved.color)
    setVin(saved.vin)
    setPlate(createSaudiPlateValue(saved.plateNumbers, saved.plateLetters))
    setDistrict(saved.district)
    setAddress(saved.address)
    setScheduledDate(saved.scheduledDate)
    setScheduledTime(saved.scheduledTime)
    setNotes(saved.notes)
    setDetailsOpen(Boolean(saved.mileage || saved.color || saved.vin || saved.plateNumbers || saved.plateLetters || saved.notes))
    setError('')
    setPlateError(null)
    setDraftHandled(true)
    // Each step is validated on the way forward, so reopening past the first one
    // would skip checks. Start at the top with everything filled in.
    setStep(0)
  }

  const discardDraft = () => {
    clearDraft(userId)
    setDraftHandled(true)
  }

  const handleSaveAndExit = () => {
    // An untouched form must not overwrite the draft still on offer.
    if (draft && ![listingUrl, make, model, year, mileage, color, vin, plate.fullPlate, notes].some(Boolean)) return
    if (saveDraft()) toast.success('حفظنا مسودة طلبك على هذا الجهاز لمدة ٣ أيام.')
    else toast.error('تعذر حفظ المسودة على هذا المتصفح.')
  }

  const goNext = () => {
    if (!canContinue()) return
    saveDraft()
    setDraftHandled(true)
    setStep((current) => current + 1)
    scrollToTop()
  }

  const toggleType = (type: string) => {
    setSelected((current) => current.includes(type) ? current.filter((item) => item !== type) : [...current, type])
  }

  const handlePlateChange = (next: SaudiPlateValue) => {
    setPlate(next)
    // Once the user has been warned about a half-typed plate, keep the message
    // honest as they fix it instead of leaving a stale error on screen.
    if (plateError !== null) setPlateError(plateIssue(next))
  }

  /** Marks a field only after a failed «التالي», and clears by itself once the value is right. */
  const invalid = (isBad: boolean) => (error && isBad ? true : undefined)

  function canContinue() {
    if (step === 0) {
      const url = listingUrl.trim()
      if (url && !isListingUrl(url)) {
        setError(url.length > bookingLimits.listingUrl
          ? `رابط الإعلان طويل. الحد ${bookingLimits.listingUrl} حرف.`
          : 'رابط الإعلان غير صحيح. انسخه كامل ويبدأ بـ https://، أو اترك الخانة فاضية.')
        return false
      }
      if (!isRequiredText(make, bookingLimits.make) || !isRequiredText(model, bookingLimits.model)) {
        setError('أدخل الشركة والموديل.')
        return false
      }
      if (!isVehicleYear(Number(year))) {
        setError('أدخل سنة صنع صحيحة.')
        return false
      }
      const issue = plateIssue(plate)
      const detailsError =
        !isOptionalMileage(mileageValue) ? 'اكتب الممشى رقمًا صحيحًا أكبر من صفر، أو اتركه فاضي.'
        : !isOptionalText(color, bookingLimits.color) ? `اللون طويل. الحد ${bookingLimits.color} حرف.`
        : !isOptionalVin(vin) ? `رقم الهيكل من ${bookingLimits.vinMin} إلى ${bookingLimits.vin} خانة، أو اتركه فاضي.`
        : issue ? 'كمّل رقم اللوحة، أو امسحه كله.'
        : !isOptionalText(joinBookingNotes(listingUrl, notes), bookingLimits.notes) ? `الملاحظات مع رابط الإعلان أطول من ${bookingLimits.notes} حرف. اختصر الملاحظات.`
        : !hasValidListingLine(joinBookingNotes(listingUrl, notes)) ? 'اكتب رابط الإعلان في خانته فوق، مو في الملاحظات.'
        : ''
      setPlateError(issue)
      if (detailsError) {
        // The field at fault may be inside the closed block.
        setDetailsOpen(true)
        setError(detailsError)
        return false
      }
    }
    if (step === 1) {
      const scheduledAt = new Date(`${scheduledDate}T${scheduledTime}`)
      if (!isOperationalCity(city)) {
        setError('التغطية متاحة حاليًا في مدن المنطقة الشرقية فقط.')
        return false
      }
      if (!isRequiredText(district, bookingLimits.district) || !isRequiredText(address, bookingLimits.address)) {
        setError('أدخل الحي والعنوان لمساعدة الفاحص على الوصول للسيارة.')
        return false
      }
      if (!scheduledDate || !scheduledTime || Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now() - 60_000) {
        setError('اختر موعدًا مستقبليًا صالحًا.')
        return false
      }
    }
    if (step === 2 && selected.length === 0) {
      setError('اختر نوع فحص واحدًا على الأقل.')
      return false
    }
    if (step === 3 && !termsAccepted) {
      setError('يجب الموافقة على التعهد قبل نشر الطلب.')
      return false
    }
    setError('')
    return true
  }

  async function publishRequest() {
    if (!canContinue() || saving) return
    setSaving(true)
    setError('')
    try {
      const payload: CreateInspectionPayload = {
        vehicle: {
          make: make.trim(),
          model: model.trim(),
          year: Number(year),
          mileage: mileageValue,
          color: color.trim(),
          vin: vin.trim(),
          plateNumber: plate.fullPlate,
        },
        city,
        district: district.trim(),
        address: address.trim(),
        services: selected,
        scheduledAt: new Date(`${scheduledDate}T${scheduledTime}`).toISOString(),
        notes: joinBookingNotes(listingUrl, notes),
        termsAccepted: true,
        termsVersion: inspectionTermsVersion,
      }
      const response = await fetch('/api/inspections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data: unknown = await response.json()
      if (!response.ok) {
        const message = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
          ? data.error
          : 'تعذر نشر الطلب. تحقق من البيانات وحاول مجددًا.'
        setError(message)
        return
      }
      clearDraft(userId)
      toast.success('تم نشر طلب الفحص بنجاح.')
      confetti({
        particleCount: 46,
        spread: 54,
        startVelocity: 27,
        scalar: 0.72,
        origin: { y: 0.78 },
        colors: ['#0c1c21', '#a8763a', '#d9b473'],
        disableForReducedMotion: true,
      })
      notifyNavigationStart('/dashboard?request=created')
      router.push('/dashboard?request=created')
      router.refresh()
    } catch {
      setError('تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="app-page cu-page wiz-page">
      <section className="wiz-progress" aria-label="خطوات الطلب">
        <div className="wiz-progress-top">
          <p>الخطوة {step + 1} من {steps.length}</p>
          <Link href="/dashboard" className="cu-link" onClick={handleSaveAndExit}>حفظ والخروج</Link>
        </div>
        <ol className="wiz-steps">
          {steps.map((item, index) => {
            const state = index < step ? 'is-done' : index === step ? 'is-current' : 'is-next'
            return (
              <li key={item} className={`wiz-step ${state}`} aria-current={index === step ? 'step' : undefined}>
                <span className="wiz-step-dot" aria-hidden="true">{index < step && <Check size={13} />}</span>
                <span>{item}{index < step && <span className="sr-only"> (مكتملة)</span>}</span>
              </li>
            )
          })}
        </ol>
      </section>

      <div className="wiz-main">
        <div className="wiz-head">
          <h1>{['بيانات السيارة', 'وين السيارة، ومتى يناسبك الفحص؟', 'أي فحص تحتاج سيارتك؟', 'راجع طلبك ووافق على التعهد'][step]}</h1>
          <p>{[
            'الشركة والموديل وسنة الصنع تكفي. الباقي إذا تعرفه.',
            'نغطي حاليًا مدنًا محددة في المنطقة الشرقية، وتلقاها في القائمة.',
            'تقدر تختار أكثر من نوع في نفس الطلب.',
            'تأكد من البيانات قبل ما يشوفها الفاحصون.',
          ][step]}</p>
        </div>

        {draft && (
          <div className="wiz-draft" role="status">
            <p><strong>عندك طلب ما اكتمل</strong>{[draft.make, draft.model, draft.year].filter(Boolean).join(' ') || 'مسودة محفوظة على هذا الجهاز'}</p>
            <div className="wiz-draft-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => restoreDraft(draft)}>أكمل الطلب</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={discardDraft}>احذف المسودة</button>
            </div>
          </div>
        )}

        <section className="wiz-panel">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {step === 0 && (
                <div className="wiz-form">
                  <label className="wiz-field">
                    <span className="wiz-label">رابط الإعلان <span className="wiz-optional">اختياري</span></span>
                    {/* No maxLength: it would cut a long pasted link short without saying so. */}
                    <input type="url" dir="ltr" autoComplete="off" value={listingUrl} aria-invalid={invalid(Boolean(listingUrl.trim()) && !isListingUrl(listingUrl.trim()))} onChange={(event) => setListingUrl(event.target.value)} placeholder="https://" />
                    <small className="wiz-hint">يساعد الفاحص يعرف السيارة، ويشوفه كل الفاحصين في المدينة. ما نعبّي منه البيانات.</small>
                  </label>
                  <div className="wiz-fields is-3">
                    <label className="wiz-field"><span className="wiz-label">الشركة</span><input required maxLength={bookingLimits.make} value={make} aria-invalid={invalid(!isRequiredText(make, bookingLimits.make))} onChange={(event) => setMake(event.target.value)} placeholder="مثال: تويوتا" /></label>
                    <label className="wiz-field"><span className="wiz-label">الموديل</span><input required maxLength={bookingLimits.model} value={model} aria-invalid={invalid(!isRequiredText(model, bookingLimits.model))} onChange={(event) => setModel(event.target.value)} placeholder="مثال: كامري" /></label>
                    <label className="wiz-field"><span className="wiz-label">سنة الصنع</span><input required type="number" min={bookingLimits.yearMin} max={maximumYear || undefined} value={year} aria-invalid={invalid(!isVehicleYear(Number(year)))} onChange={(event) => setYear(event.target.value)} placeholder="2021" /></label>
                  </div>
                  <details className="wiz-details" open={detailsOpen} onToggle={(event) => setDetailsOpen(event.currentTarget.open)}>
                    <summary>
                      <span><strong>تفاصيل إضافية إذا تعرفها</strong><small>الممشى، اللون، رقم الهيكل، اللوحة، وملاحظاتك. كلها اختيارية.</small></span>
                      <ChevronDown size={20} aria-hidden="true" />
                    </summary>
                    <div className="wiz-fields is-2">
                      {/* Text, not number: a number input reports «85,000» as empty, which would now pass as "not given". */}
                      <label className="wiz-field"><span className="wiz-label">الممشى (كم)</span><input inputMode="numeric" value={mileage} aria-invalid={invalid(!isOptionalMileage(mileageValue))} onChange={(event) => setMileage(event.target.value)} placeholder="مثال: 85000" /></label>
                      <label className="wiz-field"><span className="wiz-label">اللون</span><input maxLength={bookingLimits.color} value={color} onChange={(event) => setColor(event.target.value)} placeholder="أبيض" /></label>
                      <label className="wiz-field is-wide"><span className="wiz-label">رقم الهيكل</span><input dir="ltr" maxLength={bookingLimits.vin} value={vin} aria-invalid={invalid(!isOptionalVin(vin))} onChange={(event) => setVin(event.target.value)} placeholder="مثال: JTMHV05J204123456" /></label>
                      <div className="wiz-field is-wide">
                        <span className="wiz-label">رقم اللوحة</span>
                        <SaudiPlateInput
                          className="wiz-plate"
                          size="md"
                          value={plate}
                          onChange={handlePlateChange}
                          error={plateError}
                        />
                      </div>
                      <label className="wiz-field is-wide"><span className="wiz-label">ملاحظات للفاحص</span><textarea rows={3} maxLength={bookingLimits.notes} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="أي شيء يساعد الفاحص: أوقات الوصول المناسبة، أو ملاحظات عن حالة السيارة." /><small className="wiz-hint">الملاحظات يشوفها كل الفاحصين في المدينة قبل ما تختار، فلا تكتب رقم جوالك أو رقم البائع.</small></label>
                    </div>
                  </details>
                </div>
              )}

              {step === 1 && (
                <div className="wiz-form">
                  <div className="wiz-fields is-2">
                    <label className="wiz-field"><span className="wiz-label">المدينة أو المحافظة</span>
                      <select value={city} onChange={(event) => setCity(event.target.value)}>
                        <optgroup label="المنطقة الشرقية — متاحة الآن">
                          {saudiCityOptions.filter((option) => option.group === 'eastern-active').map((option) => <option key={option.name} value={option.name}>{option.name}</option>)}
                        </optgroup>
                        {/* Coming-soon cities sit in their own group rather than
                            under "مدن المملكة الأخرى": they are in our region,
                            we just do not dispatch there yet. */}
                        <optgroup label="المنطقة الشرقية — قريبًا">
                          {saudiCityOptions.filter((option) => option.group === 'eastern-soon').map((option) => <option key={option.name} value={option.name} disabled>{option.name} — قريبًا</option>)}
                        </optgroup>
                        <optgroup label="مدن المملكة الأخرى — غير متاحة حاليًا">
                          {saudiCityOptions.filter((option) => option.group === 'other').map((option) => <option key={option.name} value={option.name} disabled>{option.name} — قريبًا</option>)}
                        </optgroup>
                      </select>
                    </label>
                    <label className="wiz-field"><span className="wiz-label">الحي أو المنطقة</span><input required maxLength={80} value={district} aria-invalid={invalid(!isRequiredText(district, bookingLimits.district))} onChange={(event) => setDistrict(event.target.value)} placeholder="مثال: الفيصلية" /></label>
                    <label className="wiz-field is-wide"><span className="wiz-label">العنوان أو وصف الموقع</span><input required maxLength={240} value={address} aria-invalid={invalid(!isRequiredText(address, bookingLimits.address))} onChange={(event) => setAddress(event.target.value)} placeholder="اسم الشارع أو أقرب معلم واضح" /></label>
                    <label className="wiz-field"><span className="wiz-label">اليوم</span><input required type="date" min={today || undefined} value={scheduledDate} aria-invalid={invalid(!scheduledDate)} onChange={(event) => setScheduledDate(event.target.value)} /></label>
                    <label className="wiz-field"><span className="wiz-label">الوقت</span><input required type="time" value={scheduledTime} aria-invalid={invalid(!scheduledTime)} onChange={(event) => setScheduledTime(event.target.value)} /></label>
                  </div>
                  <div className="wiz-note"><MapPin size={20} /><p>العنوان يشوفه كل الفاحصين في المدينة قبل ما تختار، فلا تكتب فيه رقم جوالك أو رقم البائع. لا نشارك رقم جوالك ضمن الطلب.</p></div>
                </div>
              )}

              {step === 2 && (
                <div className="wiz-choices">
                  {inspectionServices.map(({ name, hint }) => (
                    <button type="button" key={name} onClick={() => toggleType(name)} aria-pressed={selected.includes(name)} className={`wiz-choice ${selected.includes(name) ? 'is-active' : ''}`}>
                      <span className="wiz-choice-check">{selected.includes(name) && <Check size={15} />}</span>
                      <span className="wiz-choice-text"><strong>{name}</strong><small>{hint}</small></span>
                    </button>
                  ))}
                </div>
              )}
              {step === 2 && (
                <fieldset className="wiz-focus">
                  <legend>وش تبيه يركز عليه؟ <small>اختياري</small></legend>
                  <div>
                    {bookingFocusOptions.map(({ name }) => (
                      <button key={name} type="button" aria-pressed={focus.includes(name)} onClick={() => toggleFocus(name)}>
                        {focus.includes(name) && <Check size={15} />}{name}
                      </button>
                    ))}
                  </div>
                  <p>تنضاف لملاحظاتك، ويطلع لك في التقرير جواب كل نقطة.</p>
                </fieldset>
              )}

              {step === 3 && (
                <div className="wiz-form">
                  <div className="wiz-review">
                    <h2>ملخص الطلب</h2>
                    <dl className="wiz-review-list">
                      <div className="wiz-review-row is-wide"><dt>السيارة</dt><dd>{make} {model} — موديل {year}</dd></div>
                      <div className="wiz-review-row is-wide"><dt>رابط الإعلان</dt><dd className="wiz-review-link">{listingUrl.trim() ? <bdi dir="ltr">{listingUrl.trim()}</bdi> : missing}</dd></div>
                      <div className="wiz-review-row"><dt>رقم اللوحة</dt><dd>{plate.fullPlate ? <bdi dir="ltr">{plate.fullPlate}</bdi> : missing}</dd></div>
                      <div className="wiz-review-row"><dt>رقم الهيكل</dt><dd>{vin.trim() ? <bdi dir="ltr">{vin.trim()}</bdi> : missing}</dd></div>
                      <div className="wiz-review-row"><dt>الممشى</dt><dd>{mileageValue === null ? missing : `${mileageValue} كم`}</dd></div>
                      <div className="wiz-review-row"><dt>اللون</dt><dd>{color.trim() || missing}</dd></div>
                      <div className="wiz-review-row is-wide"><dt>الموقع</dt><dd>{city}، {district} — {address}</dd></div>
                      <div className="wiz-review-row"><dt>نوع الفحص</dt><dd>{selected.join('، ')}</dd></div>
                      <div className="wiz-review-row"><dt>الموعد</dt><dd>{scheduledDate} — {scheduledTime}</dd></div>
                      <div className="wiz-review-row is-wide"><dt>ملاحظات للفاحص</dt><dd>{notes.trim() || missing}</dd></div>
                    </dl>
                  </div>
                  <label className="wiz-consent">
                    <input type="checkbox" checked={termsAccepted} aria-invalid={invalid(!termsAccepted)} onChange={(event) => setTermsAccepted(event.target.checked)} />
                    <span><strong>أوافق على التعهد</strong> بأن المعلومات المقدمة صحيحة، وأفهم أن التقرير يوثق المعاينة الظاهرية ولا يمثل ضمانًا لحالة المركبة أو بديلًا عن تقييم مركز صيانة متخصص.</span>
                  </label>
                  <p className="wiz-terms-link"><Link href="/terms">اقرأ الشروط والأحكام</Link></p>
                  <div className="wiz-note is-payment-preview">
                    <Wallet size={20} />
                    <p><strong>ما تدفع شيء عند نشر الطلب.</strong> {paymentBookingCopy(paymentKeyMode(process.env.NEXT_PUBLIC_MOYASAR_PUBLISHABLE_KEY))}</p>
                  </div>
                  <div className="wiz-note"><ShieldAlert size={20} /><p>سيظهر الطلب للفاحصين المعتمدين في مدن المنطقة الشرقية المتاحة فقط، وتستطيع مقارنة العروض من لوحة العميل. لمتابعة العروض تحتاج رقم جوال في حسابك؛ إذا ما أضفته نطلبه منك بعد النشر.</p></div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </section>

        {/* One block, so on a phone the message stays in view above the button that caused it. */}
        <div className="wiz-foot">
          {error && <p role="alert" className="wiz-error">{error}</p>}
          {step > 0 && <button type="button" disabled={saving} onClick={() => { setError(''); setStep((current) => current - 1); scrollToTop() }} className="btn btn-ghost"><ArrowRight size={16} /> السابق</button>}
          {step === steps.length - 1
            ? <button type="button" disabled={saving} onClick={publishRequest} className="btn btn-primary">{saving ? <LoaderCircle className="size-4 animate-spin" /> : <Send size={16} />}{saving ? 'جارٍ نشر الطلب' : 'نشر الطلب'}</button>
            : <button type="button" onClick={goNext} className="btn btn-primary">التالي: {steps[step + 1]} <ArrowLeft size={16} /></button>}
        </div>
      </div>
    </div>
  )
}
