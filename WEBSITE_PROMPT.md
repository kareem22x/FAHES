# بروميت مشروع «فاحص» — الوصف الكامل للموقع

> مستند مُستخرَج **من الكود الفعلي** بجردٍ ملفًّا ملفًّا (٥١ صفحة · ٣٥ مسار API · ٤٩ جدولًا · ١١٦ مكوّنًا · ١١ ملف CSS).
> يصلح كبروميت تسليم لأي نموذج أو مطوّر ليفهم الموقع أو يعيد بناءه. **لا شيء فيه مُخمَّن.**

---

## ١ · هوية المشروع

**فاحص** — منصة عربية (RTL) لطلب فحص السيارات في **المنطقة الشرقية** بالمملكة العربية السعودية، ومتابعة الفحص عن بُعد.

- **الشعار:** «فحص سيارات الشرقية وأنت في مدينة ثانية» — القيمة الأساسية: العميل لا يحضر؛ يرسل فاحصًا معتمدًا إلى موقع السيارة (معرض/ورشة/بيت) ثم يستلم تقريرًا مصوّرًا.
- **الجمهور:** ثلاثة أدوار — **عميل** يطلب الفحص · **فاحص ميداني** ينفّذه · **مشرف/مالك** يدير المنصة.
- **السوق:** ٥ مدن تشغيلية فقط (الدمام · الخبر · الجبيل · القطيف · الأحساء)، و١٤ مدينة «قريبًا» معروضة للعرض لا للاختيار.
- **اللغة:** العربية بالكامل، اتجاه RTL، بخط **Alexandria**.
- **الوضع الافتراضي:** **داكن** في واجهة الفاحص الميداني، وفاتح في بقية الواجهات.

---

## ٢ · الحزمة التقنية (نسخ حقيقية مثبَّتة)

| الطبقة | التقنية |
|---|---|
| الإطار | **Next.js 16.3.3** (App Router · Turbopack) |
| الواجهة | **React 19** · TypeScript 5.7.3 |
| التنسيق | **Tailwind v4.3.3** + `@tailwindcss/postcss` · `critters` (optimizeCss) |
| المكوّنات | shadcn/ui (style `base-nova`) · Base UI · lucide-react |
| الحركة | **motion / framer-motion 13** · `tw-animate-css` · `@formkit/auto-animate` · `swiper` · `canvas-confetti` |
| الرسوم | `recharts` · `react-countup` |
| الخرائط | **Leaflet 1.9.4** + `react-leaflet 5` · بلاطات Esri (بلا مفتاح) |
| المصادقة | **Clerk** (`@clerk/nextjs 7.9.7` + `@clerk/localizations` `arSA`) |
| قاعدة البيانات | **Supabase PostgreSQL** (`@supabase/supabase-js`) + Storage خاص |
| الدفع | **Moyasar** (وضع الاختبار) |
| المستندات | `jspdf` + `html2canvas` · `yet-another-react-lightbox` |
| الإشعارات | `sonner` |
| التحليلات | `@vercel/analytics` (إنتاج فقط) |
| الاختبار | **vitest 5** (بيئة `node` · `lib/**/*.test.ts` فقط) |
| مدير الحزم | **pnpm 12.3.4** (`packageManager` مثبَّت) · Node 22.x |
| النشر | **Vercel** · `installCommand: pnpm install --frozen-lockfile` |
| منفذ التطوير | **4001** (`next dev -p 4001`) |

**ملاحظة معمارية حاسمة:** لا يوجد `middleware.ts` — بل **`proxy.ts`** (الاسم الجديد في Next 16).

---

## ٣ · البنية المعمارية

### ٣.١ نموذج «الواجهات» (Surfaces)

المنصة واجهة واحدة برباط واحد، لكنها تُقدَّم بأربع تجارب مختلفة:

| الواجهة | المسار | الحرس |
|---|---|---|
| **العميل** | `/dashboard/**` | `requireRoles(['customer'])` + `requirePhoneVerified` |
| **الفاحص (مكتب)** | `/inspector/dashboard/**` | `requireRoles(['inspector'])` + `requirePhoneVerified` + **قفل جهاز** |
| **الفاحص (ميداني)** | `/inspector/field/**` | `requireRoles(['inspector'])` + `requirePhoneVerified` |
| **الدعم الفني** | `/support/**` | `requireSession` + `requirePhoneVerified` |
| **الإدارة** | `/admin/**` | `requireAdminPage` + `requirePhoneVerified` + **رمز دخول** |

**🔑 المالك (Owner)** هو المفهوم المحوري: حسابه يبقى `role='admin'` دائمًا **ولا يتحوّل إلى `inspector` أبدًا**، لكنه يحمل **واجهة عرض قابلة للتبديل** (كوكي `fahes_surface`، موقّع، `v:3`، صلاحية ٣٠ يومًا). ثلاث واجهات: عميل · فاحص · دعم فني (بلا واجهة = الإدارة).

- `isInspectorSession = role === 'inspector' || isPlatformOwner` — **حرس الصفحة وحرس الـAPI يسألان نفس السؤال**.
- المالك يتخطّى بوابة رمز الدخول تلقائيًا، ويُستثنى من قفل الجهاز.

### ٣.٢ طبقات الكود

```
app/            المسارات والصفحات + واجهات API + ١١ ملف CSS
components/     ١١٦ ملفًا: ui/ · admin/ · maps/ · modules/ · motion/ · support/ · forms/
lib/            ٩٣ ملفًا: منطق نقي + طبقات بيانات + حراس
supabase/       ١٨ ترحيلًا مرقّمًا + ملف مجمَّع + legacy
types/          domain.ts · booking.ts · inspection-report.ts
scripts/        ٤ سكربتات حماية بناء
```

**قاعدة صارمة:** المنطق النقي يُستخرج إلى `lib/*.ts` لأنه **الوحيد** الذي يختبره vitest (`include: lib/**/*.test.ts`). فيه **٢٥ ملف اختبار**.

### ٣.٣ مجموعات المسارات (Route Groups)

- `app/(admin)/` — لا تظهر في الرابط.
- `app/(admin)/admin/(console)/` — مجموعة متداخلة موجودة **عن قصد**: تفصل `/admin/gate` عن حرس الكونسول، لأن الكونسول يحوّل `admin_pending` إلى `/admin/gate` ⇒ لولا الفصل لحدثت **حلقة تحويل لا نهائية**.

---

## ٤ · نموذج المصادقة والصلاحيات (القلب)

### ٤.١ ثلاثة مستويات حرس لا واحد

