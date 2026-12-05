import Constants from 'expo-constants'
import { AlertTriangle, BadgeCheck, LogOut, Phone, ShieldCheck, User } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'

import { Card, Divider } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Screen } from '@/components/ui/screen'
import { AppText } from '@/components/ui/text'
import { SurfacePicker } from '@/components/role/surface-picker'
import { useSession } from '@/lib/auth'
import { ROLE_LABEL, SURFACE_LABEL } from '@/lib/capabilities'
import { runningUpdateId } from '@/lib/ota'
import { useRole } from '@/lib/role'
import { isRTLEffective } from '@/lib/rtl'
import { useTheme } from '@/theme'

/**
 * حسابي.
 *
 * ── لماذا لا تعديل للبيانات هنا ───────────────────────────────────────────
 *
 * رقم الجوال هو **هوية الحساب** في هذا المنتج، وتغييره يمرّ عبر بوابة تحقّق
 * على الويب (`/verify-phone` ثم `/api/account/phone`). إضافة نموذج ثانٍ في
 * التطبيق تعني مسارين لتغيير الهوية — وهو آخر ما يجوز أن يتباعد بين واجهتين.
 * فالتطبيق يعرض ويُخرج، والويب يعدّل.
 */

export default function AccountScreen() {
  const t = useTheme()
  const router = useRouter()
  const { displayName, phone, userId, signOut } = useSession()
  const { me, capabilities, degraded, error: roleError, refresh } = useRole()
  const [busy, setBusy] = useState(false)

  const version = Constants.expoConfig?.version ?? '1.0.0'
  const inspectorStatus = me?.inspectorStatus ?? 'none'
  /** معرّف حزمة التحديث العاملة — `null` في نسخة التطوير أو قبل أول تحديث. */
  const updateId = runningUpdateId()

  const handleSignOut = async () => {
    setBusy(true)
    try {
      await signOut()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen scroll>
      <View style={{ paddingTop: t.space[6] }}>
        <AppText variant="title" weight="heavy">
          حسابي
        </AppText>
      </View>

      {/*
        ⚠️ تنبيه صريح عند فشل تحديد الدور. بلا هذا السطر يرى المستخدم تبويبين
        فقط ولا يعرف لماذا — وهو أسوأ من رسالة: الجهل يُقرأ كعطب في التطبيق.
      */}
      {degraded ? (
        <Card style={{ marginTop: t.space[4], borderColor: t.colors.warning }}>
          <View style={{ padding: t.space[4] }}>
            <View style={[styles.row, { gap: 8 }]}>
              <AlertTriangle color={t.colors.warning} size={16} strokeWidth={2.2} />
              <AppText variant="caption" weight="semibold" tone="warning" style={styles.grow}>
                لم نتمكّن من تحديد صلاحيات حسابك
              </AppText>
            </View>
            <AppText variant="caption" style={{ marginTop: t.space[2], lineHeight: 19 }}>
              {roleError ?? 'تعذّر الوصول إلى الخادم.'} تُعرض الميزات المشتركة فقط (التنبيهات
              وحسابي) حتى ينجح الاتصال.
            </AppText>
            <View style={{ marginTop: t.space[3] }}>
              <Button label="أعد المحاولة" variant="secondary" size="sm" onPress={() => void refresh()} />
            </View>
          </View>
        </Card>
      ) : null}

      {/*
        ── خانة اختيار الدور ────────────────────────────────────────────────
        تظهر للمالك وحده (من يملك أكثر من واجهة)، وتُعاد `null` لغيره — فلا
        بطاقة فارغة. وموقعها فوق بطاقة البيانات لأنها **إجراء** والبيانات
        مرجع؛ ومن يفتح «حسابي» لتبديل الواجهة يجده قبل أن يمرّ على سطور لا
        يفعلها.
      */}
      <SurfacePicker style={{ marginTop: t.space[5] }} />

      <Card style={{ marginTop: t.space[5] }}>
        <View style={{ padding: t.space[4] }}>
          <Row icon={<User color={t.colors.textMuted} size={16} strokeWidth={2} />} label="الاسم">
            {displayName ?? '—'}
          </Row>
          <Divider inset={0} />
          {/* الدور والواجهة من الخادم — أول ما يفسّر اختلاف التبويبات. */}
          <Row icon={<BadgeCheck color={t.colors.textMuted} size={16} strokeWidth={2} />} label="الدور">
            {ROLE_LABEL[me?.role ?? capabilities.role]}
          </Row>
          {/*
            صفّ «الواجهة» يُعرض فقط حين لا خانة اختيار: لو ظهر الاثنان لقالت
            الشاشة الشيء نفسه مرّتين، وأحدهما (الصفّ) لا يفعل شيئًا — فيُلمس
            بلا أثر.
          */}
          {capabilities.surfaces.length <= 1 ? (
            <>
              <Divider inset={0} />
              <Row
                icon={<ShieldCheck color={t.colors.textMuted} size={16} strokeWidth={2} />}
                label="الواجهة"
              >
                {SURFACE_LABEL[capabilities.surface]}
              </Row>
            </>
          ) : null}
          <Divider inset={0} />
          <Row icon={<Phone color={t.colors.textMuted} size={16} strokeWidth={2} />} label="رقم الجوال">
            {phone ?? '—'}
          </Row>
          {userId ? (
            <>
              <Divider inset={0} />
              <Row
                icon={<ShieldCheck color={t.colors.textMuted} size={16} strokeWidth={2} />}
                label="معرّف الحساب"
                ltr
              >
                {userId}
              </Row>
            </>
          ) : null}
        </View>
      </Card>

      {/*
        ── الانضمام كفاحص ──────────────────────────────────────────────────
        يظهر للعميل وحده: من هو فاحص أصلًا لا يحتاج دعوة، والمالك يدير الاعتماد
        من لوحة الإدارة. والحالة `pending` تُعرض كخبر لا كزرّ — الضغط على
        «قدّم» ثانيةً يردّ 409 من الخادم، والزرّ الذي يفشل دائمًا أسوأ من غيابه.
      */}
      {inspectorStatus === 'none' || inspectorStatus === 'rejected' ? (
        <Card style={{ marginTop: t.space[5] }}>
          <View style={{ padding: t.space[4], gap: t.space[2] }}>
            <AppText variant="label" weight="bold">
              هل تعمل في فحص السيارات؟
            </AppText>
            <AppText variant="caption" style={{ lineHeight: 20 }}>
              قدّم طلب انضمام كفاحص ميداني. تُراجع الاستمارة، وبعد الاعتماد تُفتح لك واجهة
              المهام والمحفظة.
            </AppText>
            {inspectorStatus === 'rejected' ? (
              <AppText variant="caption" tone="warning">
                طلبك السابق لم يُعتمد. يمكنك تعديل البيانات وإعادة التقديم.
              </AppText>
            ) : null}
            <Button
              label="تقديم طلب الانضمام"
              variant="secondary"
              size="sm"
              onPress={() => router.push('/apply-inspector')}
            />
          </View>
        </Card>
      ) : null}

      {inspectorStatus === 'pending' ? (
        <Card style={{ marginTop: t.space[5] }}>
          <View style={{ padding: t.space[4], gap: t.space[2] }}>
            <AppText variant="label" weight="bold">
              طلب الانضمام قيد المراجعة
            </AppText>
            <AppText variant="caption" style={{ lineHeight: 20 }}>
              وصل طلبك إلى فريق الاعتماد. ستُفتح واجهة الفاحص بعد الموافقة وتصلك رسالة في
              التنبيهات.
            </AppText>
          </View>
        </Card>
      ) : null}

      <View style={{ marginTop: t.space[6] }}>
        <Button
          label="تسجيل الخروج"
          onPress={handleSignOut}
          variant="secondary"
          loading={busy}
          icon={<LogOut color={t.colors.text} size={16} strokeWidth={2.2} />}
        />
      </View>

      <AppText variant="caption" align="center" style={{ marginTop: t.space[6] }}>
        فاحص · الإصدار {version}
        {/* معرّف التحديث يجعل «هل وصلتني النسخة الجديدة؟» سؤالًا له جواب. */}
        {updateId ? ` · تحديث ${updateId.slice(0, 8)}` : ''}
      </AppText>

      {/*
        تشخيص الاتجاه. `I18nManager.forceRTL` يُقرأ عند إقلاع التطبيق فقط، فأول
        تشغيل بعد تثبيته قد يظهر LTR حتى إعادة تحميل واحدة. عرض الحالة هنا
        يجعل ذلك مُشخَّصًا لا مُخمَّنًا — وهو سطر واحد يكفي.
      */}
      {!isRTLEffective() ? (
        <AppText variant="caption" align="center" tone="warning" style={{ marginTop: t.space[2] }}>
          الاتجاه العربي يحتاج إعادة تشغيل التطبيق مرّة واحدة ليُطبَّق.
        </AppText>
      ) : null}
    </Screen>
  )
}

function Row({
  icon,
  label,
  children,
  ltr = false,
}: {
  icon: React.ReactNode
  label: string
  children: string
  ltr?: boolean
}) {
  const t = useTheme()
  return (
    <View style={[styles.row, { paddingVertical: t.space[3] }]}>
      {icon}
      <AppText variant="caption" style={styles.label}>
        {label}
      </AppText>
      <AppText variant="label" weight="semibold" ltr={ltr} style={styles.value} numberOfLines={1}>
        {children}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  label: { width: 96 },
  value: { flex: 1, minWidth: 0, textAlign: 'left' },
})
