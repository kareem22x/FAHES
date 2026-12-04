# مكتبات تطبيق «فاحص» — ما هو مثبَّت، وما ينقص، وكيف تُثبّته يدويًّا

> طلبك: «عطني ياها أحملها يدوي — أفضل». هذا هو الملف.
> كل أمر هنا **جاهز للنسخ**. ونُصّ صريح: لا تكتب إصدارًا بيدك في أوامر Expo — اتركه
> يختار (السبب في §6).

---

## 1. قواعد التثبيت في هذا المشروع (اقرأها قبل أي أمر)

```bash
cd C:/Users/Administrator/Desktop/fahes/mobile
```

| القاعدة | السبب |
|---|---|
| **`corepack pnpm` لا `npm` ولا `pnpm`** | `npm install` ممنوع في هذا المشروع، و`pnpm` غير موجود في `PATH`. |
| **نفّذ الأمر داخل `mobile/`** | فيه `pnpm-workspace.yaml` بـ`packages: ['.']` يمنع **صعود** pnpm إلى `pnpm-lock.yaml` الجذري. بدونه ثبّت pnpm **٨ حزم فقط** وأبلغ `exit 0` — بلا أي اعتماد حقيقي للتطبيق. |
| **حزم Expo بـ`expo install`** | `corepack pnpm exec expo install <pkg>` يختار الإصدار **المطابق لـSDK 57** من خادم Expo. `pnpm add` يجلب `latest` فيكسر التوافق بلا رسالة. |
| **حزم الطرف الثالث بـ`pnpm add`** | لا تسجيل إصدار لها في Expo. |
| **إن ظهر `ERR_PNPM_IGNORED_BUILDS`** | أضف اسم الحزمة إلى `allowBuilds` في `mobile/pnpm-workspace.yaml`. pnpm ≥ 11 **يُفشل** التثبيت على أي سكربت بناء غير مُعلَن. |

---

## 2. المثبَّت الآن — ٣٥ حزمة (لا تُعِد تثبيتها)

**Expo SDK 57 · React Native 0.86.3 · React 19.2.3 · TypeScript 6.0**

| المجال | الحزم |
|---|---|
| الإطار | `expo ~57.0.27` · `expo-router ~57.0.25` · `react-native 0.86.3` · `react 19.2.3` · `react-dom 19.2.3` |
| المصادقة | `@clerk/clerk-expo ^2.20.1` · `expo-auth-session` · `expo-web-browser` · `expo-linking` |
| الواجهة | `react-native-reanimated 4.5.1` · `react-native-worklets` · `react-native-gesture-handler` · `react-native-screens` · `react-native-safe-area-context` · `react-native-svg` · `@gorhom/bottom-sheet` · `@shopify/flash-list 2.0.2` · `react-native-keyboard-controller` · `lucide-react-native` · `lottie-react-native` |
| التصميم | `@expo-google-fonts/alexandria` · `expo-font` · `expo-blur` · `expo-linear-gradient` · `expo-image` · `expo-splash-screen` · `expo-system-ui` · `expo-status-bar` · `expo-haptics` |
| البيانات | `expo-secure-store` · `expo-crypto` · `expo-constants` |
| الخرائط | `react-native-maps 1.27.2` · `react-native-webview 13.16.1` |
| الويب | `react-native-web` |
| الأدوات | `eslint` · `eslint-config-expo` · `typescript` · `@types/react` |

---

## 3. 🔴 الناقص الحقيقي — مرتَّبًا بالأهمية

### ٣.١ الميدان: الفاحص لا يستطيع تصوير السيارة ولا إثبات موقعه

هذه **أكبر فجوة**. المنتج كله يقوم على «تقرير مصوّر موثّق بالموقع والبصمة»،
والتطبيق حاليًّا لا يملك كاميرا ولا موقعًا. الخادم جاهز
(`lib/field/location-integrity.ts` · `lib/field/qr.ts` · سلسلة البصمات) — الجهاز لا.

```bash
corepack pnpm exec expo install expo-camera expo-location expo-image-manipulator expo-file-system expo-sqlite
corepack pnpm exec expo install @react-native-community/netinfo
corepack pnpm add @tanstack/query-sync-storage-persister   # اختياري: مزامنة الطابور
```