| المستوى | الآلية | ماذا يجيب |
|---|---|---|
| **الحافة** (`proxy.ts`) | `clerkMiddleware` | «هل يوجد جلسة أصلًا؟» + فحص الجوال السريع |
| **التخطيط** (`layout.tsx`) | `requireRoles` / `requireAdminPage` | «هل هذا **الدور** مسموح؟» على بيانات حديثة |
| **الصفحة/الـAPI** | نفس الدوال | تأكيد أخير |

`lib/route-guards.ts` هي **مصدر الحقيقة الوحيد** لقوائم البادئات، يستوردها `proxy.ts` **و** `route-guards.test.ts` معًا ⇒ لا يمكن أن يختلفا.

```
PROTECTED_PREFIXES  = /admin /inspector /dashboard /account /requests /support
PHONE_GATE_PREFIXES = /inspector /admin /dashboard /support     (‏/requests مستثنى عن قصد)
PHONE_GATE_EXEMPT   = /verify-phone /account /admin/gate
PROXY_ONLY_PREFIXES = /account
GUARD_EXEMPT_ROUTES = /admin/gate
```

### ٤.٢ بوابة الجوال — بلا OTP (قرار منتج)

**كتابة الرقم = التوثيق.** `saveAccountPhone` يكتب `phone` + `phone_verified=true` في **UPDATE واحد** ⇒ البوابة تُفتح في الطلب التالي بلا حلقة تحويل.

- ⚠️ **لا شيء يثبت ملكية الرقم** — الحماية الوحيدة هي الفهرس الفريد على `user_profiles.phone`.
- ثلاث بوابات تسأل **نفس المسند** (`clearsPhoneGate`): `proxy` · `requirePhoneVerified` · `requireVerifiedSession`.
- `phoneGateDecision` **fail-open** عند فشل الاستعلام (خلل عابر في Supabase لا يقفل المستخدمين).
- `/inspector/verify` **لم يُمسّ** — قفل جهاز لا توثيق حساب.

### ٤.٣ الحساب الإداري — درجتان

- `admin_pending` = مسجَّل في قائمة `ADMIN_*` لكنه لم يُدخل الرمز ⇒ يُحوَّل إلى `/admin/gate`.
- `admin` = أدخل `ADMIN_ACCESS_CODE` بنجاح ⇒ كوكي ارتفاع موقّع `fahes_admin_elevation` (`v:2`، ٤ ساعات).
- الرمز يُقارن بـ`sha256` + `timingSafeEqual` (مقارنة زمن ثابت).
- **`admin_pending` مرفوض** في `/api/reports/[id]` و`/api/admin/support/export` (يشترطان `role==='admin'`).
- **لا يوجد دور `support`** — موظف الدعم هو `admin`.

### ٤.٤ الحراس (الدوال الفعلية)

`getSession` · `requireSession` · `requireRoles` · `requirePhoneVerified` · `requireVerifiedSession` (في `lib/auth.ts`) · `requireAdminPage` · `requireAdminAction` · `requireSuperAdminAction` · `tierOf` · `isOwnerSession` (في `lib/admin/rbac.ts`).

### ٤.٥ الهوية مشتقّة من متغيّرات البيئة

المالك والمشرف **لا يُخزَّنان في القاعدة** بل يُشتقّان من `ADMIN_OWNER_CLERK_IDS` / `ADMIN_OWNER_PHONES` / `ADMIN_CLERK_IDS` / `ADMIN_PHONES`. لذلك `role` في القاعدة لا يحمل إلا `customer` / `inspector` / `admin`.

**فخّ موثَّق:** الفحص بالـ**مُعرّف (Clerk ID)** لا بالهاتف — حساب قد يسجّل بالبريد بلا رقم.

---

## ٥ · الصفحات كاملة (٥١ صفحة)

### ٥.١ العامة والتسويقية (٧) — بلا حرس

| المسار | الوصف |
|---|---|
| `/` | صفحة هبوط تسويقية: هيرو + جزيئات عائمة + شريط ثقة + إحصاءات `CountUp` + «كيف يعمل» + ٤ خدمات + شريط مدن متحرك + أسئلة شائعة + دعوة أخيرة |
| `/help` | مركز مساعدة: ٤ خطوات + أسئلة `<details>` + تغطية + تواصل. **نسخة الدفع تُشتق من بادئة مفتاح Moyasar** |
| `/terms` | الشروط والأحكام — ٩ أقسام + فهرس. تاريخ «سبتمبر ٢٠٢٦» **مكتوب يدويًا** عن قصد (تاريخ وقت التشغيل كان سيُخرج الصفحة من التوليد الساكن) |
| `/privacy` | سياسة الخصوصية — ٨ أقسام، تذكر Clerk/Supabase/Vercel Analytics وروابط الوسائط ٥ دقائق |
| `/become-inspector` | التوظيف + `<InspectorApplicationForm />` |
| `/workshops-preview` | **مؤقّت** — معاينة خريطة الورش، مكتوب في الكود أنه يُحذف |
| `/offline` | بديل PWA بلا إنترنت — **أنماط inline عن قصد** ليعمل بعد فقدان ذاكرة CSS، وبلا `next/link` |

### ٥.٢ المصادقة (٧)

| المسار | الوصف |
|---|---|
| `/login` | **تحويل خالص** — يمنع حلقة `/login ⇄ /sign-in` للمسجَّل |
| `/sign-in/[[...sign-in]]` | `<SignIn>` بلغة عربية ومظهر مخصّص. Catch-all اختياري لخطوات Clerk الفرعية. الحرس على المدخل المجرّد فقط |
| `/sign-up/[[...sign-up]]` | نفس النمط مع `<SignUp>` |
| `/auth/complete` | **موزّع ما بعد الدخول**: يقرأ الجلسة ويحوّل حسب الدور. يعرض بطاقات تشخيصية لثلاث حالات إعداد (ترحيل مفقود · إعداد Supabase · جلسة غير محمّلة) |
| `/verify-phone` | بوابة الرقم — `force-dynamic`، `robots: noindex` |
| `/verify-identity` | التحقق من الهوية الوطنية (عملاء فقط) |
| `/inspector-signup` | معالج التسجيل كفاحص — المسجَّل يُحوَّل إلى `/become-inspector` |

### ٥.٣ العميل (٩)

