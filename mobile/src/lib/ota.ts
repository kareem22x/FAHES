/**
 * التحديثات السحابية (OTA) — الجهاز فقط.
 *
 * ── لماذا ملفّان (`.ts` و`.web.ts`) ─────────────────────────────────────────
 *
 * `expo-updates` وحدة أصلية: استيرادها في حزمة الويب يُدخل شيفرة لا معنى لها
 * هناك، وقد يُسقط تصدير الويب نفسه. والويب لا يحتاجها أصلًا — صفحته تُحدَّث
 * بإعادة النشر، وهي تعمل دائمًا بأحدث نسخة. فالفصل المنصّي هو التعبير الصحيح
 * عن الفرق، لا `if (Platform.OS === 'web')` مبعثر في المكوّنات.
 *
 * ── ما يحدث فعلًا ───────────────────────────────────────────────────────────
 *
 * `app.json` يضبط `checkAutomatically: "ON_LOAD"` ⇒ التطبيق يسأل
 * `/api/updates` عند كل إقلاع. النسخة الجديدة تُنزَّل في الخلفية وتُطبَّق في
 * الإقلاع **التالي**. وهذا يعني أن المستخدم قد يبقى على نسخة قديمة أيامًا إن
 * لم يُغلق التطبيق — ولهذا الشريط في `update-banner.tsx`: يُنزّل الآن ويُعيد
 * التشغيل بضغطة، بدل انتظار إقلاع قد لا يأتي.
 *
 * ⚠️ لا يعمل هذا في نسخة التطوير (`__DEV__`): `isEnabled` ترجع `false`،
 * و`checkForUpdateAsync` ترمي. الفحص هنا يحترم ذلك بدل أن يُغرِق السجل بأخطاء
 * لا معنى لها أثناء التطوير.
 */

import * as Updates from 'expo-updates'

export type UpdateCheck =
  | { status: 'unavailable' }
  | { status: 'up-to-date' }
  | { status: 'ready' }
  | { status: 'failed'; error: string }

/** هل التحديثات مفعّلة في هذه النسخة من الحزمة؟ */
export function updatesEnabled(): boolean {
  return Updates.isEnabled && !__DEV__
}

/**
 * يسأل الخادم، ويُنزّل إن وُجد جديد.
 *
 * الفصل بين `checkForUpdateAsync` و`fetchUpdateAsync` مقصود: الأولى لا تُنزّل
 * شيئًا، والثانية قد تستغرق ثوانيَ على شبكة ضعيفة. الشريط يعرض «جارٍ التنزيل»
 * بينهما بدل أن يتجمّد.
 */
export async function checkForUpdate(): Promise<UpdateCheck> {
  if (!updatesEnabled()) return { status: 'unavailable' }

  try {
    const check = await Updates.checkForUpdateAsync()
    if (!check.isAvailable) return { status: 'up-to-date' }

    const fetched = await Updates.fetchUpdateAsync()
    return fetched.isNew ? { status: 'ready' } : { status: 'up-to-date' }
  } catch (error) {
    // رسالة الخادم أو الشبكة لا تُعرَض للمستخدم كما هي؛ الشريط يقول «تعذّر»
    // ويعيد المحاولة عند الإقلاع التالي على أي حال.
    return { status: 'failed', error: error instanceof Error ? error.message : 'unknown' }
  }
}

/** يُعيد تشغيل التطبيق على النسخة المنزَّلة. */
export async function applyUpdate(): Promise<void> {
  if (!updatesEnabled()) return
  await Updates.reloadAsync()
}

/**
 * معرّف النسخة العاملة — يُعرض في «حسابي» وفي بلاغات الدعم.
 *
 * `null` في نسخة التطوير، لأن `updateId` يكون `null` حين لا تحديث مطبَّق.
 */
export function runningUpdateId(): string | null {
  if (!updatesEnabled()) return null
  return Updates.updateId ?? null
}
