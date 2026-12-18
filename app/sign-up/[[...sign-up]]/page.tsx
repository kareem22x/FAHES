import Link from 'next/link'
import { redirect } from 'next/navigation'
import { SignUp } from '@clerk/nextjs'
import { auth as clerkAuth } from '@clerk/nextjs/server'
import { BadgeCheck, CarFront, FileText } from 'lucide-react'
import BrandMark from '@/components/brand-mark'
import { clerkAppearance } from '@/lib/clerk-appearance'
import { postAuthUrl, safeReturnPath } from '@/lib/safe-return-path'

export const metadata = { title: 'إنشاء حساب' }

const steps = [
  { icon: CarFront, title: 'أنشئ حسابك', text: 'بالبريد الإلكتروني أو Google، وتضيف جوالك عند متابعة العروض.' },
  { icon: BadgeCheck, title: 'انشر طلب فحص', text: 'حدد موقع السيارة ونوع الفحص والموعد.' },
  { icon: FileText, title: 'استلم التقرير', text: 'قارن العروض وتابع الفحص حتى التقرير النهائي.' },
]

export default async function SignUpPage({
  params,
  searchParams,
}: {
  params: Promise<{ 'sign-up'?: string[] }>
  searchParams: Promise<{ redirect_url?: string }>
}) {
  const [{ 'sign-up': segments }, { redirect_url }] = await Promise.all([params, searchParams])

  // Same guard as /sign-in: an existing session must not be shown the sign-up
  // form, otherwise Clerk's fallback redirect and the header's links fight.
  if (!segments?.length) {
    const { userId } = await clerkAuth()
    if (userId) redirect(safeReturnPath(redirect_url))
  }

  const afterAuth = postAuthUrl(redirect_url)

  return (
    <main className="auth-shell">
      <aside className="auth-aside">
        <Link href="/" className="auth-brand" aria-label="فاحص — الصفحة الرئيسية">
          <BrandMark className="auth-brand-mark" />
          <span>فاحص</span>
        </Link>
        <div className="auth-aside-copy">
          <span className="auth-eyebrow"><BadgeCheck size={15} /> حساب مجاني</span>
          <h1>أنشئ حسابك وابدأ طلب فحص</h1>
          <p>حساب واحد يكفي لمتابعة كل سياراتك وتقاريرها في المنطقة الشرقية.</p>
        </div>
        <ol className="auth-steps">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <li key={title}>
              <span className="auth-step-index">{index + 1}</span>
              <span className="auth-step-icon"><Icon size={17} /></span>
              <span><strong>{title}</strong><small>{text}</small></span>
            </li>
          ))}
        </ol>
      </aside>

      <section className="auth-panel">
        <div className="auth-card">
          <SignUp
            forceRedirectUrl={afterAuth}
            fallbackRedirectUrl={afterAuth}
            signInForceRedirectUrl={afterAuth}
            appearance={clerkAppearance}
          />
        </div>
        <p className="auth-foot">بالمتابعة أنت توافق على <Link href="/terms">الشروط والأحكام</Link> و<Link href="/privacy">سياسة الخصوصية</Link>.</p>
      </section>
    </main>
  )
}