| المسار | الوصف |
|---|---|
| `/dashboard` | نظرة عامة: ترحيب + ٤ مؤشرات + آخر ٣ طلبات + «كيف يعمل» + لوحة أمان + الموعد القادم |
| `/dashboard/requests` | الطلبات مع فلترة `?status=` (all/active/completed/cancelled) |
| `/dashboard/requests/[id]/pay` | **صفحة الدفع** — ملخص + إيصال + `<MoyasarCheckout>` أو مانع (ملغى/بلا عرض/سعر غير صالح) |
| `/dashboard/reports` | التقارير: جاهزة (تقرير مُسلَّم) و«بانتظار التقرير» |
| `/dashboard/profile` | `<AccountProfile />` |
| `/dashboard/inspections/[id]` | **تقرير الفحص المطبوع** — مقياس صحة + بيانات المركبة + شبكة فحص كاملة + ملاحظات + معرض وسائط + تصدير PDF |
| `/account` | حسابي — **محمي بالـproxy فقط** بلا حرس دور (كل الأدوار تفتحه) |
| `/client/profile` | اسم بديل ⇒ `redirect('/dashboard/profile')` |
| `/requests/new` | معالج حجز من ٤ خطوات |

⚠️ **`/requests` نفسه بلا صفحة** (له `layout` فقط) ⇒ يعطي 404 رغم تجاوزه بوابة الـproxy.

### ٥.٤ الفاحص (٧)

| المسار | الوصف |
|---|---|
| `/inspector` | تحويل ⇒ `/inspector/dashboard` |
| `/inspector/dashboard` | **مكتب الفاحص**: ٤ مؤشرات + جدول اليوم + إعدادات الملف والتوفر + الطلبات الجديدة مع نموذج عرض سعر + المسندة + التقارير + الأرباح/التقييمات |
| `/inspector/dashboard/inspections/[id]` | تفاصيل الطلب + `<InspectorWorkflow>` (٦ خطوات) أو لوحة تقديم عرض |
| `/inspector/field` | **اللوحة الميدانية** `force-dynamic`: ٤ مؤشرات + خريطة + `FieldDashboardClient` |
| `/inspector/field/[id]` | التحقق الميداني: عدّاد + تأكيد لوحة + **٤ صور إلزامية** + تصعيد + سجل تدقيق + تحقق من سلسلة الهاش |
| `/inspector/settings` | ملف الفاحص: الهوية + نطاق العمل + الأمان |
| `/inspector/verify` | ربط الجهاز بـOTP |

### ٥.٥ الدعم (٣) — كلها `force-dynamic`

`/support` (تحويل) · `/support/tickets` (قائمة التذاكر + إنشاء + أسئلة شائعة) · `/support/tickets/[id]` (المحادثة + تقييم CSAT).

### ٥.٦ الإدارة (٢٢) — كلها `force-dynamic` و`Cache-Control: no-store`

`/admin/gate` · `/admin` (نظرة عامة) · `analytics` · `audit-logs` · `broadcasts` · `disputes` · `inspections` · `inspector-applications` · `inspector-map` · `inspectors` · `pricing` · `quality-reviews` · `reports` · `security` · `settings` · `showrooms` · `support` · `support/[id]` · `support/agent-profile` · `users` · `users/[id]` · `violations`.

### ٥.٧ حدود التحميل (١٢ ملف `loading.tsx`)

`app/loading.tsx` يقع **فوق كل التخطيطات** — لأن `loading.tsx` للقطاع يُعرض داخل تخطيطه، فلا يظهر إلا بعد انتهاء قراءة الجلسة. يغطّي المسارات الثقيلة بلا حدّ خاص.

**لا يوجد** `error.tsx` · `global-error.tsx` · `not-found.tsx` · `template.tsx` في أي مستوى.

---

## ٦ · واجهة الـAPI كاملة (٣٥ ملف مسار)

### ٦.١ الاصطلاحات العابرة

- **لا يوجد zod في الـAPI إطلاقًا** — التحقق يدوي بـ`typeof`/`Array.isArray`/`Number.isInteger`.
- **رسالة الخطأ:** `{ error: <نص عربي>, reason: <رمز آلي> }` و**الحالة تُشتق من `reason`** لا تُختار اعتباطًا.
- **CSRF:** `assertSameOrigin` — لا يفعل شيئًا لـGET/HEAD/OPTIONS، و**يتخطّى أي طلب يحمل `Authorization: Bearer`** (تطبيق الجوال لا يرسل `Origin`، وترويسة Bearer لا تُزوَّر عبر CSRF).
- **تحديد المعدّل:** `enforceApiRateLimit` ⇒ RPC `consume_rate_limit` بمفتاح HMAC مع `RATE_LIMIT_PEPPER`. تجاوز ⇒ 429 + `Retry-After`. فشل البنية ⇒ 503.

### ٦.٢ الجدول الكامل

