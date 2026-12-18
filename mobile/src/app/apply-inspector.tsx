/**
 * استمارة الانضمام كفاحص — من التطبيق، بلا موقع.
 *
 * ── لماذا خطوتان لا نموذج واحد ────────────────────────────────────────────
 *
 * ثلاثة عشر حقلًا في شاشة واحدة على جوال تعني تمريرًا طويلًا بلا نهاية مرئية،
 * ومستخدمًا يملأ نصفها ثم يتركها. التقسيم يطابق ما يفحصه الخادم فعلًا
 * (`identityStepError` ثم `coverageStepError`)، فكل زرّ «التالي» يفحص **نفس**
 * ما سيفحصه الخادم — لا نسخة ثانية من القواعد.
 *
 * ── 🩸 الجوال قبل الاستمارة ────────────────────────────────────────────────
 *
 * `/api/inspectors/apply` يرفض بلا `session.phone`: الاستمارة تُراجَع بالاتصال
 * بالمتقدّم. لذلك يُحفظ الرقم أولًا عبر `/api/account/phone`، ثم تُرسل
 * الاستمارة. لو أُرسلت أولًا لرأى المستخدم «أضف رقم جوال موثّق» بعد أن أكمل
 * كل الحقول — وهو أسوأ توقيت ممكن للرسالة.
 *
 * ── ما لا يفعله هذا الشاشة ────────────────────────────────────────────────
 *
 * لا تمنح دورًا. تُرسل طلبًا حالته `pending`، ولا يظهر تبويب المهام إلا بعد
 * اعتماد الإدارة. الشاشة تقول ذلك صراحةً بدل أن تترك المتقدّم ينتظر شاشةً
 * لن تأتي.
 */

