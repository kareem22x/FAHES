/**
 * شريط «تحديث جاهز» — يجعل التحديث التلقائي مرئيًا.
 *
 * ── المشكلة التي يحلّها ─────────────────────────────────────────────────────
 *
 * `checkAutomatically: "ON_LOAD"` يُنزّل النسخة الجديدة ويُطبّقها في **الإقلاع
 * التالي**. والمستخدم الذي لا يُغلق التطبيق (يتركه في الخلفية أيامًا) يبقى على
 * نسخة قديمة بلا أن يعرف، فنصلح عطبًا لا يراه. الشريط يقول له: النسخة الجديدة
 * هنا، واضغط لتشغيلها الآن.
 *
 * ── لماذا لا نُعيد التشغيل تلقائيًّا ────────────────────────────────────────
 *
 * إعادة التشغيل في منتصف تعبئة نموذج فحص ميداني تُميت العمل. الاختيار للمستخدم،
 * والافتراضي هو الاستمرار.
 *
 * ⚠️ لا يُرسم في نسخة التطوير ولا على الويب: `checkForUpdate` تُرجع
 * `unavailable` هناك، والشريط يبقى `idle` فلا يحتلّ شيئًا.
 */

import { useCallback, useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Download, RotateCw, X } from 'lucide-react-native'

import { applyUpdate, checkForUpdate, updatesEnabled } from '@/lib/ota'
import { useTheme } from '@/theme'

import { AppText } from './text'

type Phase = 'idle' | 'checking' | 'downloading' | 'ready'

export function UpdateBanner() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const [phase, setPhase] = useState<Phase>('idle')
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (!updatesEnabled()) return

    let cancelled = false
    // تأخير متعمّد: الفحص عند أول إطار ينافس الخطوط و`/api/me` على الشبكة،
    // وتأخير ثانيتين لا يُلاحظه أحد ويُبقي الإقلاع سريعًا.
    const timer = setTimeout(async () => {
      if (cancelled) return
      setPhase('checking')
      const result = await checkForUpdate()
      if (cancelled) return
      setPhase(result.status === 'ready' ? 'ready' : 'idle')
    }, 2000)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])

  const reload = useCallback(() => {
    setPhase('downloading')
    void applyUpdate()
  }, [])

  if (phase !== 'ready' || dismissed) return null

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.wrap,
        {
          top: insets.top + 8,
          backgroundColor: t.colors.surface,
          borderColor: t.colors.border,
          borderRadius: t.radius.lg,
        },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: t.colors.surfaceAlt }]}>
        <Download size={16} color={t.colors.accent} />
      </View>

      <View style={styles.copy}>
        <AppText variant="caption" weight="semibold">
          تحديث جاهز
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          النسخة الجديدة نُزّلت — أعد التشغيل لتطبيقها
        </AppText>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="إعادة التشغيل الآن لتطبيق التحديث"
        onPress={reload}
        style={({ pressed }) => [
          styles.action,
          { backgroundColor: t.colors.accent, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <RotateCw size={14} color={t.colors.onAccent} />
        <AppText variant="caption" weight="semibold" tone="onAccent">
          الآن
        </AppText>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="تأجيل التحديث"
        onPress={() => setDismissed(true)}
        hitSlop={8}
        style={styles.close}
      >
        <X size={16} color={t.colors.textMuted} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    shadowColor: '#0a1f44',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  icon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 1 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    minHeight: 36,
    borderRadius: 10,
  },
  close: { padding: 4 },
})
