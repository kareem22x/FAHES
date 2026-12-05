/**
 * عقد الصلاحيات في التطبيق — **مرآة لـ`lib/app-capabilities.ts`**.
 *
 * ── لماذا نسخة لا استيراد ─────────────────────────────────────────────────
 *
 * `lib/app-capabilities.ts` في مشروع الويب: مشروع pnpm مستقلّ، وحزمة Metro
 * لا تعبر حدود مساحة العمل. ونفس السبب الذي جعل `types.ts` ينسخ
 * `StoredInspection` ينطبق هنا حرفيًّا. **مصدر الحقيقة يبقى ملف الويب.**
 *
 * ⚠️ أي دور أو واجهة أو معرّف شاشة يُضاف هناك يجب أن يُضاف هنا، وإلا وصل
 * سرًّا وظهر `undefined` في الشريط بلا خطأ ترجمة (JSON لا يحمل نوعًا).
 *
 * ── الفرق الوحيد عن الملف الأصلي: الأيقونات ───────────────────────────────
 *
 * الخادم يُرسل **اسم** أيقونة (`'wallet'`) لأن الوحدة النقية هناك لا تستورد
 * React. والتطبيق يحوّل الاسم إلى مكوّن هنا، مع بديل آمن لأي اسم لا يعرفه —
 * فأيقونة مجهولة تُنتج أيقونة عامّة لا شريطًا منهارًا.
 */

import {
  Bell,
  Briefcase,
  ClipboardList,
  Lock,
  MapPin,
  Shield,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native'

export type AppRole = 'customer' | 'inspector' | 'admin' | 'admin_pending'
export type AppSurface = 'customer' | 'inspector' | 'admin' | 'pending'

export type AppScreenKey =
  | 'customer-home'
  | 'customer-orders'
  | 'inspector-jobs'
  | 'inspector-wallet'
  | 'admin-console'
  | 'admin-gate'
  | 'notifications'
  | 'account'

export type AppTab = {
  segment: string
  title: string
  icon: string
  screen: AppScreenKey
}

export type AppCapabilities = {
  role: AppRole
  surfaces: AppSurface[]
  surface: AppSurface
  home: string
  tabs: AppTab[]
  can: {
    readOwnRequests: boolean
    readFieldWork: boolean
    requestPayout: boolean
    openConsole: boolean
  }
}

/** جسم `GET /api/me`. */
export type MeResponse = {
  /** معرّف صفّنا في `user_profiles` (UUID) — لا يُقارَن بهوية Clerk. */
  userId: string
  /**
   * معرّف Clerk (`user_…`) — **هذا** ما يُقارَن بـ`useAuth().userId`.
   *
   * اختياري لأن خادمًا أقدم من هذه الحزمة لا يرسله؛ والمقارنة في `role.tsx`
   * تسقط إلى `userId` حين يغيب بدل أن تُبطل كل الصلاحيات.
   */
  clerkUserId?: string
  role: AppRole
  displayName: string | null
  phone: string | null
  phoneVerified: boolean
  isVerified: boolean
  inspectorStatus: string
  inspectorOnline: boolean
  inspectorCities: string[]
  isPlatformOwner: boolean
  capabilities: AppCapabilities
}

const ICONS: Record<string, LucideIcon> = {
  bell: Bell,
  briefcase: Briefcase,
  'clipboard-list': ClipboardList,
  lock: Lock,
  'map-pin': MapPin,
  shield: Shield,
  user: User,
  wallet: Wallet,
}

/** يحوّل اسم أيقونة قادمًا من الخادم إلى مكوّن. البديل `User` لا `undefined`. */
export function iconFor(name: string): LucideIcon {
  return ICONS[name] ?? User
}

export const SURFACE_LABEL: Record<AppSurface, string> = {
  customer: 'عميل',
  inspector: 'فاحص',
  admin: 'الإدارة',
  pending: 'بانتظار البوابة',
}

export const ROLE_LABEL: Record<AppRole, string> = {
  customer: 'عميل',
  inspector: 'فاحص معتمد',
  admin: 'مدير',
  admin_pending: 'مدير — لم يتجاوز البوابة',
}

/**
 * بديل عند فشل `GET /api/me`.
 *
 * ── لماذا بديل ولا شاشة خطأ ────────────────────────────────────────────────
 *
 * لو سقط النداء (شبكة، إعادة تشغيل الخادم) وأظهرنا شاشة خطأ، لبقي المستخدم
 * مسدودًا في تطبيق سليم. والبديل يحلّ مشكلة أسوأ من «لا أعرف دورك»: يعرض
 * **حسابي** و**التنبيهات** — وهما تبويبان لا يعتمدان على الدور إطلاقًا —
 * ويحمل نصًّا صريحًا بأن بقية الميزات لم تُحدَّد بعد.
 *
 * ⚠️ ولا يمنح صلاحية: `can` كلها `false`، فأي شاشة تسأل عن صلاحية تحصل على
 * «لا» — والفشل مغلق لا مفتوح.
 */
export const FALLBACK_CAPABILITIES: AppCapabilities = {
  role: 'customer',
  surfaces: ['customer'],
  surface: 'customer',
  home: '/(tabs)/account',
  tabs: [
    { segment: 'notifications', title: 'التنبيهات', icon: 'bell', screen: 'notifications' },
    { segment: 'account', title: 'حسابي', icon: 'user', screen: 'account' },
  ],
  can: {
    readOwnRequests: false,
    readFieldWork: false,
    requestPayout: false,
    openConsole: false,
  },
}
