import Link from 'next/link'
import SiteHeader, { SiteFooter } from '@/components/site-header'
import { COMING_SOON_CITIES, SUPPORTED_CITIES } from '@/lib/locations/saudi-cities'
import { ArrowLeft, BadgeCheck, CarFront, ChevronDown, ClipboardList, FileCheck2, LayoutDashboard, LifeBuoy, LogIn, MapPin, ShieldCheck, Ticket, UserRound, Wallet } from 'lucide-react'
import { paymentAvailabilityCopy, paymentKeyMode } from '@/lib/payments/payment-outcomes'
import '../public-pages.css'

export const metadata = { title: 'مركز المساعدة' }

/**
 * نصّ الدفع في مركز المساعدة، مشتقًّا من بادئة مفتاح البوابة.
 *
 * كان مكتوبًا يدويًا («الدفع الإلكتروني غير مفعّل حاليًا») وصار كذبًا لحظة ربط
 * البوابة. ربطه بالمفتاح يجعل النصّ يتبع الواقع: تجريبي ما دام المفتاح
 * `pk_test_`، وحقيقي ما إن يُستبدل بمفتاح `pk_live_` — بلا تعديل يدوي يُنسى.
 */
const paymentMode = paymentKeyMode(process.env.NEXT_PUBLIC_MOYASAR_PUBLISHABLE_KEY)
const paymentChip = paymentAvailabilityCopy(paymentMode)
const paymentFaqAnswer =
  paymentMode === 'unconfigured'
    ? 'الدفع الإلكتروني غير مفعّل على هذا النشر، ولا نحتفظ ببيانات بطاقات. أي اتفاق مالي يتم بينك وبين الفاحص مباشرة.'
    : 'بعد أن تختار عرض الفاحص وتقبله، يظهر زر «ادفع الآن» في بطاقة الطلب. الدفع يتم عبر بوابة Moyasar ببطاقات مدى وفيزا وماستركارد، ولا تمرّ بيانات بطاقتك عبر خوادمنا ولا نحتفظ بأي جزء من رقمها. يُسجَّل الطلب مدفوعًا فور تأكيد البوابة.' +
      (paymentMode === 'test'
        ? ' البوابة تعمل حاليًا بمفاتيح تجريبية، فلن يُخصم أي مبلغ حقيقي.'
        : '')

const steps = [
  { icon: UserRound, title: 'أنشئ حسابك', text: 'تسجيل الدخول في فاحص مُدار عبر Clerk، ويحتاج حسابك لمتابعة الطلب واستلام التقرير.' },
  { icon: CarFront, title: 'أدخل بيانات السيارة والموقع', text: 'حدد الشركة والموديل وسنة الصنع، ثم المدينة والحي وعنوان الوصول إلى السيارة في الشرقية.' },
  { icon: ClipboardList, title: 'اختر نوع الفحص والموعد', text: 'فحص شامل أو ميكانيكي أو هيكل وبوية أو فحص كمبيوتر، مع الموعد الذي يناسبك، ثم انشر الطلب.' },
  { icon: FileCheck2, title: 'اختر العرض واستلم التقرير', text: 'تتابع عروض الفاحصين من لوحة التحكم، وبعد إتمام الفحص يظهر التقرير بالصور والملاحظات في حسابك.' },
]

