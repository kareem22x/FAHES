import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, CarFront, LifeBuoy, SearchX } from 'lucide-react'
import SiteHeader, { SiteFooter } from '@/components/site-header'

export const metadata: Metadata = { title: 'الصفحة غير موجودة' }

/** Arabic 404. Without it Next falls back to an unstyled English page. */
export default function NotFound() {
  return (
    <main className="gv nf-page">
      <SiteHeader />
      <section className="nf-body">
        <span className="nf-icon"><SearchX size={30} aria-hidden="true" /></span>
        <p className="nf-code">404</p>
        <h1>ما لقينا هذي الصفحة</h1>
        <p className="nf-text">يمكن الرابط تغيّر أو فيه خطأ كتابي. ارجع للرئيسية أو ابدأ طلب فحص جديد.</p>
        <div className="nf-actions">
          <Link href="/" className="gv-btn">الصفحة الرئيسية <ArrowLeft size={17} /></Link>
          <Link href="/requests/new" className="gv-btn is-line"><CarFront size={17} /> اطلب فحصًا</Link>
          <Link href="/help" className="gv-btn is-line"><LifeBuoy size={17} /> مركز المساعدة</Link>
        </div>
      </section>
      <SiteFooter />
    </main>
  )
}
