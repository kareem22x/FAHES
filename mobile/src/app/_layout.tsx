/**
 * التخطيط الجذري.
 *
 * ── ترتيب ما يحدث هنا مهم ─────────────────────────────────────────────────
 *
 *   1. `enforceRTL()` — على مستوى الوحدة، **قبل** رسم أي شاشة. المنصّة تقرأ
 *      قيمة الاتجاه عند الإقلاع فقط، فنداؤه داخل مكوّن متأخّر جدًّا.
 *   2. `applyWebInputChrome()` — ورقة أنماط الويب (`touch-action` وإلغاء
 *      اختيار النصّ). ضبط مستند لا حالة واجهة، فلا يخصّ الجهاز.
 *   3. `assertEnv()` — يشتكي مبكرًا على إعداد خاطئ بدل رسالة غامضة من Clerk.
 *   4. `SplashScreen.preventAutoHideAsync()` — قبل أول رسم، وإلا وميض أبيض
 *      بين شاشة البداية والواجهة.
 *
 * 🩸 **`enforceRTL()` ليست ترفًا — إغفالها عطب مُشاهَد.** بدونه يبقى
 * `document.documentElement` بلا `dir="rtl"` على الويب، فلا تُقلب
 * `flexDirection: 'row'`، وتنفصل نقطة البداية عن النصّ. وفي **القائمة
 * الجانبية** يظهر الأثر صريحًا: مضيفها `flexDirection: row` +
 * `justifyContent: flex-start` يعتمد على اتجاه المستند ليضع اللوح على حافة
 * **البداية** (اليمين في العربية). بلا `dir="rtl"` صارت البداية **يسارًا**،
 * فبقي اللوح عند `x=0` ثم أزاحه `translateX(+panelWidth)` إلى `x=320` —
 * فظهر منه **٧٠px داخل الشاشة** (قيس بـ`getBoundingClientRect`: `panel
 * x=320 w=320` في حاشية 390، `parentDir: ltr`).
 * ⇒ **والفحوصات الساكنة كلها نجحت على هذه الحالة** (`tsc` · `eslint`).
 *
 * ── ترتيب المزوّدات ───────────────────────────────────────────────────────
 *
 * `GestureHandlerRootView` الأب outermost، ثم `KeyboardProvider`، ثم
 * `SafeAreaProvider`، ثم المصادقة، ثم الثيم، ثم `SideDrawerProvider`.
 *
 * و`SideDrawerProvider` **خارج `Stack`** عن قصد: الزرّ الذي يفتح القائمة يعيش
 * داخل شاشة، واللوح يعيش هنا — فالحالة يجب أن تعلو الاثنين، وتعلو شريط
 * التنقّل السفلي أيضًا (والشريط شقيق للشاشات لا ابن لها).
 *
 * ── ⚠️ `KeyboardProvider` شرط لا تحسين ────────────────────────────────────
 *
 * كل مكوّنات `react-native-keyboard-controller` تقرأ سياقًا يُنشئه هذا المزوّد،
 * وبدونه تُطلق المكتبة تحذيرًا وتبقى بلا أثر. وهو يُرسم بـ`flex: 1` فلا يخنق
 * الشجرة. وعلى الويب يسقط إلى `View` عاديّة (كل استدعاءات الوحدة الأصلية
 * `NOOP`) ⇒ آمن بلا فصل منصّي عند الجذر.
 *
 * ── ⚠️ لا `ClerkProvider` هنا ─────────────────────────────────────────────
 *
 * `AppAuthProvider` هو مالكه الوحيد، ويعرّض `useSession` و`useApiToken`.
 * مزوّدان متداخلان يعنيان جلستين.
 *
 * ⚠️ ولا يوجد جسر رمز عامّ: طبقة الـAPI (`lib/api.ts`) **تستلم الرمز وسيطًا**
 * في كل نداء، والرمز يُجدَّد من `useApiToken()`. لا رمز مخزَّن ولا حالة عامّة.
 *
 * ⚠️ ولا `app/index.tsx`: مسار `/` تخدمه `(tabs)/index` وحدها.
 */

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native'

import { SideDrawer, SideDrawerProvider } from '@/components/navigation/side-drawer'
import { SideDrawerMenu } from '@/components/navigation/side-drawer-menu'
import { UpdateBanner } from '@/components/ui/update-banner'
import { AppAuthProvider, useSession } from '@/lib/auth'
import { assertEnv } from '@/lib/env'
import { RoleProvider } from '@/lib/role'
import { enforceRTL } from '@/lib/rtl'
import { applyWebInputChrome } from '@/lib/web-input'
import { useAppFonts } from '@/theme/fonts'
import { ThemeProvider as AppThemeProvider, useTheme } from '@/theme'

