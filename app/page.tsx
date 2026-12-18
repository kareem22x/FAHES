import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft, CarFront, ChevronDown, Clock3, Cpu, FileText, MapPin, ShieldCheck, Users, Wallet, Wrench } from 'lucide-react'
import SiteHeader, { SiteFooter } from '@/components/site-header'
import CountUp from '@/components/count-up'
import { expectedChecklistKeys, inspectionSections } from '@/lib/inspection-report'
import { COMING_SOON_CITIES, SUPPORTED_CITIES, supportedCityProfiles } from '@/lib/locations/saudi-cities'
import { siteUrl } from '@/lib/utils'
import { inspectionServices } from '@/types/booking'
import { QuickRequest, ServiceTabs } from './home-parts'

export const metadata: Metadata = { alternates: { canonical: '/' } }

const services = [
  { slug: 'full', icon: CarFront, title: 'فحص شامل', text: 'معاينة السيارة من الداخل والخارج في تقرير واحد. الخيار الأنسب إذا لم تحدد المشكلة بعد.' },
  { slug: 'body', icon: ShieldCheck, title: 'فحص الهيكل والبوية', text: 'الكشف عن آثار الحوادث والرش وإصلاحات الهيكل الظاهرة.' },
  { slug: 'mechanical', icon: Wrench, title: 'فحص ميكانيكي', text: 'تقييم حالة المحرك وناقل الحركة ونظام التعليق.' },
  { slug: 'computer', icon: Cpu, title: 'فحص كمبيوتر', text: 'قراءة أعطال الكمبيوتر وسجل الصيانة.' },
]

const steps = [
  { title: 'انشر طلبك', text: 'حدد مدينة السيارة وحيّها ونوع الفحص. النشر بدون أي مبلغ.' },
  { title: 'اختر العرض المناسب', text: 'يرسل لك الفاحصون أسعارهم، فتقارن بينها وتقبل ما يناسبك.' },
  { title: 'يزور الفاحص السيارة', text: 'تتم المعاينة في موقع السيارة، وتستغرق عادةً من 30 إلى 60 دقيقة.' },
  { title: 'استلم التقرير', text: 'يصلك التقرير في حسابك بالصور والملاحظات ونتيجة كل بند.' },
]

const sample = [
  { name: 'المحرك', state: 'سليم', tone: 'ok' },
  { name: 'ناقل الحركة', state: 'سليم', tone: 'ok' },
  { name: 'الهيكل الخارجي', state: 'مرشوش', tone: 'info' },
  { name: 'المكيف', state: 'ملاحظة', tone: 'warn' },
  { name: 'الإطارات', state: 'متضرر', tone: 'bad' },
]

const cityList = `${SUPPORTED_CITIES.slice(0, -1).join('، ')}، و${SUPPORTED_CITIES[SUPPORTED_CITIES.length - 1]}`

const faqs = [
  { question: 'هل يمكنني فحص السيارة وأنا في مدينة أخرى؟', answer: 'نعم. حدد موقع السيارة في المنطقة الشرقية، ويتوجه إليها الفاحص، ويصلك التقرير في حسابك أينما كنت.' },
  { question: 'ما المدن التي تشملها التغطية؟', answer: `نغطي حاليًا ${cityList}. باقي مدن المنطقة الشرقية قيد التغطية.` },
  { question: 'كم سعر الفحص؟', answer: 'يحدد كل فاحص سعره على طلبك، فتقارن العروض وتختار. نشر الطلب بدون أي مبلغ، ولا يبدأ الفحص قبل أن تقبل عرضًا.' },
  { question: 'كم يستغرق الفحص؟', answer: 'يستغرق عادةً من 30 إلى 60 دقيقة، بحسب نوع الفحص وحالة السيارة.' },
  { question: 'هل يغني الفحص عن مركز الصيانة؟', answer: 'لا. الفحص معاينة ظاهرية في موقع السيارة، ولا يكشف العيوب المخفية ولا يغني عن مركز صيانة متخصص.' },
]

