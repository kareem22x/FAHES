import type { Locale } from '@/lib/i18n/config'
import { translatorFor } from '@/lib/i18n/translate'

/**
 * Labels used by the generated PDF document. The Arabic copy matches the
 * on-screen report; English comes from the shared dictionary where the same
 * phrase exists, and from this table where the PDF needs its own wording.
 */
export function pdfCopy(locale: Locale) {
  const t = translatorFor(locale)
  const en = locale === 'en'
  const number = (value: number) => new Intl.NumberFormat(en ? 'en-US' : 'ar-SA-u-nu-latn').format(value)
  const date = (value: string | number | null | undefined) => {
    if (value === null || value === undefined) return '—'
    const parsed = new Date(value)
    if (Number.isNaN(parsed.getTime())) return '—'
    return new Intl.DateTimeFormat(en ? 'en-US' : 'ar-SA-u-nu-latn', {
      timeZone: 'Asia/Riyadh',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(parsed)
  }
  const itemsCount = (count: number) => {
    if (!en) return count === 1 ? 'بند واحد' : count === 2 ? 'بندين' : `${number(count)} ${count <= 10 ? 'بنود' : 'بند'}`
    return count === 1 ? '1 item' : `${number(count)} items`
  }
  const verdict = (findings: number, total: number) => {
    if (!en) {
      if (findings === 0) return `كل البنود المسجلة (${number(total)}) نتيجتها «سليم»`
      return `راجع ${itemsCount(findings)} قبل ما تقرر`
    }
    if (findings === 0) return `All recorded items (${number(total)}) are “Good”`
    return `Review ${itemsCount(findings)} before you decide`
  }
  const verdictNote = (findings: number, total: number) => {
    if (!en) {
      return findings === 0
        ? 'هذا حسب المعاينة الظاهرية وقت الفحص، وما يعني أن السيارة خالية من العيوب.'
        : `${number(findings)} من ${number(total)} بندًا نتيجتها غير «سليم» أو ما سُجلت.`
    }
    return findings === 0
      ? 'Based on the visual inspection at the time of the visit; it does not mean the car is free of defects.'
      : `${number(findings)} of ${number(total)} items are not “Good” or were not recorded.`
  }
  const scoreLabel = (score: number | null) => {
    if (score === null) return en ? 'No scoreable items.' : 'لا تتوفر بنود قابلة للحساب.'
    return en ? `Indicative score ${number(score)}%` : `المؤشر الاسترشادي ${number(score)}٪`
  }
  const scoreNote = (assessed: number) => en
    ? `Calculated from ${number(assessed)} items: “Good” 100, “Note” 50, “Damaged” 0. It is not a mechanical diagnosis or a certified vehicle valuation.`
    : `احتُسب من ${number(assessed)} بندًا: «سليم» 100، «ملاحظة» 50، «متضرر» 0. لا يمثل تشخيصًا ميكانيكيًا أو تقييمًا معتمدًا للمركبة.`
  const excludedNote = en
    ? '“Painted”, “Replaced” and “Unknown” are shown in the report but excluded from the score.'
    : '«مرشوش» و«مستبدل» و«غير معروف» ظاهرة في التقرير لكنها مستبعدة من المؤشر.'
  const sectionIndicator = (score: number | null, assessed: number) => {
    if (score === null) return en ? 'Outside the score' : 'خارج المؤشر'
    return en ? `Score ${number(score)}% of ${itemsCount(assessed)}` : `المؤشر ${number(score)}٪ من ${itemsCount(assessed)}`
  }

  return {
    en,
    t,
    number,
    date,
    verdict,
    verdictNote,
    scoreLabel,
    scoreNote,
    excludedNote,
    sectionIndicator,
    brand: en ? 'Fahes' : 'فاحص',
    kicker: en ? 'Vehicle inspection report · Fahes' : 'تقرير فحص سيارة · فاحص',
    stampTitle: en ? 'Fahes' : 'فاحص',
    stampSmall: en ? 'Inspection report' : 'تقرير فحص',
    orderNo: en ? 'Request no.' : 'رقم الطلب',
    submittedAt: en ? 'Submitted' : 'وقت الإرسال',
    summaryKicker: en ? 'Inspection result' : 'نتيجة الفحص',
    unrecorded: en ? 'Not recorded' : 'غير مسجل',
    askedTitle: en ? 'What you asked the inspector' : 'اللي طلبته من الفاحص',
    yourNote: en ? 'Your note' : 'ملاحظتك',
    findingsTitle: en ? 'Start with these items' : 'ابدأ بهذه البنود',
    findingsSub: en ? 'Ordered by the inspector’s result, not by severity.' : 'الترتيب حسب نتيجة الفاحص، مو درجة خطورة.',
    resultsTitle: en ? 'Checklist results' : 'نتائج بنود الفحص',
    resultsSub: (recorded: number, total: number) => en
      ? `The inspector recorded ${number(recorded)} of ${number(total)} items in the visual inspection.`
      : `سجّل الفاحص ${number(recorded)} من ${number(total)} بندًا في المعاينة الظاهرية.`,
    allSound: en ? 'All sound' : 'كلها سليمة',
    inspectorNotes: en ? 'Inspector notes' : 'ملاحظات الفاحص',
    mediaTitle: en ? 'Inspection attachments' : 'مرفقات الفحص',
    mediaSub: en ? 'Photos, video and PDF files attached to this request.' : 'صور وفيديو وملفات PDF مرفقة بهذا الطلب.',
    photosGroup: en ? 'Photos' : 'الصور',
    videoPlaceholder: en ? 'Attached video — view it from the report page' : 'مقطع فيديو مرفق — شاهده من صفحة التقرير',
    pdfGroup: en ? 'Attached PDF files' : 'ملفات PDF مرفقة',
    moreImages: (count: number) => en ? `${number(count)} more photos are available in your account.` : `و${number(count)} صورة أخرى متاحة في حسابك.`,
    skippedImages: (count: number) => en ? `${number(count)} photos could not be embedded.` : `تعذر تضمين ${number(count)} صورة.`,
    questionsTitle: en ? 'Ask the seller' : 'اسأل البائع',
    questionsSub: en ? 'A ready question for every item with a result other than “Good”.' : 'سؤال جاهز لكل بند سُجلت له نتيجة غير «سليم».',
    vehicleTitle: en ? 'Vehicle details' : 'بيانات المركبة',
    vehicleSub: en ? 'As entered by the customer in the request.' : 'كما أدخلها العميل في الطلب.',
    vehicle: en ? 'Vehicle' : 'المركبة',
    year: en ? 'Model year' : 'سنة الصنع',
    mileage: en ? 'Odometer' : 'العداد',
    color: en ? 'Colour' : 'اللون',
    plate: en ? 'Plate number' : 'رقم اللوحة',
    vin: en ? 'VIN' : 'رقم الهيكل',
    inspector: en ? 'Inspector' : 'الفاحص',
    serviceType: en ? 'Inspection type' : 'نوع الفحص',
    location: en ? 'Vehicle location' : 'موقع السيارة',
    notMentioned: en ? 'Not mentioned' : 'غير مذكور',
    fullInspection: en ? 'Comprehensive inspection' : 'فحص شامل',
    km: en ? 'km' : 'كم',
    limitsTitle: en ? 'Report limits' : 'حدود التقرير',
    limitsText: en
      ? 'The report reflects the visual inspection notes recorded at the time of the inspection. It is not a guarantee of the vehicle’s condition and is not a substitute for an assessment by a specialised workshop.'
      : 'التقرير يعكس ملاحظات المعاينة المسجلة وقت الفحص، ولا يُعد ضمانًا لحالة المركبة أو بديلًا عن تقييم مركز صيانة متخصص.',
    footerLatin: 'FAHES · INSPECTION REPORT',
    issued: en ? 'Issued electronically by Fahes' : 'أُصدر إلكترونيًا عبر منصة فاحص',
    pageOf: (index: number, total: number) => en ? `Page ${number(index)} of ${number(total)}` : `صفحة ${number(index)} من ${number(total)}`,
    attachmentsCount: (photos: number, videos: number, docs: number) => {
      const parts: string[] = []
      const plural = (count: number, one: string, many: string) => (count === 1 ? one : many)
      if (photos > 0) parts.push(en ? `${number(photos)} ${plural(photos, 'photo', 'photos')}` : `${number(photos)} صورة`)
      if (videos > 0) parts.push(en ? `${number(videos)} ${plural(videos, 'video', 'videos')}` : `${number(videos)} مقطع فيديو`)
      if (docs > 0) parts.push(en ? `${number(docs)} ${plural(docs, 'PDF file', 'PDF files')}` : `${number(docs)} ملف PDF`)
      return parts.join(' · ')
    },
  }
}

export type PdfCopy = ReturnType<typeof pdfCopy>
