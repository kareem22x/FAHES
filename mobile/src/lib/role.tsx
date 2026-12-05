import * as SecureStore from 'expo-secure-store'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Platform } from 'react-native'

import { ApiError, apiGet } from './api'
import { useApiToken, useSession } from './auth'
import {
  FALLBACK_CAPABILITIES,
  type AppCapabilities,
  type AppSurface,
  type MeResponse,
} from './capabilities'

/**
 * الدور والصلاحيات — تُقرأ من الخادم مرّة لكل جلسة.
 *
 * ── لماذا لا يشتقّ التطبيق الدور بنفسه ────────────────────────────────────
 *
 * لأن الدور **ليس claim في رمز Clerk**. هو نتيجة قراءة صفّ `user_profiles`
 * (`inspector_status = 'approved'`) وفحص بيئة (`ADMIN_OWNER_*`) — أي قرار
 * خادم لا يمكن اشتقاقه في الجهاز. وClerk يعرف أن الحساب **مسجَّل** فقط.
 *
 * والبديل — أن يجرّب التطبيق نداء كل مسار ويرى أيّها يقبل — يملأ أول شاشة
 * بالأخطاء، وهو بالضبط العطب الذي أُصلح.
 *
 * ── ⚠️ واجهة المالك لا تُخزَّن على الخادم ─────────────────────────────────
 *
 * على الويب يختار المالك واجهته بكوكي موقَّع. و**الكوكي لا تصل هنا**: التطبيق
 * ينادي بـ`Authorization: Bearer`، وClerk يبني الجلسة من الرمز بلا كوكيز.
 * فاختيار الواجهة محليّ في الجهاز (`SecureStore`) ويُرسَل كوسيط استعلام
 * `?surface=` — والخادم يُحقّقه بنفس مسند الملكية الحيّة، فتمريره من حساب
 * غير مالك يُتجاهل بلا خطأ (مُختبَر في `lib/app-capabilities.test.ts`).
 *
 * ── ⚠️ الفشل مغلق لا مفتوح ────────────────────────────────────────────────
 *
 * عند فشل النداء تُعاد صلاحيات بديلة كلّها `false`، لا صلاحيات عميل. تطبيق
 * يفترض «عميل» عند الجهل يعرض شاشة تنادي مسارًا سيُرفض — أي يعيد إنتاج
 * «تعذّر إكمال العملية» من حيث أُزيل.
 *
 * ── الرمز ─────────────────────────────────────────────────────────────────
 *
 * يُطلَب عبر `useApiToken()` **عند كل نداء** لا مرة عند الإقلاع، لأن Clerk
 * تُجدّده عند انتهائه. ورمز مخزَّن في حالة React يصير منتهيًا بعد ساعة فيفشل
 * النداء بـ401 بلا سبب ظاهر — وهو العطب الذي وثّقه `auth.tsx`.
 *
 * ── 🩸 ثلاث ثقوب في تسلسل «دخول ← دور ← هبوط» أُصلحت هنا ──────────────────
 *
 * 1. **`getToken()` كانت خارج `try`.** أي رمي منها (وأشهره سباق Clerk بعد
 *    `setActive`: الجلسة لم تُثبَّت بعد في الذاكرة) كان يُسقط الوعد ⇒
 *    `setReady` لا تُنفَّذ أبدًا ⇒ `loading` تبقى `true` **للأبد** ⇒ شاشة
 *    الدخول تقبل الرمز ولا تنتقل، وشريط التبويبات لا يُرسم. والعلاج: محاولة
 *    ثانية بعد مهلة قصيرة، ثم خطأ صريح **يُنهي** الانتظار في كل الأحوال.
 *
 * 2. **`ready` لم تكن مربوطة بالحساب.** بعد خروج ودخول بحساب آخر، كانت
 *    `ready` تبقى `true` من الجلسة السابقة ⇒ `loading=false` في أول إطار ⇒
 *    شاشة الدخول تهبط على `capabilities.home` **القديمة** (شاشة دور لا يملكه
 *    الحساب الجديد) قبل أن يصل `/api/me`. والعلاج: `readyFor` تحمل `userId`
 *    الذي انتهى قراره، و`loading` تسأل: «هل انتهى قرار **هذا** الحساب؟».
 *
 * 3. **`me` كانت تبقى بعد الخروج.** نفس السبب من جهة البيانات: صلاحيات
 *    الجلسة السابقة تُعرض للحساب الجديد لحظةً. والعلاج: `me` تُصفّى بـ
 *    `me.userId === userId` عند القراءة، فلا حاجة إلى `setState` أثناء تفكيك
 *    شجرة المصادقة (وهو ما يرفضه `react-hooks/set-state-in-effect`).
 */

