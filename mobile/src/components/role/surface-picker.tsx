import { useRouter } from 'expo-router'
import { Briefcase, Check, Shield, User, type LucideIcon } from 'lucide-react-native'
import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { Card, Divider } from '@/components/ui/card'
import { AppText } from '@/components/ui/text'
import { haptic } from '@/lib/haptics'
import { SURFACE_LABEL, type AppSurface } from '@/lib/capabilities'
import { useRole } from '@/lib/role'
import { homeHrefFor } from '@/lib/surface-nav'
import { useTheme } from '@/theme'

/**
 * «خانة اختيار الدور» — بطاقة تبديل الواجهة للمالك.
 *
 * ── لمن تظهر ──────────────────────────────────────────────────────────────
 *
 * لمن يملك أكثر من واجهة، أي **المالك وحده** (`capabilities.surfaces` من
 * الخادم، وهي `['customer','inspector','admin']` له). تُعاد `null` لغيره،
 * فلا بطاقة فارغة ولا زرّ يعطي 403.
 *
 * ── لماذا التبديل هنا لا في القائمة الجانبية فقط ──────────────────────────
 *
 * القائمة الجانبية تحتوي شرائح صغيرة للمالك، وهي تعمل. لكن «حسابي» هو المكان
 * الذي يبحث فيه المستخدم عن **دوره** — وفيه صفّان يعرضان الدور والواجهة بلا
 * أي وسيلة لتغييرهما، فيبدو المنتج وكأن الدور مفروض. والخانة هنا تجعل
 * الاختيار مرئيًّا حيث يُقرأ الدور، والقائمة الجانبية تبقى اختصارًا سريعًا.
 *
 * ── ⚠️ الهبوط بعد التبديل ─────────────────────────────────────────────────
 *
 * `setSurface` تُرجع ردّ `/api/me` الجديد، فنهبط على `home` الواجهة الجديدة
 * **فورًا** بدل انتظار حرس المسار. والانتظار كان يعني: المالك يقف على
 * `account` (وهو مباح في الواجهات الثلاث) فيبدّل إلى «فاحص» ولا يحدث شيء —
 * الشريط يتغيّر ويبقى هو في مكانه، فيظنّ أن الزرّ لا يعمل.
 */

const SURFACE_ICON: Record<AppSurface, LucideIcon> = {
  customer: User,
  inspector: Briefcase,
  admin: Shield,
  pending: Shield,
}

/** وصف سطر واحد: ماذا تفعل في هذه الواجهة. */
const SURFACE_HINT: Record<AppSurface, string> = {
  customer: 'اطلب فحصًا وتابع طلباتك ومدفوعاتك',
  inspector: 'استلم المهام الميدانية وأرسل التقارير',
  admin: 'لوحة الإدارة والمستخدمين والطلبات',
  pending: 'أكمل بوابة الدخول للوصول إلى الإدارة',
}

