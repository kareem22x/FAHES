// ⚠️ الاستيراد من **مسارات الأوزان المفردة** لا من جذر الحزمة.
//
// جذر `@expo-google-fonts/alexandria` يصدّر الأوزان التسعة كلها، فيسحب
// ملفات `.ttf` التسعة إلى الحزمة — قياس فعلي على `expo export`:
// **1.55 ميجابايت** من الأوزان، منها أربعة لا نستخدمها إطلاقًا.
//
// الاستيراد من `<weight>/` يسحب ملفًا واحدًا لكل وزن. النتيجة 865 كيلوبايت
// بدل 1.55 ميجابايت — ثلث ما كان، على شبكة جوال في الميدان.
import { Alexandria_400Regular } from '@expo-google-fonts/alexandria/400Regular'
import { Alexandria_500Medium } from '@expo-google-fonts/alexandria/500Medium'
import { Alexandria_600SemiBold } from '@expo-google-fonts/alexandria/600SemiBold'
import { Alexandria_700Bold } from '@expo-google-fonts/alexandria/700Bold'
import { Alexandria_800ExtraBold } from '@expo-google-fonts/alexandria/800ExtraBold'
import { useFonts } from 'expo-font'

/**
 * الخطوط — Alexandria بأوزان الويب الخمسة نفسها.
 *
 * الويب يحمّل Alexandria عبر `@fontsource/alexandria` (`.woff2`)، وRN لا
 * يفكّ `.woff2` — يقرأ `.ttf`/`.otf` حصرًا. لذلك المصدر هنا
 * `@expo-google-fonts/alexandria` الذي يوزّع `.ttf` **لنفس الخط ونفس
 * الأوزان**: الاسم واحد فالشكل واحد؛ الحزمة مختلفة لأن الصيغة مختلفة.
 *
 * ⚠️ **لا تطلب وزنًا خارج الخمسة.** وزن غير محمّل يُركَّب صناعيًّا (synthetic)
 * — الحرف يميل ميكانيكيًّا وتتشوّه العربية. الخطأ صامت: لا تحذير ولا
 * استثناء، فقط شكل رديء.
 */
export const fontFamily = {
  regular: 'Alexandria_400Regular',
  medium: 'Alexandria_500Medium',
  semibold: 'Alexandria_600SemiBold',
  bold: 'Alexandria_700Bold',
  heavy: 'Alexandria_800ExtraBold',
} as const

export type FontFamilyKey = keyof typeof fontFamily

/** الخريطة التي تُمرَّر إلى `useFonts` — الوزن ↔ الملف. */
export const fontMap = {
  Alexandria_400Regular,
  Alexandria_500Medium,
  Alexandria_600SemiBold,
  Alexandria_700Bold,
  Alexandria_800ExtraBold,
} as const

/** خطاف تحميل الخطوط — يعيد جاهزية الخط فقط. */
export function useAppFonts(): boolean {
  const [loaded] = useFonts(fontMap)
  return loaded
}
