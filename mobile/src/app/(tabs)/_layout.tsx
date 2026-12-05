import { Redirect, usePathname, type Href } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Screen } from '@/components/ui/screen'
import { LoadingState } from '@/components/ui/states'
import { useSession } from '@/lib/auth'
import { iconFor } from '@/lib/capabilities'
import { haptic } from '@/lib/haptics'
import { useRole } from '@/lib/role'
import { routeGuard } from '@/lib/route-guard'
import { sessionGate } from '@/lib/session-gate'
import { TAB_BAR_CONTENT_HEIGHT, useTheme } from '@/theme'

/**
 * شريط التبويبات — **يتغيّر بحسب الدور**.
 *
 * ── من يقرّر أيّ تبويب يظهر ───────────────────────────────────────────────
 *
 * الخادم. `useRole()` تحمل `capabilities.tabs` القادمة من `GET /api/me`، وهي
 * المبنية على `lib/app-capabilities.ts` ومُختبَرة في `lib/app-capabilities.test.ts`.
 * السبب مباشر: التبويب الذي لا يملكه الدور يقود إلى مسار يجيب `401`/`403` —
 * أي إلى «تعذّر إكمال العملية» بالضبط. فالمجموعة تُشتقّ حيث تُقرَّر الصلاحية.
 *
 * ── 🩸 ترتيب الإعلان = ترتيب الشريط ───────────────────────────────────────
 *
 * `expo-router` يرتّب التبويبات بترتيب إعلان `<Tabs.Screen>` في هذا الملف،
 * **لا** بترتيب المصفوفة القادمة من الخادم. ولهذا تُعلَن **كل** الأسماء هنا
 * بترتيب واحد يخدم الأدوار كلها، ويُخفى ما ليس في `tabs` بـ`href: null`:
 *
 *     عميل    : index · orders · notifications · account
 *     فاحص    : jobs · wallet · notifications · account
 *     إدارة   : console · notifications · account
 *     بوابة   : gate · account
 *
 * الترتيب `index · jobs · orders · wallet · console · gate · notifications ·
 * account` يُنتج المقاطع الأربعة صحيحة لكل دور بلا فرز — فإعادة الترتيب
 * تعني أن دورًا واحدًا على الأقل سيظهر تبويباته بغير ترتيبه المقصود.
 *
 * ── 🩸 لماذا هذا الملف يحرس المجموعة كلها ─────────────────────────────────
 *
 * الشاشات تفترض وجود جلسة. لو كانت البوابة في الشاشة الأولى فقط، لأدّى أي
 * وصول مباشر إلى `/orders` (رابط، `router.replace`، إعادة تحميل في الويب)
 * إلى `getToken()` تُرجع `null` ⇒ خطأ **غير قابل لإعادة المحاولة** ⇒ شاشة
 * مسدودة. والحرس هنا لا في كل شاشة: قاعدة واحدة تُسأل مرّة واحدة.
 *
 * ⚠️ **الترتيب مهم**: `sessionGate` تفحص `isLoaded` أولًا (انظر
 * `lib/session-gate.ts`). والتحويل بـ`<Redirect>` لا بتأثير.
 *
 * ⚠️ **ولا يُرسم شريط قبل قرار الدور.** رسم شريط العميل لحظة ثم تبديله إلى
 * شريط الفاحص وميضٌ يُقرأ كعطب. ننتظر `useRole().loading`.
 */

/**
 * ارتفاع سطر التسمية.
 *
 * 🩸 بلا `lineHeight` صريح يرسم صندوق النصّ بارتفاع السطر الافتراضي للخطّ
 * (9px مع Alexandria) فتُقصّ النوازل العربية من أسفل — بلا أي خطأ.
 */
const LABEL_LINE_HEIGHT = 17

/**
 * كل تبويبات التطبيق بترتيب الشريط. التسمية والأيقونة هنا **بديلان** يُستعملان
 * للتبويب المُخفي (والمخفي لا يُرى) ولو أرسل الخادم اسمًا مجهولًا.
 */
const ALL_TABS = [
  { segment: 'index', title: 'الرئيسية', icon: 'map-pin' },
  { segment: 'jobs', title: 'المهام', icon: 'briefcase' },
  { segment: 'orders', title: 'طلباتي', icon: 'clipboard-list' },
  { segment: 'wallet', title: 'المحفظة', icon: 'wallet' },
  { segment: 'console', title: 'الإدارة', icon: 'shield' },
  { segment: 'gate', title: 'بوابة الدخول', icon: 'lock' },
  { segment: 'notifications', title: 'التنبيهات', icon: 'bell' },
  { segment: 'account', title: 'حسابي', icon: 'user' },
] as const

