import { Info, Lock, ShieldCheck } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'

import { Card } from '@/components/ui/card'
import { Screen } from '@/components/ui/screen'
import { AppText } from '@/components/ui/text'
import { useRole } from '@/lib/role'
import { useTheme } from '@/theme'

/**
 * بوابة رمز الدخول — لمدير مصادَق لم يتجاوز البوابة (`admin_pending`).
 *
 * ── ⚠️ لماذا لا يوجد حقل رمز هنا ───────────────────────────────────────────
 *
 * **لأنه لا يمكن أن ينجح.** هذا ليس تخلّيًا عن الميزة بل قياس:
 *
 *   * `POST /api/auth/admin-unlock` يتحقّق من الرمز ثم ينادي
 *     `setAdminElevationCookie(session.clerkSessionId)` — أي **يكتب كوكي**؛
 *   * و`getSession()` يقرأ الترقية من
 *     `jar.get(ADMIN_ELEVATION_COOKIE)` — أي من الكوكي نفسه؛
 *   * والتطبيق ينادي بـ`Authorization: Bearer`، وClerk يبني الجلسة من الرمز
 *     بلا كوكيز. والكوكي الموقَّع `SameSite=strict` لا يُرسَل عبر أصل مختلف
 *     حتى على معاينة الويب.
 *
 * ⇒ لو بنينا الحقل، لنجح الطلب وأعاد `{ success: true }`، ثم بقي `/api/me`
 * يقول `admin_pending` أبدًا — **زرّ يعمل ولا يفعل شيئًا**، وهو أسوأ من غيابه:
 * يدفع المدير إلى المحاولة مرارًا ثم إلى قفل البوابة مؤقتًا (5 محاولات/15
 * دقيقة في الخادم).
 *
 * ── والعلاج الصحيح ─────────────────────────────────────────────────────────
 *
 * إما أن يدخل المدير من الويب مرّة واحدة (الترقية ساعتها تُخزَّن في جلسة
 * Clerk نفسها ويبقى التطبيق على `admin_pending` حتى تُجدَّد)، أو يُنقل الترخيص
 * من كوكي إلى حقل في الجلسة يقبله الرمز أيضًا. الثاني تغيير في طبقة المصادقة
 * يستحق قرارًا صريحًا لا يُتّخذ ضمن بناء شاشة.
 */

export default function GateScreen() {
  const t = useTheme()
  const { me, capabilities } = useRole()

  return (
    <Screen scroll>
      <View style={{ paddingTop: t.space[6] }}>
        <AppText variant="title" weight="heavy">
          بوابة الدخول
        </AppText>
        <AppText variant="caption" style={{ marginTop: t.space[1] }}>
          خطوة أمان واحدة قبل لوحة الإدارة
        </AppText>
      </View>

      <Card style={{ marginTop: t.space[5] }}>
        <View style={{ padding: t.space[5] }}>
          <View style={[styles.head, { gap: t.space[2] }]}>
            <Lock color={t.colors.accent} size={20} strokeWidth={2.2} />
            <AppText variant="label" weight="bold">
              حسابك مصادَق — ينقصه رمز الإدارة
            </AppText>
          </View>
          <AppText variant="body" tone="muted" style={{ marginTop: t.space[3], lineHeight: 22 }}>
            {me?.displayName ? `${me.displayName}، ` : ''}
            صلاحية الإدارة في هذا المنتج محميّة برمز دخول ثانٍ. ورمز الإدارة يُدخَل
            <AppText weight="bold"> من الموقع </AppText>
            مرّة واحدة، ثم تبقى الترقية سارية لجلستك.
          </AppText>
        </View>
      </Card>

      <Card style={{ marginTop: t.space[3] }}>
        <View style={{ padding: t.space[4] }}>
          <View style={[styles.head, { gap: t.space[2] }]}>
            <Info color={t.colors.textMuted} size={16} strokeWidth={2.2} />
            <AppText variant="caption" weight="semibold" style={styles.flex}>
              لماذا لا يوجد حقل رمز في التطبيق؟
            </AppText>
          </View>
          <AppText variant="caption" style={{ marginTop: t.space[2], lineHeight: 20 }}>
            لأن ترقية الإدارة تُحفظ في كوكي موقَّع، والتطبيق ينادي الـAPI برمز Bearer بلا
            كوكيز. فإدخال الرمز هنا سينجح في الخادم ثم لا يغيّر صلاحيتك — وسنُعيدك إلى
            هذه الشاشة. نُفضّل أن نقول ذلك صراحةً على أن نعرض زرًّا لا يفعل شيئًا.
          </AppText>
        </View>
      </Card>

      <Card style={{ marginTop: t.space[3] }}>
        <View style={{ padding: t.space[4] }}>
          <View style={[styles.head, { gap: t.space[2] }]}>
            <ShieldCheck color={t.colors.success} size={16} strokeWidth={2.2} />
            <AppText variant="caption" weight="semibold" style={styles.flex}>
              دورك الحالي
            </AppText>
          </View>
          <AppText variant="caption" style={{ marginTop: t.space[2] }}>
            {capabilities.role === 'admin_pending'
              ? 'مدير — لم يتجاوز بوابة رمز الدخول'
              : capabilities.role}
          </AppText>
        </View>
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1, minWidth: 0 },
})