| # | الطريقة | المسار | الغرض | الحرس |
|---|---|---|---|---|
| 1 | POST | `/api/auth/logout` | مسح كل كوكيز الجلسة/الواجهة/الارتفاع | `assertSameOrigin` فقط |
| 2 | POST | `/api/auth/admin-unlock` | رمز الدخول الإداري | جلسة (`admin_pending`/`admin`) + حد ٥/١٥د |
| 3 | POST | `/api/auth/inspector-view` | تبديل واجهة الفاحص (**قديم**، يكتب `fahes_surface`) | مالك فقط |
| 4 | POST | `/api/auth/surface` | تبديل الواجهة (client/inspector/support/null) | مالك فقط |
| 5 | POST | `/api/account/phone` | حفظ رقم الجوال | جلسة + حد |
| 6 | POST | `/api/account/verify-identity` | حفظ الهوية الوطنية | جلسة + حد |
| 7 | GET | `/api/inspections` | تغذية الفاحص بالطلبات المفتوحة | `resolveInspectorSession` + معتمد |
| 8 | POST | `/api/inspections` | إنشاء طلب فحص | عميل + حد ٥/ساعة |
| 9 | POST | `/api/inspections/[id]/status` | تقدّم الزيارة | فاحص + ملكية |
| 10 | POST | `/api/inspections/[id]/media` | رفع وسائط (multipart) | فاحص مسند |
| 11 | DELETE | `/api/inspections/[id]/media/[mediaId]` | حذف وسيط | فاحص مسند |
| 12 | GET | `/api/inspections/[id]/report` | قراءة التقرير | جلسة + **ملكية لكل صف** |
| 13 | POST | `/api/inspections/[id]/report` | حفظ/تسليم التقرير | فاحص مسند |
| 14 | POST | `/api/inspections/[id]/offers` | تقديم عرض سعر | فاحص معتمد + **متصل** |
| 15 | POST | `/api/inspections/[id]/offers/[offerId]` | قبول عرض | عميل |
| 16 | POST | `/api/inspector/field/actions` | إلحاق فعل بسلسلة الهاش | فاحص + مطالبة فعّالة |
| 17 | POST | `/api/inspector/field/claim` | **مطالبة ذرّية بمسافة** | فاحص معتمد |
| 18 | POST | `/api/inspector/field/location` | نبضة GPS | فاحص |
| 19 | POST/GET | `/api/inspector/field/payout` | طلب/عرض التحويلات | فاحص (٥/يوم) |
| 20 | POST | `/api/inspector/field/support` | تذكرة دعم ميداني | فاحص |
| 21 | POST | `/api/inspector/field/[id]/cancel` | إلغاء المطالبة بسبب | فاحص + مطالبة |
| 22 | POST | `/api/inspector/field/[id]/handover` | طلب تبديل وردية | فاحص + مطالبة |
| 23 | POST | `/api/inspector/field/[id]/verify` | تحقق العدّاد/اللوحة | فاحص + مطالبة |
| 24 | POST | `/api/inspectors/apply` | تقديم كفاحص | جوال موثّق |
| 25 | POST | `/api/inspectors/register` | تقديم (معالج التسجيل) | جوال موثّق |
| 26 | POST | `/api/inspectors/device` | ربط الحساب بالجهاز | فاحص/مالك + **UA جوال على الخادم** |
| 27 | POST | `/api/inspectors/profile` | التوفر والمدن | فاحص |
| 28 | GET | `/api/notifications` | الإشعارات + غير المقروء | جلسة |
| 29 | POST | `/api/notifications` | تعليم مقروء (واحد/الكل) | جلسة |
| 30 | GET | `/api/reports/[id]` | قراءة تقرير خام | **`role==='admin'` فقط** |
| 31 | GET | `/api/support/tickets` | تذاكري | `requireVerifiedSession` |
| 32 | POST | `/api/support/tickets` | فتح تذكرة | موثّق + حد (best-effort) |
| 33 | GET | `/api/support/tickets/[id]` | تذكرة + رسائل + أحداث | موثّق + ملكية (404 للغير) |
| 34 | PATCH | `/api/support/tickets/[id]` | تقييم CSAT ١–٥ | موثّق |
| 35 | POST | `/api/support/tickets/[id]/messages` | رسالة (تعيد الفتح تلقائيًا) | موثّق + ملكية |
| 36 | POST | `/api/support/attachments` | رابط رفع موقّع | موثّق |
| 37 | GET | `/api/support/attachments` | رابط قراءة موقّع | موثّق + بادئة الملكية |
| 38 | GET | `/api/admin/support/export` | تصدير CSV لجودة الدعم | `role==='admin'` |
| 39 | POST | `/api/webhooks/moyasar` | Webhook الدفع | **سرّ Moyasar** (بلا جلسة) |
| 39b | GET | `/api/webhooks/moyasar` | 405 صريح | — |
| 40 | POST | `/api/checkout` | **تأكيد الدفع بإعادة الجلب من Moyasar** | عميل + حد |

### ٦.٣ الدفع — الخادم هو الطرف الموثوق دائمًا

1. `settlePaymentFromProvider` **يبدأ دائمًا** بـ`fetchPayment(paymentId)` من `GET https://api.moyasar.com/v1/payments/:id` (Basic auth، مفتاح سرّي، `cache: 'no-store'`، مهلة ١٠ث).
2. **جسم الـWebhook والمتصفح لا يُصدَّقان** — الـWebhook يُقرأ منه **معرّف الدفعة فقط** (`data.id`، لا `body.id` الذي هو معرّف *الإشعار*).
3. `mapMoyasarStatus`: `paid/captured/verified` ⇒ `paid` · **`authorized` ⇒ `initiated` لا `paid`** (حجز ≠ دفع) · غير معروف ⇒ `null` (يرفض التسوية بدل التخمين).
4. المبلغ يُقارن بـ**`inspection_offers.price` للعرض المقبول** داخل SQL — لا بما يرسله المتصفح.
5. **`paid` نهائية**: لا تخرج منها إلا إلى `refunded`/`voided`.
6. الملكية **داخل استعلام SQL** (`.eq('id', …).eq('customer_id', …)`).
7. السرّ يُقارن **قبل** فحص شكل الجسم، بـ`timingSafeEqual`، و**fail-closed** عند غيابه.

**فخّان موثَّقان:** `on_completed`/`on_failure` **يجب أن تكون `async`** وإلا رفضتها الحِزمة · `parseWebhookEvent` يقرأ `data.id` فقط.

---

## ٧ · نموذج البيانات (٤٩ جدولًا)

### ٧.١ الجداول حسب النطاق

**الهوية:** `user_profiles` (كل الحسابات — **`name` لا `full_name`** · `phone` فريد · `national_id` بنمط `^[12][0-9]{9}$` · `phone_verified` · `clerk_user_id`) · `inspector_applications` · `inspector_devices` (قفل الجهاز) · `otp_challenges` (**خامل**) · `rate_limits`.

**الفحص:** `inspections` (المفتاح نصي `FH-<سنة>-<٨ خانات>` · `vehicle jsonb` · `status` بـ٧ قيم · `payment_status` بـ٦ قيم) · `inspection_offers` (فريد `(inspection_id, inspector_id)` · السعر ٥٠–١٠٠٠٠٠) · `inspection_reports` (فريد على `inspection_id`) · `inspection_media` (١٢ تصنيفًا عربيًا · `content_hash` · `claim_id`).

**الميدان:** `inspector_claims` (**فهرس فريد جزئي `one_live_per_inspection`** = حارس التزامن) · `field_actions` (**سلسلة هاش ملحقة فقط** + trigger يرفض UPDATE/DELETE) · `inspector_support_tickets` · `inspector_handover_requests` (تنتهي بعد ٢٠ دقيقة) · `inspector_badges` (٦ شارات) · `inspector_payout_requests` · `inspector_locations` (صف واحد لكل فاحص · في `supabase_realtime`).

**الدعم:** `support_tickets` (`FAH-000001` · SLA · إعادة فتح ٤٨ ساعة · CSAT) · `support_ticket_messages` (ملاحظات داخلية · مرفقات · صوت) · `support_ticket_events` · `support_canned_responses`.

**التدقيق:** `audit_events` (**إلحاق فقط** + trigger) · `notifications` · عرض `admin_audit_logs`.