const SURFACE_KEY = 'fahes.app.surface'

/**
 * هل يخصّ ردّ `/api/me` الحساب المسجَّل الآن؟
 *
 * ── 🩸 المقارنة بمعرّف Clerk لا بـ`userId` ────────────────────────────────
 *
 * `MeResponse.userId` هو معرّف صفّنا في `user_profiles` (UUID)، و`userId` هنا
 * من Clerk (`user_…`). المقارنة بينهما تفشل **دائمًا** — وكان ذلك عطبًا
 * صامتًا كاملًا: الصلاحيات تسقط إلى البديل في كل حساب، فتُعرض بطاقة «لم
 * نتمكّن من تحديد صلاحيات حسابك» وتبويبان فقط، ويقف المالك في «عميل».
 *
 * قِيس حيًّا على حساب المالك: الخادم يعيد `surfaces: [customer, inspector,
 * admin]` و`isPlatformOwner: true`، والتطبيق يعرض «عميل · عميل».
 *
 * والسقوط إلى `userId` يخدم خادمًا أقدم من هذه الحزمة (لا يرسل
 * `clerkUserId`): تبقى المقارنة كما كانت بدل أن نُبطل كل الصلاحيات بسبب
 * اختلاف إصدارين.
 *
 * دالّة في نطاق الوحدة لا داخل المكوّن: داخل المكوّن تتجدّد هويتها كل تصيير
 * فتفسد اعتماديات `useMemo` (وهو نفس نوع العطب الذي جعل `useApiToken` ثابتًا).
 */
function belongsToCurrentUser(
  response: MeResponse | null,
  clerkUserId: string | null,
): boolean {
  if (!response || !clerkUserId) return false
  return (response.clerkUserId ?? response.userId) === clerkUserId
}

type RoleValue = {
  /** ردّ `/api/me`، أو `null` قبل أول نجاح. */
  me: MeResponse | null
  /** الصلاحيات المعروضة. تسقط إلى البديل عند الفشل — لا تكون `null` أبدًا. */
  capabilities: AppCapabilities
  /** هل انتهى القرار؟ `false` تعني «لا ترسم تنقّلًا بعد». */
  loading: boolean
  /** سبب الفشل، إن فشل. الشاشات قد تعرضه. */
  error: string | null
  /** هل نحن على البديل؟ (مفيد لعرض تنبيه صريح بدل تمرير خطأ صامت.) */
  degraded: boolean
  refresh: () => Promise<void>
  /**
   * تبديل واجهة المالك. يُتجاهل في الخادم لغيره.
   *
   * تُرجع ردّ `/api/me` الجديد (أو `null` عند الفشل) ليستطيع المستدعي الهبوط
   * على `home` الواجهة الجديدة فورًا بدل انتظار حرس المسار.
   */
  setSurface: (surface: AppSurface) => Promise<MeResponse | null>
}

const RoleContext = createContext<RoleValue | null>(null)