| الحزمة | ما تفتحه | لماذا هي الأفضل |
|---|---|---|
| `expo-camera` | تصوير السيارة + **مسح QR** | بديل `expo-barcode-scanner` **المهجور والمُزال** من SDK 51+. المسح صار داخل الكاميرا نفسها. |
| `expo-location` | إحداثيات الفحص · `ACCESS_BACKGROUND_LOCATION` مُعلَن في `app.json` بلا مستهلك | الحلّ الرسمي الوحيد الذي يعمل بلا كود أصلي يدوي، ويدعم الموقع في الخلفية (شرط تتبّع العميل للفاحص). |
| `expo-image-manipulator` | ضغط الصور قبل الرفع | صورة كاميرا 4–8MB تُرفع على شبكة جوال مدفوعة. الضغط يوفّر ~85% بلا فرق مرئي — و`expo-image` **يعرض** ولا يضغط. |
| `expo-file-system` | تخزين الصور محليًّا حتى المزامنة | شرط الطابور دون اتصال: الصورة تُحفَظ على الجهاز ثم تُرفع. |
| `expo-sqlite` | **طابور الإجراءات دون اتصال** | سلسلة البصمات (`lib/field/chain.ts`) تُحسب **على الجهاز** قبل وجود شبكة. الطابور يحتاج قاعدة محلية، و`expo-sqlite` هي المُدمَجة في SDK وتدعم SQL حقيقيًّا. |
| `@react-native-community/netinfo` | «متصل / غير متصل» | `expo-network` تعطي حالة لحظية؛ NetInfo تعطي **مستمع تغيّر** — وهو ما يحتاجه طابور المزامنة. |
| `expo-task-manager` | مزامنة في الخلفية | مع `expo-background-task` (SDK 57) يُرفع الطابور عند عودة الشبكة بلا فتح التطبيق. |

```bash
corepack pnpm exec expo install expo-task-manager expo-background-task
```

### ٣.٢ التنبيهات: تبويب «التنبيهات» يقرأ ولا يُشعِر

التبويب يعمل (يقرأ `/api/notifications`) لكن **لا إشعار يصل والجهاز مغلق** —
وهذا نصف وظيفة التبويب.

```bash
corepack pnpm exec expo install expo-notifications expo-device
```

⚠️ `expo-device` ليس اختياريًّا: `expo-notifications` يحتاجه للتحقق من أن الجهاز
حقيقي (المحاكي لا يستقبل رمز إشعار). وإشعارات الدفع تحتاج **بناءً أصليًّا**
(Expo Go لا يدعمها) ⇒ قيد معروف يُوثَّق لا يُكتشف لاحقًا.

### ٣.٣ المحفظة والتقارير

```bash
corepack pnpm exec expo install expo-local-authentication expo-print expo-sharing expo-clipboard
corepack pnpm add victory-native
```

| الحزمة | ما تفتحه | لماذا |
|---|---|---|
| `expo-local-authentication` | بصمة/تعريف قبل طلب التحويل | «طلب تحويل مبلغ» إجراء مالي. تأكيد بيومتري هو الفرق بين تطبيق محفظة وتطبيق نموذج. |
| `expo-print` + `expo-sharing` | توليد التقرير PDF ومشاركته | التقرير هو **المنتَج المُسلَّم للعميل**. `expo-print` تبني PDF من HTML بنفس تنسيق الويب — لا مكتبة PDF منفصلة ولا قوالب مكرّرة. |
| `expo-clipboard` | نسخ مرجع الدفع | تفصيل صغير يمنع خطأ إدخال يدوي في مرجع تحويل. |
| `victory-native` | رسم `analytics.series` | الخادم يعيد سلسلة أسبوعية/شهرية (`AnalyticsPoint[]`) والتطبيق لا يرسمها. `victory-native` (v41+) مبنية على Skia وReanimated ⇒ الرسم على UI thread لا يتقطّع. البديل `react-native-gifted-charts` أخفّ لكنه أقل مرونة. |
| `@shopify/react-native-skia` | (تبعية لـ`victory-native`) | — |

```bash
corepack pnpm exec expo install @shopify/react-native-skia
corepack pnpm add react-native-signature-canvas
```

