/**
 * مزوّد الثيم — الوضع الفاتح افتراضيًّا (مطابقًا للموقع)، والداكن سطح الميدان.
 *
 * ── القرار المعماري ────────────────────────────────────────────────────────
 *
 * الموقع يضبط `defaultTheme="light"` مع `enableSystem={false}` — أي أن
 * المنصة **قررت** أن الواجهة فاتحة بغضّ النظر عن إعداد الجهاز، والداكن
 * **سطح عمل الميدان** (الفاحص بين الشمس والظل والكاميرا). التطبيق يتبع
 * المنصة لا الجهاز: `mode` حالة داخل التطبيق تُقلبها شاشات الميدان عند
 * دخولها وتعيدها عند خروجها — لا `Appearance` ولا `useColorScheme`.
 *
 * ⚠️ لا تربط هذا الثيم بإعداد النظام. لو أُريد اتباع النظام يومًا فذلك
 * قرار منصة يُتّخذ في الويب أولًا ثم هنا — لا محليًّا هنا وحده.
 *
 * ── شكل `useTheme` ─────────────────────────────────────────────────────────
 *
 * يعيد **الثيم مسطّحًا** (`t.colors` · `t.radius` · `t.isDark`) مع `setMode`
 * في نفس الكائن. هذا شكل الاستهلاك الذي بُنيت عليه مكوّنات الواجهة المنقولة،
 * وتغييره يعني تعديل كل مستدعٍ — فلا يُغيَّر.
 */

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  darkPalette,
  feedbackTones,
  lightPalette,
  statusTones,
  type FeedbackTone,
  type Palette,
  type StatusTone,
  type ToneColors,
} from './colors'
import {
  duration,
  fontSize,
  fontWeight,
  hitTarget,
  lineHeight,
  radius,
  shadow,
  space,
  TAB_BAR_CONTENT_HEIGHT,
} from './tokens'
import { fontFamily } from './fonts'

export type ThemeMode = 'light' | 'dark'

export interface Theme {
  mode: ThemeMode
  isDark: boolean
  colors: Palette
  /** ألوان شارات الحالة — تتبع الوضع تلقائيًّا. */
  tones: Record<StatusTone, ToneColors>
  /**
   * ألوان الرسائل (خطأ · نجاح · معلومة · تحذير) — **للنصوص والأسطح** لا
   * للحدود المشبعة. `colors.error` تباينه 3.2:1 على السطح الداكن، وهذه
   * الدرجات مصحَّحة لتتجاوز 4.5:1.
   */
  feedback: Record<FeedbackTone, ToneColors>
  font: typeof fontFamily
  fontSize: typeof fontSize
  lineHeight: typeof lineHeight
  fontWeight: typeof fontWeight
  radius: typeof radius
  space: typeof space
  shadow: typeof shadow
  duration: typeof duration
  hitTarget: typeof hitTarget
  tabBarContentHeight: number
}

/** الثيم كما يستهلكه أي مكوّن — مسطّح، مع قالب الوضع. */
export type ThemeValue = Theme & { setMode: (mode: ThemeMode) => void }

const ThemeContext = createContext<ThemeValue | null>(null)

function buildTheme(mode: ThemeMode): Theme {
  return {
    mode,
    isDark: mode === 'dark',
    colors: mode === 'dark' ? darkPalette : lightPalette,
    tones: statusTones[mode],
    feedback: feedbackTones[mode],
    font: fontFamily,
    fontSize,
    lineHeight,
    fontWeight,
    radius,
    space,
    shadow,
    duration,
    hitTarget,
    tabBarContentHeight: TAB_BAR_CONTENT_HEIGHT,
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // فاتح افتراضيًّا — مطابقًا للموقع (`defaultTheme="light"` في layout.tsx).
  const [mode, setMode] = useState<ThemeMode>('light')
  const value = useMemo<ThemeValue>(() => ({ ...buildTheme(mode), setMode }), [mode])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

/**
 * خطّاف الثيم. يرمي إن استُخدم خارج المزوّد — خطأ بنية لا حالة قابلة
 * للتعامل معها، وصمته أسوأ من رميه.
 */
export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme خارج ThemeProvider')
  return ctx
}

export type { FontFamilyKey } from './fonts'
export { lightPalette, darkPalette }
// تصدير الرموز الخام — تستهلكها المكوّنات مباشرة (تدرّجات، ثوابت الأبعاد).
export {
  brand,
  brandRamp,
  ink,
  accentRamp,
  fontSize,
  lineHeight,
  fontWeight,
  radius,
  space,
  shadow,
  duration,
  hitTarget,
  TAB_BAR_CONTENT_HEIGHT,
} from './tokens'
