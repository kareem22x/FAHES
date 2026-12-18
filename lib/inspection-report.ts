export const inspectionResultOptions = ['سليم', 'ملاحظة', 'متضرر', 'مرشوش', 'مستبدل', 'غير معروف'] as const

/**
 * Photo categories, in two groups.
 *
 * The first five are the report body categories an inspector picks from when
 * documenting a section. The last four are the *pre-inspection* shots that the
 * field workflow makes mandatory before the checklist even unlocks — they are
 * separate because they answer a different question: not "what is the condition
 * of this car" but "was this inspector actually standing in front of it".
 *
 * Both groups live in one list because the storage column has a single CHECK
 * constraint; splitting them into two types would mean the upload route needed
 * two different validations for the same column.
 */
export const inspectionReportPhotoCategories = ['صور خارجية', 'صور داخلية', 'المحرك', 'الشاص', 'الإطارات'] as const

export const inspectionVerificationPhotoCategories = ['المركبة كاملة', 'لوحة المعرض', 'تقرير الفحص', 'لوحة العدادات'] as const

export const inspectionPhotoCategories = [
  ...inspectionReportPhotoCategories,
  ...inspectionVerificationPhotoCategories,
] as const

export const inspectionSections = [
  { id: 'exterior', title: 'الهيكل الخارجي', items: [
    { id: 'hood', label: 'غطاء المحرك' },
    { id: 'doors', label: 'الأبواب' },
    { id: 'bumpers', label: 'الصدامات' },
  ] },
  { id: 'engine', title: 'المحرك', items: [
    { id: 'start', label: 'تشغيل المحرك' },
    { id: 'leaks', label: 'التسريبات الظاهرة' },
    { id: 'sound-vibration', label: 'الأصوات والاهتزاز' },
  ] },
  { id: 'transmission', title: 'ناقل الحركة', items: [
    { id: 'gear-shifts', label: 'تبديل السرعات' },
    { id: 'visible-leak', label: 'التسريب الظاهر' },
    { id: 'response', label: 'استجابة ناقل الحركة' },
  ] },
  { id: 'electrical', title: 'الكهرباء', items: [
    { id: 'battery', label: 'البطارية' },
    { id: 'lights', label: 'الإنارة الخارجية' },
    { id: 'windows-locks', label: 'النوافذ والأقفال' },
  ] },
  { id: 'ac', title: 'المكيف', items: [
    { id: 'cooling', label: 'التبريد' },
    { id: 'airflow', label: 'مخارج الهواء' },
    { id: 'noise', label: 'أصوات نظام التكييف' },
  ] },
  { id: 'suspension', title: 'التعليق', items: [
    { id: 'response', label: 'استجابة نظام التعليق' },
    { id: 'driving-noise', label: 'الأصوات أثناء الحركة' },
    { id: 'shocks', label: 'المساعدات الظاهرة' },
  ] },
  { id: 'brakes', title: 'الفرامل', items: [
    { id: 'response', label: 'استجابة الفرامل' },
    { id: 'parking-brake', label: 'فرامل التوقف' },
    { id: 'indicators', label: 'المؤشرات الظاهرة' },
  ] },
  { id: 'tires', title: 'الإطارات', items: [
    { id: 'front-right', label: 'الإطار الأمامي الأيمن' },
    { id: 'front-left', label: 'الإطار الأمامي الأيسر' },
    { id: 'rear-tires', label: 'الإطارات الخلفية' },
  ] },
  { id: 'interior', title: 'المقصورة الداخلية', items: [
    { id: 'seats-belts', label: 'المقاعد والأحزمة' },
    { id: 'dashboard', label: 'لوحة العدادات' },
    { id: 'controls', label: 'مفاتيح التحكم' },
  ] },
  { id: 'chassis', title: 'الهيكل والشاص', items: [
    { id: 'repair-traces', label: 'آثار الإصلاح الظاهرة' },
    { id: 'frame-points', label: 'نقاط الشاص المرئية' },
    { id: 'rust', label: 'علامات الصدأ الظاهرة' },
  ] },
] as const

export type InspectionResult = typeof inspectionResultOptions[number]
export type InspectionChecklistKey = `${typeof inspectionSections[number]['id']}:${string}`

export type InspectionHealthScore = {
  score: number | null
  assessedItems: number
  excluded: {
    painted: number
    replaced: number
    unknown: number
  }
}

export type InspectionSectionHealth = {
  id: string
  title: string
  score: number | null
  assessedItems: number
}