// ضبط على مستوى الوحدة — قبل رسم أي شاشة.
enforceRTL()
applyWebInputChrome()
assertEnv()

SplashScreen.preventAutoHideAsync().catch(() => {
  /* لا شيء: قد تكون أُخفيت مسبقًا في إعادة تحميل سريعة. */
})

/**
 * جسر الثيم إلى ملّاحة expo-router.
 *
 * ⚠️ نُمرّر رموزنا لا ثيم المكتبة الافتراضي (أبيض/أسود صريح)، وإلا ظهرت
 * خلفية الرأس بيضاء في الوضع الداكن. و`ThemeProvider`/`DarkTheme`/
 * `DefaultTheme` **يعيد `expo-router` تصديرها** — فلا حاجة إلى
 * `@react-navigation/native` مباشرةً (وهي غير متاحة تحت pnpm الصارم أصلًا).
 */
function AppShell() {
  const t = useTheme()
  const { isSignedIn } = useSession()

  // إخفاء شاشة البداية بعد جاهزية الخطوط — و`requestAnimationFrame` يضمن أن
  // الإطار الأول مرسوم فعلًا قبل الإخفاء (وإلا وميض).
  const fontsReady = useAppFonts()
  useEffect(() => {
    if (!fontsReady) return
    const frame = requestAnimationFrame(() => {
      SplashScreen.hideAsync().catch(() => {
        /* لا شيء. */
      })
    })
    return () => cancelAnimationFrame(frame)
  }, [fontsReady])

  const base = t.isDark ? DarkTheme : DefaultTheme
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      background: t.colors.background,
      card: t.colors.surface,
      text: t.colors.text,
      border: t.colors.border,
      primary: t.colors.accent,
    },
  }

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={t.isDark ? 'light' : 'dark'} />
      <SideDrawerProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: t.colors.background },
            animation: 'slide_from_left',
          }}
        >
          <Stack.Screen name="sign-in" options={{ animation: 'fade' }} />
          <Stack.Screen name="register" options={{ animation: 'slide_from_left' }} />
          {/*
            `apply-inspector` شاشة جذر لا تبويب: من اختار «فاحص» عند التسجيل
            يُقاد إليها قبل أن يصير له تبويب مهام أصلًا. ولو كانت تبويبًا لظهر
            في الشريط لقوافل لا تراها — والتبويب يُخفى بـ`href: null` ولا يُمنع.
          */}
          <Stack.Screen name="apply-inspector" options={{ animation: 'slide_from_left' }} />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        </Stack>
        {/* شريط التحديث فوق كل الشاشات: التحديث يخصّ التطبيق لا شاشة بعينها. */}
        <UpdateBanner />
        <SideDrawer>
          {/*
            ⚠️ محتوى القائمة يُرسم **بعد الجلسة فقط**.
            
            `SideDrawer` يبقى مثبَّتًا هنا (حالته تعلو الشاشات)، لكن محتواه كان
            يُرسم بلا جلسة أيضًا. والأثر قيس في المتصفّح لا بالتخمين: شاشة الدخول
            كانت تحمل في الـDOM «التنبيهات · حسابي · تسجيل الخروج» **مع** «عميل ·
            عميل» في التذييل — وهي أزرار اللوح المُزاح خارج الشاشة. والمشكلة ليست
            بصرية: أزرار `role="button"` خارج الشاشة تبقى في شجرة الوصولية،
            فيصلها قارئ الشاشة والتنقّل بلوحة المفاتيح على الويب — على شاشة دخول.
            و«عميل» هناك كان **كذبًا**: الدور لم يُقرأ بعد.
          */}
          {isSignedIn ? <SideDrawerMenu /> : null}
        </SideDrawer>
      </SideDrawerProvider>
    </ThemeProvider>
  )
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.flex}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <AppAuthProvider>
            {/*
              `RoleProvider` **داخل** المصادقة: يقرأ الجلسة ليقرّر متى ينداء
              `/api/me`، ويُجدّد الرمز من `useApiToken` الذي يعيش هناك.
              و**خارج** الثيم لأن الشاشات تقرأ الصلاحيات لترسم تنقّلًا لا
              لترسم لونًا — فلا معنى لاعتمادها على الثيم.
            */}
            <RoleProvider>
              <AppThemeProvider>
                <AppShell />
              </AppThemeProvider>
            </RoleProvider>
          </AppAuthProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
})