export function SurfacePicker({ style }: { style?: StyleProp<ViewStyle> }) {
  const t = useTheme()
  const router = useRouter()
  const { capabilities, setSurface } = useRole()

  const [switching, setSwitching] = useState<AppSurface | null>(null)
  const [error, setError] = useState<string | null>(null)

  // `pending` ليست واجهة منتج بل حالة عابرة، ولا تُعرض كخيار.
  const options = capabilities.surfaces.filter((surface) => surface !== 'pending')

  // واجهة واحدة = لا اختيار. لا نرسم بطاقةً بلا معنى.
  if (options.length < 2) return null

  const choose = async (surface: AppSurface) => {
    if (switching || surface === capabilities.surface) return
    haptic.select()
    setSwitching(surface)
    setError(null)

    try {
      const next = await setSurface(surface)
      if (!next) {
        // `setSurface` تُرجع `null` عند فشل النداء (شبكة/جلسة). نقولها صراحةً
        // بدل أن يبقى الخيار غير محدَّد بلا سبب ظاهر.
        setError('تعذّر تبديل الواجهة. تحقّق من الاتصال وأعد المحاولة.')
        return
      }
      router.navigate(homeHrefFor(next.capabilities.surface))
    } finally {
      setSwitching(null)
    }
  }

  return (
    <Card style={style}>
      <View style={{ padding: t.space[4] }}>
        <AppText variant="label" weight="bold">
          الواجهة التي تعمل فيها
        </AppText>
        <AppText variant="caption" style={{ marginTop: 4, lineHeight: 18 }}>
          حسابك مالك المنصة، فتقدر تختار أي واجهة تفتحها. الاختيار يغيّر التبويبات
          فقط — صلاحياتك كما هي.
        </AppText>
      </View>

      <View accessibilityRole="radiogroup">
        {options.map((surface, index) => {
          const active = capabilities.surface === surface
          const busy = switching === surface
          const Icon = SURFACE_ICON[surface] ?? User

          return (
            <View key={surface}>
              {index > 0 ? <Divider /> : null}
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel={`${SURFACE_LABEL[surface]} — ${SURFACE_HINT[surface]}`}
                accessibilityState={{ checked: active, disabled: Boolean(switching) }}
                // ⚠️ `accessibilityState.checked` لا يصل إلى DOM في react-native-web
                // (قِيس: `aria-checked` كان `null` للخيارات الثلاثة)، فقارئ الشاشة
                // على الويب يسمع ثلاثة أزرار بلا حالة. و`aria-checked` الصريح
                // يُصلح الويب ويُهمَل على الأجهزة الأصلية.
                aria-checked={active}
                disabled={Boolean(switching)}
                onPress={() => void choose(surface)}
                android_ripple={{ color: t.colors.borderLight }}
                style={({ pressed }) => [
                  styles.option,
                  {
                    paddingVertical: t.space[3],
                    paddingHorizontal: t.space[4],
                    // الخيار النشط يُلوَّن بخلفية خفيفة لا بلون الهوية الكامل:
                    // صفّ بعرض الشاشة بلون `accent` يُقرأ كزرّ رئيسي، والصفّ
                    // هنا حالة لا إجراء.
                    backgroundColor: active ? t.colors.surfaceAlt : 'transparent',
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Icon
                  size={19}
                  strokeWidth={2.2}
                  color={active ? t.colors.accent : t.colors.textMuted}
                />

                <View style={styles.copy}>
                  <AppText variant="label" weight={active ? 'bold' : 'semibold'}>
                    {SURFACE_LABEL[surface]}
                  </AppText>
                  <AppText variant="caption" numberOfLines={1} style={{ marginTop: 2 }}>
                    {SURFACE_HINT[surface]}
                  </AppText>
                </View>

                {/*
                  ثلاث حالات: يعمل الآن (صحّ) · جارٍ التبديل (دوّارة) · متاح.
                  الدوّارة في **مكان الصحّ** لا في مكان آخر، وإلا قفز الصفّ
                  بصريًّا لحظة التبديل.
                */}
                {busy ? (
                  <ActivityIndicator size="small" color={t.colors.accent} />
                ) : active ? (
                  <View style={[styles.check, { backgroundColor: t.colors.accent }]}>
                    <Check size={13} strokeWidth={3} color={t.colors.onAccent} />
                  </View>
                ) : (
                  <View style={[styles.ring, { borderColor: t.colors.border }]} />
                )}
              </Pressable>
            </View>
          )
        })}
      </View>

      {error ? (
        <View style={{ paddingHorizontal: t.space[4], paddingBottom: t.space[4] }}>
          <AppText variant="caption" tone="error" style={{ lineHeight: 18 }}>
            {error}
          </AppText>
        </View>
      ) : null}
    </Card>
  )
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  copy: { flex: 1, minWidth: 0 },
  check: { width: 20, height: 20, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 20, height: 20, borderRadius: 999, borderWidth: 1.5 },
})