export function computeInspectionHealthScore(checklist: Record<string, string>): InspectionHealthScore {
  let points = 0
  let assessedItems = 0
  const excluded = { painted: 0, replaced: 0, unknown: 0 }

  for (const result of Object.values(checklist)) {
    switch (result) {
      case 'سليم':
        points += 100
        assessedItems += 1
        break
      case 'ملاحظة':
        points += 50
        assessedItems += 1
        break
      case 'متضرر':
        assessedItems += 1
        break
      case 'مرشوش':
        excluded.painted += 1
        break
      case 'مستبدل':
        excluded.replaced += 1
        break
      case 'غير معروف':
        excluded.unknown += 1
        break
    }
  }

  return {
    score: assessedItems === 0 ? null : Math.round(points / assessedItems),
    assessedItems,
    excluded,
  }
}

export function computeInspectionSectionHealth(checklist: Record<string, string>): InspectionSectionHealth[] {
  return inspectionSections.map((section) => {
    const results: Record<string, string> = {}
    for (const item of section.items) {
      const key = `${section.id}:${item.id}`
      if (typeof checklist[key] === 'string') results[key] = checklist[key]
    }
    const health = computeInspectionHealthScore(results)
    return {
      id: section.id,
      title: section.title,
      score: health.score,
      assessedItems: health.assessedItems,
    }
  })
}

export type InspectionFinding = {
  key: string
  sectionTitle: string
  label: string
  /** `null` when the inspector recorded nothing for this item. */
  result: string | null
}

const findingOrder: readonly string[] = ['متضرر', 'ملاحظة', 'مرشوش', 'مستبدل', 'غير معروف']

function findingRank(result: string | null): number {
  if (result === null) return findingOrder.length + 1
  const index = findingOrder.indexOf(result)
  return index === -1 ? findingOrder.length : index
}

/** Every item that is not «سليم», grouped by result; items keep the checklist order inside a group. */
export function listInspectionFindings(checklist: Record<string, string>): InspectionFinding[] {
  return inspectionSections
    .flatMap((section) => section.items.map((item): InspectionFinding => {
      const key = `${section.id}:${item.id}`
      return { key, sectionTitle: section.title, label: item.label, result: checklist[key] ?? null }
    }))
    .filter((finding) => finding.result !== 'سليم')
    .sort((a, b) => findingRank(a.result) - findingRank(b.result))
}

/**
 * Fixed wording per result. It repeats what the inspector recorded and asks
 * what the seller knows: no cause, no price and no claim about the seller.
 */
export function buildSellerQuestion(label: string, result: string): string {
  const recorded = `نتيجة «${label}» في تقرير الفحص: «${result}».`
  switch (result) {
    case 'متضرر':
      return `${recorded} وش تعرف عنها، ومن متى؟`
    case 'ملاحظة':
      return `${recorded} هل عندك تفاصيل عنها؟`
    case 'مرشوش':
      return `${recorded} متى كان الرش، ووش سببه؟`
    case 'مستبدل':
      return `${recorded} متى كان الاستبدال، وهل عندك فاتورته؟`
    default:
      return `${recorded} هل عندك معلومات عن حالة هذا البند؟`
  }
}

export const expectedChecklistKeys = inspectionSections.flatMap((section) =>
  section.items.map((item) => `${section.id}:${item.id}`),
)

/* ---- What each item means -------------------------------------------------
   `check` is for the inspector at the car, `meaning` is for the buyer reading
   the report. Both stay within a visual check: no diagnosis and no repair cost. */

