'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { ArrowLeft, RefreshCw, TriangleAlert } from 'lucide-react'

/**
 * Global server-error boundary.
 *
 * Before this file existed, *any* throw during a server render — a failed
 * database call included — fell through to Next.js' bare fallback
 * ("This page couldn't load / A server error occurred"), which names neither
 * the failing area nor what to do about it. The user saw exactly that on
 * `/dashboard/*` and `/admin/*`.
 *
 * This boundary sits directly under the root layout, so it catches throws from
 * every nested layout (the admin console reads the session and its KPIs in
 * `(console)/layout.tsx`, so that is where a dead database surfaces) as well as
 * from the pages themselves.
 *
 * It deliberately does NOT swallow the error: `digest` is shown so the exact
 * failure can be matched against the server log, and `reset()` re-renders the
 * segment instead of forcing a full page reload.
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Keep the failure visible in the browser console for whoever is debugging;
    // the server log carries the stack, the client only has the digest.
    console.error('[app-error]', error.digest ?? '(no digest)', error.message)
  }, [error])

  return (
    <div dir="rtl" className="grid min-h-[70vh] place-items-center px-6 py-16">
      <div className="w-full max-w-[460px] rounded-2xl border border-[#e2e9f2] bg-white p-7 text-center shadow-[0_18px_50px_-30px_rgba(11,92,173,0.45)]">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-[#fdf1e7] text-[#b45309]">
          <TriangleAlert size={22} />
        </span>

        <h1 className="text-[19px] font-bold text-[#0f2744]">تعذّر تحميل هذه الصفحة</h1>
        <p className="mt-2 text-[13px] leading-[1.9] text-[#65768d]">
          حدث خطأ في الخادم أثناء تجهيز البيانات. إن تكرّر الأمر في كل صفحات الطلبات ولوحة
          الإدارة فالمشكلة في الاتصال بقاعدة البيانات — لا في حسابك ولا في المتصفح.
        </p>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b5cad] px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#0a4f94]"
          >
            <RefreshCw size={15} />
            أعد المحاولة
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e2e9f2] px-4 py-2.5 text-[13px] font-semibold text-[#0f2744] transition-colors hover:bg-[#f6f9fd]"
          >
            الرجوع للرئيسية
            <ArrowLeft size={15} />
          </Link>
        </div>

        {error.digest && (
          <p className="mt-4 text-[11px] text-[#93a2b5]" dir="ltr">
            ERROR {error.digest}
          </p>
        )}
      </div>
    </div>
  )
}