/** الواجهة المحفوظة، أو `null`. أي فشل قراءة يعني «لا تفضيل» لا انهيار. */
async function readSavedSurface(): Promise<AppSurface | null> {
  const raw = await readRawSurface()
  if (raw === 'customer' || raw === 'inspector' || raw === 'admin') return raw
  return null
}

async function writeSavedSurface(surface: AppSurface): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      window.localStorage.setItem(SURFACE_KEY, surface)
      return
    }
    await SecureStore.setItemAsync(SURFACE_KEY, surface)
  } catch {
    /* فشل الكتابة يعني تفضيلًا لا يُحفظ — لا نُسقط الجلسة بسببه. */
  }
}

/**
 * ── 🩸 لماذا `localStorage` على الويب ─────────────────────────────────────
 *
 * `expo-secure-store` **غير متاح على الويب** ويرمي عند أول استعمال. وكانت
 * القراءة والكتابة تلتقطان الرمي وتعودان `null` — سلوك صحيح لا يُسقط شيئًا،
 * لكن أثره أن اختيار الواجهة **لا يُحفظ في المتصفّح**: يبدّل المالك إلى
 * «فاحص»، يعيد تحميل الصفحة، فيجد نفسه في «الإدارة» من جديد بلا سبب ظاهر.
 *
 * وهذا نفس العطب الذي عالجه `auth.tsx` في مخزن الرمز، وبنفس الحلّ: مخزن
 * المتصفّح المحلّي على الويب، والمخزن الآمن على الأجهزة. والتخزين هنا ليس
 * سرًّا — قيمة الاختيار يتحقّق منها الخادم بمسند الملكية الحيّة على أي حال.
 */
async function readRawSurface(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return window.localStorage.getItem(SURFACE_KEY)
    return await SecureStore.getItemAsync(SURFACE_KEY)
  } catch {
    return null
  }
}

/**
 * الرمز، بمحاولتين.
 *
 * المحاولة الثانية ليست ترفًا: `setActive` تُثبّت الجلسة في Clerk **بشكل غير
 * متزامن**، ونداء `getToken()` في نفس الدورة قد يرمي أو يعيد `null`. ومهلة
 * واحدة قصيرة (350ms) تحسم السباق بلا أن يشعر المستخدم؛ ومحاولتان فقط حتى
 * لا يتحوّل «لا جلسة» إلى انتظار طويل.
 *
 * ⚠️ كل رمي يُلتقط هنا. دالة تُطلق استثناءً إلى `load` تُبقي `ready` `false`
 * أبدًا ⇒ دوران لا ينتهي على شاشة الدخول.
 */
async function readToken(getToken: () => Promise<string | null>): Promise<string | null> {
  try {
    const first = await getToken()
    if (first) return first
  } catch {
    /* نُكمل إلى المحاولة الثانية. */
  }

  await new Promise((resolve) => setTimeout(resolve, 350))

  try {
    return await getToken()
  } catch {
    return null
  }
}

