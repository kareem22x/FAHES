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
      setStage('code')
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'تعذّر إرسال الرمز — تحقّق من البريد وأعد المحاولة')
    } finally {
      setBusy(false)
    }
  }, [isLoaded, busy, email, emailValid, signIn])

  const submitCode = useCallback(async () => {
    if (!isLoaded || busy || !codeValid) return
    setBusy(true)
    setFailure(null)
    try {
      const result = await signIn.attemptFirstFactor({ strategy: 'email_code', code: code.trim() })
      if (result.status === 'complete') {
        await setActive({ session: result.createdSessionId })
        // لا تحويل هنا: تأثير أعلاه ينتظر قرار الدور ثم يهبط على واجهته.
      } else {
        setFailure('لم يكتمل التحقق — تأكد من الرمز وأعد المحاولة')
      }
    } catch (err) {
      setFailure(err instanceof Error ? err.message : 'الرمز غير صحيح — أعد المحاولة')
    } finally {
      setBusy(false)
    }
  }, [isLoaded, busy, code, codeValid, signIn, setActive])

  const canSubmit = stage === 'email' ? emailValid : codeValid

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

          {stage === 'code' && !busy ? (
            <Pressable onPress={() => { setStage('email'); setCode(''); setFailure(null) }} style={styles.backLink}>
              <Text style={[styles.backText, { color: t.colors.primary, fontFamily: t.font.medium }]}>
                تغيير البريد الإلكتروني
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            styles.roles,
            { borderColor: t.colors.borderLight, borderRadius: t.radius.lg, marginTop: 20, padding: 14 },
          ]}
        >
          <Text style={[styles.rolesTitle, { color: t.colors.text, fontFamily: t.font.bold }]}>
            دخول واحد — واجهتان
          </Text>
          <Text style={[styles.rolesBody, { color: t.colors.textMuted, fontFamily: t.font.regular }]}>
            بعد الدخول يتعرّف التطبيق على دور حسابك ويفتح واجهته:{' '}
            <Text style={{ fontFamily: t.font.semibold }}>العميل</Text> يرى الحجز وطلباته ودفعه،
            و<Text style={{ fontFamily: t.font.semibold }}>الفاحص المعتمد</Text> يرى مهام الميدان
            ومحفظته. لا تختار الدور بنفسك — الصلاحية تُقرأ من الخادم.
          </Text>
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
  roles: { borderWidth: 1 },
  rolesTitle: { fontSize: 13.5 },
  rolesBody: { fontSize: 12.5, lineHeight: 21, marginTop: 6 },
  footnote: { fontSize: 12.5, lineHeight: 20, textAlign: 'center', marginTop: 24 },
})