const faqs = [
  { question: 'كيف أبدأ طلب فحص؟', answer: 'سجّل الدخول إلى حسابك، ثم افتح صفحة «اطلب فحصًا» وأدخل بيانات السيارة وموقعها ونوع الفحص والموعد، وبعد نشر الطلب يظهر للفاحصين المعتمدين في مدينة السيارة. تحتاج إضافة رقم جوالك لمتابعة العروض.' },
  { question: 'هل لازم أكون موجودًا مع السيارة وقت الفحص؟', answer: 'لا، حدد موقع السيارة ووسيلة الوصول إليها بدقة. الفاحص يزور الموقع ويرفع ملاحظاته وصوره، والتقرير يظهر في حسابك.' },
  { question: 'كم تكلفة الفحص؟', answer: 'يقدّم كل فاحص سعره في عرضه على طلبك، وتختار العرض الأنسب لك من لوحة التحكم.' },
  { question: 'كيف يتم الدفع؟', answer: paymentFaqAnswer },
  { question: 'كيف أتابع حالة طلبي؟', answer: 'من لوحة التحكم تشاهد حالة الطلب والعروض الواردة عليه، ومن صفحة «تقاريري» تصل إلى تقارير الفحوص الجاهزة.' },
  { question: 'متى يظهر تقرير الفحص؟', answer: 'يظهر التقرير في حسابك بعد أن يرفعه الفاحص بعد إتمام المعاينة. وقبل ذلك تبقى حالة الطلب ظاهرة لك في لوحة التحكم.' },
  { question: 'أقدر ألغي الطلب؟', answer: 'لا يوفّر حسابك حاليًا زر إلغاء للطلب. إن احتجت تأجيل الموعد أو إلغاءه، افتح تذكرة دعم واكتب رقم الطلب ويتابعها فريقنا معك. لا تفرض المنصة رسومًا على الإلغاء.' },
  { question: 'هل تشاركون رقم جوالي مع الفاحص؟', answer: 'لا يظهر للفاحص اسمك ولا رقم جوالك ولا بريدك الإلكتروني. الفاحص يرى تفاصيل الطلب وموقع السيارة فقط.' },
  { question: 'كيف أنضم كفاحص؟', answer: 'من صفحة «كن فاحصًا» تعبّئ استبيان الانضمام: سنوات الخبرة، ومجالات الفحص، والمدن التي تغطيها، ونوع التوفر، ومعدات الفحص. نراجع الطلب ثم نفعّل الحساب.' },
]