`react-native-signature-canvas` = توقيع التسليم (handover). موجود في الخادم
(`createHandoverRequest`) ولا طريقة لجمع التوقيع في التطبيق.

### ٣.٤ النماذج والتحقق

```bash
corepack pnpm add zod react-hook-form @hookform/resolvers
```

| الحزمة | لماذا |
|---|---|
| `zod` | **مخطّط واحد** يتحقق في التطبيق **وفي** الخادم. الخادم يعيد رسائل خطأ عربية مُسبَّبة (`reason`) — و`zod` تجعل التطبيق يرفض المدخل الخاطئ **قبل** الرحلة الشبكية، بنفس القواعد. |
| `react-hook-form` | نموذج الحجز ٤ خطوات. بلا مكتبة، يصير ٤ حالات `useState` متشابكة و٤ نسخ من منطق التحقق. |
| `@hookform/resolvers` | الجسر بين الاثنين. |

### ٣.٥ الجودة — التطبيق بلا اختبار واحد

```bash
corepack pnpm add -D jest jest-expo @testing-library/react-native @testing-library/jest-native @types/jest
corepack pnpm add -D prettier
```

| الحزمة | لماذا |
|---|---|
| `jest-expo` | الإعداد الرسمي الذي يعرف تحويل `react-native` و`expo-*` — بلا `transformIgnorePatterns` يدوي يتباعد مع كل ترقية. |
| `@testing-library/react-native` | الاختبار **بسلوك المستخدم** لا بالتنفيذ الداخلي — فتبقى الاختبارات صالحة بعد إعادة الهيكلة. |
| `prettier` | التنسيق موحَّد في مشروع فيه ملفان لكل مكوّن (`.tsx` + `.web.tsx`). |

اختبار E2E: **Maestro** (أداة سطر أوامر، لا حزمة npm) — الأبسط في هذا المشروع
لأنه يعمل بـYAML على بناة حقيقية بلا كود اختبار.

### ٣.٦ المراقبة والتحديث عن بعد

```bash
corepack pnpm exec expo install expo-updates
corepack pnpm add @sentry/react-native
corepack pnpm exec npx @sentry/wizard@latest -i reactNative
```

| الحزمة | لماذا |
|---|---|
| `expo-updates` | **OTA**: إصلاح خطأ في الفاحص الميداني بلا انتظار مراجعة المتاجر. لِمنتج ميداني، هذا ليس ترفًا — الفاحص على الطريق ولا يمكنك انتظاره يومين. |
| `@sentry/react-native` | أخطاء الإنتاج على أجهزة حقيقية. ⚠️ `sentry-expo` **مهجور** — لا تثبّته. استخدم `@sentry/react-native` مع إضافة Expo. |

### ٣.٧ تحسينات اختيارية (لا تفجّر الميزانية)

```bash
corepack pnpm add moti
corepack pnpm add @tanstack/react-query
```

- **`moti`** — حركات تصريحية فوق Reanimated. التطبيق يستعمل Reanimated مباشرةً
  وهو الأنسب للحركات الحرجة؛ `moti` تُقصّر كتابة الحركات الروتينية (ظهور قوائم،
  انتقالات). لا تخلط الاثنين في المكوّن نفسه.
- **`@tanstack/react-query`** — ⚠️ **قرار واعٍ مطلوب.** التطبيق **يرفضها عن قصد**
  حاليًّا (انظر رأس `src/hooks/use-requests.ts`): تخزين مؤقّت خاطئ في تطبيق يعرض
  حالات طلب حيّة أخطر من عدمه — المستخدم يرى «بانتظار العروض» بعد أن وصل الفاحص.
  إن أضفتها، فبـ`staleTime: 0` و`refetchOnMount: 'always'`، وإلا فأبقِ الحال.

---

## 4. ما **لا** نضيفه — ولماذا

