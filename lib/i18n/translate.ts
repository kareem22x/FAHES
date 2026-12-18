import type { Locale } from './config'
import { messages } from './dictionary'

/**
 * Translation engine.
 *
 * The site is written in Arabic, so Arabic is the key. `translate(text, 'en')`
 * looks the Arabic string up in the dictionary; anything missing falls back to
 * the Arabic original rather than to a blank or a key name. Lookup is tolerant
 * of the differences that creep in between the JSX source and the rendered DOM:
 * tatweel, tashkeel, alef/ya/ta-marbuta variants, Arabic-Indic digits,
 * bidi control characters, collapsed whitespace and trailing punctuation.
 *
 * On top of the dictionary it understands the shapes the UI generates in code:
 * counted nouns («7 سنوات»), `Intl` dates and times formatted for ar-SA
 * («الجمعة، 18 ديسمبر 2026», «18‏/12‏/2026، 7:42 م»), `Intl`-style relative
 * spans («سنتان و3 أشهر»), middle-dot composites («1 غير مسندة · 0 حرجة») and
 * bare Arabic-Indic digits («٥٠٠»). All of those are pure functions of the
 * input string so they are covered by unit tests.
 */
export type Translator = (ar: string, en?: string) => string

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/
const ARABIC_LETTER_RE = /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/
const TASHKEEL_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g
const BIDI_RE = /[\u200B-\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const EXTENDED_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

export function hasArabic(text: string): boolean {
  return ARABIC_RE.test(text)
}

/** Folds orthographic variants so «نظرةٌ عامة» and «نظرة عامة» hit one entry. */
export function normalizeKey(text: string): string {
  return text
    .replace(TASHKEEL_RE, '')
    .replace(BIDI_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/\s+/g, ' ')
    .trim()
}

/** Arabic-Indic digits, thousands/decimal separators and bidi marks → plain Latin. */
export function latinize(text: string): string {
  return text
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String(EXTENDED_DIGITS.indexOf(digit)))
    .replace(/٬/g, ',')
    .replace(/٫/g, '.')
    .replace(BIDI_RE, '')
}

let normalizedIndex: Map<string, string> | null = null
let indexedSource: Record<string, string> | null = null

function getIndex(dictionary: Record<string, string>): Map<string, string> {
  if (normalizedIndex && indexedSource === dictionary) return normalizedIndex
  const map = new Map<string, string>()
  for (const [key, value] of Object.entries(dictionary)) {
    map.set(normalizeKey(key), value)
  }
  normalizedIndex = map
  indexedSource = dictionary
  return map
}

function mapPunctuation(mark: string): string {
  return mark
    .replace(/؟/g, '?')
    .replace(/،/g, ',')
    .replace(/؛/g, ';')
}

function lookupCore(core: string, dictionary: Record<string, string>, index: Map<string, string>): string | null {
  const direct = dictionary[core]
  if (direct) return direct
  const normalized = index.get(normalizeKey(core))
  if (normalized) return normalized
  return null
}

/* ───────────────────────────── dates & times ─────────────────────────────── */

const EN_MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const EN_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const AR_MONTHS: Record<string, number> = {
  يناير: 0, فبراير: 1, مارس: 2, ابريل: 3, مايو: 4, يونيو: 5,
  يوليو: 6, اغسطس: 7, سبتمبر: 8, اكتوبر: 9, نوفمبر: 10, ديسمبر: 11,
}
const AR_WEEKDAYS: Record<string, string> = {
  الاحد: 'Sunday', الاثنين: 'Monday', الثلاثاء: 'Tuesday', الاربعاء: 'Wednesday',
  الخميس: 'Thursday', الجمعه: 'Friday', السبت: 'Saturday',
}

function formatClock(hour: string, minute: string, period: string): string {
  const h = String(Number(hour))
  const m = minute.padStart(2, '0')
  return `${h}:${m} ${period === 'ص' ? 'AM' : 'PM'}`
}

/**
 * Rewrites a date/time string produced by `Intl.DateTimeFormat('ar-SA-u-nu-latn')`
 * into its English counterpart. Returns `null` when the text is not a date.
 */
