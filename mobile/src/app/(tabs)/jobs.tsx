import { FlashList } from '@shopify/flash-list'
import {
  Briefcase,
  CarFront,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  Wallet,
} from 'lucide-react-native'
import { useCallback, useMemo } from 'react'
import { RefreshControl, StyleSheet, View } from 'react-native'

import { Card, Divider } from '@/components/ui/card'
import { Screen } from '@/components/ui/screen'
import { EmptyState, ErrorState, SkeletonList } from '@/components/ui/states'
import { AppText } from '@/components/ui/text'
import { useRole } from '@/lib/role'
import { useFieldWork } from '@/hooks/use-field-work'
import { fieldVehicleLabel, type FieldOrder } from '@/lib/field-types'
import { formatArabicDate, formatPrice } from '@/lib/status'
import { useTheme } from '@/theme'

/**
 * المهام — الشاشة الرئيسية للفاحص الميداني.
 *
 * ── لماذا هذه الشاشة موجودة ───────────────────────────────────────────────
 *
 * الفاحص كان يدخل التطبيق فيرى شاشة **العميل**: خريطة حجز، و«طلباتي»، ونداء
 * `GET /api/customer/requests` الذي يجيبه الخادم `401` لأن دوره ليس `customer`
 * ⇒ «تعذّر إكمال العملية» في كل تبويب. والدور ليس تخصيصًا بصريًّا: الفاحص لا
 * يحجز فحصًا، بل **يستلم** عملًا.
 *
 * ── ⚠️ الحرس قبل النداء لا بعده ───────────────────────────────────────────
 *
 * `useFieldWork(enabled)` تُستدعى بـ`capabilities.can.readFieldWork`، فلا
 * يقع النداء أصلًا لحساب لا يملكه. البديل — النداء ثم عرض الخطأ — يعيد
 * إنتاج العطب نفسه الذي أُصلح: خطأ حيث الصواب «هذه الشاشة ليست لك».
 *
 * ── ما لا تفعله هذه الشاشة بعد ────────────────────────────────────────────
 *
 * لا استلام ولا تحقّق ولا رفع صور. كل إجراء ميداني له مسار POST ببصمة سلسلة
 * وحدّ معدّل (`/api/inspector/field/*`)، وبناؤه في التطبيق عمل قائم بذاته —
 * وهذه الشاشة تعرض ما يجب أن يُستلَم، لا تُنفّذ الاستلام. الصدق في العرض
 * أفضل من زرّ لا يعمل.
 */