export default function HelpPage() {
  return (
    <main className="gv">
      <SiteHeader />

      <section className="pub-hero">
        <div className="gv-wrap pub-hero-inner">
          <nav className="gv-crumbs" aria-label="مسار التنقل"><Link href="/">الرئيسية</Link><span aria-current="page">مركز المساعدة</span></nav>
          <h1>مركز المساعدة</h1>
          <p>كل ما تحتاجه للبدء: خطوات طلب الفحص، إجابات الأسئلة المتكررة، والمدن المشمولة في المنطقة الشرقية.</p>
          <div className="pub-meta">
            <span className="pub-chip"><Ticket size={14} /> افتح تذكرة دعم من حسابك</span>
            <span className="pub-chip"><ClipboardList size={14} /> خطوات الطلب بالتفصيل</span>
            <span className="pub-chip"><MapPin size={14} /> {SUPPORTED_CITIES.length} مدن متاحة الآن</span>
            <span className="pub-chip"><Wallet size={14} /> {paymentChip}</span>
          </div>
        </div>
      </section>

      <section id="how-to-request" className="gv-section">
        <div className="gv-wrap">
          <div className="gv-head reveal"><h2>كيف أطلب فحصًا؟</h2><p>تحتاج دقائق لإرسال الطلب، ونحن نوصله للفاحصين القريبين من موقع السيارة.</p></div>
          <ol className="gv-cards stagger-on-view">
            {steps.map(({ icon: Icon, title, text }) => (
              <li key={title} className="gv-card"><span className="gv-icon" aria-hidden="true"><Icon size={26} /></span><h3>{title}</h3><p>{text}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <section id="faq" className="gv-section is-tint">
        <div className="gv-wrap">
          <div className="gv-head is-row reveal"><div><h2>الأسئلة الشائعة</h2><p>إذا لم تجد جوابك هنا، افتح تذكرة ويتابعها فريق الدعم معك حتى الحل.</p></div><Link href="/support/tickets" className="gv-btn is-line">افتح تذكرة</Link></div>
          <div className="gv-acc stagger-on-view">
            {faqs.map((faq) => (
              <details key={faq.question}><summary>{faq.question}<ChevronDown size={20} aria-hidden="true" /></summary><p>{faq.answer}</p></details>
            ))}
          </div>
        </div>
      </section>

      <section id="cities" className="gv-section">
        <div className="gv-wrap">
          <div className="gv-head reveal"><h2>المدن المشمولة</h2><p>نغطي حاليًا {SUPPORTED_CITIES.length} مدن في المنطقة الشرقية. اختر موقع السيارة عند إرسال طلبك.</p></div>
          {/* Covered cities answer the question; the others are only a roadmap. */}
          <ul className="gv-tags stagger-on-view">{SUPPORTED_CITIES.map((city) => <li key={city}><MapPin size={18} aria-hidden="true" />{city}</li>)}</ul>
          <p className="gv-note">قيد التغطية: {COMING_SOON_CITIES.join('، ')}.</p>
        </div>
      </section>

      <section id="contact" className="gv-section is-tint">
        <div className="gv-wrap">
          <div className="gv-head reveal"><h2>التواصل والدعم</h2><p>افتح تذكرة دعم ويتابعها فريقنا معك حتى الحل، أو ابدأ من حسابك لمتابعة طلباتك.</p></div>

          {/*
            The escalation path. It sits above the two reference panels because
            it is the only item here the visitor is meant to *act* on; the others
            answer questions.

            The panel states the two preconditions out loud (registered account,
            verified phone) because the gate enforces them by redirect: a visitor
            who is bounced to /sign-in or /verify-phone should already know why.
          */}
          <div id="open-ticket" className="app-panel is-soft pub-ticket-band reveal">
            <div className="app-panel-head">
              <span className="app-panel-icon"><Ticket size={20} /></span>
              <div><h2>تذاكر الدعم الفني</h2><p>ارفع مشكلتك، وأرفق صورة إن احتجت، وتابع الردّ في الصفحة نفسها.</p></div>
            </div>
            <ul className="pub-checklist">
              {[
                { icon: UserRound, text: 'تحتاج حسابًا مسجّلًا في فاحص — إن لم يكن لديك، ننقلك إلى التسجيل.' },
                { icon: ShieldCheck, text: 'ورقم جوالك يجب أن يكون موثّقًا — ننقلك إلى صفحة التوثيق ثم نُعيدك إلى تذكرتك.' },
                { icon: LifeBuoy, text: 'تصلك ردود فريق الدعم داخل التذكرة، مع تحديث حالتها عند كل مرحلة.' },
              ].map(({ icon: Icon, text }) => (
                <li key={text}><Icon size={15} />{text}</li>
              ))}
            </ul>
            <div className="pub-actions">
              <Link href="/support/tickets" className="btn btn-primary">افتح تذكرة <ArrowLeft size={16} /></Link>
              <Link href="/login" className="btn btn-ghost"><LogIn size={16} /> تسجيل الدخول</Link>
            </div>
          </div>

          <div className="pub-contact-grid reveal">
            <div className="app-panel is-soft">
              <div className="app-panel-head">
                <span className="app-panel-icon"><ClipboardList size={20} /></span>
                <div><h2>طلب فحص جديد</h2><p>انشر الطلب وسيظهر للفاحصين المعتمدين في المدينة التي تحددها.</p></div>
              </div>
              <div className="pub-links">
                <Link href="/requests/new" className="app-panel-link"><span><CarFront size={17} /> اطلب فحصًا جديدًا</span><ArrowLeft size={16} /></Link>
                <Link href="/dashboard" className="app-panel-link"><span><LayoutDashboard size={17} /> تابع طلباتك وتقاريرك</span><ArrowLeft size={16} /></Link>
              </div>
            </div>

            <div className="app-panel">
              <div className="app-panel-head">
                <span className="app-panel-icon"><UserRound size={20} /></span>
                <div><h2>قبل أن تبدأ</h2><p>ثلاث نقاط تختصر عليك أغلب الأسئلة.</p></div>
              </div>
              <ul className="pub-checklist">
                {[
                  'تحتاج حسابًا لتتابع الطلب وتستلم التقرير.',
                  'الطلب يُنشر على الفاحصين المعتمدين في مدينة السيارة.',
                  'التقرير يعكس معاينة ظاهرية للسيارة في وقت الفحص.',
                ].map((item) => (
                  <li key={item}><BadgeCheck size={15} />{item}</li>
                ))}
              </ul>
              <div className="pub-actions">
                <Link href="/login" className="btn btn-ghost btn-sm">تسجيل الدخول</Link>
                <Link href="/become-inspector" className="btn btn-ghost btn-sm">كن فاحصًا</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  )
}