export function translateDate(input: string): string | null {
  let s = latinize(input).replace(/\s+/g, ' ').trim()
  if (!s) return null

  // Time only: «7:42 م» / «٧:٤٢ م»
  const timeOnly = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([صم])$/)
  if (timeOnly) return formatClock(timeOnly[1], timeOnly[2], timeOnly[3])

  let weekday = ''
  const weekdayMatch = s.match(/^(الاحد|الاثنين|الثلاثاء|الاربعاء|الجمعة|الجمعه|الخميس|السبت)،?\s+/)
  if (weekdayMatch) {
    weekday = AR_WEEKDAYS[normalizeKey(weekdayMatch[1])] ?? ''
    s = s.slice(weekdayMatch[0].length)
  }

  let time = ''
  const timeMatch = s.match(/[،,]\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*([صم])\s*$/)
  if (timeMatch && timeMatch.index !== undefined) {
    time = formatClock(timeMatch[1], timeMatch[2], timeMatch[3])
    s = s.slice(0, timeMatch.index).trim()
  }

  let datePart = ''
  const longDate = s.match(/^(\d{1,2})\s+([\u0600-\u06FF]+)\s+(\d{4})$/)
  if (longDate) {
    const month = AR_MONTHS[normalizeKey(longDate[2])]
    if (month === undefined) return null
    const day = Number(longDate[1])
    datePart = weekday
      ? `${weekday}, ${day} ${EN_MONTHS_FULL[month]} ${longDate[3]}`
      : `${day} ${EN_MONTHS_SHORT[month]} ${longDate[3]}`
  } else {
    const shortDate = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    if (shortDate) {
      datePart = `${shortDate[1].padStart(2, '0')}/${shortDate[2].padStart(2, '0')}/${shortDate[3]}`
      if (weekday) datePart = `${weekday}, ${datePart}`
    }
  }

  if (!datePart) return null
  return time ? `${datePart}, ${time}` : datePart
}

/* ───────────────────────── counted nouns in code ─────────────────────────── */

type Rule = [RegExp, string | ((...args: string[]) => string)]

/** Arabic singular/dual/plural forms of the same counted noun. */
function counted(noun: string, forms: string[], oneNoun: string, manyNoun: string): Rule[] {
  const rules: Rule[] = []
  for (const form of forms) {
    const f = form.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    rules.push([
      new RegExp(`^(\\d[\\d,]*)\\s*${f}$`),
      (_m: string, count: string) => `${count} ${count === '1' ? oneNoun : manyNoun}`,
    ])
    if (form === noun) rules.push([new RegExp(`^${f}$`), `1 ${oneNoun}`])
  }
  return rules
}

const pluralize = (count: string, one: string, many: string) => `${count} ${count === '1' ? one : many}`

