import { ClerkProvider, useAuth, useUser } from '@clerk/clerk-expo'
import * as SecureStore from 'expo-secure-store'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Platform } from 'react-native'

import { env } from './env'

/**
 * المصادقة — Clerk بنفس نسخة الويب.
 *
 * ── لماذا Clerk لا مصادقة جديدة ───────────────────────────────────────────
 *
 * الهوية في هذا المنتج **رقم الجوال**، والويب يبني عليها: بوابة الجوال
 * (`phoneGateDecision`)، فهرس `phone` الفريد، وفحص المالك بالمُعرّف. لو بنى
 * التطبيق مصادقة ثانية لصار عندنا مصدرا هوية — وهو أسرع طريق إلى «الحساب
 * موجود على الويب وغير موجود في التطبيق».
 *
 * ⇒ نفس النسخة (`pk_test_cmVsaWV2ZWQtZXdlLTkxNy5jbGVyay5hY2NvdW50cy5kZXYk`)،
 * فالمستخدم نفسه ورقم الجوال نفسه والسجل نفسه.
 *
 * ── مخزن الرموز ───────────────────────────────────────────────────────────
 *
 * `expo-secure-store` وليس `AsyncStorage`: رمز الجلسة سرّ فعلي، وAsyncStorage
 * ملف نصّي عادي يمكن قراءته على جهاز مروّت. SecureStore يذهب إلى Keychain
 * على iOS وKeystore على أندرويد.
 *
 * ⚠️ SecureStore يرفض القيم الأكبر من 2048 بايت على بعض أجهزة أندرويد. رمز
 * Clerk لجلسة عادية أصغر من ذلك، لكن رمزًا منفوخًا بالـclaims قد يقترب.
 * Clerk يكتب مفتاحًا لكل رمز على حدة (لا رمز واحد ضخم)، فلا يبلغ الحدّ.
 */
/**
 * مخزن الرموز.
 *
 * ── `expo-secure-store` لا يعمل على الويب ─────────────────────────────────
 *
 * على الويب لا يوجد Keychain ولا Keystore: `SecureStore` تُطلق استثناء
 * `UnavailabilityError` عند كل نداء. وكل الاستدعاءات هنا مغلَّفة بـ`try`،
 * فالنتيجة كانت **جلسة في الذاكرة فقط**: تُفتح، ثم تختفي بأول إعادة تحميل
 * للصفحة (أو تحديث سريع أثناء التطوير) ⇒ يرى المستخدم نفسه عائدًا إلى شاشة
 * الدخول بعد أن دخل بنجاح. وهذا بالضبط ما يُقرأ «التطبيق ما يدخلني».
 *
 * ⇒ على الويب نستخدم `localStorage`، وهو نفس ما يستخدمه الموقع نفسه مع Clerk
 * (والرمز أصغر وأقل خطرًا هناك: صفحة معاينة على أصل واحد، لا تطبيق مثبَّت).
 * وعلى iOS/Android يبقى `SecureStore` كما هو — لا تنازل أمنيًّا على الجهاز.
 *
 * ⚠️ `typeof localStorage` مفحوصة: التصدير الساكن (`web.output: static`)
 * يُصيَّر على Node حيث لا `window`.
 */
const isWeb = Platform.OS === 'web'

function webStorage(): Storage | null {
  if (!isWeb) return null
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    // وضع التصفّح الخاصّ/الكوكيز المحجوبة: الوصول يرمي لا يعيد null.
    return null
  }
}

const tokenCache = {
  async getToken(key: string): Promise<string | null> {
    const store = webStorage()
    if (store) {
      try {
        return store.getItem(key)
      } catch {
        return null
      }
    }

    try {
      return await SecureStore.getItemAsync(key)
    } catch {
      // مخزن تالف (استعادة نسخة، تغيير قفل الشاشة) ⇒ نُعيد null فيسجّل
      // المستخدم دخوله من جديد. أفضل من انهيار عند الإقلاع.
      return null
    }
  },
  async saveToken(key: string, value: string): Promise<void> {
    const store = webStorage()
    if (store) {
      try {
        store.setItem(key, value)
      } catch {
        /* حصّة ممتلئة أو وضع خاصّ — لا نُسقط التطبيق. */
      }
      return
    }

    try {
      await SecureStore.setItemAsync(key, value)
    } catch {
      // فشل الكتابة يعني جلسة لا تُحفظ — لا نُسقط التطبيق بسببها.
    }
  },
  async clearToken(key: string): Promise<void> {
    const store = webStorage()
    if (store) {
      try {
        store.removeItem(key)
      } catch {
        /* لا شيء. */
      }
      return
    }

    try {
      await SecureStore.deleteItemAsync(key)
    } catch {
      /* لا شيء: المفتاح غير موجود أصلًا في أغلب الحالات. */
    }
  },
}