**الإدارة (٤٠ وحدة):** `geofence_zones` · `inspection_audits` · `inspector_violations` (٦ أنواع) · `disputes` · `system_settings` · `inspection_templates` · `order_internal_notes` (**خامل**) · `broadcast_announcements` · `ai_photo_analyses` · `archived_inspections` (**خامل**) · `inspector_stats` · `pricing_rules` · `showrooms`.

### ٧.٢ دوال SQL (٢٨ دالة · كلها `security definer` + `search_path=''` + `EXECUTE` لـ`service_role` فقط)

**المستخدمة فعلًا:** `consume_rate_limit` · `submit_inspection_offer` · `accept_inspection_offer` · `advance_inspection_status` · `save_inspection_report` · `upsert_clerk_user` · `submit_inspector_application` · `bind_inspector_device` · `claim_inspection_for_field` · `release_field_claim` · `record_field_action` · `inspector_is_eligible` · `list_eligible_inspections` · `upsert_inspector_location` · `claim_support_ticket` · `reopen_support_ticket` · `settle_inspection_payment`.

**خاملة (بلا مستدعٍ في TypeScript):** `upsert_user_from_login` · `verify_otp_challenge` · `store_otp_challenge` · `issue_phone_otp` · `mark_phone_verified` · `revoke_inspector_device` · `queue_inspection_audit` · `supported_cities` · `list_customer_inspections`.

### ٧.٣ RLS — «رفض افتراضي»

**لا يوجد مفتاح `anon` في المشروع إطلاقًا.** كل قراءة/كتابة تمرّ بالخادم بمفتاح `service_role`.

النمط المتكرر لكل جدول:
```sql
alter table public.<t> enable row level security;
alter table public.<t> force row level security;
revoke all on public.<t> from public, anon, authenticated;
grant all on public.<t> to service_role;
```
و٢٠ جدولًا تحمل إضافةً سياسة صريحة:
```sql
create policy <t>_deny_all on public.<t>
  as restrictive for all to anon, authenticated
  using (false) with check (false);
```
⇒ **حتى لو أُضيف دور متساهل لاحقًا فلن يقرأ شيئًا.**

### ٧.٤ التخزين (دلوان خاصّان)

| الدلو | الحد | الأنواع | الوصول |
|---|---|---|---|
| `inspection-media` | ١٠ ميجا | jpeg/png/webp/heic · mp4/quicktime · pdf | روابط موقّعة **٥ دقائق** |
| `support-attachments` | ١٠ ميجا | + webm/ogg/mpeg/mp4 صوتي | روابط موقّعة **٣٠٠ ثانية** |

### ٧.٥ فخّ `isMissingRelationError`

نمطه `/does not exist/i` **يطابق رسالة العمود المفقود أيضًا** ⇒ خطأ عمود حقيقي (42703) يُصنَّف «جدول مفقود» ⇒ **إشعار «الترحيل معلَّق» كاذب بلا أي خطأ في السجل**. النمط **حامل حِمل في ~٢٢ موضعًا** ⇒ لا تُرخِه؛ أزل السبب.

---

## ٨ · منطق المجال (`lib/`)

| الوحدة | المسؤولية |
|---|---|
| `inspection-status.ts` | ٦ خطوات سير + وسوم/ألوان + تنسيق التاريخ (Asia/Riyadh بأرقام لاتينية) |
| `inspection-report.ts` | ١٠ أقسام × ٣ بنود · ٦ نتائج · **`computeInspectionHealthScore`** (سليم=١٠٠ · ملاحظة=٥٠ · متضرر=٠ · مرشوش/مستبدل/غير معروف **مستثناة**) |
| `inspection-booking.ts` | `isValidInspectionConsent` — يجب `true` + النسخة الحالية (`2026-10-v1`) |
| `inspection-media.ts` | ٧ أنواع MIME ⇒ امتداد + **فحص توقيع PDF** (`%PDF-`) |
| `payments/payment-rules.ts` | **قواعد الدفع النقية**: `toHalalas` (Math.round ضدّ IEEE-754) · `mapMoyasarStatus` · `settlementHttpStatus` · `verifyWebhookSecret` · `parseWebhookEvent` |
| `field/chain.ts` | **سلسلة الهاش**: `normalizeCoordinate` (٧ خانات) · `stableStringify` · `canonicalActionString` · `hashFieldAction` (`sha256:`) |
| `field/location-integrity.ts` | `MAX_PLAUSIBLE_SPEED_KMH = 200` · `assessFix` — **لا تدّعي كشف التزييف المتقن** |
| `field/qr.ts` | **مُرمِّز QR مكتوب يدويًا** — GF(256)/0x11D · Reed–Solomon · إصدارات ١–١٠ · مستوى M |
| `field/presence.ts` | `deriveFieldStatus` — الحالة **مشتقّة** من حالة المطالبة لا مخزَّنة يدويًا |
| `utils/plate-mapper.ts` | **محرّك اللوحة السعودية**: ١٧ حرفًا · مستثنى (C F I M O P Q W Y) · `ح → J` (المعيار الرسمي) · ترتيب العرض **معكوس** عن المنطقي |
| `support/store.ts` | **SLA**: عاجل ١٥د · مرتفع ٦٠د · متوسط ٢٤٠د · منخفض ١٤٤٠د · إعادة الفتح ٤٨ ساعة |
| `maps/tiles.ts` | Esri Light/Dark Gray + طبقة أسماء شفافة · **`ESRI_MAX_ZOOM = 16`** · قالب **`{z}/{y}/{x}`** |
| `relative-time.ts` | مدد عربية تقريبية — حدّ السنة عند **٣٦٥** يومًا لا ٣٦٠ |
| `inspector-application.ts` | **مصدر الحقيقة الوحيد** للتحقق: العمر ١٨–٧٠ · الاسم ≥٣ كلمات · نمط الهوية · الجوال السعودي · `draftToPayload` (فراغ ⇒ `NaN` لا ٠) |
| `safe-return-path.ts` | حرس إعادة التوجيه المفتوح — يرفض `//` و`\` وما لا يبدأ بـ`/` |

---

## ٩ · نظام التصميم (٧٨٣٤ سطر CSS في ١١ ملفًا)

### ٩.١ الملفات وترتيب التحميل (حامل حِمل)

```
globals.css → motion.css → refresh.css → design-system.css → swiper → lightbox
```

- **الخطوط أولًا** (٥ أوزان Alexandria: 400/500/600/700/800).
- **`@import 'tailwindcss' source(none)`** — الاكتشاف التلقائي **معطَّل عن قصد** لأن العشوائي كان يولّد `url(<garbage>)` **يُسقط الورقة كلها بـ500**. والبديل: `@source '../app'` · `'../components'` · `'../lib'` · `'../types'` · `'../data'`.
- **`refresh.css` بعد `globals.css`** لأنه يحسّن نفس المحدِّدات.
- **`design-system.css` أخيرًا** لأنه إضافي ومُسمّى بـ`--ds-*`/`u-*`/`t-*`.

### ٩.٢ القاعدتان الحاكمتان

1. **🔴 ما في `globals.css` وغير مُطبَّق في `@layer` يهزم كل أدوات Tailwind** (ترتيب الطبقات يُحسم قبل الخصوصية) ⇒ العلاج لاحقة `!` في v4، أو `@layer components {}`.
   **أخطر موضع:** `input, textarea, select { background-color; border; border-radius; padding; color; font-size }` ⇒ **كل** أداة على **أي** `<input>` تخسر. ⚠️ `focus:` لا يحتاج `!`.
2. **⚡ Lightning CSS يحذف الخاصية القياسية ويُبقي البادئة** ⇒ **البادئة أولًا ثم القياسي**.

### ٩.٣ التوكنز

- ألوان: `--color-primary #0F172A` · `--color-secondary #2563EB` + سلالم `--brand-*` / `--ink-*` / `--mint-*` / `--amber-*`.
- **`--leading-body: 1.9`** — واسع عن قصد: العربية تحتاج ارتفاع سطر سخيًّا للتشكيل والنوازل.
- أنصاف أقطار حتى `--radius-pill: 999px` · ظلال `xs→lg` + `--shadow-brand` · حركة `--ease-out`/`--ease-spring`/`--dur-*`.
- توكنز shadcn **مُعاد توجيهها** إلى توكنز فاحص ⇒ مكوّنات shadcn ترث هوية المشروع.
- `@theme inline` **ضيّق عن قصد** (ألوان shadcn + `--font-heading` فقط) — لأن `@theme` يتقدّم على قيم Tailwind ويُحرّك `.rounded-lg` في ١٣٧ موضعًا.