export const inspectionItemGuides: Record<string, { check: string; meaning: string }> = {
  'exterior:hood': { check: 'طابق لون الغطاء مع الرفارف، وشوف براغي التثبيت إن كانت مفكوكة قبل.', meaning: 'اختلاف اللون أو أثر الفك ممكن يدل على إصلاح أو تبديل بعد صدمة أمامية.' },
  'exterior:doors': { check: 'افتح كل باب، وشوف الفراغات بينها والمفصلات واللحام والجلود.', meaning: 'فراغات غير متساوية أو لحام مختلف ممكن يدل على إصلاح سابق في الجنب.' },
  'exterior:bumpers': { check: 'شوف التثبيت والكسور واختلاف الصبغ عند الأطراف.', meaning: 'الصدام يتبدل كثير من صدمات خفيفة. المهم اللي وراه، فاسأل عن السبب.' },
  'engine:start': { check: 'شغّلها باردة إن أمكن، وراقب سرعة التشغيل ولمبات الطبلون والدخان.', meaning: 'تأخر التشغيل أو الدخان أو لمبة تحذير يحتاج فحص في مركز قبل الشراء.' },
  'engine:leaks': { check: 'شوف أغطية المكينة ومن تحت السيارة عن زيت أو ماء رطب.', meaning: 'التسريب يتفاوت من وجه بسيط إلى إصلاح كبير. خذ تقدير من مركز صيانة.' },
  'engine:sound-vibration': { check: 'اسمع المكينة على الواقف ومع رفع الدورات، وحس الاهتزاز من المقعد.', meaning: 'صوت أو اهتزاز غير طبيعي له أسباب كثيرة، وما ينعرف سببه بالمعاينة وحدها.' },
  'transmission:gear-shifts': { check: 'جرّب كل الغيارات والريوس، وراقب النتعة أو التأخير.', meaning: 'النتعة أو التأخير في التبديل علامة تستاهل فحص القير قبل الشراء.' },
  'transmission:visible-leak': { check: 'شوف أسفل القير ومواصير التبريد عن زيت رطب.', meaning: 'نقص زيت القير مع الوقت يضره. اسأل عن آخر تغيير للزيت.' },
  'transmission:response': { check: 'راقب الاستجابة من الوقوف وعند الضغط على الدواسة.', meaning: 'ارتفاع الدورات بدون تسارع مناسب علامة تحتاج فحص متخصص.' },
  'electrical:battery': { check: 'شوف تاريخ البطارية والأقطاب والتشغيل.', meaning: 'البطارية قطعة استهلاكية، وتبديلها عادي مع العمر.' },
  'electrical:lights': { check: 'شغّل كل الأنوار والإشارات والفرامل، وقارن لون الشمعات ببعضها.', meaning: 'شمعة أجدد من أختها ممكن تدل على تبديل بعد صدمة.' },
  'electrical:windows-locks': { check: 'جرّب كل نافذة وقفل من زر السائق ومن الباب نفسه.', meaning: 'خلل متكرر في الكهرباء ممكن يكون من مفتاح بسيط أو من الأسلاك.' },
  'ac:cooling': { check: 'شغّله على أبرد درجة عدة دقائق، وحس الهواء من كل الفتحات.', meaning: 'ضعف التبريد أسبابه كثيرة، من نقص الفريون إلى الكمبروسر.' },
  'ac:airflow': { check: 'بدّل الاتجاهات والسرعات، وتأكد من كل مخرج.', meaning: 'مخرج ما يشتغل غالبًا من البوابات الداخلية أو المروحة.' },
  'ac:noise': { check: 'اسمع الصوت عند تشغيل المكيف وإطفائه.', meaning: 'صوت جديد مع تشغيل المكيف يستاهل فحص الكمبروسر والسير.' },
  'suspension:response': { check: 'اضغط كل ركن وراقب رجوعه، وشوف توازن السيارة على أرض مستوية.', meaning: 'ميلان أو ارتداد كثير يأثر على الثبات وعلى أكل الكفرات.' },
  'suspension:driving-noise': { check: 'مر على مطب بسرعة بطيئة واسمع الطقطقة.', meaning: 'الطقطقة غالبًا من جلب أو مقصات، وتحتاج رفع السيارة للتأكد.' },
  'suspension:shocks': { check: 'شوف المساعدات عن زيت أو صدأ أو صدمات.', meaning: 'زيت على المساعد يعني إنه قرب يحتاج تبديل.' },
  'brakes:response': { check: 'جرّب الوقوف بالتدرج، وراقب السحب لجهة والرجة.', meaning: 'سحب أو رجة عند الفرملة موضوع سلامة. افحصها قبل تستخدم السيارة.' },
  'brakes:parking-brake': { check: 'شغّله على ميلان خفيف وتأكد إن السيارة ثابتة.', meaning: 'ضعف فرامل التوقف ممكن يحتاج شد أو تبديل.' },
  'brakes:indicators': { check: 'تأكد إن لمبات الفرامل و ABS تولع مع التشغيل وتطفي بعده.', meaning: 'لمبة ثابتة أو لمبة ما تولع أبدًا تحتاج فحص.' },
  'tires:front-right': { check: 'سجّل عمق النقشة وسنة الصنع وشكل الأكل.', meaning: 'الأكل من جهة وحدة ممكن يدل على ميزان أو مشكلة في المقصات.' },
  'tires:front-left': { check: 'سجّل عمق النقشة وسنة الصنع، وقارنه بالأيمن.', meaning: 'اختلاف كبير عن الكفر الثاني يستاهل سؤال البائع عن السبب.' },
  'tires:rear-tires': { check: 'شوف الكفرين والسنة والمقاس وأي انتفاخ بالجنب.', meaning: 'الكفر القديم أو المنتفخ خطر حتى لو نقشته زينة، فاحسب تبديله من السعر.' },
  'interior:seats-belts': { check: 'اسحب كل حزام للآخر، وشوف المقاعد وأغطية الإيرباق.', meaning: 'حزام ما يرجع أو غطاء إيرباق مفتوح يستاهل سؤال عن حادث سابق.' },
  'interior:dashboard': { check: 'صوّر العداد والسيارة شغالة، وسجّل أي لمبة تحذير.', meaning: 'قارن رقم العداد باللي كتبه البائع في الإعلان.' },
  'interior:controls': { check: 'جرّب أزرار الدركسون والشاشة والمكيف والمرايا.', meaning: 'أعطال الأزرار مو خطيرة غالبًا، لكنها تنحسب في التفاوض.' },
  'chassis:repair-traces': { check: 'شوف اللحام والصبغ عند أطراف المكينة والشنطة وتحت الفرش.', meaning: 'لحام أو صبغ جديد في الهيكل من أهم العلامات. اطلب تاريخ الحوادث.' },
  'chassis:frame-points': { check: 'صوّر رؤوس الشاص الأمامية والخلفية بوضوح.', meaning: 'أثر سحب أو ثني في الشاص يأثر على السلامة وسعر السيارة. راجع مركز متخصص.' },
  'chassis:rust': { check: 'شوف تحت الأبواب وقاع الشنطة وأسفل السيارة.', meaning: 'الصدأ السطحي غير الصدأ اللي أكل الحديد. شوف الصور واسأل الفاحص.' },
}

