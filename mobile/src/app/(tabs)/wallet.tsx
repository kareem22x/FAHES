import { AlertCircle, CheckCircle2, Wallet } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { Button } from '@/components/ui/button'
import { Card, Divider } from '@/components/ui/card'
import { Price } from '@/components/ui/riyal'
import { Screen } from '@/components/ui/screen'
import { EmptyState, ErrorState, SkeletonList } from '@/components/ui/states'
import { AppText } from '@/components/ui/text'
import { useFieldWork } from '@/hooks/use-field-work'
import { ApiError, apiPost } from '@/lib/api'
import { useApiToken } from '@/lib/auth'
import type { WalletEntry, WalletEntryStatus } from '@/lib/field-types'
import { useRole } from '@/lib/role'
import { formatArabicDate, formatPrice } from '@/lib/status'
import { useTheme } from '@/theme'

/**
 * المحفظة — مستحقات الفاحص.
 *
 * ── ⚠️ المبلغ يُعاد اشتقاقه في الخادم ──────────────────────────────────────
 *
 * هذا المسار يرسل `availableBalance` كما عرضه الخادم، والخادم **لا يثق به**:
 * `POST /api/inspector/field/payout` يعيد حساب الرصيد من الفحوصات المكتملة
 * ويرفض أي مبلغ يتجاوزه. فمحفظة تُصدّق ما يقوله العميل محفظة تدفع ما يقوله
 * العميل. إرسال الرقم هنا للإشارة إلى **أي** رصيد يُطلب صرفه، لا لإثبات قيمته.
 *
 * ── لماذا الزرّ معطَّل بدل أن يُخفي ────────────────────────────────────────
 *
 * رصيد صفر يعني «لا شيء لصرفه» لا «الميزة معطَّلة». إخفاء الزرّ يوهم الفاحص
 * بأن الميزة غير موجودة، وتعطيله مع سبب ظاهر يعلّمه القاعدة: تحوّل بعد اكتمال
 * فحص. والقاعدة نفسها مفروضة في الخادم (`amount <= 0` ⇒ 400).
 */

const STATUS_LABEL: Record<WalletEntryStatus, string> = {
  pending: 'قيد المراجعة',
  available: 'متاح',
  requested: 'طُلب صرفه',
  paid: 'مُحوَّل',
}