### ٩.٤ الوضع الداكن

`next-themes` بسمة **`data-theme='dark'` على `<html>`** — **سمة لا صنف `.dark`**. و`@custom-variant dark (&:is(.dark *))` **مُثبَّت خامل** عن قصد.

### ٩.٥ سياسة الحركة — اتفاق ثلاثي

`<MotionConfig reducedMotion="never">` — **تجاهل تفضيل النظام قرار منتج**. ويجب أن تبقى ثلاث نقاط متوافقة: مزوّد الحركة · كتلة `prefers-reduced-motion` **المعلَّقة** في `globals.css` · تعطيل `useReducedMotion` في `cities-section.tsx` (`reduceRef.current = false`).

### ٩.٦ فخاخ CSS موثَّقة

- **`animation-fill-mode: both` يقتل رفع `:hover`** — يُبقي `transform` الأخير للأبد. المعيار: **`backwards`**.
- **انهيار ارتفاع Leaflet** — اللوحة يجب أن تكون `position: absolute; inset: 0`.
- **`overflow-x: clip` لا `hidden`** — حُفظ `clip` ليبقى `sticky` عاملًا.
- **الخط السعودي الوطني** (`Saudi-Bold.ttf`/`Saudi-Regular.ttf`) **موجود على القرص وغير مربوط** — لا `@font-face` ولا مرجع. **غير مستخدم.**

---

## ١٠ · المكوّنات (١١٦ ملفًا)

### ١٠.١ المستخدَمة فعليًا

**الهيكل:** `site-header` · `brand-mark` · `logout-button` · `faq-accordion` · `cities-section` (شريط لا نهائي RTL · زر إيقاف WCAG 2.2.2 دائم الحضور) · `pwa-register`.

**الحركة:** `motion-provider` · `page-transition` (يقطع النقرات · تأخير واعٍ بالاتصال 0/60/140ms · مدة ٤٢٠–٣٠٠٠ms) · `scroll-reveal` · `scroll-progress` · `count-up` · `tilt-frame` · `motion-card` · `design-system-init`.

**الأساسيات:** `ui/saudi-plate-input.tsx` (٨٠١ سطر — **أكبر مكوّن**) · `ui/camera-capture.tsx` (`getUserMedia` · تبديل الكاميرا · تصحيح المرآة) · `ui/route-skeleton.tsx` (٤ أشكال) · `ui/nav-pending.tsx`.

**الخرائط:** `maps/map-shell.tsx` (غلاف `next/dynamic ssr:false` — **إلزامي** لأن Leaflet يلمس `window` عند الاستيراد) · `maps/leaflet-canvas.tsx` (ذاكرة أيقونات · `ViewportController` · `WheelZoomOnDemand` · `MutationObserver` على `data-theme`).

**الوحدات:** حساب (`account-menu` — **القائمة الحقيقية** · `account-profile` · `account-phone-form` · `verify-identity-form`) · حجز (`new-request-wizard` ٤ خطوات + confetti) · عميل (`request-card` · `offer-actions` · `moyasar-checkout` — CDN 2.3.0 · mada/visa/mastercard · **تأكيد مزدوج** عبر `/api/checkout`) · فاحص (`inspector-shell` ١١ رابطًا · `dashboard-header` بإشعارات وٰWebAudio واهتزاز · `registration-wizard` ٦ خطوات · `device-guard` · `otp-verification` · `offer-form` · `profile-settings` · `workflow` ٦ خطوات).

**الميدان (Offline-first):** `field-shell` (**طابور IndexedDB** `fahes-field` v1) · `field-dashboard-client` · `field-map` · `field-claim-feed` (٦٠ كم) · `field-verification` (**٤ صور إلزامية**) · `field-audit` · `field-escalation` · `field-panels` · `field-support` · `field-hooks` (ضغط WebP 1600px/0.82 · `hashBlob` · اهتزاز · صوت) · `use-field-location` (**مخزن على مستوى الوحدة** — `watchPosition` واحد يتقاسمه الجميع) · `field-location-reporter` (٣٠ ثانية) · `qr-code` · `exit-inspector-view`.

**التقارير:** `export-report-pdf-button` · `inspection-health-visualization` (مقياس conic + Recharts) · `print-report-button` · `report-media-gallery` (Swiper + Lightbox + عارض PDF بـ`<dialog>`).

**الإدارة:** `admin-shell` (٥ مجموعات · ١٨ مفتاحًا · لوحة أوامر) · `surface-switcher` · `surface-exit` · `live-refresh` · `kill-switch-toggle` · `kpi-cards` · ٩ جداول · `support-console` · `support-ticket-detail` · `staff-profile` · ٣ نماذج · `inspector-map-client` · `admin/ui/glass` · `admin/ui/data-table` (فرز/بحث/ترقيم/تحديد/تصدير CSV+BOM) · `admin/ui/command-palette` (Ctrl+K).

