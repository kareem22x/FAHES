import type { Metadata } from 'next'
import Link from 'next/link'
import SiteHeader, { SiteFooter } from '@/components/site-header'
import { CheckCircle2, ClipboardList, MapPin, ShieldCheck } from 'lucide-react'
import { InspectorApplicationForm } from '@/components/modules/inspector/application'
import '../public-pages.css'

export const metadata: Metadata = {
  title: 'انضم كفاحص سيارات',
  description: 'انضم إلى شبكة فاحصي السيارات في المنطقة الشرقية، وحدّد مدن تغطيتك، واستقبل طلبات الفحص القريبة منك.',
  alternates: { canonical: '/become-inspector' },
}

const benefits = ['حدّد مدن تغطيتك وحالة توفّرك للطلبات', 'استلم طلبات فحص قريبة من موقعك', 'ارفع التقارير والصور من مكان الفحص', 'تابع طلباتك ومواعيدك وتقاريرك من لوحة الفاحص']

export default function BecomeInspectorPage() {
  return (
    <main className="gv bi-page">
      <SiteHeader />

      <section className="bi-hero">
        <div className="gv-wrap bi-hero-grid">
          <div>
            <nav className="gv-crumbs" aria-label="مسار التنقل"><Link href="/">الرئيسية</Link><span aria-current="page">انضم كفاحص</span></nav>
            <h1>انضم كفاحص سيارات</h1>
            <p className="bi-lead">كن جزءًا من شبكة فاحصي السيارات الموثوقين في المنطقة الشرقية، وساعد المشترين على اتخاذ قرار أفضل. التقديم ببريدك الإلكتروني ورقم جوالك — بلا حاجة إلى إنشاء حساب.</p>
            <div className="bi-actions">
              <a href="#application" className="btn btn-primary">ابدأ استبيان الانضمام <ClipboardList size={17} /></a>
              <Link href="/help" className="btn btn-ghost">مركز المساعدة</Link>
            </div>
          </div>

          <aside className="bi-panel">
            <span className="bi-panel-kicker"><ShieldCheck size={15} /> لماذا فاحص؟</span>
            <ul className="bi-benefits ">
              {benefits.map((benefit) => <li key={benefit}><CheckCircle2 size={17} />{benefit}</li>)}
            </ul>
            <div className="bi-facts">
              <div className="bi-fact"><MapPin size={18} /><strong>مدن متعددة</strong><small>اختر نطاق خدمتك</small></div>
              <div className="bi-fact"><ShieldCheck size={18} /><strong>فاحص موثق</strong><small>ثقة وأمان للطرفين</small></div>
            </div>
          </aside>
        </div>
      </section>

      <section className="bi-application">
        <div className="gv-wrap reveal">
          <InspectorApplicationForm />
          <p className="bi-footnote">لا تحتاج حسابًا — أرسل بريدك الإلكتروني وجوالك، وبعد اعتماد الطلب سجّل الدخول بنفس البريد لتفعيل حساب الفاحص تلقائيًا.</p>
        </div>
      </section>

      <SiteFooter />
    </main>
  )
}