export default function WalletScreen() {
  const t = useTheme()
  const { capabilities } = useRole()
  const getToken = useApiToken()

  const canRead = capabilities.can.readFieldWork
  // `refreshing` غير مطلوب هنا: الشاشة `Screen scroll` بلا `RefreshControl`،
  // والتحديث يجري بعد طلب التحويل وعبر زرّ إعادة المحاولة عند الخطأ.
  const { data, loading, error, retryable, refresh } = useFieldWork(canRead)

  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const requestPayout = async () => {
    if (busy) return
    setBusy(true)
    setNotice(null)
    try {
      const token = await getToken()
      if (!token) {
        setNotice({ tone: 'error', text: 'انتهت الجلسة. سجّل الدخول من جديد.' })
        return
      }
      await apiPost('/api/inspector/field/payout', token, {
        amount: data?.wallet.availableBalance ?? 0,
      })
      setNotice({ tone: 'success', text: 'أُرسل طلب التحويل. ستُعالجه الإدارة.' })
      await refresh()
    } catch (caught) {
      // رسالة الخادم جاهزة بالعربية ومُسبَّبة (`reason`)، فلا نُعيد صياغتها.
      setNotice({
        tone: 'error',
        text: caught instanceof ApiError ? caught.message : 'تعذّر إرسال طلب التحويل. أعد المحاولة.',
      })
    } finally {
      setBusy(false)
    }
  }

  if (!canRead) {
    return (
      <Screen>
        <EmptyState
          icon={<Wallet color={t.colors.textMuted} size={44} strokeWidth={1.5} />}
          title="المحفظة للفاحص الميداني"
          body="المستحقات تخصّ الفاحصين المعتمدين بعد إتمام فحوصات ميدانية."
        />
      </Screen>
    )
  }

  if (loading) {
    return (
      <Screen padded={false} edges={{ top: true }}>
        <SkeletonList count={3} />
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

  const wallet = data?.wallet
  const entries = wallet?.entries ?? []
  const available = wallet?.availableBalance ?? 0

  return (
    <Screen scroll>
      <View style={{ paddingTop: t.space[6] }}>
        <AppText variant="title" weight="heavy">
          المحفظة
        </AppText>
        <AppText variant="caption" style={{ marginTop: t.space[1] }}>
          مستحقات الفحوصات المكتملة
        </AppText>
      </View>

      {/* الرصيد الصافي — البطاقة البطلة في الشاشة. */}
      <Card accent style={{ marginTop: t.space[5] }}>
        <View style={{ padding: t.space[5] }}>
          <AppText variant="caption">صافي الرصيد</AppText>
          {/*
            الرمز يُرسم متجهًا (`<Price>`) لا نصًّا: «ر.س» في بطاقة البطل تبدو
            كاختصار إداري، والرمز الرسمي هو ما يطلب دليل البنك المركزي اعتماده
            في التطبيقات والمتاجر.
          */}
          <Price amount={wallet?.netBalance ?? 0} size={30} weight="heavy" style={{ marginTop: t.space[1] }} />
          {/*
            ⚠️ `Price` مكوّن عرضي (View) لا يُوضع داخل `<AppText>` — React
            Native لا يسمح بـView داخل Text. فالسطر صفٌّ مستقلّ: المبلغ ثم
            التسمية، وترتيبهما يعكسه اتجاه العربية تلقائيًّا.
          */}
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: t.space[2] }}>
            <Price amount={wallet?.availableBalance ?? 0} size={12} weight="medium" tone="muted" />
            <AppText variant="caption">متاح للتحويل</AppText>
          </View>
        </View>
      </Card>

      <View style={[styles.grid, { marginTop: t.space[3], gap: t.space[3] }]}>
        <Tile label="قيد المراجعة" value={formatPrice(wallet?.pendingBalance ?? 0)} />
        <Tile label="طُلب صرفه" value={formatPrice(wallet?.requestedBalance ?? 0)} />
      </View>
      <View style={[styles.grid, { marginTop: t.space[3], gap: t.space[3] }]}>
        <Tile label="الإجمالي التراكمي" value={formatPrice(wallet?.lifetimeTotal ?? 0)} />
        <Tile label="فحوصات موثّقة" value={String(data?.analytics.verifiedInspections ?? 0)} />
      </View>

      {notice ? (
        <View
          style={[
            styles.notice,
            {
              marginTop: t.space[4],
              gap: t.space[2],
              borderColor: notice.tone === 'success' ? t.colors.success : t.colors.error,
              borderRadius: t.radius.md,
              padding: t.space[3],
            },
          ]}
        >
          {notice.tone === 'success' ? (
            <CheckCircle2 color={t.colors.success} size={16} strokeWidth={2.2} />
          ) : (
            <AlertCircle color={t.colors.error} size={16} strokeWidth={2.2} />
          )}
          <AppText
            variant="caption"
            tone={notice.tone === 'success' ? 'success' : 'error'}
            style={styles.flex}
          >
            {notice.text}
          </AppText>
        </View>
      ) : null}

      <View style={{ marginTop: t.space[4] }}>
        <Button
          label={available > 0 ? `اطلب تحويل ${formatPrice(available)}` : 'لا رصيد متاح للتحويل'}
          onPress={requestPayout}
          disabled={available <= 0}
          loading={busy}
          icon={<Wallet color={available > 0 ? t.colors.onAccent : t.colors.textMuted} size={16} strokeWidth={2.2} />}
        />
        {wallet?.lastPayoutRequestAt ? (
          <AppText variant="caption" align="center" style={{ marginTop: t.space[2] }}>
            آخر طلب تحويل: {formatArabicDate(wallet.lastPayoutRequestAt)}
          </AppText>
        ) : null}
      </View>

      <View style={{ marginTop: t.space[6] }}>
        <AppText variant="heading" weight="bold" style={{ marginBottom: t.space[3] }}>
          سجل المستحقات
        </AppText>

        {entries.length === 0 ? (
          <Card>
            <View style={{ padding: t.space[4] }}>
              <AppText variant="body" tone="muted" align="center">
                لا توجد مستحقات بعد. تظهر هنا بعد اعتماد أول فحص مكتمل.
              </AppText>
            </View>
          </Card>
        ) : (
          <Card>
            <View style={{ padding: t.space[4] }}>
              {entries.map((entry, index) => (
                <View key={entry.id}>
                  {index > 0 ? <Divider inset={0} /> : null}
                  <EntryRow entry={entry} />
                </View>
              ))}
            </View>
          </Card>
        )}
      </View>
    </Screen>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  const t = useTheme()
  return (
    <Card style={styles.flex}>
      <View style={{ padding: t.space[3] }}>
        <AppText variant="caption" numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="label" weight="bold" style={{ marginTop: t.space[1] }} numberOfLines={1}>
          {value}
        </AppText>
      </View>
    </Card>
  )
}

function EntryRow({ entry }: { entry: WalletEntry }) {
  const t = useTheme()
  return (
    <View style={[styles.entry, { paddingVertical: t.space[3], gap: t.space[3] }]}>
      <View style={styles.flex}>
        <AppText variant="label" weight="semibold" numberOfLines={1}>
          {entry.vehicleLabel}
        </AppText>
        <AppText variant="caption" style={{ marginTop: 2 }}>
          {STATUS_LABEL[entry.status] ?? entry.status} · {formatArabicDate(entry.completedAt)}
        </AppText>
      </View>
      <AppText variant="label" weight="bold">
        {formatPrice(entry.amount)}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  grid: { flexDirection: 'row' },
  entry: { flexDirection: 'row', alignItems: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
})