**الدعم:** `support-shell` · `support-nav` · `support-topbar` · `tickets-panel` · `ticket-thread` (**استقصاء كل ٨ ثوانٍ** — RLS تمنع Realtime للعميل).

### ١٠.٢ غير مستخدمة (مسجَّلة صريحًا)

`ui/otp-input.tsx` (بديله `motion/otp-field`) · `ui/responsive-container.tsx` (الأصناف `.rc-*` تُستخدم مباشرة) · `ui/workshops-map.tsx` (المعاينة المؤقتة فقط) · `motion/magnetic-button.tsx` · `motion/kinetic-typography.tsx` · `forms/inspection-request-form.tsx` (مثال عملي) · **تسعة مكوّنات shadcn** (`button` `card` `input` `label` `badge` `avatar` `dialog` `dropdown-menu` `table` `tabs`) لا يستوردها شيء إلا `dialog` داخليًا.

---

## ١١ · التكاملات

| التكامل | الحالة الحقيقية |
|---|---|
| **Clerk** | `@clerk/nextjs 7.9.7` + تعريب `arSA` + مظهر مخصّص. العوامل المستخدمة فعليًا: **كلمة مرور** (حد ١٥ حرفًا) · **`email_code`** · **`phone_code`**. العامل الأول الوحيد في حساب الويب هو **`email_code`** |
| **Supabase** | `@supabase/supabase-js` بمفتاح `SUPABASE_SECRET_KEY` (لا مفتاح `anon`، لا عميل متصفح). `@supabase/ssr` **تبعية معلنة وغير مستوردة إطلاقًا** |
| **Moyasar** | مُنفَّذ بالكامل ويعمل **بوضع الاختبار** (`pk_test_`). يقرأ فقط (`GET /payments/:id`) — لا شحن ولا استرداد من الخادم |
| **الخرائط** | Leaflet + Esri Canvas — **بلا مفتاح**. CARTO أُزيل (يعيد بلاطة «API KEY REQUIRED» 2KB بحالة 200)، وGoogle مرفوض (يحتاج فوترة) |
| **SMS** | `lib/sms/index.ts` يدعم Twilio، لكن **`sendSms` لا يُنادى من أي مكان** ⇒ **خامل** |
| **البريد** | **لا يوجد مرسل بريد في التطبيق** — رموز البريد ترسلها Clerk. الإشعارات **داخلية فقط** |
| **التحليلات** | `@vercel/analytics` — **إنتاج فقط** |

---

## ١٢ · الأمان

**الترويسات** (في `proxy.ts` + `next.config.mjs`): `X-Frame-Options: DENY` · `X-Content-Type-Options: nosniff` · `Referrer-Policy: strict-origin-when-cross-origin` · `Cross-Origin-Opener-Policy: same-origin` · `Cross-Origin-Resource-Policy: same-origin` · `X-Permitted-Cross-Domain-Policies: none` · HSTS في الإنتاج.

**CSP** محافظ ومقصود: `frame-ancestors 'none'; base-uri 'self'; object-src 'none'; worker-src 'self'; manifest-src 'self'` — **يصمت عن `script-src`/`style-src`/`connect-src`** لأن مكوّنات Clerk المستضافة تحتاج nonce غير مُنفَّذ.

**`Permissions-Policy` لكل مسار:** الميكروفون **مرفوض في كل مكان**؛ الكاميرا لـ`/inspector/field/*` و`/inspector/dashboard/*`؛ الموقع لـ`/inspector/field/*` و`/support/*` و`/admin/support/*`.

**`Cache-Control: no-store`** على كل مسارات `/admin`.

---

## ١٣ · الأدوات والنشر

**سكربتات حماية البناء** (تعمل تلقائيًا في `prebuild` ⇒ محليًا وعلى Vercel):

1. **`check-untracked-imports.mjs`** — يفشل البناء إذا استورد ملف **متتبَّع** من `@/…` يشير إلى ملف **غير متتبَّع**. سببه حادثة حقيقية: انقطاع نشر يومين بسبب `components/ui/workshops-map.tsx` ← `@/data/workshops`. **Fail-safe**: أي حالة غير متوقعة ⇒ exit 0.
2. **`check-migration-function-defaults.mjs`** — يحرس أخطاء **التشغيل الثاني** (`42P13`): حذف قيمة افتراضية · إعادة تسمية معامل · تغيير نوع الإرجاع.
3. `build-full-schema.mjs` — يبني `FAHES_FULL_SCHEMA.sql` المجمَّع.
4. `push-env.mjs` — يرفع المتغيّرات إلى Vercel، **يطبع الأسماء والأطوال لا القيم**.
5. `generate-secrets.sh` — توليد الأسرار.

**`pnpm-workspace.yaml`** يعلن **الصيغتين** `allowBuilds` (pnpm ≥11) و`onlyBuiltDependencies` (pnpm ≤10) — لأن كل جيل يتجاهل مفاتيح الآخر بصمت. `unrs-resolver` **لا يُبنى** (postinstall هو ما كان يفشل على Vercel).

---

## ١٤ · المميزات الكاملة

### العميل
1. طلب فحص بمعالج ٤ خطوات (مركبة · موقع · مواعيد · خدمات).
2. **لوحة سعودية تفاعلية** بتحويل عربي↔لاتيني.
3. استقبال عروض أسعار من عدة فاحصين ومقارنتها.
4. قبول عرض ⇒ إسناد الفاحص.
5. **دفع إلكتروني** (مدى/فيزا/ماستركارد) مع إيصال ومعالجة حالات الفشل.
6. **تقرير فحص مصوّر** بمقياس صحة محسوب لكل قسم.
7. تصدير PDF متعدد الصفحات + طباعة.
8. معرض وسائط (Swiper + Lightbox + عارض PDF).
9. تذاكر دعم فني + تقييم CSAT + إعادة فتح خلال ٤٨ ساعة.
10. التحقق من الهوية الوطنية.
11. PWA قابل للتثبيت + صفحة بلا إنترنت.

### الفاحص — المكتب
12. جدول اليوم · طلبات جديدة · مسندة · تقارير · أرباح/تقييمات.
13. **تقديم عرض سعر** (متاح فقط عند تفعيل التوفر).
14. **إدارة نطاق العمل** (مدن التغطية) مع تحذير من إسقاط مدن.
15. معالج الفحص ٦ خطوات · رفع صور/فيديو/PDF.
16. **قفل الجهاز** — حساب واحد ↔ جهاز واحد، بفحص UA على **الخادم**.