const NUMERIC_PATTERNS: Rule[] = [
  // Counted nouns generated in code (counters, chips, select options).
  ...counted('سنة', ['سنة', 'سنوات'], 'year', 'years'),
  ...counted('عام', ['عام', 'أعوام'], 'year', 'years'),
  ...counted('شهر', ['شهر', 'أشهر'], 'month', 'months'),
  ...counted('يوم', ['يوم', 'أيام'], 'day', 'days'),
  ...counted('ساعة', ['ساعة', 'ساعات'], 'hour', 'hours'),
  ...counted('دقيقة', ['دقيقة', 'دقائق'], 'minute', 'minutes'),
  ...counted('ثانية', ['ثانية', 'ثوان'], 'second', 'seconds'),
  ...counted('بند', ['بند', 'بندًا', 'بندا', 'بنود'], 'item', 'items'),
  ...counted('عرض', ['عرض', 'عرضًا', 'عرضا', 'عروض'], 'offer', 'offers'),
  ...counted('تذكرة', ['تذكرة', 'تذاكر'], 'ticket', 'tickets'),
  ...counted('طلب', ['طلب', 'طلبًا', 'طلبا', 'طلبات'], 'request', 'requests'),
  ...counted('فحص', ['فحص', 'فحصًا', 'فحصا', 'فحوص', 'فحوصات'], 'inspection', 'inspections'),
  ...counted('مستخدم', ['مستخدم', 'مستخدمًا', 'مستخدما', 'مستخدمين'], 'user', 'users'),
  ...counted('فاحص', ['فاحص', 'فاحصًا', 'فاحصا', 'فاحصين'], 'inspector', 'inspectors'),
  ...counted('عميل', ['عميل', 'عميلًا', 'عميلا', 'عملاء'], 'customer', 'customers'),
  ...counted('مدير', ['مدير', 'مديرًا', 'مديرا', 'مدراء'], 'admin', 'admins'),
  ...counted('مدينة', ['مدينة', 'مدن'], 'city', 'cities'),
  ...counted('ملف', ['ملف', 'ملفات'], 'file', 'files'),
  ...counted('صورة', ['صورة', 'صور'], 'photo', 'photos'),
  ...counted('حرف', ['حرف', 'أحرف', 'احرف'], 'letter', 'letters'),
  ...counted('ريال', ['ريال', 'ريالًا', 'ريالا', 'ريالات'], 'SAR', 'SAR'),
  // Dual forms written as words by `Intl.RelativeTimeFormat` / relative-time.ts.
  [/^(\d[\d,]*)\s*يومان$/, (_m: string, n: string) => pluralize(n, 'day', 'days')],
  [/^(\d[\d,]*)\s*شهران$/, (_m: string, n: string) => pluralize(n, 'month', 'months')],
  [/^(\d[\d,]*)\s*سنتان$/, (_m: string, n: string) => pluralize(n, 'year', 'years')],
  [/^(\d[\d,]*)\s*ساعتان$/, (_m: string, n: string) => pluralize(n, 'hour', 'hours')],
  [/^يومان$/, '2 days'],
  [/^شهران$/, '2 months'],
  [/^سنتان$/, '2 years'],
  [/^ساعتان$/, '2 hours'],
  [/^(\d[\d,]*)\s*ريال(?:\s*سعودي)?$/, '$1 SAR'],
  [/^(\d[\d,]*)\s*كم$/, '$1 km'],
  // SLA / duration abbreviations used by the support console.
  [/^(\d[\d,]*)\s*د$/, '$1 min'],
  [/^(\d[\d,]*)\s*س$/, '$1 h'],
  // Relative spans: «1 سنة و3 أشهر».
  [/^(\d+) (?:سنة|سنتان|سنوات) و(\d+) (?:أشهر|شهر|شهران)$/, (_m, years: string, months: string) => `${pluralize(years, 'year', 'years')} and ${pluralize(months, 'month', 'months')}`],
  // Dashboard / console counter phrases.
  [/^(\d[\d,]*)\s*غير مسندة$/, '$1 unassigned'],
  [/^(\d[\d,]*)\s*حرجة$/, '$1 critical'],
  [/^(\d[\d,]*)\s*متأخرة$/, '$1 overdue'],
  [/^(\d[\d,]*)\s*مفتوحة$/, '$1 open'],
  [/^(\d[\d,]*)\s*مغلقة$/, '$1 closed'],
  [/^(\d[\d,]*)\s*مكتملة$/, '$1 completed'],
  [/^(\d[\d,]*)\s*ملغاة$/, '$1 cancelled'],
  [/^(\d[\d,]*)\s*معلّقة$/, '$1 pending'],
  [/^(\d[\d,]*)\s*معلَّقة$/, '$1 pending'],
  [/^(\d[\d,]*)\s*قيد التنفيذ$/, '$1 in progress'],
  [/^(\d[\d,]*)\s*قيد المعالجة$/, '$1 in progress'],
  [/^(\d[\d,]*)\s*عرض بانتظار القرار$/, (_m: string, n: string) => `${pluralize(n, 'offer', 'offers')} awaiting decision`],
  [/^(\d[\d,]*)\s*فحص مكتمل من (\d[\d,]*)$/, (_m, done: string, total: string) => `${pluralize(done, 'completed inspection', 'completed inspections')} of ${total}`],
  [/^(\d[\d,]*)\s*فحص معلَّم للمراجعة$/, (_m: string, n: string) => `${pluralize(n, 'inspection', 'inspections')} flagged for review`],
  [/^(\d[\d,]*)\s*فحص معلّم للمراجعة$/, (_m: string, n: string) => `${pluralize(n, 'inspection', 'inspections')} flagged for review`],
  [/^(\d[\d,]*)\s*طلب بانتظار المراجعة$/, (_m: string, n: string) => `${pluralize(n, 'application', 'applications')} awaiting review`],
  [/^(\d[\d,]*)\s*طلبًا جديدًا$/, (_m: string, n: string) => `${n} new requests`],
  [/^(\d[\d,]*)\s*أحرف معتمدة$/, (_m: string, n: string) => `${pluralize(n, 'approved letter', 'approved letters')}`],
  [/^الإجمالي (\d[\d,]*)$/, 'Total $1'],
  [/^المتوسط (\d[\d,]*)\/يوم$/, 'Average $1/day'],
  [/^تحديث كل (\d[\d,]*) ثانية$/, 'Refresh every $1 seconds'],
  [/^من آخر (\d[\d,]*) طلبًا$/, (_m: string, n: string) => `of the last ${n} ${n === '1' ? 'request' : 'requests'}`],
  [/^من آخر (\d[\d,]*)$/, 'of the last $1'],
  [/^الخطوة (\d[\d,]*)$/, 'Step $1'],
  [/^عرض الكل \((\d[\d,]*)\)$/, 'View all ($1)'],
  [/^(\d[\d,]*) مدن مدعومة$/, '$1 supported cities'],
  [/^إنجاز ([\u0600-\u06FF]+)$/, (_m, month: string) => {
    const index = AR_MONTHS[normalizeKey(month)]
    return index === undefined ? `Performance ${month}` : `${EN_MONTHS_FULL[index]} performance`
  }],
  [/^([\u0600-\u06FF]+): (\d[\d,]*) مكتمل، (\d[\d,]*) ملغى$/, (_m, month: string, done: string, cancelled: string) => {
    const index = AR_MONTHS[normalizeKey(month)]
    const label = index === undefined ? month : EN_MONTHS_FULL[index]
    return `${label}: ${done} completed, ${cancelled} cancelled`
  }],
  [/^متأخر (\d[\d,]*) د$/, '$1 min late'],
  [/^خلال (\d[\d,]*) د$/, 'within $1 min'],
  [/^حرجة: (\d+)، عالية: (\d+)، متوسطة: (\d+)، منخفضة: (\d+)$/, 'Critical: $1, High: $2, Medium: $3, Low: $4'],
  [/^تحديد (.+)$/, 'Select $1'],
  [/^رمز QR لتقرير (.+)$/, 'QR code for report $1'],
  [/^استلام الطلبات وتوثيق الفحوصات في (.+)\.$/, 'Receive requests and document inspections in $1.'],
  [/^أنت في واجهة الفاحص بصلاحيات المالك\. كل إجراء تسجّله هنا يُنسب إلى حسابك كفاحص لميدان (.+)\.$/, 'You are in the inspector surface with owner permissions. Every action you record here is attributed to your inspector account for the $1 field.'],
  // Weekday bar labels: «سبت: 0 طلب».
  [/^(سبت|أحد|اثنين|ثلاثاء|أربعاء|خميس|جمعة|اليوم): (\d[\d,]*) طلب$/, (_m, day: string, count: string) => {
    const map: Record<string, string> = { سبت: 'Sat', أحد: 'Sun', اثنين: 'Mon', ثلاثاء: 'Tue', أربعاء: 'Wed', خميس: 'Thu', جمعة: 'Fri', اليوم: 'Today' }
    return `${map[day] ?? day}: ${pluralize(count, 'request', 'requests')}`
  }],
]

