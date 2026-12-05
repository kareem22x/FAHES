import { useUser } from '@clerk/clerk-expo'
import { Image } from 'expo-image'
import { usePathname, useRouter, type Href } from 'expo-router'
import { ChevronLeft, LogOut, type LucideIcon } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { GlassSurface } from '@/components/ui/glass'
import { AppText } from '@/components/ui/text'
import { haptic } from '@/lib/haptics'
import { useSession } from '@/lib/auth'
import { ROLE_LABEL, SURFACE_LABEL, iconFor, type AppSurface } from '@/lib/capabilities'
import { useRole } from '@/lib/role'
import { homeHrefFor } from '@/lib/surface-nav'
import { useTheme } from '@/theme'

import { useSideDrawer } from './side-drawer'

/**
 * محتوى القائمة الجانبية: البروفايل، ثم الوجهات، ثم تبديل الواجهة للمالك.
 *
 * ── `useUser` لا نسخة ثانية من البيانات ───────────────────────────────────
 *
 * الصورة والبريد يأتيان من **Clerk** مباشرةً (`useUser`)، وهو نفس مصدر
 * الهوية على الويب — فلا يوجد حقل «اسم» ثانٍ في قاعدة بياناتنا يمكن أن
 * يتباعد عن Clerk. و`useSession` تُستعمل للإخراج فقط.
 *
 * ── 🩸 الوجهات تأتي من الخادم لا من قائمة مكتوبة هنا ──────────────────────
 *
 * كانت القائمة ثابتة بأربعة بنود (الرئيسية · طلباتي · التنبيهات · الإعدادات)
 * تُعرض لكل حساب. وكان ذلك **عطبًا لا تبسيطًا**: الفاحص كان يرى «طلباتي»
 * فيفتحها فينادي `GET /api/customer/requests` الذي يرفضه `401` ⇒ «تعذّر إكمال
 * العملية». والقائمة تُوصّل إلى تبويبات `(tabs)/_layout` ترسمها من نفس
 * `capabilities` — فلو اختلفا لكان في التطبيق تنقّلان يتناقضان: قائمة تقود
 * إلى تبويب مُخفى. مصدر واحد الآن.
 *
 * ── تبديل الواجهة ─────────────────────────────────────────────────────────
 *
 * يظهر للمالك وحده، وهو النظير الوظيفي لكوكي `fahes_surface` على الويب:
 * الاختيار محليّ ويُرسَل `?surface=`، والخادم يُحقّقه بمسند الملكية الحيّة.
 */

type Destination = {
  label: string
  path: string
  href: Href
  icon: LucideIcon
}

/**
 * المسارات صريحة لا مُشتقّة بـ`` `/(tabs)/${segment}` ``.
 *
 * السبب `typedRoutes: true` في `app.json`: مسار مُشتقّ بـtemplate string يفقد
 * النوع الحرفي فيرفضه `tsc`. والبديل (تحويل نوع) يُخفي الخطأ الحقيقي — وهو
 * مسار لم يُنشأ بعد.
 */
const HREF_BY_SEGMENT: Record<string, Href> = {
  index: '/(tabs)',
  jobs: '/(tabs)/jobs',
  orders: '/(tabs)/orders',
  wallet: '/(tabs)/wallet',
  console: '/(tabs)/console',
  gate: '/(tabs)/gate',
  notifications: '/(tabs)/notifications',
  account: '/(tabs)/account',
}

/** ما يعيده `usePathname` — لا صيغة `href`. */
const PATH_BY_SEGMENT: Record<string, string> = {
  index: '/',
  jobs: '/jobs',
  orders: '/orders',
  wallet: '/wallet',
  console: '/console',
  gate: '/gate',
  notifications: '/notifications',
  account: '/account',
}

/** أول حرفين من الاسم — بديل الصورة حين لا صورة للحساب. */
function initialsOf(name: string | null | undefined): string {
  if (!name) return '؟'
  const parts = name.trim().split(/\s+/).slice(0, 2)
  return parts.map((part) => part.charAt(0)).join('') || '؟'
}