import { Check, ChevronLeft } from 'lucide-react-native'
import { useCallback, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { Redirect, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/field'
import { AppText } from '@/components/ui/text'
import { apiPost, ApiError } from '@/lib/api'
import { useApiToken, useSession } from '@/lib/auth'
import {
  EMPTY_DRAFT,
  INSPECTOR_AVAILABILITIES,
  INSPECTOR_SPECIALTIES,
  SUPPORTED_CITIES,
  coverageStepError,
  identityStepError,
  toggleIn,
  type ApplicationDraft,
} from '@/lib/inspector-application'
import { useRole } from '@/lib/role'
import { sessionGate } from '@/lib/session-gate'
import { useTheme } from '@/theme'

export default function ApplyInspectorScreen() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { isLoaded, isSignedIn } = useSession()
  const getToken = useApiToken()
  const { me, loading: roleLoading, refresh } = useRole()

  const gate = sessionGate(isLoaded, isSignedIn)

  const [step, setStep] = useState<0 | 1>(0)
  const [draft, setDraft] = useState<ApplicationDraft>(EMPTY_DRAFT)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  /**
   * جوال الحساب يُملأ تلقائيًّا — لا نطلب من المستخدم كتابة ما نعرفه.
   *
   * ⚠️ اشتقاق في الرسم لا `useEffect` + `setState`. الأول يعطي القيمة نفسها
   * بلا إعادة رسم إضافية ولا يمسح ما كتبه المستخدم إن وصل `me` متأخرًا؛
   * والثاني كان يكتب الحالة داخل تأثير، وهو ما يرفضه `react-hooks` بحقّ
   * (سلسلة إعادات رسم عند كل تحديث لـ`/api/me`).
   */
  const phone = draft.phone || me?.phone || ''
  const effective = useMemo<ApplicationDraft>(() => ({ ...draft, phone }), [draft, phone])

  /**
   * كتابة حقل واحد.
   *
   * دالة عادية لا `useCallback` عامّة: النوع العام (`K extends keyof Draft`)
   * لا يُعبَّر عنه في `useCallback` بلا تحويل، والاستمارة تُعاد رسمها عند كل
   * ضغطة مفتاح أصلًا — فالتغليف لا يوفّر شيئًا هنا.
   */
  function set<K extends keyof ApplicationDraft>(key: K, value: ApplicationDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
    setFailure(null)
  }

  const submit = useCallback(async () => {
    if (busy) return
    const stepError = step === 0 ? identityStepError(effective) : coverageStepError(effective)
    if (stepError) {
      setFailure(stepError)
      return
    }

    setBusy(true)
    setFailure(null)

    try {
      const token = await getToken()
      if (!token) {
        setFailure('انتهت الجلسة. سجّل الدخول من جديد.')
        return
      }

      // الرقم أولًا: بدونه يردّ الخادم 400 على الاستمارة كلها.
      await apiPost('/api/account/phone', token, { phone: phone.replace(/\s|-/g, '') })
      await apiPost('/api/inspectors/apply', token, {
        ...effective,
        age: Number(draft.age),
        experienceYears: Number(draft.experienceYears),
      })
      setDone(true)
      await refresh()
    } catch (error) {
      setFailure(
        error instanceof ApiError ? error.message : 'تعذّر إرسال الطلب — تحقّق من الشبكة وأعد المحاولة.',
      )
    } finally {
      setBusy(false)
    }
  }, [busy, step, effective, phone, draft.age, draft.experienceYears, getToken, refresh])

  if (gate === 'loading' || roleLoading) {
    return (
      <View style={[styles.flex, styles.center, { backgroundColor: t.colors.background }]}>
        <ActivityIndicator color={t.colors.accent} />
      </View>
    )
  }
  if (gate === 'signed-out') return <Redirect href="/sign-in" />

  const status = me?.inspectorStatus ?? 'none'

  // ── حالات ما بعد الإرسال ────────────────────────────────────────────────
  if (status === 'approved') {
    return (
      <StatusScreen
        title="أنت فاحص معتمد"
        body="حسابك معتمد. افتح واجهة الفاحص لمتابعة المهام ومحفظتك."
        actionLabel="فتح واجهة الفاحص"
        onAction={() => router.replace('/(tabs)/jobs')}
      />
    )
  }

  if (status === 'pending' || done) {
    return (
      <StatusScreen
        title="طلبك قيد المراجعة"
        body="وصل طلبك إلى فريق الاعتماد. سنراجع بياناتك ونفعّل واجهة الفاحص بعد الموافقة، وستصلك رسالة على التنبيهات."
        actionLabel="العودة إلى التطبيق"
        onAction={() => router.replace('/(tabs)')}
      />
    )
  }

  if (status === 'suspended') {
    return (
      <StatusScreen
        title="الحساب موقوف"
        body="لا يمكن تقديم طلب جديد الآن. تواصل مع الدعم لمراجعة حالة حسابك."
        actionLabel="العودة إلى التطبيق"
        onAction={() => router.replace('/(tabs)')}
      />
    )
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 12 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="رجوع"
          onPress={() => (step === 0 ? router.replace('/(tabs)') : setStep(0))}
          style={styles.back}
        >
          <ChevronLeft size={16} color={t.colors.textMuted} />
          <AppText variant="caption" tone="muted">
            {step === 0 ? 'إلغاء' : 'الخطوة السابقة'}
          </AppText>
        </Pressable>

        <AppText variant="title" weight="heavy" style={styles.title}>
          {step === 0 ? 'بياناتك وخبرتك' : 'نطاق عملك'}
        </AppText>
        <AppText variant="body" tone="muted" style={styles.subtitle}>
          {step === 0
            ? 'الخطوة ١ من ٢ — تُراجَع للتحقّق من هويتك وخبرتك.'
            : 'الخطوة ٢ من ٢ — المدن التي تعمل فيها ونوع تفرّغك.'}
        </AppText>

        <View style={[styles.progress, { backgroundColor: t.colors.skeleton }]}>
          <View
            style={[
              styles.progressFill,
              { width: step === 0 ? '50%' : '100%', backgroundColor: t.colors.accent },
            ]}
          />
        </View>

        {step === 0 ? (
          <View style={styles.form}>
            <TextField
              label="الاسم الثلاثي"
              value={draft.fullName}
              onChangeText={(value) => set('fullName', value)}
              placeholder="محمد عبدالله القحطاني"
              autoComplete="name"
              textContentType="name"
              editable={!busy}
            />
            <TextField
              label="رقم الهوية / الإقامة"
              value={draft.nationalId}
              onChangeText={(value) => set('nationalId', value.replace(/\D/g, '').slice(0, 10))}
              placeholder="1XXXXXXXXX"
              keyboardType="number-pad"
              maxLength={10}
              ltr
              hint="١٠ أرقام تبدأ بـ ١ (سعودي) أو ٢ (مقيم)."
              editable={!busy}
            />
            <TextField
              label="رقم الجوال"
              value={phone}
              onChangeText={(value) => set('phone', value.replace(/[^\d]/g, '').slice(0, 10))}
              placeholder="05XXXXXXXX"
              keyboardType="phone-pad"
              maxLength={10}
              ltr
              editable={!busy}
            />
            <TextField
              label="العمر"
              value={draft.age}
              onChangeText={(value) => set('age', value.replace(/\D/g, '').slice(0, 2))}
              placeholder="28"
              keyboardType="number-pad"
              maxLength={2}
              ltr
              editable={!busy}
            />
            <TextField
              label="سنوات الخبرة"
              value={draft.experienceYears}
              onChangeText={(value) => set('experienceYears', value.replace(/\D/g, '').slice(0, 2))}
              placeholder="5"
              keyboardType="number-pad"
              maxLength={2}
              ltr
              editable={!busy}
            />
            <TextField
              label="وصف الخبرة"
              value={draft.experienceDetails}
              onChangeText={(value) => set('experienceDetails', value)}
              placeholder="ورشة ميكانيكا، فحص دوري، تشخيص أعطال كهربائية…"
              multiline
              numberOfLines={4}
              editable={!busy}
            />
            <Choice
              label="هل لديك شهادات فنية؟"
              options={[
                { value: 'yes', label: 'نعم' },
                { value: 'no', label: 'لا' },
              ]}
              value={draft.hasCertificates === null ? null : draft.hasCertificates ? 'yes' : 'no'}
              onChange={(value) => set('hasCertificates', value === 'yes')}
            />
            {draft.hasCertificates ? (
              <TextField
                label="أسماء الشهادات"
                value={draft.qualification}
                onChangeText={(value) => set('qualification', value)}
                placeholder="شهادة فني سيارات — المؤسسة العامة للتدريب التقني"
                editable={!busy}
              />
            ) : null}
          </View>
        ) : (
          <View style={styles.form}>
            <Chips
              label="مدن العمل"
              hint="اختر مدينة واحدة على الأقل."
              options={[...SUPPORTED_CITIES]}
              selected={draft.cities}
              onToggle={(value) => set('cities', toggleIn(draft.cities, value))}
            />
            <Chips
              label="مجالات الخبرة"
              options={[...INSPECTOR_SPECIALTIES]}
              selected={draft.specialties}
              onToggle={(value) => set('specialties', toggleIn(draft.specialties, value))}
            />
            <Choice
              label="نوع التفرّغ"
              options={INSPECTOR_AVAILABILITIES.map((value) => ({ value, label: value }))}
              value={draft.availability || null}
              onChange={(value) => set('availability', value)}
            />
            <Choice
              label="هل معدات الفحص متوفرة لديك؟"
              options={[
                { value: 'yes', label: 'نعم' },
                { value: 'no', label: 'لا' },
              ]}
              value={draft.hasEquipment === null ? null : draft.hasEquipment ? 'yes' : 'no'}
              onChange={(value) => set('hasEquipment', value === 'yes')}
            />
            <TextField
              label="ملاحظات (اختياري)"
              value={draft.notes}
              onChangeText={(value) => set('notes', value)}
              placeholder="أي معلومة تساعدنا في مراجعة طلبك"
              multiline
              numberOfLines={3}
              editable={!busy}
            />
          </View>
        )}

        {failure ? (
          <AppText variant="caption" tone="error" style={styles.failure}>
            {failure}
          </AppText>
        ) : null}

        {step === 0 ? (
          <Button
            label="التالي"
            size="lg"
            style={styles.cta}
            onPress={() => {
              const error = identityStepError(draft)
              if (error) {
                setFailure(error)
                return
              }
              setFailure(null)
              setStep(1)
            }}
          />
        ) : (
          <Button
            label="إرسال طلب الانضمام"
            size="lg"
            loading={busy}
            style={styles.cta}
            onPress={submit}
          />
        )}

        <AppText variant="caption" tone="muted" style={styles.footnote}>
          يُراجع فريق الاعتماد طلبك بعد الإرسال. لا تُفتح واجهة الفاحص قبل الموافقة.
        </AppText>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

/* ── مكوّنات محليّة صغيرة ───────────────────────────────────────────────── */

function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: string; label: string }[]
  value: string | null
  onChange: (value: string) => void
}) {
  const t = useTheme()
  return (
    <View style={styles.choiceWrap}>
      <AppText variant="caption" weight="semibold">
        {label}
      </AppText>
      <View style={styles.choiceRow}>
        {options.map((option) => {
          const active = value === option.value
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              aria-checked={active}
              onPress={() => onChange(option.value)}
              style={[
                styles.choice,
                {
                  backgroundColor: active ? t.colors.accent : t.colors.surface,
                  borderColor: active ? t.colors.accent : t.colors.border,
                },
              ]}
            >
              <AppText variant="caption" tone={active ? 'onAccent' : 'default'} weight={active ? 'semibold' : 'regular'}>
                {option.label}
              </AppText>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

function Chips({
  label,
  hint,
  options,
  selected,
  onToggle,
}: {
  label: string
  hint?: string
  options: string[]
  selected: string[]
  onToggle: (value: string) => void
}) {
  const t = useTheme()
  return (
    <View style={styles.choiceWrap}>
      <AppText variant="caption" weight="semibold">
        {label}
      </AppText>
      {hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
      <View style={styles.chips}>
        {options.map((option) => {
          const active = selected.includes(option)
          return (
            <Pressable
              key={option}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              aria-checked={active}
              onPress={() => onToggle(option)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? t.colors.accent : t.colors.surface,
                  borderColor: active ? t.colors.accent : t.colors.border,
                },
              ]}
            >
              {active ? <Check size={13} color={t.colors.onAccent} /> : null}
              <AppText variant="caption" tone={active ? 'onAccent' : 'default'} weight={active ? 'semibold' : 'regular'}>
                {option}
              </AppText>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

function StatusScreen({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string
  body: string
  actionLabel: string
  onAction: () => void
}) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      style={[
        styles.flex,
        styles.center,
        { backgroundColor: t.colors.background, paddingTop: insets.top, paddingHorizontal: 24 },
      ]}
    >
      <View style={[styles.badge, { backgroundColor: t.colors.surfaceAlt }]}>
        <Check size={26} color={t.colors.accent} />
      </View>
      <AppText variant="title" weight="heavy" style={styles.statusTitle}>
        {title}
      </AppText>
      <AppText variant="body" tone="muted" style={styles.statusBody}>
        {body}
      </AppText>
      <Button label={actionLabel} size="lg" onPress={onAction} style={styles.cta} />
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  container: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 40 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, alignSelf: 'flex-start' },
  title: { marginTop: 4 },
  subtitle: { marginTop: 6, marginBottom: 14, lineHeight: 22 },
  progress: { height: 4, borderRadius: 2, overflow: 'hidden', marginBottom: 20 },
  progressFill: { height: 4, borderRadius: 2 },
  form: { gap: 16 },
  choiceWrap: { gap: 8 },
  choiceRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  choice: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  failure: { marginTop: 14, lineHeight: 20 },
  cta: { marginTop: 20 },
  footnote: { textAlign: 'center', lineHeight: 20, marginTop: 20 },
  badge: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  statusTitle: { marginTop: 18, textAlign: 'center' },
  statusBody: { marginTop: 8, textAlign: 'center', lineHeight: 22 },
})