function structuredData() {
  const url = siteUrl()
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        name: 'فاحص — فحص سيارات في المنطقة الشرقية',
        serviceType: 'فحص سيارات قبل الشراء',
        url,
        provider: { '@type': 'Organization', name: 'فاحص', url, logo: `${url}/icons/icon-512.png` },
        areaServed: SUPPORTED_CITIES.map((name) => ({ '@type': 'City', name })),
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      },
    ],
  }
}

export default function Page() {
  return (
    <div className="gv">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()).replace(/</g, '\\u003c') }}
      />
      <SiteHeader />

      <main>
        <section className="gv-hero">
          <Image src="/cities/khobar.webp" alt="" fill priority sizes="100vw" className="gv-hero-photo" />
          <div className="gv-wrap gv-hero-in">
            <div className="gv-hero-text">
              <p className="gv-eyebrow">فحص مستقل · المنطقة الشرقية</p>
              <h1>فحص السيارات المستعملة <span>في المنطقة الشرقية</span></h1>
              <p className="gv-lead">فاحص مستقل يزور السيارة في موقعها، ويرسل لك تقريرًا مصورًا بنتيجة {expectedChecklistKeys.length} بندًا، حتى لو كنت في مدينة أخرى.</p>
              <div className="gv-hero-actions">
                <Link href="/requests/new" className="gv-btn is-white">ابدأ طلب فحص <ArrowLeft size={18} /></Link>
                <Link href="#how-it-works" className="gv-hero-link">دليل الخدمة <ArrowLeft size={16} /></Link>
              </div>
              <div className="gv-stats">
                <div><strong><CountUp to={expectedChecklistKeys.length} /></strong><span>بندًا مفحوصًا</span></div>
                <div><strong><bdi dir="ltr">30–60</bdi></strong><span>دقيقة في الموقع</span></div>
                <div><strong><CountUp to={SUPPORTED_CITIES.length} /></strong><span>مدن ومحافظات</span></div>
                <div><strong><CountUp to={services.length} /></strong><span>أنواع فحص</span></div>
              </div>
            </div>
            <QuickRequest
              cities={supportedCityProfiles.map((city) => ({ value: city.slug, label: city.name }))}
              services={inspectionServices.map((service) => ({ value: service.slug, label: service.name }))}
            />
          </div>
        </section>

        <section id="services" className="gv-section">
          <div className="gv-wrap">
            <div className="gv-head reveal"><span className="gv-idx">ما نقدّمه</span><h2>خدمات الفحص</h2><p>اختر نوع الفحص الذي تحتاجه، وابدأ طلبك مباشرة.</p></div>
            <ul className="gv-cards stagger-on-view">
              {services.map(({ slug, icon: Icon, title, text }, index) => (
                <li key={slug} className={index === 0 ? 'gv-card is-feature' : 'gv-card'}>
                  {index === 0 && <span className="gv-card-tag">الأكثر طلبًا</span>}
                  <span className="gv-icon" aria-hidden="true"><Icon size={20} /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  <Link href={`/requests/new?service=${slug}`} className="gv-btn" aria-label={`اطلب ${title}`}>اطلب الخدمة <ArrowLeft size={15} /></Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="how-it-works" className="gv-section is-tint">
          <div className="gv-wrap gv-guide">
            <div>
              <div className="gv-head reveal"><span className="gv-idx">كيف تعمل الخدمة</span><h2>دليل الخدمة</h2><p>كل ما تحتاج معرفته قبل أن تطلب الفحص.</p></div>
              <ServiceTabs tabs={[
                { id: 'steps', label: 'خطوات الطلب', content: <ol className="gv-steps stagger-on-view">{steps.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}</ol> },
                { id: 'needs', label: 'المتطلبات', content: <ul className="gv-list stagger-on-view"><li>الشركة المصنعة والموديل وسنة الصنع</li><li>مدينة السيارة وحيّها</li><li>الموعد المناسب للفحص</li><li>رابط إعلان السيارة، إن وجد (اختياري)</li></ul> },
                { id: 'report', label: 'محتوى التقرير', content: <ul className="gv-list stagger-on-view"><li>نتيجة كل بند من بنود الفحص الـ{expectedChecklistKeys.length}</li><li>البنود التي تحتاج مراجعة قبل الشراء</li><li>صور السيارة وملاحظات الفاحص</li><li>أسئلة جاهزة ترسلها للبائع عن الملاحظات</li></ul> },
              ]} />
            </div>
            <aside className="gv-facts reveal" aria-label="بطاقة الخدمة">
              <span className="gv-facts-kicker">بطاقة الخدمة</span>
              <dl>
                <div><dt><Users size={22} aria-hidden="true" />الفئة المستفيدة</dt><dd>مشترو السيارات المستعملة</dd></div>
                <div><dt><Clock3 size={22} aria-hidden="true" />مدة الفحص</dt><dd>من 30 إلى 60 دقيقة عادةً</dd></div>
                <div><dt><MapPin size={22} aria-hidden="true" />مكان الفحص</dt><dd>في موقع السيارة</dd></div>
                <div><dt><Wallet size={22} aria-hidden="true" />تكلفة الخدمة</dt><dd>بحسب عرض الفاحص الذي تقبله، ونشر الطلب بدون أي مبلغ</dd></div>
              </dl>
              <Link href="/requests/new" className="gv-btn is-wide">ابدأ الخدمة</Link>
            </aside>
          </div>
        </section>

        <section id="checklist" className="gv-section">
          <div className="gv-wrap gv-check">
            <div>
              <div className="gv-head reveal"><span className="gv-idx">التقرير</span><h2>بنود الفحص</h2><p>{expectedChecklistKeys.length} بندًا في {inspectionSections.length} أقسام، يسجل الفاحص نتيجة كل بند منها.</p></div>
              <div className="gv-acc is-grid stagger-on-view">
                {inspectionSections.map((section) => (
                  <details key={section.id}>
                    <summary>{section.title}<ChevronDown size={20} aria-hidden="true" /></summary>
                    <ul>{section.items.map((item) => <li key={item.id}>{item.label}</li>)}</ul>
                  </details>
                ))}
              </div>
            </div>
            <figure className="gv-sample reveal">
              <figcaption><FileText size={22} aria-hidden="true" /><b>تقرير الفحص</b><span>نموذج توضيحي</span></figcaption>
              <ul>{sample.map((row) => <li key={row.name}><span>{row.name}</span><em data-tone={row.tone}>{row.state}</em></li>)}</ul>
              <p>تظهر النتائج الأخرى في تقريرك بنفس الطريقة، ومعها صور السيارة.</p>
            </figure>
          </div>
        </section>

        <section id="cities" className="gv-section is-tint">
          <div className="gv-wrap">
            <div className="gv-head reveal"><span className="gv-idx">التغطية</span><h2>مناطق التغطية</h2><p>اختر المدينة التي توجد فيها السيارة.</p></div>
            <ul className="gv-cities stagger-on-view">
              {supportedCityProfiles.map((city) => (
                <li key={city.slug}>
                  <Link href={`/requests/new?city=${city.slug}`}>
                    <span className="gv-city-photo"><Image src={city.image} alt="" fill sizes="(max-width: 700px) 50vw, 240px" /></span>
                    <b>{city.name}</b><ArrowLeft size={18} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="gv-note">{COMING_SOON_CITIES.length} مدينة أخرى في المنطقة الشرقية قيد التغطية. الصور توضيحية.</p>
          </div>
        </section>

        <section id="faq" className="gv-section">
          <div className="gv-wrap">
            <div className="gv-head is-row reveal"><div><span className="gv-idx">قبل أن تطلب</span><h2>الأسئلة الشائعة</h2><p>إجابات مختصرة عن خدمة الفحص.</p></div><Link href="/help" className="gv-btn is-line">المزيد من الأسئلة</Link></div>
            <div className="gv-acc stagger-on-view">
              {faqs.map((item) => (
                <details key={item.question}>
                  <summary>{item.question}<ChevronDown size={20} aria-hidden="true" /></summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
