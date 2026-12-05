/**
 * أين يهبط المستخدم بعد تبديل الواجهة.
 *
 * ── لماذا خريطة صريحة لا `capabilities.home` ──────────────────────────────
 *
 * الخادم يُرسل `home` بالفعل، فكان الأقرب أن نستعمله كما هو. لكن
 * `typedRoutes: true` في `app.json` يرفض `string` عامًّا ويطلب نوعًا حرفيًّا،
 * والتحويل النوعي (`as Href`) يُخفي الخطأ الحقيقي: مسار لم يُنشأ بعد — فينتهي
 * المستخدم على `+not-found` بدل شاشته، بلا خطأ ترجمة.
 *
 * فالخريطة هنا **مرآة** لـ`HOME_BY_SURFACE` في `lib/app-capabilities.ts`،
 * وهي مرآة موثَّقة كبقية مرايا التطبيق (`capabilities.ts` · `types.ts`).
 *
 * ── ⚠️ ولماذا البديل `account` ────────────────────────────────────────────
 *
 * الواجهة `account` مباحة في **كل** الواجهات (تبويب مشترك)، فهي المسار الوحيد
 * الذي لا يدور معه حرس المسار: مخرج الحرس يجب أن يكون مقطعًا مباحًا وإلا دار
 * التطبيق بين تحويلين (انظر `lib/route-guard.ts`).
 */

import type { Href } from 'expo-router'

import type { AppSurface } from './capabilities'

const HOME_HREF_BY_SURFACE: Record<AppSurface, Href> = {
  customer: '/(tabs)',
  inspector: '/(tabs)/jobs',
  admin: '/(tabs)/console',
  pending: '/(tabs)/gate',
}

/**
 * `string` لا `AppSurface`: القيمة قد تصل من الخادم موسومةً بواجهة لا يعرفها
 * هذا الإصدار من التطبيق (خادم أحدث من الحزمة المثبَّتة)، و`undefined` هنا
 * يعني شاشة سوداء.
 */
export function homeHrefFor(surface: string): Href {
  return (HOME_HREF_BY_SURFACE as Record<string, Href | undefined>)[surface] ?? '/(tabs)/account'
}