export default function JobsScreen() {
  const t = useTheme()
  const { capabilities } = useRole()
  const canRead = capabilities.can.readFieldWork

  const { data, loading, refreshing, error, retryable, refresh } = useFieldWork(canRead)

  const orders = useMemo(() => data?.orders ?? [], [data])

  const renderItem = useCallback(
    ({ item }: { item: FieldOrder }) => <OrderCard order={item} />,
    [],
  )

  // حرس الدور: شاشة صريحة لا خطأ شبكة.
  if (!canRead) {
    return (
      <Screen>
        <EmptyState
          icon={<ShieldAlert color={t.colors.textMuted} size={44} strokeWidth={1.5} />}
          title="هذه الشاشة للفاحص الميداني"
          body="حسابك مسجَّل بواجهة أخرى. إن كنت فاحصًا معتمدًا فاطلب تفعيل حسابك من الإدارة."
        />
      </Screen>
    )
  }

  if (loading) {
    return (
      <Screen padded={false} edges={{ top: true }}>
        <SkeletonList count={4} />
      </Screen>
    )
  }

  if (error && !data) {
    return (
      <Screen>
        <ErrorState message={error} onRetry={refresh} retryable={retryable} />
      </Screen>
    )
  }

  const inspector = data?.inspector
  const wallet = data?.wallet
  const analytics = data?.analytics

  return (
    <Screen padded={false} edges={{ top: true }}>
      <FlashList
        data={orders}
        keyExtractor={(item) => item.inspectionId}
        renderItem={renderItem}
        contentContainerStyle={[
          styles.list,
          { paddingHorizontal: t.space[4], paddingBottom: t.space[8] },
          orders.length === 0 ? styles.listEmpty : null,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={t.colors.accent}
            colors={[t.colors.accent]}
          />
        }
        ListHeaderComponent={
          <View style={{ paddingTop: t.space[4], paddingBottom: t.space[4] }}>
            <AppText variant="title" weight="heavy">
              {inspector?.name ? `مرحبًا، ${inspector.name}` : 'لوحة الميدان'}
            </AppText>
            <AppText variant="caption" style={{ marginTop: t.space[1] }}>
              {orders.length > 0
                ? `${orders.length} طلب متاح في ${inspector?.coverageLabel ?? 'مدن تغطيتك'}`
                : `لا طلبات متاحة الآن في ${inspector?.coverageLabel ?? 'مدن تغطيتك'}`}
            </AppText>

            {/* مالك في واجهة الفاحص: يُقال صراحةً، لأن كل إجراء يُنسَب إليه. */}
            {inspector?.isOwnerView ? (
              <Card style={{ marginTop: t.space[3], borderColor: t.colors.warning }}>
                <View style={[styles.notice, { padding: t.space[3] }]}>
                  <ShieldAlert color={t.colors.warning} size={16} strokeWidth={2.2} />
                  <AppText variant="caption" tone="warning" style={styles.noticeText}>
                    أنت في واجهة الفاحص بصلاحيات المالك — بلا تغطية مدن خاصة بك، فالقائمة تعرض
                    كل مدن المنطقة الشرقية.
                  </AppText>
                </View>
              </Card>
            ) : null}

            {/* صفّ المؤشّرات — من نفس اشتقاق الموقع (`buildFieldAnalytics`). */}
            <View style={[styles.kpis, { marginTop: t.space[4], gap: t.space[3] }]}>
              <Kpi
                icon={<CarFront color={t.colors.accent} size={15} strokeWidth={2.2} />}
                label="طلبات متاحة"
                value={String(orders.length)}
              />
              <Kpi
                icon={<CheckCircle2 color={t.colors.success} size={15} strokeWidth={2.2} />}
                label="فحوصات مكتملة"
                value={String(analytics?.completed ?? 0)}
              />
            </View>
            <View style={[styles.kpis, { marginTop: t.space[3], gap: t.space[3] }]}>
              <Kpi
                icon={<Wallet color={t.colors.accent} size={15} strokeWidth={2.2} />}
                label="صافي الرصيد"
                value={formatPrice(wallet?.netBalance ?? 0)}
              />
              <Kpi
                icon={<Briefcase color={t.colors.accent} size={15} strokeWidth={2.2} />}
                label="شارات مُحرَزة"
                value={String(data?.badges.length ?? 0)}
              />
            </View>

            <View style={[styles.sectionHead, { marginTop: t.space[6], marginBottom: t.space[3] }]}>
              <AppText variant="heading" weight="bold">
                طلبات قريبة منك
              </AppText>
              <AppText variant="caption">{orders.length} طلب</AppText>
            </View>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon={<MapPin color={t.colors.textMuted} size={44} strokeWidth={1.5} />}
            title="لا توجد طلبات متاحة"
            body="سيصلك تنبيه عند وصول طلب في مدن تغطيتك. اسحب للأسفل للتحديث."
          />
        }
      />
    </Screen>
  )
}

/** بطاقة طلب ميداني — السيارة والموقع والخدمات، بلا هوية العميل. */
function OrderCard({ order }: { order: FieldOrder }) {
  const t = useTheme()

  return (
    <Card style={{ marginBottom: t.space[3] }}>
      <View style={{ padding: t.space[4] }}>
        <View style={styles.cardHead}>
          <AppText variant="label" weight="bold" style={styles.flex} numberOfLines={1}>
            {fieldVehicleLabel(order.vehicle)}
          </AppText>
          <AppText variant="caption" tone="muted">
            {order.vehicle.year}
          </AppText>
        </View>

        <AppText variant="caption" style={{ marginTop: t.space[1] }}>
          {order.vehicle.color} · {order.vehicle.plateNumber}
        </AppText>

        <Divider inset={0} />

        <View style={[styles.metaRow, { paddingTop: t.space[3], gap: t.space[2] }]}>
          <MapPin color={t.colors.textMuted} size={14} strokeWidth={2} />
          <AppText variant="caption" style={styles.flex} numberOfLines={1}>
            {order.city}
            {order.district ? ` · ${order.district}` : ''}
          </AppText>
        </View>

        <View style={[styles.metaRow, { marginTop: t.space[2], gap: t.space[2] }]}>
          <Briefcase color={t.colors.textMuted} size={14} strokeWidth={2} />
          <AppText variant="caption" style={styles.flex} numberOfLines={1}>
            {formatArabicDate(order.scheduledAt)}
          </AppText>
        </View>

        {order.services.length > 0 ? (
          <View style={[styles.chips, { marginTop: t.space[3], gap: t.space[2] }]}>
            {order.services.slice(0, 4).map((service) => (
              <View
                key={service}
                style={[
                  styles.chip,
                  {
                    backgroundColor: t.colors.surfaceAlt,
                    borderColor: t.colors.borderLight,
                    borderRadius: t.radius.pill,
                  },
                ]}
              >
                <AppText variant="caption">{service}</AppText>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Card>
  )
}

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  const t = useTheme()
  return (
    <Card style={styles.flex}>
      <View style={{ padding: t.space[3] }}>
        <View style={[styles.metaRow, { gap: t.space[2] }]}>
          {icon}
          <AppText variant="caption" style={styles.flex} numberOfLines={1}>
            {label}
          </AppText>
        </View>
        <AppText variant="heading" weight="heavy" style={{ marginTop: t.space[2] }}>
          {value}
        </AppText>
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({
  list: { flexGrow: 1 },
  listEmpty: { justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  kpis: { flexDirection: 'row' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  noticeText: { flex: 1, minWidth: 0, lineHeight: 19 },
})
