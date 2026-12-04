import * as SecureStore from 'expo-secure-store'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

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
 */

const SURFACE_KEY = 'fahes.app.surface'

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
  /** تبديل واجهة المالك. يُتجاهل في الخادم لغيره. */
  setSurface: (surface: AppSurface) => Promise<void>
}

const RoleContext = createContext<RoleValue | null>(null)

/** الواجهة المحفوظة، أو `null`. أي فشل قراءة يعني «لا تفضيل» لا انهيار. */
async function readSavedSurface(): Promise<AppSurface | null> {
  try {
    const value = await SecureStore.getItemAsync(SURFACE_KEY)
    if (value === 'customer' || value === 'inspector' || value === 'admin') return value
    return null
  } catch {
    return null
  }
}

async function writeSavedSurface(surface: AppSurface): Promise<void> {
  try {
    await SecureStore.setItemAsync(SURFACE_KEY, surface)
  } catch {
    /* فشل الكتابة يعني تفضيلًا لا يُحفظ — لا نُسقط الجلسة بسببه. */
  }
}

export function RoleProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useSession()
  const getToken = useApiToken()

  const [me, setMe] = useState<MeResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [surface, setSurfaceState] = useState<AppSurface | null>(null)
  const [ready, setReady] = useState(false)

  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const load = useCallback(
    async (surfaceArg: AppSurface | null) => {
      if (!isSignedIn) return

      // ⚠️ أول `await` **قبل أي كتابة حالة** — نفس سبب `use-requests.ts`:
      // `react-hooks/set-state-in-effect` يرفض `setState` متزامنًا داخل تأثير.
      const token = await getToken()
      if (!mounted.current) return

      if (!token) {
        setError('انتهت الجلسة. سجّل الدخول من جديد.')
        setReady(true)
        return
      }

      setError(null)

      try {
        const query = surfaceArg ? `?surface=${encodeURIComponent(surfaceArg)}` : ''
        const data = await apiGet<MeResponse>(`/api/me${query}`, token)
        if (!mounted.current) return
        setMe(data)
      } catch (caught) {
        if (!mounted.current) return
        setError(
          caught instanceof ApiError
            ? caught.message
            : 'تعذّر تحديد صلاحيات حسابك. اسحب للتحديث.',
        )
      } finally {
        if (mounted.current) setReady(true)
      }
    },
    [isSignedIn, getToken],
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

  const refresh = useCallback(() => load(surface), [load, surface])

  const setSurface = useCallback(
    async (next: AppSurface) => {
      setSurfaceState(next)
      await writeSavedSurface(next)
      await load(next)
    },
    [load],
  )

  const capabilities = useMemo(
    () => me?.capabilities ?? FALLBACK_CAPABILITIES,
    [me],
  )

  const value = useMemo<RoleValue>(
    () => ({
      me,
      capabilities,
      // «لا تنقّل بعد» = جلسة محمَّلة، ومسجَّلة، ولم يصل قرار. الخطأ ينهي
      // الانتظار أيضًا، وإلا بقي الشريط فارغًا أبدًا عند فشل الشبكة.
      loading: isLoaded && Boolean(isSignedIn) && !ready,
      error,
      degraded: Boolean(isSignedIn) && me === null,
      refresh,
      setSurface,
    }),
    [me, capabilities, isLoaded, isSignedIn, ready, error, refresh, setSurface],
  )

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>
}

export function useRole(): RoleValue {
  const value = useContext(RoleContext)
  if (!value) throw new Error('useRole يجب أن يُستخدم داخل <RoleProvider>.')
  return value
}
