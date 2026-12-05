import { cn } from '@/lib/utils'
import { formatAmount, type AmountDecimals } from '@/lib/money'
import { RIYAL_SVG_PATHS, RIYAL_VIEW_BOX } from '@/lib/riyal-svg'

/**
 * رمز الريال السعودي — الشكل الرسمي المعتمد من البنك المركزي السعودي.
 *
 * ── لا يُعاد رسمه ولا يُعدَّل ──────────────────────────────────────────────
 *
 * المسارَان أدناه منسوخان حرفيًّا من الملفّ الرسمي (SVG) ومن دليل الاستخدام.
 * قاعدة البنك المركزي السادسة صريحة: «الحفاظ على البنية الهندسية للرمز»،
 * والخامسة: «الحفاظ على نسبته». أي تعديل على `d` أو على `viewBox` — أو تمديد
 * بـ`scaleX` — يُنتج رمزًا غير معتمد. إن احتجت حجمًا آخر غيّر `size` فقط.
 *
 * ── لماذا SVG لا حرف Unicode (U+20C1) ─────────────────────────────────────
 *
 * الحرف أُضيف في Unicode 17.0 (سبتمبر ٢٠٢٥) ولم تحمله بعد خطوط كثيرة —
 * بينها Arial وHelvetica وTimes New Roman. فمن يستعمل الحرف يعرض مربّعًا
 * فارغًا لشريحة من المستخدمين. وSVG يعمل في كل مكان، ويبقى **متجهًا** في
 * تقرير PDF المطبوع (التقرير HTML يُطبع من المتصفّح — انظر `lib/live/report.ts`).
 *
 * ── المحاذاة ──────────────────────────────────────────────────────────────
 *
 * `0.9em` ارتفاعًا: قاعدة «ارتفاع الرمز يطابق ارتفاع النصّ» — والـ`0.9` لأن
 * الرمز بلا نازل (لا حروف تحت خط الأساس) فحجمه البصري أكبر من حجمه العددي.
 * و`verticalAlign: 'baseline'` (الافتراضي لعنصر SVG سطري) يضعه على خط الأساس
 * نفسه الذي تقف عليه الأرقام، فلا يطفو ولا يغرق.
 *
 * والعرض يُحسب من نسبة `viewBox` تلقائيًّا (1124.14 × 1256.39 ⇒ 0.895).
 *
 * ⚠️ المسارَان يعيشان في `lib/riyal-svg.ts` لا هنا: تقرير PDF يرسم الرمز من
 * نفس المصدر، ونسخهما في مكانين يعني رمزًا قديمًا في فاتورة مطبوعة.
 */

export type SaudiRiyalSymbolProps = {
  /** ارتفاع الرمز. `0.9em` يطابق ارتفاع النصّ المجاور (قاعدة المحاذاة). */
  size?: string
  className?: string
  /**
   * عنوان يُقرأ لقارئ الشاشة.
   *
   * بلا عنوان يكون الرمز `aria-hidden` — وهذا هو الصحيح حين يجاوره مبلغ
   * يحمل بديلًا نصّيًّا (`<Price>` يفعل ذلك)، وإلا سمع المستخدم «ريال» مرّتين.
   * ومرّره حين يقف الرمز وحده (شارة، أيقونة عمود في جدول).
   */
  title?: string
}

export function SaudiRiyalSymbol({ size = '0.9em', className, title }: SaudiRiyalSymbolProps) {
  return (
    <svg
      viewBox={RIYAL_VIEW_BOX}
      // ⚠️ `currentColor` لا لون ثابت: الرمز يرث لون النصّ فيتبع الوضع الداكن
      // تلقائيًّا ويحقق قاعدة التباين (١٠) بلا قيمة لون ثانية تُصان في مكانين.
      fill="currentColor"
      // `overflow-visible` ليس تجميلًا: بعض المتصفّحات تقصّ الحروف العربية
      // المتصلة عند حدود الـviewBox بكسور البكسل.
      className={cn('inline-block overflow-visible', className)}
      style={{
        height: size,
        width: 'auto',
        // خط الأساس لا الوسط: الأرقام تقف على الخط، والرمز معها.
        verticalAlign: 'baseline',
        // قاعدة المساحة الحرة: ثلث الارتفاع على كل جانب. تُطبَّق كهامش
        // منطقي (inline) فينعكس مع اتجاه النصّ بلا شرط `rtl:`.
        marginInline: '0.3em',
        flexShrink: 0,
      }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      {RIYAL_SVG_PATHS.map((d) => (
        <path key={d.slice(0, 12)} d={d} />
      ))}
    </svg>
  )
}

export type PriceProps = {
  /** المبلغ بالريال. `null`/`undefined` تعني «غير محدَّد» فتُعرض `—`. */
  amount: number | null | undefined
  /** `auto` كسور عند الحاجة · `2` خانتان دائمًا (فواتير) · `0` بلا كسور. */
  decimals?: AmountDecimals
  className?: string
  /** حجم الرمز وحده — الخطّ يأتي من الأب (`text-lg` مثلًا) فيرثه المبلغ. */
  symbolSize?: string
  /** يخفي الرمز ويُبقي المبلغ (أعمدة أرقام ضيّقة في جدول). */
  bare?: boolean
}

/**
 * المبلغ + رمز الريال الرسمي، بموضع مطابق لدليل البنك المركزي.
 *
 * ── الترتيب: الرمز عن اليسار دائمًا ────────────────────────────────────────
 *
 * القاعدة الأولى في الدليل: «الرمز عن يسار القيمة الرقمية في **كل** اللغات».
 * ولو تُرك الترتيب لمحرّك الاتجاهين (bidi) لانقلب في نصّ عربي: الرمز مبني على
 * حروف عربية فيُعامل ككتلة RTL، فيقفز إلى يمين الرقم. ولذلك الحاوية
 * `dir="ltr"` والترتيب في DOM صريح: الرمز أوّلًا (يسارًا) ثم المبلغ.
 *
 * والقيمة السالبة تتبع القاعدة الرابعة: الرمز عن يسار **الإشارة** والرقم،
 * وهو ما ينتج تلقائيًّا من الترتيب نفسه (`⃁ -250`).
 *
 * ── قارئ الشاشة ───────────────────────────────────────────────────────────
 *
 * الشكل المرئي `aria-hidden` بالكامل، ويُقرأ بدله نصّ واحد: «1,234.5 ريال
 * سعودي». بلا ذلك يسمع المستخدم «ريال» من الـ`aria-label` ثم «1,234.5» ثم
 * «ريال» من عنوان الـSVG — ثلاث مرات لرقم واحد.
 */
export function Price({ amount, decimals = 'auto', className, symbolSize, bare = false }: PriceProps) {
  const value = typeof amount === 'number' && Number.isFinite(amount) ? amount : null
  const text = value === null ? '—' : formatAmount(value, decimals)

  return (
    <span className={cn('inline-flex items-baseline whitespace-nowrap', className)} dir="ltr">
      <span className="sr-only">
        {value === null ? 'مبلغ غير محدَّد' : `${text} ريال سعودي`}
      </span>
      <span aria-hidden="true" className="inline-flex items-baseline">
        {bare ? null : <SaudiRiyalSymbol size={symbolSize} />}
        {/*
          `tabular-nums` في الأعمدة الرقمية: بدونه تختلف عروض الأرقام فيختلّ
          انتظام الجدول عند مقارنة الأسعار بصريًّا.
        */}
        <span className="tabular-nums">{text}</span>
      </span>
    </span>
  )
}