type SessionValue = {
  /** رمز الجلسة لإرساله إلى `/api/*`، أو `null` قبل الإقلاع/التسجيل. */
  token: string | null
  isSignedIn: boolean
  /** هل انتهى Clerk من قراءة الجلسة المحفوظة؟ لا تعرض شيئًا قبلها. */
  isLoaded: boolean
  userId: string | null
  /** الاسم للعرض — من Clerk مباشرةً. */
  displayName: string | null
  phone: string | null
  signOut: () => Promise<void>
}

const SessionContext = createContext<SessionValue | null>(null)

/**
 * يقرأ الجلسة من Clerk ويعرّضها بشكل موحّد.
 *
 * ⚠️ **`getToken()` لا `session.getToken()`**: الأولى تُجدّد الرمز عند
 * انتهائه، والثانية قد تُعيد رمزًا منتهيًا فتفشل النداءات بـ401 بعد ساعة.
 * نطلبها عند كل نداء API لا مرة واحدة عند الإقلاع.
 */
function SessionBridge({ children }: { children: ReactNode }) {
  // لا `getToken` هنا عن قصد: الجلسة تُقرأ للعرض، والرمز يُطلب من
  // `useApiToken()` عند كل نداء. جرّه إلى هنا كان سيُغري بتخزينه.
  const { isLoaded, isSignedIn, userId, signOut } = useAuth()
  const { user } = useUser()

  const value = useMemo<SessionValue>(() => {
    return {
      // لا نُخزّن الرمز في حالة React: نُجدّده عند كل نداء عبر `getToken`.
      // تخزينه كان سيُجمّده حتى انتهائه — وهو خطأ يظهر بعد ساعة من الاستخدام
      // لا في أول اختبار.
      token: null,
      isSignedIn: Boolean(isSignedIn),
      isLoaded,
      userId: userId ?? null,
      displayName:
        user?.fullName?.trim() ||
        [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim() ||
        null,
      phone: user?.primaryPhoneNumber?.phoneNumber ?? null,
      signOut: async () => {
        await signOut()
      },
    }
  }, [isLoaded, isSignedIn, userId, user, signOut])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

/** الجلسة الحالية. يرمي إن استُخدم خارج المزوّد — خطأ برمجي لا حالة تشغيل. */
export function useSession(): SessionValue {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession يجب أن يُستخدم داخل <AppAuthProvider>.')
  return value
}

/**
 * خطّاف يجلب رمز الجلسة **مُجدَّدًا** عند الحاجة.
 *
 * هذا ما تستخدمه الشاشات فعليًّا: `const getToken = useApiToken()` ثم
 * `await getToken()` قبل كل نداء. الغلاف موجود ليمنع استدعاء `getToken` من
 * Clerk مباشرةً في 30 موضعًا، فيتغيّر مكان الجلسة في مكان واحد.
 *
 * ── 🩸 ولماذا الغلاف **ثابت الهوية** لا مجرّد تمرير ───────────────────────
 *
 * `useAuth()` من Clerk يعيد `getToken` بدالة جديدة في كل تصيير. وتمريرها كما
 * هي يجعل هوية الدالة جزءًا من اعتماديات أي `useCallback` تستدعيها — ومنها
 * `load` في `lib/role.tsx` (اعتمادياتها `[isSignedIn, getToken, userId]`) —
 * فيتجدّد `load`، فيُعاد تشغيل التأثير الذي ينادي `/api/me`، فيكتب حالة،
 * فيُعاد التصيير، فتتجدّد الدالة… **حلقة نداءات لا تتوقّف**.
 *
 * قِيست حيًّا: ١٣ نداءً إلى `/api/me` في تسع ثوانٍ لحساب واحد. وهي لا تُظهر
 * خطأً في أي مكان — تُستهلك الشبكة والبطارية بصمت، وتُبقي الشاشة في حالة
 * «جارٍ التحقّق» أو تُظهر تبديلًا مستمرًّا.
 *
 * والحلّ مرجع: نقرأ أحدث دالة من `ref` عند النداء، ونُعيد غلافًا واحدًا
 * مدى حياة المكوّن. فالنداء يستعمل دائمًا الدالة الحالية، والهوية لا تتغيّر.
 */
export function useApiToken(): () => Promise<string | null> {
  const { getToken } = useAuth()
  const latest = useRef(getToken)

  // تحديث المرجع في تأثير لا أثناء التصيير: الكتابة أثناء التصيير تُخالف
  // `react-hooks/immutability`، والتأثير يضمن أن النداء التالي يرى الدالة
  // الأحدث بلا أن تتغيّر هوية الغلاف.
  useEffect(() => {
    latest.current = getToken
  }, [getToken])

  return useCallback(() => latest.current(), [])
}

export function AppAuthProvider({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider publishableKey={env.clerkPublishableKey} tokenCache={tokenCache}>
      <SessionBridge>{children}</SessionBridge>
    </ClerkProvider>
  )
}
