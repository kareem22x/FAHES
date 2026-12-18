'use client'

import { useState } from 'react'
import { KeyRound, Loader2 } from 'lucide-react'

/**
 * The "sign in with email and password" option shown under Clerk's card on the
 * sign-in page. Collapsed to a single button until pressed; on success it
 * navigates to the Clerk ticket URL returned by the API, which opens a normal
 * Clerk session.
 */
export default function PasswordLogin() {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setError('')
    if (!email.trim() || !password) {
      setError('أدخل البريد وكلمة المرور.')
      return
    }
    setPending(true)
    try {
      const response = await fetch('/api/auth/password-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data: { redirectUrl?: string; error?: string } = await response.json().catch(() => ({}))
      if (!response.ok || !data.redirectUrl) {
        setError(data.error || 'تعذر تسجيل الدخول. حاول مرة أخرى.')
        return
      }
      window.location.assign(data.redirectUrl)
    } catch {
      setError('تعذر الاتصال بالخادم. تحقق من اتصالك ثم حاول مجددًا.')
      setPending(false)
    }
  }

  if (!open) {
    return (
      <div className="w-full max-w-[430px]">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#0c1c21]/12 bg-white px-4 py-3 text-[13px] font-bold text-[#0c1c21] shadow-sm transition hover:border-[#a8763a] hover:text-[#8a5e2b]"
        >
          <KeyRound size={15} />
          الدخول بالبريد وكلمة المرور
        </button>
      </div>
    )
  }

  return (
    <div className="w-full max-w-[430px]">
      <form
        onSubmit={submit}
        noValidate
        className="rounded-xl border border-[#0c1c21]/10 bg-white p-4 text-start shadow-sm"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-[13px] font-bold text-[#0c1c21]">
            <KeyRound size={15} className="text-[#8a5e2b]" />
            الدخول بالبريد وكلمة المرور
          </span>
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              setError('')
            }}
            className="text-[12px] font-bold text-[#5c6c71] transition hover:text-[#0c1c21]"
          >
            إخفاء
          </button>
        </div>

        <label className="mb-3 block text-[12.5px] font-bold text-[#5c6c71]">
          البريد الإلكتروني
          <input
            type="email"
            dir="ltr"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            className="mt-1.5 w-full text-start"
            style={{ direction: 'ltr' }}
          />
        </label>

        <label className="mb-3 block text-[12.5px] font-bold text-[#5c6c71]">
          كلمة المرور
          <input
            type="password"
            dir="ltr"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            className="mt-1.5 w-full text-start"
            style={{ direction: 'ltr' }}
          />
        </label>

        {error && (
          <p role="alert" className="mb-3 rounded-lg bg-[#fdeceb] px-3 py-2 text-[12.5px] font-medium text-[#a8372a]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#0c1c21] px-4 py-3 text-[13px] font-bold text-white transition hover:bg-[#16323a] disabled:opacity-60"
        >
          {pending && <Loader2 size={15} className="animate-spin" />}
          {pending ? 'جارٍ تسجيل الدخول…' : 'دخول'}
        </button>
      </form>
    </div>
  )
}
