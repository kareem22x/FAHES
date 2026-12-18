/**
 * إنشاء حساب — الخطوة الأولى في التطبيق.
 *
 * ── لماذا الدور أولًا ───────────────────────────────────────────────────────
 *
 * سؤال واحد في البداية يوفّر شاشة كاملة لاحقًا: العميل ينتهي عند الرمز ويدخل
 * مباشرةً إلى حجزه، والفاحص يُقاد إلى استمارة الانضمام. وسؤال «من أنت؟» بعد
 * إنشاء الحساب يعني أن من اختار الفحص يرى استمارة لا تخصّه، أو أن الفاحص لا
 * يجد طريقه إليها أبدًا.
 *
 * ⚠️ الاختيار هنا **نيّة لا صلاحية**: يُحفظ في `public_metadata` ليقرأه
 * التطبيق، أما الدور الحقيقي فيحدّده الخادم من `user_profiles`. من يختار
 * «فاحص» لا يصبح فاحصًا — يصبح **متقدّمًا**، ولا يرى مهام الميدان حتى تُعتمد
 * استمارته.
 *
 * ── 🩸 لماذا لا نستخدم `signUp` من Clerk ───────────────────────────────────
 *
 * مثيل Clerk هنا يفرض **كلمة مرور** عند التسجيل، ومعه حماية روبوتات (CAPTCHA)
 * لا يوجد لها مقابل أصلي في React Native. قياس مباشر على `GET /v1/environment`:
 * `password.required: true` و`sign_up.captcha_enabled: true`. فأي `signUp.create()`
 * من الجهاز يفشل بـ`captcha_missing_token` — على كل جوال، لا أحيانًا.
 *
 * الحل: الخادم ينشئ المستخدم بـ`skip_password_requirement`، ثم يُسجَّل الدخول
 * بالبريد والرمز كما في الشاشة الأخرى. ولا جلسة تُمنح قبل إدخال الرمز ⇒ لا
 * يملك أحد حسابًا ببريد غيره.
 */

import { Mail, ShieldCheck, User, Wrench } from 'lucide-react-native'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native'
import { useSignIn } from '@clerk/clerk-expo'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/field'
import { AppText } from '@/components/ui/text'
import { apiPost, ApiError } from '@/lib/api'
import { useSession } from '@/lib/auth'
import { arabicClerkError } from '@/lib/clerk-errors'
import { useTheme } from '@/theme'

type SignupRole = 'customer' | 'inspector'
type Stage = 'role' | 'email' | 'code'

const ROLE_CARDS: {
  role: SignupRole
  title: string
  body: string
  icon: typeof User
}[] = [
  {
    role: 'customer',
    title: 'أبحث عن فحص سيارة',
    body: 'احجز موعدًا، يصل الفاحص إلى موقعك، وتستلم تقريرًا مصوّرًا.',
    icon: User,
  },
  {
    role: 'inspector',
    title: 'أعمل فاحصًا ميدانيًا',
    body: 'استلم مهام الفحص القريبة منك، وارفع تقاريرك، وتابع محفظتك.',
    icon: Wrench,
  },
]

