import { View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { AppText } from '@/components/ui/text'
import { formatAmount } from '@/lib/money'
import { RIYAL_SVG_PATHS, RIYAL_VIEW_BOX } from '@/lib/riyal-svg'
import { useTheme } from '@/theme'

/**
 * رمز الريال السعودي — نسخة التطبيق.
 *
 * ── لماذا `react-native-svg` لا حرف Unicode ───────────────────────────────
 *
 * الحرف (U+20C1) أُضيف إلى Unicode 17.0 في سبتمبر ٢٠٢٥، ولم تحمله بعد خطوط
 * كثيرة — ولا سيّما الخطوط المضمّنة في أجهزة أندرويد القديمة. فمن يستعمله يرى
 * مربّعًا فارغًا. و`react-native-svg` مركّب في المشروع أصلًا (يستعمله
 * `lucide-react-native`)، فالرمز يُرسم متجهًا على كل جهاز بلا اعتماد على خطّ.
 *
 * ── ولماذا `direction: 'ltr'` على الصفّ ───────────────────────────────────
 *
 * قاعدة البنك المركزي الأولى: الرمز عن **يسار** الرقم في كل اللغات. وفي
 * تخطيط RTL يعكس Yoga ترتيب الصفّ تلقائيًّا فيقفز الرمز إلى اليمين. فالحاوية
 * `direction: 'ltr'` صريحة، والترتيب في الشجرة: الرمز أوّلًا (يسارًا).
 *
 * ── المحاذاة ──────────────────────────────────────────────────────────────
 *
 * `alignItems: 'baseline'` يجعل الرمز والأرقام تقف على خطّ أساس واحد. وارتفاع
 * الرمز `fontSize × 0.9` — قاعدة «ارتفاع الرمز يطابق ارتفاع النصّ» مع خصم
 * بسيط لأن الرمز بلا نازل (لا حروف تحت خطّ الأساس).
 */

export type SaudiRiyalSymbolProps = {
  /** ارتفاع الرمز بالبكسل. مرّر حجم خطّ النصّ المجاور ليطابقه. */
  size?: number
  /** لون الرمز. الافتراضي لون النصّ الأساسي في الثيم. */
  color?: string
  style?: StyleProp<ViewStyle>
  /**
   * وصف لقارئ الشاشة. بلا وصف يكون الرمز زخرفة (`accessible={false}`) —
   * وهذا الصواب حين يجاوره مبلغ يحمل بديلًا نصّيًّا (`<Price>`).
   */
  label?: string
}

export function SaudiRiyalSymbol({ size = 14, color, style, label }: SaudiRiyalSymbolProps) {
  const t = useTheme()
  // العرض من نسبة `viewBox` نفسها — لا رقم مكتوب، فلا يحدث تمديد للرمز.
  const width = (size * 1124.14) / 1256.39

  return (
    <Svg
      width={width}
      height={size}
      viewBox={RIYAL_VIEW_BOX}
      fill={color ?? t.colors.text}
      style={style}
      accessible={Boolean(label)}
      accessibilityLabel={label}
    >
      {RIYAL_SVG_PATHS.map((d) => (
        <Path key={d.slice(0, 12)} d={d} />
      ))}
    </Svg>
  )
}

export type PriceProps = {
  /** المبلغ. `null`/`undefined`/`''` تعني «غير محدَّد» فتُعرض `—`. */
  amount: number | string | null | undefined
  /** حجم خطّ المبلغ — يحدّد حجم الرمز أيضًا. */
  size?: number
  /** وزن الخطّ (`AppText`). */
  weight?: 'regular' | 'medium' | 'semibold' | 'bold' | 'heavy'
  tone?: 'default' | 'muted' | 'accent' | 'success' | 'warning' | 'error' | 'onAccent'
  /** لون الرمز وحده — حين يختلف عن لون الرقم (شارة ملوّنة). */
  symbolColor?: string
  style?: StyleProp<ViewStyle>
}

/**
 * المبلغ + رمز الريال، بموضع مطابق لدليل البنك المركزي.
 *
 * يقبل `string` لأن PostgREST يُرسل أعمدة `numeric` نصوصًا — و`Number('')`
 * تساوي `0`، فحقل فارغ كان يُعرض «0» بدل «—».
 */
export function Price({
  amount,
  size = 15.5,
  weight = 'bold',
  tone = 'default',
  symbolColor,
  style,
}: PriceProps) {
  const numeric =
    typeof amount === 'number' ? amount : typeof amount === 'string' && amount.trim() !== '' ? Number(amount) : null
  const value = numeric !== null && Number.isFinite(numeric) ? numeric : null
  const text = value === null ? '—' : formatAmount(value)

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'baseline',
          // ⚠️ إلزامي: بلا `ltr` يعكس Yoga الصفّ في العربية فيقفز الرمز يمينًا.
          direction: 'ltr',
        },
        style,
      ]}
      accessible
      // قارئ الشاشة يسمع جملة واحدة مفهومة بدل «ريال» ثم رقمًا ثم «ريال».
      accessibilityLabel={value === null ? 'مبلغ غير محدَّد' : `${text} ريال سعودي`}
    >
      <SaudiRiyalSymbol size={size * 0.9} color={symbolColor} style={{ marginHorizontal: size * 0.28 }} />
      <AppText
        variant="label"
        weight={weight}
        tone={tone}
        ltr
        style={{ fontSize: size, fontVariant: ['tabular-nums'] }}
      >
        {text}
      </AppText>
    </View>
  )
}
