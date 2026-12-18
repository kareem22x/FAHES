'use client'

import Link from 'next/link'
import BrandMark from '@/components/brand-mark'
import { ShieldAlert } from 'lucide-react'
import { useState } from 'react'

export function AdminGateForm() {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const response = await fetch('/api/auth/admin-unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })
    const data = await response.json()
    setLoading(false)
    if (!response.ok) {
      setError(data.error || 'تعذر فتح لوحة الإدارة')
      return
    }
    window.location.href = data.redirectTo || '/admin'
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f7f2] px-5">
      <form onSubmit={submit} className="w-full max-w-md rounded-xl border border-[#e2e1d7] bg-white p-8">
        <Link href="/" className="mb-8 flex items-center gap-3 font-bold text-[#0c1c21]">
          <BrandMark className="size-10 shrink-0 object-contain" />
          فاحص
        </Link>
        <span className="mb-4 flex size-12 items-center justify-center rounded-xl bg-[#f6efe3] text-[#8a5e2b]">
          <ShieldAlert className="size-5" />
        </span>
        <h1 className="text-3xl font-bold text-[#0c1c21]">بوابة الإدارة</h1>
        <p className="mt-3 text-sm leading-7 text-[#5c6c71]">تم التحقق من الجوال. أدخل رمز الإدارة السري لإكمال الدخول.</p>
        <label className="mt-8 block text-sm font-bold text-[#0c1c21]">رمز الإدارة
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            type="password"
            autoComplete="off"
            className="mt-2 w-full rounded border border-[#cfcec3] bg-white px-4 py-3 text-[#0c1c21] outline-none transition-colors focus:border-[#a8763a] focus:bg-white"
          />
        </label>
        {error && <p className="mt-3 text-sm text-[#a8372a]">{error}</p>}
        <button
          disabled={loading || !code}
          className="mt-6 w-full rounded bg-[#0c1c21] py-3 font-semibold text-white transition-colors hover:bg-[#16333a] disabled:opacity-50"
        >
          {loading ? 'جاري التحقق...' : 'دخول لوحة الإدارة'}
        </button>
      </form>
    </main>
  )
}