| لا | السبب |
|---|---|
| `redux` / `zustand` / `jotai` | لا حالة عامّة معقّدة هنا: الجلسة في Clerk، والصلاحيات في `RoleProvider`، والبيانات في الخطّافات. متجر عامّ ثالث يعني مصدر حالة ثالثًا يتباعد. |
| `axios` | `lib/api.ts` قائم ومُجرَّب: مهلة، `AbortController`، وثلاثة أنواع خطأ تميّز الشبكة عن المهلة عن خطأ الخادم. `fetch` المدمج يكفي. |
| `moment` / `date-fns` | `lib/status.ts` فيها `formatArabicDate` بـ`Intl` و`Asia/Riyadh` مع سقوط آمن. مكتبة تواريخ ثانية = نسختان من تنسيق التاريخ العربي. |
| `expo-barcode-scanner` | **مُهجورة ومُزالة.** المسح داخل `expo-camera`. |
| `sentry-expo` | **مهجور.** `@sentry/react-native`. |
| `@clerk/clerk-expo` (للترقية) | التصدير الجديد `@clerk/expo` — الترقية تُزيل تحذير الإهلاك المذكور في سجل البناء. |
| `@react-navigation/native` مباشرةً | **غير متاحة تحت pnpm الصارم** (اعتماد غير مُعلَن)، و`expo-router` **يعيد تصدير** ما نحتاجه (`ThemeProvider` · `DarkTheme` · `DefaultTheme`). |
| `react-native-maps` لاستبداله بـMapbox | يبقى Leaflet+Esri: بلا مفتاح API، ويعمل على الويب والجهاز بنفس الشيفرة. Mapbox أجمل لكنه مفتاح مدفوع وبناء أصلي. |

---

## 5. الأمر المجمَّع — إن أردت كل الأساسي مرّة واحدة

```bash
cd C:/Users/Administrator/Desktop/fahes/mobile

# الميدان (كاميرا · موقع · طابور دون اتصال)
corepack pnpm exec expo install expo-camera expo-location expo-image-manipulator \
  expo-file-system expo-sqlite expo-task-manager expo-background-task

corepack pnpm add @react-native-community/netinfo

# الإشعارات · المحفظة · التقارير
corepack pnpm exec expo install expo-notifications expo-device expo-local-authentication \
  expo-print expo-sharing expo-clipboard @shopify/react-native-skia expo-updates

corepack pnpm add victory-native react-native-signature-canvas zod react-hook-form @hookform/resolvers

# الجودة (اختياري لكن موصى به)
corepack pnpm add -D jest jest-expo @testing-library/react-native @types/jest prettier
```

ثم تحقّق:

```bash
corepack pnpm exec tsc --noEmit
corepack pnpm exec eslint src
```

---

## 6. ⚠️ لماذا لا أكتب أرقام الإصدارات

`expo install` يسأل خادم Expo عن الإصدار **المطابق لـSDK 57** ويكتبه في
`package.json`. ولو كتبتُ `expo-camera@17` بيدي وكان الصحيح `~17.0.9` لحصلت على
إصدار لا يطابق SDK، والنتيجة **خطأ أصلي عند البناء لا خطأ في `tsc`** — أي يُكتشف
على جهاز حقيقي لا في الفحص الساكن. الأمر بلا رقم هو الأمر الصحيح.

---

## 7. بعد التثبيت: ما يلزم لكل حزمة (لا يُنسى)

| الحزمة | خطوة إضافية |
|---|---|
| `expo-camera` · `expo-location` | الأذونات **مُعلَنة فعلًا** في `app.json` (`CAMERA` · `ACCESS_FINE_LOCATION` · `ACCESS_BACKGROUND_LOCATION`) — لا تعديل مطلوب. |
| `expo-notifications` | يحتاج **بناءً أصليًّا**: `expo prebuild` أو EAS Build. لا يعمل في Expo Go. |
| `expo-updates` | يحتاج `runtimeVersion` وإعداد `updates` في `app.json` + حساب EAS. |
| `react-native-signature-canvas` | WebView داخليًّا ⇒ لا يعمل على معاينة الويب (يحتاج جهازًا). |
| `victory-native` | يحتاج `@shopify/react-native-skia` (في الأمر أعلاه). |
| `@sentry/react-native` | يحتاج `EXPO_PUBLIC_SENTRY_DSN` وشغّال الإضافة. |
| `jest-expo` | يحتاج `"test": "jest"` في `scripts` و`jest.preset = "jest-expo"`. |

---

*أُنشئ في 2026-10-09. القائمة المثبَّتة (§2) مأخوذة من `mobile/package.json` مباشرةً، لا من الذاكرة.*
