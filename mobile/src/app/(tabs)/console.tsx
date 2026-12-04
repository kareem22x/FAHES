import { Briefcase, ExternalLink, MonitorSmartphone, Shield, User } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { Card, Divider } from '@/components/ui/card'
import { Screen } from '@/components/ui/screen'
import { AppText } from '@/components/ui/text'
import { haptic } from '@/lib/haptics'
import { SURFACE_LABEL, type AppSurface } from '@/lib/capabilities'
import { useRole } from '@/lib/role'
import { useTheme } from '@/theme'

/**
 * لوحة الإدارة في التطبيق — **ملخّص وهوية وتبديل واجهة**، لا إدارة كاملة.
 *
 * ── ⚠️ لماذا ليست لوحة الإدارة كاملة ──────────────────────────────────────
 *
 * لأن لوحة الويب سبع شاشات تدير المستخدمين والطلبات والتذاكر والترحيلات
 * والتدقيق، وبناؤها في التطبيق يعني **نسخة ثانية من كل قاعدة إدارة** — وهي
 * أخطر ما يمكن أن يتباعد بين واجهتين: قاعدة صلاحية تختلف بين المنصّتين تعني
 * إدارةً تُرى في مكان ولا تُرى في آخر.
 *
 * فالتطبيق يعرض ما لا يحتاج قاعدة: من أنت، وبأي واجهة تقف، وكيف تصل إلى
 * الإدارة الكاملة. وهذا صادق ومفيد، بدل سبع شاشات نصف مبنية.
 *
 * ── تبديل الواجهة ─────────────────────────────────────────────────────────
 *
 * يظهر للمالك وحده (`surfaces.length > 1`)، وهو **البديل الوظيفي** لكوكي
 * `fahes_surface` على الويب: الاختيار محليّ ويُرسَل كوسيط `?surface=`، والخادم
 * يُحقّقه بمسند الملكية الحيّة فيتجاهله من غير المالك بلا خطأ. (انظر
 * `lib/app-capabilities.ts` و`src/lib/role.tsx`.)
 */

const SURFACE_ICON: Record<AppSurface, typeof User> = {
  customer: User,
  inspector: Briefcase,
  admin: Shield,
  pending: Shield,
}

export default function ConsoleScreen() {
  const t = useTheme()
  const { me, capabilities, setSurface } = useRole()
  const [busy, setBusy] = useState<AppSurface | null>(null)

  const switchable = capabilities.surfaces.filter((surface) => surface !== 'pending')

  const handleSwitch = async (surface: AppSurface) => {
    if (busy || surface === capabilities.surface) return
    haptic.select()
    setBusy(surface)
    try {
      await setSurface(surface)
    } finally {
      setBusy(null)
    }
  }

  return (
    <Screen scroll>
      <View style={{ paddingTop: t.space[6] }}>
        <AppText variant="title" weight="heavy">
          الإدارة
        </AppText>
        <AppText variant="caption" style={{ marginTop: t.space[1] }}>
          {me?.displayName ?? 'حساب الإدارة'}
        </AppText>
      </View>

      <Card style={{ marginTop: t.space[5] }}>
        <View style={{ padding: t.space[4] }}>
          <View style={[styles.row, { gap: t.space[3] }]}>
            <Shield color={t.colors.accent} size={18} strokeWidth={2.2} />
            <View style={styles.flex}>
              <AppText variant="label" weight="bold">
                {capabilities.role === 'admin_pending' ? 'مدير — بانتظار البوابة' : 'مدير'}
              </AppText>
              <AppText variant="caption" style={{ marginTop: 2 }}>
                {me?.isPlatformOwner ? 'مالك المنصة' : 'مدير منصّة'} · الواجهة:{' '}
                {SURFACE_LABEL[capabilities.surface]}
              </AppText>
            </View>
          </View>
        </View>
      </Card>

      {/* تبديل الواجهة — للمالك وحده. */}
      {switchable.length > 1 ? (
        <>
          <AppText variant="heading" weight="bold" style={{ marginTop: t.space[6], marginBottom: t.space[3] }}>
            الواجهة المعروضة
          </AppText>
          <Card>
            <View style={{ padding: t.space[2] }}>
              {switchable.map((surface, index) => {
                const active = capabilities.surface === surface
                const Icon = SURFACE_ICON[surface]
                return (
                  <View key={surface}>
                    {index > 0 ? <Divider inset={0} /> : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`التبديل إلى واجهة ${SURFACE_LABEL[surface]}`}
                      accessibilityState={{ selected: active }}
                      disabled={Boolean(busy)}
                      onPress={() => handleSwitch(surface)}
                      android_ripple={{ color: t.colors.borderLight }}
                      style={({ pressed }) => [
                        styles.row,
                        {
                          gap: t.space[3],
                          paddingVertical: t.space[3],
                          paddingHorizontal: t.space[3],
                          borderRadius: t.radius.md,
                          backgroundColor: active ? t.colors.surfaceAlt : 'transparent',
                          opacity: pressed ? 0.85 : busy ? 0.5 : 1,
                        },
                      ]}
                    >
                      <Icon
                        color={active ? t.colors.accent : t.colors.textMuted}
                        size={18}
                        strokeWidth={2.2}
                      />
                      <AppText
                        variant="label"
                        weight={active ? 'bold' : 'semibold'}
                        style={styles.flex}
                      >
                        {SURFACE_LABEL[surface]}
                      </AppText>
                      {active ? (
                        <AppText variant="caption" tone="accent">
                          الحالية
                        </AppText>
                      ) : null}
                    </Pressable>
                  </View>
                )
              })}
            </View>
          </Card>
          <AppText variant="caption" style={{ marginTop: t.space[2], lineHeight: 19 }}>
            التبديل يغيّر التبويبات المعروضة فقط. حسابك يبقى مديرًا، ولا يفقد أي صلاحية —
            وهو نفس مبدأ كوكي الواجهة على الموقع.
          </AppText>
        </>
      ) : null}

      <Card style={{ marginTop: t.space[6] }}>
        <View style={{ padding: t.space[4] }}>
          <View style={[styles.row, { gap: t.space[2] }]}>
            <MonitorSmartphone color={t.colors.textMuted} size={16} strokeWidth={2.2} />
            <AppText variant="caption" weight="semibold" style={styles.flex}>
              الإدارة الكاملة على الموقع
            </AppText>
          </View>
          <AppText variant="caption" style={{ marginTop: t.space[2], lineHeight: 20 }}>
            إدارة الفاحصين، ومراجعة الطلبات، وتذاكر الدعم، وسجل التدقيق — كلها في لوحة الويب.
            التطبيق يعرض الملخّص والتنبيهات، ويُبقيك على اطّلاع دون أن ينسخ قواعد الإدارة.
          </AppText>
          <View style={[styles.row, { gap: t.space[2], marginTop: t.space[3] }]}>
            <ExternalLink color={t.colors.accent} size={14} strokeWidth={2.2} />
            <AppText variant="caption" tone="accent" ltr>
              fahes-gray.vercel.app/admin
            </AppText>
          </View>
        </View>
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1, minWidth: 0 },
})