export function SideDrawerMenu() {
  const t = useTheme()
  const router = useRouter()
  const pathname = usePathname()
  const { close } = useSideDrawer()
  const { displayName, phone, signOut } = useSession()
  const { user } = useUser()
  const { me, capabilities, degraded, setSurface } = useRole()

  const [busy, setBusy] = useState(false)
  const [switching, setSwitching] = useState<AppSurface | null>(null)

  const email = user?.primaryEmailAddress?.emailAddress ?? null
  // ⚠️ الصورة تُشترط بوجود رابط فعلي: `source={{ uri: '' }}` ليس صورة ناقصة
  // بل طلب بلا عنوان — وفي الويب يجعل المتصفّح يعيد تحميل الصفحة كصورة.
  const imageUrl = user?.imageUrl?.trim() || null

  // الوجهات من الخادم. ما لا مسار له (معرّف شاشة جديد لم يُبنَ بعد) يُسقَط
  // بدل أن يُرسم زرًّا لا يقود إلى شيء.
  const destinations: Destination[] = capabilities.tabs
    .filter((tab) => HREF_BY_SEGMENT[tab.segment] !== undefined)
    .map((tab) => ({
      label: tab.title,
      path: PATH_BY_SEGMENT[tab.segment] ?? `/${tab.segment}`,
      href: HREF_BY_SEGMENT[tab.segment],
      icon: iconFor(tab.icon),
    }))

  const switchable = capabilities.surfaces.filter((surface) => surface !== 'pending')

  const go = (href: Href) => {
    haptic.select()
    // `navigate` لا `push`: الوجهات تبويبات قائمة، و`push` كان سيُكدّس
    // نسخة جديدة في كل فتحة فيمتلئ سجلّ الرجوع بنسخ الشاشة نفسها.
    router.navigate(href)
    close()
  }

  const handleSignOut = async () => {
    if (busy) return
    setBusy(true)
    try {
      close()
      await signOut()
    } finally {
      setBusy(false)
    }
  }

  const handleSwitch = async (surface: AppSurface) => {
    if (switching || surface === capabilities.surface) return
    haptic.select()
    setSwitching(surface)
    try {
      const next = await setSurface(surface)
      // الهبوط على واجهة الدور الجديد صراحةً. بلا هذا السطر يبقى المالك على
      // `account` (وهي مباحة في الواجهات الثلاث) فلا يتغيّر شيء أمامه إلا
      // الشريط — نفس العطب الذي تعالجه الخانة في «حسابي».
      if (next) router.navigate(homeHrefFor(next.capabilities.surface))
      close()
    } finally {
      setSwitching(null)
    }
  }

  return (
    <View style={styles.host}>
      {/* ── البروفايل ───────────────────────────────────────────────────── */}
      <View style={[styles.profile, { paddingBottom: t.space[5] }]}>
        {imageUrl ? (
          <Image
            source={imageUrl}
            style={[styles.avatar, { borderColor: t.colors.border }]}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={180}
          />
        ) : (
          <View style={[styles.avatar, { backgroundColor: t.colors.accent, borderColor: t.colors.border }]}>
            <AppText variant="heading" weight="heavy" tone="onAccent">
              {initialsOf(displayName)}
            </AppText>
          </View>
        )}

        <View style={styles.identity}>
          <AppText variant="label" weight="bold" numberOfLines={1}>
            {displayName ?? 'حسابي'}
          </AppText>
          <AppText variant="caption" tone="muted" numberOfLines={1} ltr={Boolean(email)}>
            {email ?? phone ?? '—'}
          </AppText>
        </View>
      </View>

      {/* ── الوجهات ─────────────────────────────────────────────────────── */}
      <View style={{ gap: t.space[1] }}>
        {destinations.map((destination) => {
          const active = pathname === destination.path
          const Icon = destination.icon

          return (
            <Pressable
              key={destination.path}
              accessibilityRole="button"
              accessibilityLabel={destination.label}
              accessibilityState={{ selected: active }}
              onPress={() => go(destination.href)}
              android_ripple={{ color: t.colors.borderLight }}
              style={({ pressed }) => [
                styles.item,
                {
                  borderRadius: t.radius.lg,
                  paddingVertical: t.space[3],
                  paddingHorizontal: t.space[4],
                  backgroundColor: active ? t.colors.accent : 'transparent',
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Icon
                size={20}
                strokeWidth={2.2}
                color={active ? t.colors.onAccent : t.colors.textMuted}
              />
              <AppText
                variant="label"
                weight={active ? 'bold' : 'semibold'}
                tone={active ? 'onAccent' : 'default'}
                style={styles.itemLabel}
              >
                {destination.label}
              </AppText>
              <ChevronLeft
                size={16}
                strokeWidth={2.2}
                color={active ? t.colors.onAccent : t.colors.textMuted}
              />
            </Pressable>
          )
        })}
      </View>

      <View style={styles.spacer} />

      {/* ── تبديل الواجهة — للمالك وحده ─────────────────────────────────── */}
      {switchable.length > 1 ? (
        <View style={{ marginBottom: t.space[3] }}>
          <AppText variant="caption" tone="muted" style={{ marginBottom: t.space[2] }}>
            الواجهة المعروضة
          </AppText>
          <View style={[styles.surfaces, { gap: t.space[2] }]}>
            {switchable.map((surface) => {
              const active = capabilities.surface === surface
              return (
                <Pressable
                  key={surface}
                  accessibilityRole="button"
                  accessibilityLabel={`التبديل إلى واجهة ${SURFACE_LABEL[surface]}`}
                  accessibilityState={{ selected: active }}
                  disabled={Boolean(switching)}
                  onPress={() => handleSwitch(surface)}
                  android_ripple={{ color: t.colors.borderLight }}
                  style={({ pressed }) => [
                    styles.surfaceChip,
                    {
                      borderRadius: t.radius.pill,
                      borderColor: active ? t.colors.accent : t.colors.border,
                      backgroundColor: active ? t.colors.accent : 'transparent',
                      opacity: pressed ? 0.85 : switching ? 0.5 : 1,
                    },
                  ]}
                >
                  <AppText
                    variant="caption"
                    weight={active ? 'bold' : 'semibold'}
                    tone={active ? 'onAccent' : 'default'}
                  >
                    {SURFACE_LABEL[surface]}
                  </AppText>
                </Pressable>
              )
            })}
          </View>
        </View>
      ) : null}

      {/* ── الإخراج ─────────────────────────────────────────────────────── */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="تسجيل الخروج"
        disabled={busy}
        onPress={handleSignOut}
        android_ripple={{ color: t.colors.borderLight }}
        style={({ pressed }) => [
          styles.item,
          {
            borderRadius: t.radius.lg,
            paddingVertical: t.space[3],
            paddingHorizontal: t.space[4],
            opacity: busy ? 0.5 : pressed ? 0.85 : 1,
          },
        ]}
      >
        <LogOut size={20} strokeWidth={2.2} color={t.colors.error} />
        <AppText variant="label" weight="semibold" tone="error" style={styles.itemLabel}>
          تسجيل الخروج
        </AppText>
      </Pressable>

      <View style={[styles.footer, { paddingTop: t.space[4] }]}>
        <GlassSurface radius={t.radius.pill} intensity={20} style={styles.badge}>
          {/*
            ⚠️ لا نعرض دورًا لم نقرأه بعد.
            
            كان السطر `ROLE_LABEL[me?.role ?? capabilities.role]` — وعند غياب
            `me` يسقط إلى البديل الذي دوره `'customer'`، فيقول **«عميل · عميل»**
            لحساب لم نقرأ دوره أصلًا. وهذا أسوأ من الفراغ: المستخدم يقرأ دورًا
            كاذبًا بثقة. الصواب: حالة صريحة حتى يصل القرار.
          */}
          {me ? (
            <AppText variant="caption" tone="muted">
              {ROLE_LABEL[me.role]} · {SURFACE_LABEL[capabilities.surface]}
            </AppText>
          ) : (
            <AppText variant="caption" tone="muted">
              {degraded ? 'تعذّر تحديد الصلاحيات' : 'جارٍ تحديد الصلاحيات…'}
            </AppText>
          )}
        </GlassSurface>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  host: { flex: 1 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: { flex: 1, minWidth: 0 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  itemLabel: { flex: 1, minWidth: 0 },
  spacer: { flex: 1 },
  surfaces: { flexDirection: 'row', flexWrap: 'wrap' },
  surfaceChip: { paddingHorizontal: 14, paddingVertical: 7, borderWidth: 1 },
  footer: { flexDirection: 'row', justifyContent: 'center' },
  badge: { paddingHorizontal: 14, paddingVertical: 6 },
})