/**
 * المقطع ⇒ `href` الصريح.
 *
 * ⚠️ صريح لا مُشتقّ بـ`` `/(tabs)/${segment}` ``: `typedRoutes: true` يرفض
 * مسارًا مُشتقًّا (يفقد النوع الحرفي)، والتحويل النوعي يُخفي مسارًا غير موجود.
 * وهي نفس الخريطة في `side-drawer-menu.tsx` — تباعدُهما يعني قائمةً تقود إلى
 * تبويب مختلف عمّا يقود إليه الشريط.
 */
const HREF_BY_SEGMENT: Record<string, Href> = {
  index: '/(tabs)',
  jobs: '/(tabs)/jobs',
  orders: '/(tabs)/orders',
  wallet: '/(tabs)/wallet',
  console: '/(tabs)/console',
  gate: '/(tabs)/gate',
  notifications: '/(tabs)/notifications',
  account: '/(tabs)/account',
}

export default function TabsLayout() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const pathname = usePathname()
  const { isLoaded, isSignedIn } = useSession()
  const { capabilities, loading: roleLoading } = useRole()

  const gate = sessionGate(isLoaded, isSignedIn)

  if (gate === 'loading' || roleLoading) {
    return (
      <Screen>
        <LoadingState label="جارٍ التحقق من الجلسة…" />
      </Screen>
    )
  }

  if (gate === 'signed-out') return <Redirect href="/sign-in" />

  /**
   * ── 🩸 حرس المسار: «مُخفى» ليس «محميًّا» ────────────────────────────────
   *
   * `href: null` أدناه يُخفي التبويب من الشريط ولا يمنع الوصول إلى مساره.
   * والوصول يحدث فعلًا في ثلاث حالات مقيسة:
   *
   *   • المالك يبدّل الواجهة من «عميل» إلى «فاحص» وهو على `/` ⇒ يبقى على
   *     شاشة العميل بشريط فاحص — تنقّلان يتناقضان في شاشة واحدة.
   *   • رابط عميق أو إعادة تحميل على الويب: `/console` لعميل.
   *   • خروج ثم دخول بحساب آخر: أول إطار قد يحمل صلاحيات الحساب السابق.
   *
   * والقاعدة **تصحيحية لا مانعة**: مسار مباح ⇒ `null` ⇒ لا شيء يحدث (فلا
   * وميض). وهذا شرط ألا يدور التطبيق بين تحويلين — انظر `lib/route-guard.ts`.
   */
  const decision = routeGuard(pathname, capabilities)
  if (decision) {
    const href = HREF_BY_SEGMENT[decision.segment]
    // مقطع بلا `href` معروف: لا تحويل بدل تحويل إلى مسار مفقود.
    if (href) return <Redirect href={href} />
  }

  const visible = new Map(capabilities.tabs.map((tab) => [tab.segment, tab]))

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.colors.accent,
        tabBarInactiveTintColor: t.colors.textMuted,
        tabBarStyle: {
          backgroundColor: t.colors.surface,
          borderTopColor: t.colors.border,
          // الارتفاع 70 لا الافتراضي (~49): التسمية العربية تحتاج سطرًا أطول،
          // والأهم أنه يبقي هدف اللمس فوق 44 نقطة.
          //
          // ⚠️ `insets.bottom` يُضاف إلى الارتفاع **وإلى** الحشوة السفلية
          // معًا، فيبقى محتوى الشريط ثابتًا على كل جهاز.
          height: TAB_BAR_CONTENT_HEIGHT + insets.bottom,
          paddingTop: 5,
          paddingBottom: 5 + insets.bottom,
        },
        tabBarIconStyle: { marginBottom: 2 },
        tabBarLabelStyle: {
          fontFamily: t.font.semibold,
          fontSize: t.fontSize['2xs'],
          lineHeight: LABEL_LINE_HEIGHT,
        },
      }}
    >
      {ALL_TABS.map((fallback) => {
        const tab = visible.get(fallback.segment)
        const Icon = iconFor(tab?.icon ?? fallback.icon)

        return (
          <Tabs.Screen
            key={fallback.segment}
            name={fallback.segment}
            options={{
              title: tab?.title ?? fallback.title,
              // `null` يُخفي التبويب من الشريط ويُبقي المسار قائمًا — وهو
              // المطلوب: `/(tabs)/orders` يبقى صالحًا لعميل يقف في واجهة
              // الفاحص ثم يعود، بدل أن يصير مسارًا مفقودًا.
              href: tab ? undefined : null,
              tabBarIcon: ({ color, size }) => <Icon color={color} size={size} strokeWidth={2.2} />,
            }}
            listeners={{ tabPress: () => haptic.tap() }}
          />
        )
      })}
    </Tabs>
  )
}
