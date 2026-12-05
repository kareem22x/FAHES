/**
 * شاشة الدخول — بالبريد الإلكتروني **حصرًا**.
 *
 * 🔴 هذا ليس اختيارًا تصميميًّا بل قيدٌ مقيس: عامل الدخول الأول الوحيد
 * المفعّل في حساب المنصة هو `email_code` (مقيس من `GET /v1/environment`:
 * البريد ⇒ `["email_code"]`، الجوال وكلمة المرور ⇒ `[]`). أي واجهة تبدأ
 * بجوال أو كلمة مرور **لا يمكن أن تنجح** — لن يصل رمز ولا كلمة تُفحص.
 *
 * خطوتان لا أكثر: البريد ثم الرمز. لا «نسيت كلمة المرور» (لا كلمة أصلًا)
 * ولا دخول بجوال (العامل غير مفعّل).
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSignIn } from '@clerk/clerk-expo'
import { useRouter, type Href } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useSession } from '@/lib/auth'
import { arabicClerkError } from '@/lib/clerk-errors'
import { useRole } from '@/lib/role'
import { useTheme } from '@/theme'

export default function SignInScreen() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { isLoaded, signIn, setActive } = useSignIn()
  const { isSignedIn } = useSession()
  const { capabilities, loading: roleLoading } = useRole()

  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [stage, setStage] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  /**
   * `emailAddressId` من `supportedFirstFactors` — يُحفظ ليُعاد استعماله في
   * إعادة إرسال الرمز بلا إعادة الخطوة الأولى كاملة.
   */
  const [emailAddressId, setEmailAddressId] = useState<string | null>(null)
  /** ثانية متبقّية قبل السماح بإعادة الإرسال (٣٠ ثانية). */
  const [resendIn, setResendIn] = useState(0)
  /**
   * تحقّقنا من الرمز وننتظر تثبيت الجلسة.
   *
   * `setActive` قد تنجح ويبقى `isSignedIn` `false` إطاراتٍ (أو لا يصير
   * صحيحًا أبدًا). بلا هذه الحالة كانت الشاشة تُظهر النموذج نفسه فيبدو
   * الأمر «لم يحدث شيء»، وكان المستخدم يعيد الضغط فيُستهلك الرمز بلا فائدة.
   */
  const [awaitingSession, setAwaitingSession] = useState(false)

  /**
   * ── 🩸 الهبوط بحسب الدور، لا إلى `/(tabs)` دائمًا ─────────────────────────
   *
   * كان `router.replace('/(tabs)')` مباشرةً بعد `setActive`. و`/(tabs)` تعني
   * **التبويب الأول في الشريط**، وهو يختلف بحسب الدور: خريطة الحجز لعميل،
   * والمهام لفاحص، والإدارة لمدير. فالتحويل الثابت كان يُنزل الفاحص على تبويب
   * ليس له ثم يتبدّل الشريط تحته — وميضٌ يُقرأ كعطب.
   *
   * والانتظار هنا شرط لا تحسين: الدور يأتي من `GET /api/me`، وهو نداء شبكة.
   * التحويل قبل وصوله يعني الهبوط على البديل (`حسابي`) ثم القفز منه.
   */
  useEffect(() => {
    if (!isSignedIn) return
    if (roleLoading) return
    router.replace(capabilities.home as Href)
  }, [isSignedIn, roleLoading, capabilities.home, router])

  /**
   * عدّاد إعادة الإرسال.
   *
   * `setInterval` لا `setTimeout` متكرّر: الرقم يجب أن يظهر متناقصًا، وإلا
   * بدا الزرّ معطّلًا بلا سبب. والتنظيف في الإرجاع يمنع تسريب مؤقّت عند
   * مغادرة الشاشة بعد نجاح الدخول.
   */
  useEffect(() => {
    if (resendIn <= 0) return
    const timer = setInterval(() => {
      setResendIn((value) => (value <= 1 ? 0 : value - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [resendIn])

  /**
   * ── 🩸 مهلة تثبيت الجلسة ──────────────────────────────────────────────────
   *
   * بعد `setActive` ننتظر `isSignedIn`. ولو لم تصل، البقاء على الدوّار إلى
   * الأبد هو أسوأ نتيجة ممكنة: المستخدم لا يعرف أيدخل أم لا. بعد ١٢ ثانية
   * نُعلن الفشل **بصراحة** ونعيد النموذج مع سبب، فيستطيع المحاولة ثانيةً بدل
   * أن يحدّق في شاشة ساكنة.
   */
  useEffect(() => {
    if (!awaitingSession || isSignedIn) return
    const timer = setTimeout(() => {
      setAwaitingSession(false)
      setFailure('تم التحقق من الرمز، لكن تعذّر تثبيت الجلسة على هذا الجهاز. اضغط «تأكيد الدخول» مرة أخرى.')
    }, 12_000)
    return () => clearTimeout(timer)
  }, [awaitingSession, isSignedIn])

  const emailValid = useMemo(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), [email])
  const codeValid = code.trim().length >= 6

  const submitEmail = useCallback(async () => {
    if (!isLoaded || busy || !emailValid) return
    setBusy(true)
    setFailure(null)
    try {
      const attempt = await signIn.create({ identifier: email.trim() })
      // ⚠️ `supportedFirstFactors` قد تكون `null` (حساب بلا عوامل مُهيّأة).
      const firstFactor = attempt.supportedFirstFactors?.find((f) => f.strategy === 'email_code')
      if (!firstFactor || !('emailAddressId' in firstFactor)) {
        // لا ينبغي أن يحدث (العامل مفعّل) — لكن رسالة صريحة خير من تجميد.
        setFailure('رمز البريد غير متاح لهذا الحساب — تواصل مع الدعم')
        return
      }
      await signIn.prepareFirstFactor({
        strategy: 'email_code',
        emailAddressId: firstFactor.emailAddressId,
      })
      setEmailAddressId(firstFactor.emailAddressId)
      setStage('code')
      setResendIn(30)
    } catch (err) {
      setFailure(arabicClerkError(err, 'تعذّر إرسال الرمز — تحقّق من البريد وأعد المحاولة'))
    } finally {
      setBusy(false)
    }
  }, [isLoaded, busy, email, emailValid, signIn])

  /** إعادة إرسال الرمز بلا المرور بالخطوة الأولى. */
  const resendCode = useCallback(async () => {
    if (!isLoaded || busy || !emailAddressId || resendIn > 0) return
    setBusy(true)
    setFailure(null)
    try {
      await signIn.prepareFirstFactor({ strategy: 'email_code', emailAddressId })
      setCode('')
      setResendIn(30)
    } catch (err) {
      setFailure(arabicClerkError(err, 'تعذّر إعادة إرسال الرمز — أعد المحاولة'))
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

      if (result.status !== 'complete') {
        // `needs_first_factor` = الرمز لم يُقبل. و`needs_second_factor` تعني
        // أن الحساب يطلب عاملًا ثانيًا لم تُهيَّأه هذه الشاشة — نقولها صراحةً
      // بدل «لم يكتمل التحقق» التي لا تفيد.
        setFailure(
          result.status === 'needs_second_factor'
            ? 'حسابك يطلب خطوة تحقّق ثانية غير مدعومة في التطبيق — أكمل الدخول من الموقع.'
            : 'لم يكتمل التحقق — تأكد من الرمز وأعد المحاولة',
        )
        return
      }

      /**
       * 🩸 `createdSessionId` قد تكون `null` رغم `status: 'complete'`.
       *
       * و`setActive({ session: null })` **لا تفعل شيئًا ولا ترمي** — فيبدو
       * الأمر «ضغطت ولم يدخل». لذلك نفحصها قبل النداء ونقولها بصراحة.
       */
      if (!result.createdSessionId) {
        setFailure('تم قبول الرمز لكن لم تُنشأ جلسة. أعد المحاولة، وإن تكرّر فادخل من الموقع.')
        return
      }

      setAwaitingSession(true)
      await setActive({ session: result.createdSessionId })
      // لا تحويل هنا: تأثير أعلاه ينتظر قرار الدور ثم يهبط على واجهته.
    } catch (err) {
      setAwaitingSession(false)
      setFailure(arabicClerkError(err, 'الرمز غير صحيح — أعد المحاولة'))
    } finally {
      setBusy(false)
    }
  }, [isLoaded, busy, code, codeValid, signIn, setActive])

  const canSubmit = stage === 'email' ? emailValid : codeValid

  /**
   * ── 🩸 لحظة ما بين `setActive` ووصول الدور ────────────────────────────────
   *
   * بعد قبول الرمز تصير `isSignedIn` صحيحة، ويبدأ نداء `/api/me`. وكانت
   * الشاشة تبقى كما هي: نفس النموذج، نفس الزرّ، لا دوّار ولا انتقال — فيقرأ
   * المستخدم ذلك «لم يحدث شيء» ويعيد الضغط. والدور لا يُشتقّ من الرمز (انظر
   * `lib/role.tsx`)، فالانتظار حقيقي لا مصطنع: نُظهره بدل أن نُخفيه.
   *
   * والشرط `isSignedIn` وحدها لا `&& roleLoading`: بعد وصول الدور يبقى أمامنا
   * إطار واحد قبل `router.replace` في ظهور نموذج الدخول من جديد — وميضٌ يُقرأ
   * كعطب. هذه الشاشة **على وشك المغادرة** بمجرّد صحة الجلسة.
   */
  if (isSignedIn || awaitingSession) {
    return (
      <View style={[styles.flex, styles.opening, { backgroundColor: t.colors.background }]}>
        <ActivityIndicator color={t.colors.primary} />
        <Text style={[styles.openingText, { color: t.colors.textMuted, fontFamily: t.font.medium }]}>
          {isSignedIn ? 'جارٍ فتح حسابك…' : 'جارٍ تثبيت الجلسة…'}
        </Text>
      </View>
    )
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + t.space[10] }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.brand, { color: t.colors.primary, fontFamily: t.font.heavy }]}>فاحص</Text>
        <Text style={[styles.tagline, { color: t.colors.textMuted, fontFamily: t.font.medium }]}>
          فحص سيارتك أينما كانت — بمعايير موحّدة وتقرير مصوّر.
        </Text>

        <View style={[styles.card, { backgroundColor: t.colors.surface, borderColor: t.colors.border }]}>
          <Text style={[styles.cardTitle, { color: t.colors.text, fontFamily: t.font.bold }]}>
            {stage === 'email' ? 'تسجيل الدخول' : 'رمز التحقق'}
          </Text>
          <Text style={[styles.cardHint, { color: t.colors.textMuted, fontFamily: t.font.regular }]}>
            {stage === 'email'
              ? 'أدخل بريدك الإلكتروني وسنرسل لك رمزًا من ستة أرقام.'
              : `أرسلنا رمزًا إلى ${email.trim()} — أدخله لإكمال الدخول.`}
          </Text>

          {stage === 'email' ? (
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={t.colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              style={[
                styles.input,
                {
                  color: t.colors.text,
                  borderColor: t.colors.border,
                  backgroundColor: t.colors.background,
                  fontFamily: t.font.medium,
                },
              ]}
              editable={!busy}
            />
          ) : (
            <TextInput
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 8))}
              placeholder="000000"
              placeholderTextColor={t.colors.textMuted}
              keyboardType="number-pad"
              maxLength={8}
              style={[
                styles.input,
                styles.codeInput,
                {
                  color: t.colors.text,
                  borderColor: t.colors.border,
                  backgroundColor: t.colors.background,
                  fontFamily: t.font.bold,
                },
              ]}
              editable={!busy}
              autoFocus
            />
          )}

          {failure ? (
            <Text style={[styles.failure, { color: t.colors.error, fontFamily: t.font.medium }]}>
              {failure}
            </Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={stage === 'email' ? 'إرسال رمز التحقق' : 'تأكيد الدخول'}
            accessibilityState={{ disabled: !canSubmit || busy || !isLoaded, busy }}
            onPress={stage === 'email' ? submitEmail : submitCode}
            disabled={!canSubmit || busy || !isLoaded}
            style={({ pressed }) => [
              styles.cta,
              {
                backgroundColor: canSubmit && !busy ? t.colors.primary : t.colors.skeleton,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            {busy ? (
              <ActivityIndicator color={t.colors.onAccent} />
            ) : (
              <Text
                style={[
                  styles.ctaText,
                  { color: canSubmit ? t.colors.onAccent : t.colors.textMuted, fontFamily: t.font.bold },
                ]}
              >
                {stage === 'email' ? 'إرسال الرمز' : 'تأكيد الدخول'}
              </Text>
            )}
          </Pressable>

          {stage === 'code' ? (
            <View style={styles.codeActions}>
              {/*
                إعادة الإرسال بند ضروري لا زخرفة: رمز Clerk ينتهي، وشبكة
                الجوال تُبطئ وصول البريد. وبلا هذا البند يكون الحلّ الوحيد
                «تغيير البريد» ثم إعادته — وهو مسار أطول لنفس الفعل.
              */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={resendIn > 0 ? `إعادة الإرسال بعد ${resendIn} ثانية` : 'إعادة إرسال الرمز'}
                accessibilityState={{ disabled: resendIn > 0 || busy }}
                onPress={resendCode}
                disabled={resendIn > 0 || busy}
                style={styles.backLink}
              >
                <Text
                  style={[
                    styles.backText,
                    {
                      color: resendIn > 0 || busy ? t.colors.textMuted : t.colors.primary,
                      fontFamily: t.font.medium,
                    },
                  ]}
                >
                  {resendIn > 0 ? `إعادة الإرسال بعد ${resendIn} ثانية` : 'لم يصلك الرمز؟ أعد الإرسال'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="تغيير البريد الإلكتروني"
                onPress={() => {
                  setStage('email')
                  setCode('')
                  setFailure(null)
                  setResendIn(0)
                }}
                disabled={busy}
                style={styles.backLink}
              >
                <Text style={[styles.backText, { color: t.colors.textMuted, fontFamily: t.font.medium }]}>
                  تغيير البريد الإلكتروني
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        <View
          style={[
            styles.roles,
            { borderColor: t.colors.borderLight, borderRadius: t.radius.lg, marginTop: 20, padding: 14 },
          ]}
        >
          <Text style={[styles.rolesTitle, { color: t.colors.text, fontFamily: t.font.bold }]}>
            جديد على فاحص؟
          </Text>
          <Text style={[styles.rolesBody, { color: t.colors.textMuted, fontFamily: t.font.regular }]}>
            أنشئ حسابًا واختر نوعه: <Text style={{ fontFamily: t.font.semibold }}>عميل</Text> يحجز
            ويفحص، أو <Text style={{ fontFamily: t.font.semibold }}>فاحص</Text> يقدّم استمارة الانضمام
            ويستلم مهام الميدان بعد الاعتماد.
          </Text>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="إنشاء حساب جديد"
            onPress={() => router.push('/register')}
            style={styles.registerLink}
          >
            <Text style={[styles.registerText, { color: t.colors.accent, fontFamily: t.font.bold }]}>
              إنشاء حساب جديد
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.footnote, { color: t.colors.textMuted, fontFamily: t.font.regular }]}>
          الدخول بالبريد حصرًا — رقم الجوال يُوثَّق بعد الدخول من الحساب.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  opening: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  openingText: { fontSize: 14.5 },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 40,
    backgroundColor: '#f5f8fd',
  },
  brand: { fontSize: 40, textAlign: 'center', marginTop: 24 },
  tagline: { fontSize: 14.5, lineHeight: 22, textAlign: 'center', marginTop: 8, marginBottom: 28 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    // الظل على الويب غير مدعوم من StyleSheet — يبقى للمنصات الأصلية.
    shadowColor: '#0a1f44',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardTitle: { fontSize: 22 },
  cardHint: { fontSize: 13.5, lineHeight: 21, marginTop: 6, marginBottom: 20 },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15.5,
    minHeight: 48,
    // البريد والرمز لاتينيان دائمًا: نثبّت اتجاه الكتابة يسارًا ونصّ المحتوى
    // إلى جهة البداية، فلا ينقلبهما اتجاه الواجهة العربي (RTL).
    // ⚠️ لا خاصية `dir` على `TextInput` في React Native — تُمرَّر في الويب
    // فقط، و`tsc` يرفضها. البديل الأصلي: `writingDirection` في الـstyle.
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  codeInput: { textAlign: 'center', fontSize: 22, letterSpacing: 8 },
  failure: { fontSize: 13, lineHeight: 20, marginTop: 12 },
  cta: {
    borderRadius: 14,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  ctaText: { fontSize: 15.5 },
  backLink: { alignItems: 'center', marginTop: 16, minHeight: 44, justifyContent: 'center' },
  backText: { fontSize: 13.5 },
  codeActions: { gap: 2 },
  roles: { borderWidth: 1 },
  rolesTitle: { fontSize: 13.5 },
  rolesBody: { fontSize: 12.5, lineHeight: 21, marginTop: 6 },
  registerLink: { minHeight: 44, justifyContent: 'center', marginTop: 4 },
  registerText: { fontSize: 14 },
  footnote: { fontSize: 12.5, lineHeight: 20, textAlign: 'center', marginTop: 24 },
})