### الفاحص — الميدان (Offline-first)
17. **مطالبة ذرّية بوعي المسافة** (٦٠ كم، haversine، قفل صف).
18. **تحقق مسبق إلزامي**: عدّاد + تأكيد لوحة + **٤ صور بترتيب إلزامي**.
19. **سلسلة هاش مقاومة للتلاعب** — كل فعل يُختَم بـ`sha256` مرتبطًا بالسابق، مع إحداثيات وطابع زمني.
20. **طابور بلا إنترنت** في IndexedDB يفرغ تلقائيًا عند العودة.
21. تقارير موقع مع **كشف السرعة المستحيلة** (>٢٠٠ كم/س) والدقة المشكوكة.
22. **كشف الموقع المزيف** (`is_mock_location`) ⇒ مخالفة `fake_gps` تلقائية.
23. إلغاء بسبب مُهيكل (٦ أسباب) + تبديل وردية (٥ أسباب، تنتهي بعد ٢٠ دقيقة).
24. شارات مهنية (٦) · محفظة وأرباح · طلبات تحويل.
25. **أرشيف QR** — رمز لكل تقرير (`/reports/[id]`) بمُرمِّز QR مكتوب يدويًا.
26. دعم ميداني بتذاكر وتصنيفات · تنبيه صوتي واهتزاز · تفضيلات (داكن/بطارية/صوت).
27. ضغط الصور محليًا (WebP 1600px/0.82).

### الإدارة (٤٠ وحدة)
28. نظرة عامة بمؤشرات + جدول طلبات + «يحتاج انتباهك» + تدفّق أحداث مباشر.
29. **تحليلات** (٦ مؤشرات + اتجاه ١٤ يومًا + توزيع مدن + أداء الفاحصين).
30. **سجل تدقيق غير قابل للتغيير** (trigger يرفض UPDATE/DELETE) مع فلترة بالمدى والنوع.
31. إدارة المستخدمين (أدوار فردية وجماعية حتى ١٠٠ · حمايات: لا تغيير ذاتي · المالك محمي · آخر مشرف محمي).
32. طلبات التقديم كفاحص · سجل الفاحصين · اعتماد/رفض/تعليق/**إزالة**.
33. **خريطة الفاحصين الحيّة** (Realtime) مع كشف الموقع المزيف.
34. مراجعة الجودة (**عيّنة تلقائية ١٠%**) · المخالفات (٦ أنواع) · النزاعات مع مبالغ الاسترداد.
35. **إعدادات المنصة** مع **مفتاح إيقاف (kill switch)** · معدّل التدقيق · قواعد التسعير · المناطق الجغرافية.
36. البث الإعلاني (مدن مستهدفة · أولويات حتى «طارئ» · انتهاء صلاحية).
37. معارض السيارات · قوالب الفحص · تحليلات الصور بالذكاء الاصطناعي.
38. **كونسول الدعم**: قائمة موحّدة · إسناد · تصعيد · ردود جاهزة · ملاحظات داخلية · SLA · تصدير CSV.
39. **ملف موظف الدعم** بأعباء العمل (مفتوحة · محلولة · متوسط زمن أول رد).
40. **مبدّل الواجهات للمالك** (عميل/فاحص/دعم/إدارة) + لوحة أوامر Ctrl+K.

### عرضية
41. RTL كامل بالخصائص المنطقية + `dir="ltr"` للأرقام واللوحات والإحداثيات.
42. وضع داكن/فاتح بسمة `data-theme`.
43. حركة غنية: انتقالات صفحات · كشف بالتمرير · parallax · جزيئات · tilt · count-up.
44. أسئلة شائعة · مركز مساعدة · شروط · خصوصية.
45. إشعارات داخلية بجرس واستقصاء ٣٠ ثانية + نغمة واهتزاز.

---

## ١٥ · الحالة والقيود (بصراحة)

### 🔴 يتطلّب إجراءً فوريًا
- **الأسرار مخترقة ويجب تدويرها** (`SECURITY.md` حالته «يتطلب إجراءات فورية»): `SESSION_SECRET` · `RATE_LIMIT_PEPPER` · `OTP_PEPPER` · `ADMIN_ACCESS_CODE` · ومفاتيح Clerk/Supabase.

### محجوب
- **الدفع معطَّل عمدًا في الإنتاج** — الكود كامل ويعمل بالاختبار، لكن التوثيق الثلاثي (`SETUP`/`DEPLOYMENT`/`README`) يمنع الإطلاق حتى اختيار المزود وتنفيذ Webhooks الإنتاج والاسترداد. **تضارب معلوم بين الكود والتوثيق.**
- **الترحيل ١٨ (الدفع) غير مُطبَّق على القاعدة الحيّة** ومتغيّرات Moyasar غير مضبوطة على Vercel.
- **تغطية المنطقة الشرقية فقط** — ١٤ مدينة عرض فقط.
- **يجب تعطيل Organizations في Clerk** وإلا توقف كل مستخدم جديد.

### خامل / غير مستخدم
- منظومة OTP كاملة (جدول + ٤ دوال) · `lib/sms` · `order_internal_notes` · `archived_inspections` · `@supabase/ssr` · ٩ مكوّنات shadcn · الخط السعودي الوطني · `lib/mock-data/` (مجلد فارغ).
- ٧ مجلدات فارغة تحت `app/demo/**` و`app/inspector/dashboard/[section]` — **لا تخدم أي مسار**.
- `IMPROVEMENTS.md` **قديم** — يذكر ملفات غير موجودة (`lib/performance.ts` · `lib/animations.ts` · `components/ui/loading-states.tsx` · `middleware.ts`).

### فخاخ بنيوية مسجَّلة
- **`isMissingRelationError`** يطابق خطأ العمود أيضًا ⇒ إشعار ترحيل كاذب.
- **`target: ES6`** في `tsconfig` يرفض top-level await (TS1378).
- **`tail` على مخرجات `tsc` يخفي أخطاء** — لا تستخدمه للحكم.
- **لا تتحقّق من المسارات المحميّة بكود HTTP** — الحماية قائمة بادئات ⇒ كل مسار تحتها يجيب 307.
- **`next build`** يفشل داخل الـsandbox · **Chrome+CDP**: `setDeviceMetricsOverride` **مرتبط بجلسة CDP** ويلغى بإغلاق الـWebSocket ⇒ كل سكربت قياس يضبط الحاشية بنفسه.