export default function RegisterScreen() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { isLoaded, signIn, setActive } = useSignIn()
  const { isSignedIn } = useSession()

  const [stage, setStage] = useState<Stage>('role')
  const [role, setRole] = useState<SignupRole | null>(null)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [emailAddressId, setEmailAddressId] = useState<string | null>(null)
  const [resendIn, setResendIn] = useState(0)
  const [awaitingSession, setAwaitingSession] = useState(false)

  /** حساب مسجَّل يفتح شاشة التسجيل ⇒ لا معنى لها. يُعاد إلى مكانه. */
  useEffect(() => {
    if (isSignedIn) router.replace('/(tabs)')
  }, [isSignedIn, router])

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = setInterval(() => setResendIn((value) => (value <= 1 ? 0 : value - 1)), 1000)
    return () => clearInterval(timer)
  }, [resendIn])

  /**
   * مهلة تثبيت الجلسة — نفس منطق شاشة الدخول.
   *
   * بعد `setActive` قد لا تصل `isSignedIn`. البقاء على دوّار إلى الأبد أسوأ
   * نتيجة؛ نقولها بعد ١٢ ثانية ونعيد النموذج.
   */
  useEffect(() => {
    if (!awaitingSession || isSignedIn) return
    const timer = setTimeout(() => {
      setAwaitingSession(false)
      setFailure('أُنشئ الحساب، لكن تعذّر تثبيت الجلسة على هذا الجهاز. سجّل الدخول بالبريد نفسه.')
    }, 12_000)
    return () => clearTimeout(timer)
  }, [awaitingSession, isSignedIn])

  const emailValid = useMemo(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()), [email])
  const codeValid = code.trim().length >= 6

  /**
   * يبدأ الدخول بالبريد: ينشئ الحساب إن لم يكن موجودًا، ثم يطلب الرمز.
   *
   * الترتيب مقصود — الإنشاء **قبل** `signIn.create`. العكس يعني استقبال
   * `form_identifier_not_found` ثم محاولة ثانية، فيرى المستخدم وميض خطأ قبل
   * أن ينجح.
   */
  const submitEmail = useCallback(async () => {
    if (!isLoaded || busy || !emailValid || !role) return
    setBusy(true)
    setFailure(null)

    try {
      const registered = await apiPost<{ ok: boolean; created: boolean }>('/api/auth/register', null, {
        email: email.trim().toLowerCase(),
        role,
      })

      if (!registered.ok) {
        setFailure('تعذّر تجهيز الحساب — أعد المحاولة.')
        return
      }

      const attempt = await signIn.create({ identifier: email.trim().toLowerCase() })
      const firstFactor = attempt.supportedFirstFactors?.find((f) => f.strategy === 'email_code')

      if (!firstFactor || !('emailAddressId' in firstFactor)) {
        setFailure('رمز البريد غير متاح لهذا الحساب — تواصل مع الدعم.')
        return
      }

      await signIn.prepareFirstFactor({
        strategy: 'email_code',
        emailAddressId: firstFactor.emailAddressId,
      })

      setEmailAddressId(firstFactor.emailAddressId)
      setStage('code')
      setResendIn(30)
    } catch (error) {
      if (error instanceof ApiError) {
        // رسالة الخادم تأتي جاهزة بالعربية — لا يُعاد صياغتها.
        setFailure(error.message)
      } else {
        setFailure(arabicClerkError(error, 'تعذّر إرسال الرمز — تحقّق من البريد وأعد المحاولة'))
      }
    } finally {
      setBusy(false)
    }
  }, [isLoaded, busy, emailValid, role, email, signIn])

  const resendCode = useCallback(async () => {
    if (!isLoaded || busy || !emailAddressId || resendIn > 0) return
    setBusy(true)
    setFailure(null)
    try {
      await signIn.prepareFirstFactor({ strategy: 'email_code', emailAddressId })
      setCode('')
      setResendIn(30)
    } catch (error) {
      setFailure(arabicClerkError(error, 'تعذّر إعادة إرسال الرمز — أعد المحاولة'))
    } finally {
      setBusy(false)
    }
  }, [isLoaded, busy, emailAddressId, resendIn, signIn])

  const submitCode = useCallback(async () => {
    if (!isLoaded || busy || !codeValid) return
    setBusy(true)
    setFailure(null)

    try {
      const result = await signIn.attemptFirstFactor({ strategy: 'email_code', code: code.trim() })

      if (result.status !== 'complete' || !result.createdSessionId) {
        setFailure(
          result.status === 'needs_second_factor'
            ? 'حسابك يطلب خطوة تحقّق ثانية غير مدعومة في التطبيق — أكمل من الموقع.'
            : 'لم يكتمل التحقق — تأكد من الرمز وأعد المحاولة.',
        )
        return
      }

      setAwaitingSession(true)
      await setActive({ session: result.createdSessionId })

      /**
       * الهبوط بحسب النيّة المعلنة:
       *   * الفاحص ⇒ استمارة الانضمام مباشرةً. إسقاطه على واجهة العميل يعني
       *     أن يبحث عن «كيف أصبح فاحصًا» بنفسه، وهو ما لن يفعله.
       *   * العميل ⇒ تبويباته، وهي تُقرأ من `/api/me` داخل `(tabs)/_layout`.
       */
      router.replace(role === 'inspector' ? '/apply-inspector' : '/(tabs)')
    } catch (error) {
      setAwaitingSession(false)
      setFailure(arabicClerkError(error, 'الرمز غير صحيح — أعد المحاولة'))
    } finally {
      setBusy(false)
    }
  }, [isLoaded, busy, code, codeValid, signIn, setActive, router, role])

  if (isSignedIn || awaitingSession) {
    return (
      <View style={[styles.flex, styles.opening, { backgroundColor: t.colors.background }]}>
        <ActivityIndicator color={t.colors.accent} />
        <AppText variant="caption" tone="muted">
          {isSignedIn ? 'جارٍ فتح حسابك…' : 'جارٍ تثبيت الجلسة…'}
        </AppText>
      </View>
    )
  }

  const canSubmit = stage === 'email' ? emailValid && !!role : codeValid

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 20 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="رجوع"
          onPress={() => (stage === 'role' ? router.replace('/sign-in') : setStage('role'))}
          style={styles.back}
        >
          <AppText variant="caption" tone="muted">
            {stage === 'role' ? 'لديك حساب؟ سجّل الدخول' : 'رجوع'}
          </AppText>
        </Pressable>

        <AppText variant="title" weight="heavy" style={styles.title}>
          {stage === 'role' ? 'أنشئ حسابك' : stage === 'email' ? 'بريدك الإلكتروني' : 'رمز التحقق'}
        </AppText>
        <AppText variant="body" tone="muted" style={styles.subtitle}>
          {stage === 'role'
            ? 'اختر نوع الحساب — سيُفتح التطبيق على الواجهة المناسبة لك.'
            : stage === 'email'
              ? 'سنرسل رمزًا من ستة أرقام إلى هذا البريد للتأكد أنه لك.'
              : `أرسلنا الرمز إلى ${email.trim()}`}
        </AppText>

        {stage === 'role' ? (
          <View style={styles.roles}>
            {ROLE_CARDS.map((card) => {
              const selected = role === card.role
              const Icon = card.icon
              return (
                <Pressable
                  key={card.role}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  aria-checked={selected}
                  accessibilityLabel={card.title}
                  onPress={() => {
                    setRole(card.role)
                    setFailure(null)
                  }}
                  style={({ pressed }) => [
                    styles.roleCard,
                    {
                      backgroundColor: t.colors.surface,
                      borderColor: selected ? t.colors.accent : t.colors.border,
                      borderWidth: selected ? 2 : 1,
                      opacity: pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.roleIcon,
                      { backgroundColor: selected ? t.colors.accent : t.colors.surfaceAlt },
                    ]}
                  >
                    <Icon size={20} color={selected ? t.colors.onAccent : t.colors.textMuted} />
                  </View>
                  <View style={styles.roleCopy}>
                    <AppText variant="body" weight="bold">
                      {card.title}
                    </AppText>
                    <AppText variant="caption" tone="muted" style={styles.roleBody}>
                      {card.body}
                    </AppText>
                  </View>
                  {selected ? <ShieldCheck size={18} color={t.colors.accent} /> : null}
                </Pressable>
              )
            })}
          </View>
        ) : null}

        {stage === 'email' ? (
          <TextField
            label="البريد الإلكتروني"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            icon={Mail}
            ltr
            editable={!busy}
          />
        ) : null}

        {stage === 'code' ? (
          <TextField
            label="الرمز"
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 8))}
            placeholder="000000"
            keyboardType="number-pad"
            maxLength={8}
            variant="code"
            editable={!busy}
            autoFocus
          />
        ) : null}

        {failure ? (
          <AppText variant="caption" tone="error" style={styles.failure}>
            {failure}
          </AppText>
        ) : null}

        {stage === 'role' ? (
          <Button
            label="متابعة"
            size="lg"
            disabled={!role}
            onPress={() => {
              setFailure(null)
              setStage('email')
            }}
            style={styles.cta}
          />
        ) : (
          <Button
            label={stage === 'email' ? 'إرسال الرمز' : 'تأكيد وإنشاء الحساب'}
            size="lg"
            loading={busy}
            disabled={!canSubmit}
            onPress={stage === 'email' ? submitEmail : submitCode}
            style={styles.cta}
          />
        )}

        {stage === 'code' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={resendIn > 0 ? `إعادة الإرسال بعد ${resendIn} ثانية` : 'إعادة إرسال الرمز'}
            onPress={resendCode}
            disabled={resendIn > 0 || busy}
            style={styles.resend}
          >
            <AppText variant="caption" tone={resendIn > 0 ? 'muted' : 'accent'}>
              {resendIn > 0 ? `إعادة الإرسال بعد ${resendIn} ثانية` : 'لم يصلك الرمز؟ أعد الإرسال'}
            </AppText>
          </Pressable>
        ) : null}

        <AppText variant="caption" tone="muted" style={styles.footnote}>
          الدخول بالبريد حصرًا. بالضغط على «متابعة» أنت توافق على شروط الاستخدام وسياسة الخصوصية.
        </AppText>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  opening: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  container: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 40 },
  back: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  title: { marginTop: 8 },
  subtitle: { marginTop: 6, marginBottom: 22, lineHeight: 22 },
  roles: { gap: 12 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 18,
  },
  roleIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  roleCopy: { flex: 1, gap: 3 },
  roleBody: { lineHeight: 19 },
  failure: { marginTop: 12, lineHeight: 20 },
  cta: { marginTop: 20 },
  resend: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 8 },
  footnote: { textAlign: 'center', lineHeight: 20, marginTop: 24 },
})
