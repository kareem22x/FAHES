/**
 * ترجمة أخطاء Clerk إلى عربية صريحة.
 *
 * ── لماذا هذا الملف ───────────────────────────────────────────────────────
 *
 * كان `sign-in.tsx` يعرض `err.message` كما هي. ورسائل Clerk **إنجليزية**
 * (`Couldn't find your account.` · `Code is incorrect.`)، وقد قيست فعليًّا في
 * المعاينة: بعد إدخال بريد غير مسجَّل ظهر النصّ الإنجليزي وسط واجهة عربية
 * بالكامل. وهذا أسوأ من رسالة عامة: المستخدم يقرأ لغة لا يعرفها في اللحظة
 * التي يحتاج فيها أن يعرف ماذا يفعل.
 *
 * ── ولماذا بالرمز لا بالنصّ ───────────────────────────────────────────────
 *
 * Clerk يعيد `errors: [{ code, message, longMessage }]`. و`message` **قابلة
 * للتغيير** بين إصداراتهم ولغاتهم؛ أما `code` فمعرّف مستقرّ موثَّق
 * (`form_identifier_not_found`، `form_code_incorrect`…). فالمطابقة على
 * الرمز تبقى صحيحة بعد أي تحديث، والمطابقة على النصّ تنكسر بلا إنذار.
 *
 * ── ⚠️ ولا نكشف النصّ الإنجليزي عند المجهول ────────────────────────────────
 *
 * رمز لا نعرفه ⇒ الرسالة البديلة العربية (التي يمرّرها المستدعي) + تسجيل
 * الرمز في السجلّ للمطوّر. خلط لغتين في شاشة واحدة ليس «شفافية»، بل عطب
 * عرض. ومن يحتاج التفصيل يجد الرمز في سجلّ وحدة التحكّم.
 */

/** شكل الخطأ كما يصل من Clerk فعليًّا (لا `Error` عاديًّا). */
type ClerkErrorShape = {
  errors?: readonly { code?: string; message?: string; longMessage?: string }[]
  message?: string
}

/** الأكواد التي تظهر فعلًا في مسار البريد + الرمز، ومعانيها بالعربية. */
const MESSAGES: Record<string, string> = {
  form_identifier_not_found: 'لا يوجد حساب بهذا البريد الإلكتروني. تحقّق من الكتابة، أو أنشئ حسابك من الموقع.',
  form_identifier_exists: 'هذا البريد مسجَّل مسبقًا — سجّل الدخول بدلًا من إنشاء حساب.',
  form_param_format_invalid: 'صيغة البريد الإلكتروني غير صحيحة.',
  form_param_nil: 'أدخل بريدك الإلكتروني أولًا.',
  form_code_incorrect: 'الرمز غير صحيح. تحقّق من الأرقام وأعد المحاولة.',
  form_code_sign_in_invalid: 'الرمز غير صحيح. تحقّق من الأرقام وأعد المحاولة.',
  verification_expired: 'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.',
  verification_failed: 'تعذّر التحقق من الرمز. اطلب رمزًا جديدًا.',
  verification_already_verified: 'الرمز مُستعمل مسبقًا. اطلب رمزًا جديدًا.',
  too_many_requests: 'محاولات كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة.',
  captcha_invalid: 'تعذّر التحقق من أنك لست روبوتًا. أعد المحاولة.',
  captcha_unavailable: 'خدمة التحقق من الروبوت غير متاحة الآن. أعد المحاولة بعد قليل.',
  session_exists: 'أنت مسجّل الدخول بالفعل.',
  identifier_already_signed_in: 'أنت مسجّل الدخول بالفعل.',
  not_allowed_access: 'هذا البريد غير مسموح له بالدخول إلى هذه المنصة.',
  user_locked: 'قُفل الحساب مؤقتًا بعد محاولات متكرّرة. انتظر ساعة أو تواصل مع الدعم.',
  user_banned: 'هذا الحساب موقوف. تواصل مع الدعم.',
  network_error: 'تعذّر الاتصال بالخادم. تحقّق من الإنترنت وأعد المحاولة.',
}

/** كود Clerk الأول في الخطأ، أو `null`. */
export function clerkErrorCode(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null
  const shape = error as ClerkErrorShape
  const first = shape.errors?.[0]
  if (first?.code) return first.code
  return null
}

/**
 * رسالة عربية جاهزة للعرض.
 *
 * `fallback` **إلزامية**: خطأ بلا كود معروف (شبكة، انقطاع، خطأ برمجي) يجب أن
 * يُنتج جملة عربية مفهومة، لا `undefined` ولا نصًّا إنجليزيًّا.
 */
export function arabicClerkError(error: unknown, fallback: string): string {
  const code = clerkErrorCode(error)

  if (code && MESSAGES[code]) return MESSAGES[code]

  // بلا كود: قد يكون `TypeError: Failed to fetch` أو انقطاعًا. نميّزه عن
  // «رمز خاطئ» لأن العلاج مختلف تمامًا.
  if (error instanceof TypeError) return MESSAGES.network_error

  if (code) {
    // رمز مجهول: نُسجّله للمطوّر ونعرض البديل العربي — لا النصّ الإنجليزي.
    console.warn('[fahes] Clerk error code not mapped:', code)
  }

  return fallback
}