export function RoleProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useSession()
  const getToken = useApiToken()

  const [me, setMe] = useState<MeResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [surface, setSurfaceState] = useState<AppSurface | null>(null)
  /**
   * الحساب الذي انتهى قراره — لا مجرّد «انتهى قرار ما».
   *
   * هذا الحقل هو الفرق بين هبوط صحيح وهبوط على شاشة الحساب السابق بعد
   * تبديل الحسابات (انظر الثقب ٢ في رأس الملف).
   */
  const [readyFor, setReadyFor] = useState<string | null>(null)

  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const load = useCallback(
    async (surfaceArg: AppSurface | null): Promise<MeResponse | null> => {
      if (!isSignedIn) return null

      // ⚠️ أول `await` **قبل أي كتابة حالة** — نفس سبب `use-requests.ts`:
      // `react-hooks/set-state-in-effect` يرفض `setState` متزامنًا داخل تأثير.
      const token = await readToken(getToken)
      if (!mounted.current) return null

      if (!token) {
        setError('انتهت الجلسة. سجّل الدخول من جديد.')
        // ⚠️ `setReadyFor` هنا أيضًا: مسار الفشل يجب أن يُنهي الانتظار، وإلا
        // بقيت شاشة الدخول دوّارة إلى الأبد عند جلسة غير صالحة.
        setReadyFor(userId)
        return null
      }

      setError(null)

      try {
        const query = surfaceArg ? `?surface=${encodeURIComponent(surfaceArg)}` : ''
        const data = await apiGet<MeResponse>(`/api/me${query}`, token)
        if (!mounted.current) return null
        setMe(data)
        // ⚠️ يُعاد الردّ لا `void`: مستدعي `setSurface` يهبط على `home`
        // الواجهة الجديدة فورًا. إرجاع `undefined` هنا كان يجعل الهبوط
        // مشروطًا بحرس المسار — وهو لا يتحرّك إن كان المسار الحالي مباحًا
        // في الواجهتين (ومنه `account`).
        return data
      } catch (caught) {
        if (!mounted.current) return null
        setError(
          caught instanceof ApiError
            ? caught.message
            : 'تعذّر تحديد صلاحيات حسابك. اسحب للتحديث.',
        )
        return null
      } finally {
        if (mounted.current) setReadyFor(userId)
      }
    },
    [isSignedIn, getToken, userId],
  )

  useEffect(() => {
    if (!isLoaded) return

    if (!isSignedIn) {
      // خروج: لا `setState` متزامن هنا. التصفير في الإقلاع التالي أنظف من
      // كتابة حالة أثناء تفكيك شجرة المصادقة.
      return
    }

    // ⚠️ داخل IIFE غير متزامن **عن قصد** — نفس مبرّر `use-requests.ts`:
    // القاعدة لا تتتبّع `await` عبر نداء غير مباشر، فتحسب `void load()` كتابة
    // حالة متزامنة وترفضه.
    void (async () => {
      const saved = await readSavedSurface()
      if (!mounted.current) return
      setSurfaceState(saved)
      await load(saved)
    })()
  }, [isLoaded, isSignedIn, load])

  const refresh = useCallback(async () => {
    await load(surface)
  }, [load, surface])

  const setSurface = useCallback(
    async (next: AppSurface) => {
      setSurfaceState(next)
      await writeSavedSurface(next)
      return load(next)
    },
    [load],
  )

  const capabilities = useMemo(
    () => (belongsToCurrentUser(me, userId) ? (me as MeResponse).capabilities : FALLBACK_CAPABILITIES),
    [me, userId],
  )

  /**
   * هل انتهى قرار **هذا** الحساب؟
   *
   * `readyFor === userId` لا `ready` وحدها: انظر الثقب ٢ في رأس الملف.
   */
  const settled = readyFor !== null && readyFor === userId

  /** صلاحيات الجلسة الحالية فقط — `me` القديمة لا تُعرض لحساب جديد. */
  const currentMe = belongsToCurrentUser(me, userId) ? me : null

  const value = useMemo<RoleValue>(
    () => ({
      me: currentMe,
      capabilities,
      // «لا تنقّل بعد» = جلسة محمَّلة، ومسجَّلة، ولم يصل قرار **هذا** الحساب.
      // الخطأ ينهي الانتظار أيضًا، وإلا بقي الشريط فارغًا أبدًا عند فشل الشبكة.
      loading: isLoaded && Boolean(isSignedIn) && !settled,
      error,
      degraded: Boolean(isSignedIn) && currentMe === null,
      refresh,
      setSurface,
    }),
    [currentMe, capabilities, isLoaded, isSignedIn, settled, error, refresh, setSurface],
  )

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>
}

export function useRole(): RoleValue {
  const value = useContext(RoleContext)
  if (!value) throw new Error('useRole يجب أن يُستخدم داخل <RoleProvider>.')
  return value
}
