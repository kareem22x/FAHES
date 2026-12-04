import { useCallback, useEffect, useRef, useState } from 'react'

import { ApiError, apiGet } from '@/lib/api'
import { useApiToken } from '@/lib/auth'
import type { FieldWorkResponse } from '@/lib/field-types'

/**
 * جلب لوحة الميدان للفاحص.
 *
 * بنية مطابقة لـ`use-requests.ts` عن قصد — نفس نمط الجلب في التطبيق كلّه:
 * حالة يدوية، `loading` مشتقّ، `AbortController` يُلغى في التنظيف، والرمز
 * يُطلَب عند كل نداء لا مرة عند الإقلاع.
 *
 * ⚠️ **`enabled` يأتي من الدور لا من الجلسة.** نداء هذا المسار بحساب عميل
 * يجيب `403`، فعرضه للعميل يعني شاشة خطأ على شاشة لا تخصّه أصلًا. الشاشة
 * تمرّر `capabilities.can.readFieldWork` — فالخطأ لا يقع لأنه لا يُطلَب.
 */

export type FieldWorkState = {
  data: FieldWorkResponse | null
  loading: boolean
  refreshing: boolean
  error: string | null
  retryable: boolean
  refresh: () => Promise<void>
}

export function useFieldWork(enabled: boolean): FieldWorkState {
  const getToken = useApiToken()

  const [data, setData] = useState<FieldWorkResponse | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [retryable, setRetryable] = useState(true)

  const inFlight = useRef<AbortController | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      inFlight.current?.abort()
    }
  }, [])

  const load = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (!enabled) return

      inFlight.current?.abort()
      const controller = new AbortController()
      inFlight.current = controller

      try {
        // أول `await` قبل أي كتابة حالة — انظر `use-requests.ts`.
        const token = await getToken()
        if (controller.signal.aborted || !mounted.current) return

        if (mode === 'refresh') setRefreshing(true)
        setError(null)

        if (!token) {
          setError('انتهت الجلسة. سجّل الدخول من جديد.')
          setRetryable(false)
          return
        }

        const payload = await apiGet<FieldWorkResponse>('/api/inspector/field', token, {
          signal: controller.signal,
        })

        if (controller.signal.aborted || !mounted.current) return
        setData(payload)
        setRetryable(true)
      } catch (caught) {
        if (controller.signal.aborted || !mounted.current) return

        if (caught instanceof ApiError) {
          setError(caught.message)
          setRetryable(caught.isRetryable)
        } else {
          setError('تعذّر تحميل لوحة الميدان. أعد المحاولة.')
          setRetryable(true)
        }
      } finally {
        if (mounted.current) setRefreshing(false)
      }
    },
    [enabled, getToken],
  )

  useEffect(() => {
    if (!enabled) {
      inFlight.current?.abort()
      return
    }
    // داخل IIFE غير متزامن عن قصد — انظر المبرّر في `use-requests.ts`.
    void (async () => {
      await load('initial')
    })()
  }, [enabled, load])

  const refresh = useCallback(() => load('refresh'), [load])

  return {
    data,
    // مشتقّ لا مخزَّن: «جارٍ التحميل» = مفعَّل، ولا بيانات، ولا خطأ.
    loading: enabled && data === null && error === null,
    refreshing,
    error,
    retryable,
    refresh,
  }
}
