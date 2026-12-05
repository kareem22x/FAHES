/**
 * نسخة الويب من واجهة التحديثات — بلا تحديثات.
 *
 * الويب لا يُحدَّث بـOTA: كل زيارة تُحمّل الحزمة المنشورة نفسها، فإعادة النشر
 * على الخادم تكفي. وجود هذا الملف يُبقي الشيفرة الأصلية خارج حزمة الويب
 * (يستورد `expo-updates`، وهي وحدة أصلية)، ويُبقي الشاشات بلا `if (web)`
 * مبعثرة: تستدعي `checkForUpdate()` وتأخذ «لا يوجد تحديث» بلا حالة خاصة.
 */

export type UpdateCheck =
  | { status: 'unavailable' }
  | { status: 'up-to-date' }
  | { status: 'ready' }
  | { status: 'failed'; error: string }

export function updatesEnabled(): boolean {
  return false
}

export async function checkForUpdate(): Promise<UpdateCheck> {
  return { status: 'unavailable' }
}

export async function applyUpdate(): Promise<void> {
  /* لا شيء: إعادة تحميل الصفحة يفعلها المتصفح. */
}

export function runningUpdateId(): string | null {
  return null
}