function translateNumeric(core: string): string | null {
  for (const [pattern, replacement] of NUMERIC_PATTERNS) {
    if (!pattern.test(core)) continue
    if (typeof replacement === 'function') return core.replace(pattern, replacement)
    return core.replace(pattern, replacement)
  }
  return null
}

/* ────────────────────────────── core pipeline ────────────────────────────── */

function translateCore(core: string, dictionary: Record<string, string>, index: Map<string, string>): string | null {
  const exact = lookupCore(core, dictionary, index)
  if (exact) return exact

  // «تم الإرسال بنجاح.» → translate «تم الإرسال بنجاح» and re-attach punctuation.
  const punctuated = core.match(/^([\s\S]*?)([.؟!:،,؛]+)$/)
  if (punctuated) {
    const base = lookupCore(punctuated[1], dictionary, index)
    if (base) return base + mapPunctuation(punctuated[2])
  }

  // «نظرة عامة:» / «(نظرة عامة)» → translate the inner phrase, keep the brackets.
  const wrapped = core.match(/^([([«"'\-–—•·]\s*)([\s\S]*?)(\s*[)\]»"'\-–—•·:]+)$/)
  if (wrapped) {
    const base = lookupCore(wrapped[2], dictionary, index)
    if (base) return wrapped[1] + base + wrapped[3]
  }

  // «عرض الكل (» — only a trailing bracket/symbol hangs off the phrase.
  const trailing = core.match(/^([\s\S]+?)(\s*[([{\-–—•·:]+)$/)
  if (trailing) {
    const base = lookupCore(trailing[1], dictionary, index)
    if (base) return base + trailing[2]
  }

  // «· ملغي» — leading symbol before a translatable word.
  const leading = core.match(/^([·•\-–—]\s*)([\s\S]+)$/)
  if (leading) {
    const base = lookupCore(leading[2], dictionary, index)
    if (base) return leading[1] + base
  }

  const numeric = translateNumeric(core) ?? translateNumeric(latinize(core))
  if (numeric) return numeric

  const date = translateDate(core)
  if (date) return date

  return translateWords(core, dictionary, index)
}

/**
 * «تويوتا كامري 2021» — a short value typed by a user (car make + model, or a
 * district) where every Arabic word is a known word and the rest is digits or
 * Latin. Only strings of 2–5 tokens with no Arabic punctuation qualify, so
 * ordinary sentences never reach this path.
 */
function translateWords(core: string, dictionary: Record<string, string>, index: Map<string, string>): string | null {
  if (/[،؛؟]/.test(core)) return null
  const tokens = core.split(/\s+/)
  if (tokens.length < 2 || tokens.length > 5) return null
  let translatedAny = false
  const out: string[] = []
  for (const token of tokens) {
    if (!ARABIC_LETTER_RE.test(token)) {
      if (!/^[\d.,\-/:]+$/.test(token)) return null
      out.push(token)
      continue
    }
    const translated = lookupCore(token, dictionary, index)
    if (!translated) return null
    translatedAny = true
    out.push(translated)
  }
  return translatedAny ? out.join(' ') : null
}

/** «a · b» lines built in code from counters and labels: translate each part. */
function translateComposite(core: string, dictionary: Record<string, string>, index: Map<string, string>): string | null {
  const parts = core.split(/\s+·\s+/)
  if (parts.length < 2) return null
  let changed = false
  const out = parts.map((part) => {
    const translated = translateCore(part, dictionary, index)
    if (translated !== null) {
      changed = true
      return translated
    }
    return part
  })
  return changed ? out.join(' · ') : null
}

/** «الدمام، الخبر، الجبيل» — a comma list where every item has a dictionary entry. */
function translateList(core: string, dictionary: Record<string, string>, index: Map<string, string>): string | null {
  if (!core.includes('، ')) return null
  const parts = core.split(/،\s+/)
  if (parts.length < 2) return null
  const out: string[] = []
  for (const part of parts) {
    const translated = lookupCore(part, dictionary, index)
    if (!translated) return null
    out.push(translated)
  }
  return out.join(', ')
}

/**
 * Translates one Arabic string into English. Returns the input unchanged when
 * the locale is Arabic, when there is no Arabic in it, or when no translation
 * exists.
 */
export function translate(
  text: string,
  locale: Locale,
  dictionary: Record<string, string> = messages,
): string {
  if (locale === 'ar' || !text) return text

  if (!hasArabic(text)) {
    // Latin text can still carry Arabic-Indic digits or bidi marks from Intl.
    const cleaned = latinize(text)
    return cleaned === text ? text : cleaned
  }

  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/)
  const lead = match?.[1] ?? ''
  const core = match?.[2] ?? text
  const trail = match?.[3] ?? ''
  if (!core) return text

  const index = getIndex(dictionary)

  const direct = translateCore(core, dictionary, index)
  if (direct !== null) return lead + direct + trail

  const composite = translateComposite(core, dictionary, index)
  if (composite !== null) return lead + composite + trail

  const list = translateList(core, dictionary, index)
  if (list !== null) return lead + list + trail

  // «٥٠٠» / «5/٥» / «،» — no Arabic letters left once digits and punctuation
  // are mapped to their Latin forms.
  const latinized = latinize(core)
  if (!ARABIC_LETTER_RE.test(latinized)) {
    const mapped = mapPunctuation(latinized)
    if (mapped !== core) return lead + mapped + trail
  }

  return text
}

/** Builds a translator bound to one locale. */
export function translatorFor(locale: Locale): Translator {
  return (ar, en) => (locale === 'en' ? (en ?? translate(ar, 'en')) : ar)
}

/** Number of dictionary entries — used by the i18n tests as a coverage guard. */
export function dictionarySize(dictionary: Record<string, string> = messages): number {
  return Object.keys(dictionary).length
}