/** Only the sections that have a photo category of their own. */
export const inspectionSectionPhotoCategory: Record<string, typeof inspectionReportPhotoCategories[number] | undefined> = {
  exterior: 'صور خارجية',
  interior: 'صور داخلية',
  engine: 'المحرك',
  chassis: 'الشاص',
  tires: 'الإطارات',
}

/** What to frame for each category, shown to the inspector beside the button. */
export const inspectionPhotoHints: Record<typeof inspectionPhotoCategories[number], string> = {
  'صور خارجية': 'الجهات الأربع، وكل خدش أو فرق لون من قريب',
  'صور داخلية': 'المقاعد والطبلون والسقف والشنطة',
  'المحرك': 'المكينة كاملة، وأي رطوبة أو تسريب',
  'الشاص': 'رؤوس الشاص قدام وورا، وأي لحام أو صدأ',
  'الإطارات': 'كل كفر: النقشة وسنة الصنع',
  'المركبة كاملة': 'السيارة كلها في صورة وحدة',
  'لوحة المعرض': 'واجهة المكان اللي فيه السيارة',
  'تقرير الفحص': 'أي ورقة فحص سابقة مع السيارة',
  'لوحة العدادات': 'رقم العداد واضح والسيارة شغالة',
}

/* ---- Notes on single items ------------------------------------------------
   The report has one `notes` column. A note on an item is a line at its start,
   «القسم › البند: النص», so it stays readable wherever the raw text is shown. */

export const inspectionNotesLimit = 2000
export const inspectionItemNoteLimit = 200

const itemNotePrefixes = inspectionSections.flatMap((section) =>
  section.items.map((item) => ({ key: `${section.id}:${item.id}`, prefix: `${section.title} › ${item.label}:` })))

const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim()

export function joinReportNotes(itemNotes: Record<string, string>, general: string): string {
  const lines = itemNotePrefixes.flatMap(({ key, prefix }) => {
    const text = oneLine(itemNotes[key] ?? '')
    return text ? [`${prefix} ${text}`] : []
  })
  return [...lines, general.trim()].filter(Boolean).join('\n')
}

/** Reads item lines from the top only. Older reports have none, so all of it is `general`. */
export function splitReportNotes(notes: string): { itemNotes: Record<string, string>; general: string } {
  const itemNotes: Record<string, string> = {}
  const lines = notes.trim().split('\n')
  let index = 0
  for (; index < lines.length; index += 1) {
    const match = itemNotePrefixes.find(({ key, prefix }) => !(key in itemNotes) && lines[index].startsWith(prefix))
    if (!match) break
    const text = lines[index].slice(match.prefix.length).trim()
    if (!text) break
    itemNotes[match.key] = text
  }
  return { itemNotes, general: lines.slice(index).join('\n').trim() }
}
