/**
 * Translations added while closing the remaining English gaps on the admin,
 * dashboard, inspector and support surfaces. Kept in one file so the audit
 * trail of what was missing (and when) is easy to read; entries are keyed by
 * the exact Arabic source string, like the rest of the dictionary.
 */
export const gaps: Record<string, string> = {
  // ── Months & weekdays (short bar labels, Intl month names) ──
  'يناير': 'January',
  'فبراير': 'February',
  'مارس': 'March',
  'أبريل': 'April',
  'مايو': 'May',
  'يونيو': 'June',
  'يوليو': 'July',
  'أغسطس': 'August',
  'سبتمبر': 'September',
  'أكتوبر': 'October',
  'نوفمبر': 'November',
  'ديسمبر': 'December',
  'سبت': 'Sat',
  'أحد': 'Sun',
  'اثنين': 'Mon',
  'ثلاثاء': 'Tue',
  'أربعاء': 'Wed',
  'خميس': 'Thu',
  'جمعة': 'Fri',

  // ── Status labels & console vocabulary ──
  'ملغي': 'Cancelled',
  'قيد التنفيذ': 'In progress',
  'معلَّم للمراجعة': 'Flagged for review',
  'تم اختيار الفاحص': 'Inspector selected',
  'وصل الموقع': 'Arrived on site',
  'جارٍ الفحص': 'Inspecting',
  'اكتمل': 'Completed',
  'معتمد': 'Approved',
  'متأخر': 'Overdue',
  'غير متصل': 'Offline',
  'يفحص': 'Inspecting',
  'على الخريطة': 'On the map',
  'موعد': 'Appointment',
  'صفحة': 'Page',
  'ملف وسائط': 'Media file',
  'تقرير جاهز': 'Report ready',
  'نُشر في': 'Published',
  'مرحبًا،': 'Hello,',
  'خلل في التطبيق': 'App bug',
  'مشكلة في الفحص': 'Inspection issue',
  'من الطلبات المحمَّلة': 'of loaded requests',
  'المتوسط': 'Average',
  'إنجاز': 'Performance',
  'بنود': 'items',
  'الخطوة': 'Step',
  'طلب ملغى': 'Cancelled request',
  'تم إلغاء هذا الطلب.': 'This request has been cancelled.',
  'منع وصول غير موثّق': 'Blocked unauthenticated access',
  'إلغاء طلب فحص': 'Cancelled inspection request',
  'تعليم طلب للمراجعة': 'Flagged request for review',
  'مراجعة تقرير فحص': 'Inspection report review',
  'تحديث حالة طلب': 'Updated request status',
  'توزيع الأولويات — التذاكر غير المغلقة': 'Priority breakdown — open tickets',
  'تنفيذ على المحددة': 'Apply to selected',
  'لا إعدادات — الجدول غير مُهيّأ': 'No settings — the table is not set up',
  'لا بيانات — جدول إحصائيات الفاحصين لم يُطبّق بعد': 'No data — the inspector statistics table has not been migrated yet',
  'التبديل إلى الإنجليزية': 'Switch to English',

  // ── Admin: assistant page ──
  'يقرأ بيانات المنصة الحيّة ويجيب عن أسئلتك بالأرقام — مع روابط مباشرة للصفحة المعنية.':
    'Reads live platform data and answers with real numbers — with direct links to the relevant page.',
  'كل إجابة تُبنى من قراءة حيّة لقاعدة البيانات لحظة السؤال. عند ضبط':
    'Every answer is built from a live read of the database at the moment you ask. When',
  '(أو': '(or',
  ') تُصاغ الإجابة عبر نموذج لغوي متوافق مع OpenAI، وإلا يجيب محرك القواعد المحلي من نفس البيانات — فلا تتوقف الميزة ولا يختلق المساعد أرقامًا.':
    ') is set, the answer is composed by an OpenAI-compatible model; otherwise the local rule engine answers from the same data — the feature never stops and the assistant never invents numbers.',
  'طلبات تقديم بانتظار المراجعة': 'Applications awaiting review',
  'كلها مرتبطة بحسابات': 'All linked to accounts',
  'تجاوزات مهلة الرد': 'Response-time breaches',
  'تذاكر مفتوحة بلا رد أول بعد انتهاء المهلة': 'Open tickets with no first reply past the deadline',
  'طلبات فحص مفتوحة': 'Open inspection requests',
  'إجمالي الإيرادات': 'Total revenue',
  'مخالفات فاحصين غير محلولة': 'Unresolved inspector violations',
  'أعطني ملخصًا لوضع المنصة اليوم': 'Give me a summary of the platform today',
  'ما التذاكر التي تجاوزت مهلة الرد؟': 'Which tickets are past the response deadline?',
  'كم طلب تقديم فاحص بانتظار المراجعة؟': 'How many inspector applications are awaiting review?',
  'كم إجمالي الإيرادات؟': 'What is the total revenue?',
  'ما أكثر المدن طلبًا للفحص؟': 'Which cities request inspections the most?',
  'من الموظف الأكثر حملًا في الدعم؟': 'Which support agent carries the heaviest load?',

  // ── Admin: audit logs ──
  'الجدول مُلزَم على مستوى قاعدة البيانات برفض أي تعديل أو حذف (مُشغّل يمنع':
    'The table is enforced at the database level to reject any update or delete (a trigger blocks',
  ')، لذلك ما تراه سجل دائم لما حدث فعلًا — حتى حساب الخدمة لا يستطيع تغييره.':
    '), so what you see is a permanent record of what actually happened — even the service account cannot alter it.',

  // ── Admin: security page ──
  'تسجيل الدخول عبر Clerk، ثم رمز إدارة سري منفصل لكل جلسة (بوابة مستقلة).':
    'Sign-in through Clerk, then a separate secret admin code per session (independent gate).',
  'كوكي رفع صلاحية موقّع HMAC ومربوط بجلسة Clerk، HttpOnly وSameSite=Strict، وصلاحيته 4 ساعات.':
    'An HMAC-signed privilege-elevation cookie bound to the Clerk session, HttpOnly and SameSite=Strict, valid for 4 hours.',
  'فحص الدور على الخادم في كل صفحة وكل إجراء — لا اعتماد على إخفاء العناصر في الواجهة.':
    'Role check on the server for every page and every action — never relying on hiding UI elements.',
  'عمليات التعديل كلها Server Actions: التحقق من الأصل (Origin) يتولاه الإطار نفسه، فلا مسار CSRF.':
    'All mutations are Server Actions: the framework itself verifies the Origin, so there is no CSRF path.',
  'سجل تدقيق يُلزمه محرّك قاعدة البيانات برفض التعديل والحذف — سجل دائم لا يمكن محوه.':
    'An audit log the database engine enforces against updates and deletes — a permanent record that cannot be erased.',
  'حماية من التصعيد: منح «مدير» للمالك فقط، ومنع تعديل حسابك، وحماية حساب المالك، ومنع إزالة آخر مدير.':
    'Escalation guards: only the owner can grant “Admin”, you cannot edit your own account, owner accounts are protected, and the last admin cannot be removed.',
  'لا توجد محاولات وصول مرفوضة مسجّلة — الوضع هادئ.':
    'No rejected access attempts recorded — all quiet.',
  'لا تُشارك رمز الإدارة ولا مفاتيح البيئة مع أي شخص. تغيير أي متغير بيئة يتطلب إعادة تشغيل الخادم ليصبح ساريًا. عدد الأحداث الأمنية المعروضة':
    'Never share the admin code or environment keys with anyone. Changing an environment variable requires a server restart to take effect. Security events shown:',

  // ── Admin: settings & staff ──
  'الصلاحيات تُشتق من معرّف الحساب في بيئة الخادم، لا من قيمة مخزّنة في قاعدة البيانات — لذلك لا يمكن رفعها من الواجهة.':
    'Permissions derive from the account ID in the server environment, not from a value stored in the database — so they cannot be raised from the UI.',
  'نسبة التقارير المُحالة لمراجعة الجودة': 'Share of reports referred to quality review',
  'إعدادات التوجيه التلقائي': 'Auto-dispatch settings',
  'مفتاح الطوارئ: تعطيل عالمي أو حسب المدينة': 'Kill switch: global or per-city disable',
  'إعدادات التسعير الافتراضية': 'Default pricing settings',
  '. وضع العرض يغيّر مساحة العمل المعروضة، ولا يغيّر دور حسابك أو صلاحياته.':
    '. View mode changes the workspace shown and does not change your account role or permissions.',
  'الإعدادات — فاحص': 'Settings — Fahes',
  'ملف موظف الدعم — فاحص': 'Support agent profile — Fahes',

  // ── Admin: users & protection rules ──
  'قواعد الحماية: لا يمكنك تغيير دور حسابك، وحسابات المالك محميّة، ومنح أو سحب صلاحية «مدير» للمالك فقط، ولا يمكن إزالة آخر مدير. كل محاولة — ناجحة أو مرفوضة — تُسجَّل في سجل التدقيق.':
    'Protection rules: you cannot change your own account role, owner accounts are protected, the “Admin” role can only be granted or revoked by the owner, and the last admin cannot be removed. Every attempt — successful or rejected — is recorded in the audit log.',

  // ── Admin: inspections ──
  'قرارات المراجعة والملاحظات الإدارية تُخزَّن كأحداث تدقيق':
    'Review decisions and admin notes are stored as audit events',
  'لا كمُعرّفات قابلة للتعديل — فيبقى سجل من غيّر القرار ومتى. الإلغاء متاح للطلبات النشطة فقط، ويرفض العروض المعلّقة معه.':
    'rather than editable identifiers — so the record of who changed a decision and when is preserved. Cancellation is available for active requests only, and rejects their pending offers as well.',

  // ── Admin: inspector applications ──
  'تُعرض هنا بيانات التقديم كما أدخلها المتقدم — الاسم، البريد الإلكتروني، الجوال، الهوية، العمر، الخبرة والشهادات.':
    'Application data is shown here exactly as the applicant entered it — name, email, phone, national ID, age, experience and certificates.',
  'الاعتماد على حساب مرتبط يمنحه دور': 'Approving a linked account grants it the role',
  'ويربط مدن التغطية من الطلب، وكل قرار يُسجَّل في سجل التدقيق.':
    'and links the coverage cities from the application; every decision is recorded in the audit log.',
  'على قاعدة البيانات، لذلك لا يمكن استقبال الطلبات. شغّل ملف الترحيل لتفعيل هذه الصفحة.':
    'on the database, so applications cannot be received. Run the migration file to enable this page.',
  'لتفعيل استقبال الطلبات بالبريد والجوال (بلا حساب) وقرارات الاعتماد عليها. حتى ذلك الحين ستظهر الطلبات القديمة فقط.':
    'to enable receiving applications by email and phone (without an account) and decisions on them. Until then only older applications will appear.',

  // ── Admin: inspectors ──
  'هذه القائمة تعرض الحسابات التي صدر بحقها قرار (معتمد · مرفوض · موقوف). الطلبات الجديدة التي لم يُبتّ فيها بعد في':
    'This list shows accounts that received a decision (approved · rejected · suspended). New applications not yet decided are under',
  '. الاعتماد يمنح دور': '. Approval grants the role',
  'ويربط مدن التغطية من استبيان الطلب، و«إزالة» تعيد الحساب إلى عميل وتخرجه من هذه القائمة دون حذف طلبه. كل تغيير حالة يُسجَّل في سجل التدقيق.':
    'and links coverage cities from the application survey; “Remove” returns the account to a customer and takes it off this list without deleting its application. Every status change is recorded in the audit log.',
  'على قاعدة البيانات، لذلك لا تظهر بيانات الاستبيان (الخبرة، المدن، التخصصات). الاعتماد والرفض يعملان، لكن المدن ستُؤخذ من ملف الفاحص بدل الاستبيان. شغّل ملف الترحيل لتفعيل البيانات الكاملة.':
    'on the database, so survey data (experience, cities, specialties) is not shown. Approve and reject still work, but cities will be taken from the inspector profile instead of the survey. Run the migration file to enable full data.',

  // ── Admin: inspector map ──
  'يظهر هنا موقع الفاحص لحظة إرساله من واجهة الميدان. الخريطة جاهزة وتعمل — تنتظر أول إشارة.':
    'The inspector location appears here the moment it is sent from the field app. The map is ready and working — waiting for the first signal.',
  'من واجهة الميدان، وتُثبَّت في القاعدة بدالة': 'from the field app, and is stored in the database by the function',
  '. اكتشاف الموقع المزيّف آلي ويُنشئ مخالفة في جدول':
    '. Spoofed locations are detected automatically and create a violation in the table',
  'غير موجود في قاعدة البيانات. طبّق ملف المخطط الكامل':
    'is missing from the database. Apply the full schema file',
  'من محرر SQL، وستعمل الخريطة فورًا.': 'from the SQL editor, and the map will work immediately.',

  // ── Admin: reports & violations & analytics ──
  'كـJSON. الفحوصات القديمة تُؤرشف في': 'as JSON. Old inspections are archived in',
  'تلاعب بالصور. الكشف آلي عبر': 'Image tampering. Detected automatically via',

  // ── Admin: support console ──
  '(ترحيل 05). الأولوية الحرجة ترفع تنبيهًا صوتيًا.':
    '(migration 05). Critical priority raises a sound alert.',

  // ── Customer / dashboard ──
  'قبل أن تتمكن من إنشاء طلبات فحص أو استقبال التقارير، يجب إكمال خطوتين: توثيق رقم الجوال وإدخال رقم الهوية الوطنية.':
    'Before you can create inspection requests or receive reports, two steps are required: verifying your phone number and entering your national ID.',
  'نحتاج رقم جوالك السعودي ليصلك الفاحص عليه. يُحفظ الرقم في حسابك مباشرة — بلا رسائل ولا رمز تحقق.':
    'We need your Saudi mobile number so the inspector can reach you. The number is saved directly to your account — no messages or verification code.',
  'تسجيل الدخول والجلسات تُدار عبر Clerk. لا نشارك رقمك أو بريدك مع الفاحصين، ويظهر لهم ما يلزم لتنفيذ الفحص فقط.':
    'Sign-in and sessions are managed by Clerk. We do not share your phone or email with inspectors; they only see what they need to perform the inspection.',
  'حدث خطأ في الخادم أثناء تجهيز البيانات. إن تكرّر الأمر في كل صفحات الطلبات ولوحة الإدارة فالمشكلة في الاتصال بقاعدة البيانات — لا في حسابك ولا في المتصفح.':
    'A server error occurred while preparing the data. If it repeats on every requests and admin page, the problem is the database connection — not your account or browser.',
  'اطلب فحص سيارة في مدن ومحافظات المنطقة الشرقية، واستلم تقرير الفحص أينما كنت.':
    'Request a car inspection in the cities and governorates of the Eastern Province, and receive the inspection report wherever you are.',
  'انضم إلى شبكة فاحصي السيارات في المنطقة الشرقية، وحدّد مدن تغطيتك، واستقبل طلبات الفحص القريبة منك.':
    'Join the network of car inspectors in the Eastern Province, set your coverage cities, and receive inspection requests near you.',
  '«مرشوش» و«مستبدل» و«غير معروف» ظاهرة في التقرير لكنها مستبعدة من المؤشر.':
    '“Repainted”, “Replaced” and “Unknown” appear in the report but are excluded from the score.',

  // ── Inspector surface ──
  'لا يظهر رقم جوال العميل في لوحة الطلبات. يظهر عنوان السيارة للفاحصين المعتمدين في مدينة الطلب فقط.':
    'The customer phone number is not shown in the orders panel. The car address is shown only to approved inspectors in the request city.',
  'لتغيير الاسم أو إضافة رقم جوال جديد، انتقل إلى إعدادات الحساب العامة — فهذه بيانات على مستوى الحساب نفسه، لا على مستوى العمل الميداني.':
    'To change your name or add a new phone number, go to the general account settings — that data belongs to the account, not to field work.',
  'الاستلام متاح في خمس مدن فقط:': 'Requests are accepted in five cities only:',
  '. أي طلب خارج هذه المدن يُرفض على الخادم مهما كانت الواجهة.':
    '. Any request outside these cities is rejected by the server regardless of the UI.',
  'الخدمة غير متوفرة في هذه المدينة حالياً، نعمل على تغطيتها قريباً':
    'Service is not available in this city yet — we are working on covering it soon.',
  'لا تُعرض بيانات العميل ولا وسائل التواصل المباشر معه. التواصل يتم عبر المنصة فقط حفاظًا على الخصوصية ومنع التسويات خارج المنصة.':
    'Customer data and direct contact details are not shown. Communication happens through the platform only, to protect privacy and prevent off-platform settlements.',
  'الصور والفيديو وملفات PDF فقط، بحد أقصى 10 ميغابايت لكل ملف. لا ترفع مستندات شخصية أو معلومات دفع.':
    'Photos, video and PDF files only, up to 10 MB per file. Do not upload personal documents or payment information.',
  'العنوان يشوفه كل الفاحصين في المدينة قبل ما تختار، فلا تكتب فيه رقم جوالك أو رقم البائع. لا نشارك رقم جوالك ضمن الطلب.':
    'Every inspector in the city sees the address before you choose, so do not write your phone number or the seller number there. We do not share your phone number with the request.',
  'بأن المعلومات المقدمة صحيحة، وأفهم أن التقرير يوثق المعاينة الظاهرية ولا يمثل ضمانًا لحالة المركبة أو بديلًا عن تقييم مركز صيانة متخصص.':
    'that the information provided is correct, and I understand the report documents a visual inspection and is not a guarantee of the vehicle condition or a substitute for an assessment by a specialised workshop.',
  'سيظهر الطلب للفاحصين المعتمدين في مدن المنطقة الشرقية المتاحة فقط، وتستطيع مقارنة العروض من لوحة العميل. لمتابعة العروض تحتاج رقم جوال في حسابك؛ إذا ما أضفته نطلبه منك بعد النشر.':
    'The request will be shown only to approved inspectors in the available Eastern Province cities, and you can compare offers from your dashboard. To follow offers you need a phone number on your account; if you have not added one, we will ask for it after publishing.',
  'بالضغط على «إرسال طلب الانضمام» أنت توافق على مراجعة بياناتك وتفعيل حسابك كفاحص بعد الموافقة. تُراجع الطلبات من فريق المنصة، ونتواصل معك عبر بريدك الإلكتروني ورقم جوالك.':
    'By pressing “Submit application” you agree to your data being reviewed and your account being activated as an inspector after approval. Applications are reviewed by the platform team, and we contact you via your email and phone number.',
  'بنراجع بياناتك ونتواصل معك عبر البريد الإلكتروني أو رقم الجوال اللي أدخلتها بعد اكتمال المراجعة. وبعد الاعتماد سجّل الدخول بنفس البريد لتفعيل حساب الفاحص تلقائيًا.':
    'We will review your data and contact you via the email or phone number you entered once the review is complete. After approval, sign in with the same email to activate your inspector account automatically.',
  'سيُعاد الطلب إلى قائمة الطلبات المتاحة، ويُسجَّل الإلغاء بوقتك وموقعك وسببه في سجل التدقيق. قد تُطلب صورة إثبات.':
    'The request will be returned to the available requests list, and the cancellation will be recorded with your time, location and reason in the audit log. A proof photo may be requested.',
  'كل إجراء موقّع ببصمة SHA-256 مرتبطة بالإجراء السابق. أي تعديل أو حذف في السجل يكسر السلسلة ويظهر فورًا.':
    'Every action is signed with a SHA-256 fingerprint linked to the previous action. Any edit or deletion in the log breaks the chain and shows up immediately.',
  'لن تُحفظ الإجراءات عند انقطاع الشبكة — ارفع الصور فورًا وتأكد من الاتصال قبل مغادرة الموقع.':
    'Actions will not be saved when the network drops — upload photos immediately and make sure you are connected before leaving the site.',
  'استلام الطلبات وتوثيق الفحوصات في': 'Receive requests and document inspections in',
  'استلام الطلبات وتوثيق الفحوصات ميدانيًا في مدن المنطقة الشرقية.':
    'Receive requests and document inspections on site in the Eastern Province cities.',
  'لوحة الفاحص الميداني': 'Inspector field dashboard',

  // ── Support panel ──
  'افتح تذكرة واشرح مشكلتك، وسيتابعها فريق الدعم معك حتى الحل — ويمكنك إرفاق صورة أو ملف.':
    'Open a ticket and explain your issue; the support team will follow up with you until it is resolved — you can attach a photo or a file.',
  'فعّل صلاحية الموقع «أثناء الاستخدام» لتطبيق فاحص من إعدادات الجهاز، ثم أعد فتح لوحة الميدان.':
    'Enable the “While using” location permission for the Fahes app in your device settings, then reopen the field dashboard.',

  // ── Vehicle plate inputs & booking placeholders ──
  'مثال: تويوتا': 'e.g. Toyota',
  'مثال: كامري': 'e.g. Camry',
  'أبيض': 'White',
  'أرقام اللوحة — الأرقام العربية': 'Plate digits — Arabic numerals',
  'حروف اللوحة — الحروف العربية': 'Plate letters — Arabic letters',
  'أرقام اللوحة — الأرقام اللاتينية': 'Plate digits — Latin numerals',
  'أرقام اللوحة (1–4)': 'Plate digits (1–4)',
  'حروف اللوحة — الحروف اللاتينية': 'Plate letters — Latin letters',
  'حروف اللوحة (3)': 'Plate letters (3)',
  'أرقام اللوحة — من ١ إلى ٤ أرقام': 'Plate digits — 1 to 4 digits',
  'حروف اللوحة — ٣ أحرف معتمدة': 'Plate letters — 3 approved letters',
  'أي شيء يساعد الفاحص: أوقات الوصول المناسبة، أو ملاحظات عن حالة السيارة.':
    'Anything that helps the inspector: convenient arrival times, or notes about the car condition.',

  // ── User-facing API / gate messages ──
  'رقم الهوية غير صالح.': 'The national ID is invalid.',
  'رقم الهوية مرتبط بحساب آخر. تواصل مع الدعم للمساعدة.':
    'This national ID is linked to another account. Contact support for help.',
  'رقم الهوية يجب أن يكون 10 أرقام سعودية (يبدأ بـ 1 أو 2).':
    'The national ID must be 10 Saudi digits (starting with 1 or 2).',
  'سبقك فاحص آخر — الطلب لم يعد يقبل عروضًا.':
    'Another inspector got there first — this request no longer accepts offers.',
  'لم يُعثر على هذا العرض — ربما سحبه الفاحص.':
    'This offer was not found — the inspector may have withdrawn it.',
  'رابط الإعلان غير صحيح. انسخه كامل ويبدأ بـ https://':
    'The listing link is invalid. Copy it in full, starting with https://',
  'رقم التذكرة': 'Ticket number',
  'رقم الطلب مطلوب': 'Request number is required',
  'وقت الإجراء غير صالح': 'Action time is invalid',
  'مسندة': 'Assigned',
  'قفل الأجهزة غير مُهيّأ على قاعدة البيانات. يلزم تشغيل ملف الترحيل 20261001120000_inspector_device_lock.sql.':
    'Device lock is not set up on the database. Run migration 20261001120000_inspector_device_lock.sql.',
  'تسجيل الدخول برقم جوال اختياري يحتاج ترحيلًا جديدًا':
    'Signing in with an optional phone number needs a new migration',
  'رقم الجوال اختياري لحساب العميل. تحقق من إعداد قاعدة البيانات وترحيل ربط Clerk، ثم سجّل الخروج وأعد المحاولة.':
    'The phone number is optional for customer accounts. Check the database setup and the Clerk linking migration, then sign out and try again.',
  'أضف مفتاح خادم Supabase إلى': 'Add the Supabase server key to',
  'المفتاح السري يتجاوز حماية قاعدة البيانات؛ لا تضعه في المتصفح أو ترسله في المحادثة. بعد الإعداد سجّل الخروج ثم ادخل مجددًا.':
    'The secret key bypasses database protection; do not put it in the browser or send it in chat. After configuring it, sign out and sign in again.',
  '، ثم نفّذ ملفات الترحيل الموجودة في': ', then run the migration files in',
  '. بعد نجاحه أعد تشغيل الموقع ثم حاول تسجيل الدخول مجددًا. لا تعِد تشغيل الملف إذا نُفّذ بنجاح.':
    '. After it succeeds, restart the site and try signing in again. Do not re-run the file once it has succeeded.',
  // Car makes/models and districts typed by users (free text in the database).
  'تويوتا': 'Toyota',
  'لكزس': 'Lexus',
  'نيسان': 'Nissan',
  'هوندا': 'Honda',
  'هيونداي': 'Hyundai',
  'هونداي': 'Hyundai',
  'كيا': 'Kia',
  'فورد': 'Ford',
  'شيفروليه': 'Chevrolet',
  'جي إم سي': 'GMC',
  'مازدا': 'Mazda',
  'مرسيدس': 'Mercedes',
  'بي إم دبليو': 'BMW',
  'أودي': 'Audi',
  'فولكسفاجن': 'Volkswagen',
  'ميتسوبيشي': 'Mitsubishi',
  'إيسوزو': 'Isuzu',
  'دودج': 'Dodge',
  'جيب': 'Jeep',
  'رينو': 'Renault',
  'بيجو': 'Peugeot',
  'شيري': 'Chery',
  'جيلي': 'Geely',
  'هافال': 'Haval',
  'سوزوكي': 'Suzuki',
  'إنفينيتي': 'Infiniti',
  'كاديلاك': 'Cadillac',
  'لينكولن': 'Lincoln',
  'كرايسلر': 'Chrysler',
  'سوبارو': 'Subaru',
  'لاند روفر': 'Land Rover',
  'بورش': 'Porsche',
  'فولفو': 'Volvo',
  'تسلا': 'Tesla',
  'شانجان': 'Changan',
  'أوبل': 'Opel',
  'سيات': 'Seat',
  'سكودا': 'Skoda',
  'كامري': 'Camry',
  'كورولا': 'Corolla',
  'هايلكس': 'Hilux',
  'لاندكروزر': 'Land Cruiser',
  'اكورد': 'Accord',
  'أكورد': 'Accord',
  'سوناتا': 'Sonata',
  'النترا': 'Elantra',
  'إلنترا': 'Elantra',
  'باترول': 'Patrol',
  'صني': 'Sunny',
  'يارس': 'Yaris',
  'اكسنت': 'Accent',
  'أكسنت': 'Accent',
  'ازيرا': 'Azera',
  'أزيرا': 'Azera',
  'سيراتو': 'Cerato',
  'سبورتاج': 'Sportage',
  'توسان': 'Tucson',
  'اكسبلورر': 'Explorer',
  'أكسبلورر': 'Explorer',
  'تاهو': 'Tahoe',
  'يوكن': 'Yukon',
  'الخالدية': 'Al Khalidiyah',
  'الملقا': 'Al Malqa',
  'المطرفية': 'Al Mutarrafiyah',
  'العليا': 'Al Olaya',
  'النخيل': 'Al Nakheel',
  'حطين': 'Hittin',
  'الياسمين': 'Al Yasmin',
  'الصحافة': 'Al Sahafah',
  'الربوة': 'Al Rabwah',
  'الروضة': 'Al Rawdah',
  'الشاطئ': 'Al Shati',
  'الحمراء': 'Al Hamra',
  // Payment availability copy (lib/payments/payment-outcomes.ts).
  'الدفع الإلكتروني غير مفعّل على هذا النشر': 'Online payment is not enabled on this deployment',
  'الدفع الإلكتروني متاح الآن بمدى وفيزا وماستركارد': 'Online payment is now available with Mada, Visa and Mastercard',
  'بعد ما تقبل عرض الفاحص، يظهر لك زر الدفع بالسعر المتفق عليه.':
    'After you accept the inspector’s offer, a payment button appears with the agreed price.',
  'الدفع يفتح بعد قبول العرض، والبوابة حاليًا تجريبية: لن يُخصم مبلغ حقيقي.':
    'Payment opens after the offer is accepted, and the gateway is currently in test mode: no real amount will be charged.',
  'بوابة الدفع تعمل حاليًا بمفاتيح تجريبية: لن يُخصم أي مبلغ حقيقي، وقد تُرفض البطاقات الحقيقية. استخدم بيانات بطاقة اختبار.':
    'The payment gateway is running with test keys: no real amount will be charged, and real cards may be declined. Use test card details.',
  // Admin vocabulary (lib/admin/labels.ts): audit event labels, severities,
  // ticket categories/priorities, violation types, vehicle tiers.
  'عبور بوابة الإدارة': 'Admin gate passed',
  'محاولة رمز إدارة فاشلة': 'Failed admin code attempt',
  'قفل بوابة الإدارة مؤقتًا': 'Admin gate temporarily locked',
  'محاولة دخول لحساب غير مخوّل': 'Sign-in attempt by an unauthorised account',
  'تغيير دور مستخدم': 'User role changed',
  'محاولة تغيير دور مرفوضة': 'Role change attempt denied',
  'تغيير حالة فاحص': 'Inspector status changed',
  'ملاحظة إدارية على طلب': 'Admin note on a request',
  'اطلاع الإدارة على حساب': 'Admin viewed an account',
  'تصدير بيانات': 'Data export',
  'تحديث حالة فاحص': 'Inspector status updated',
  'ربط جهاز فاحص': 'Inspector device linked',
  'إلغاء جهاز فاحص': 'Inspector device revoked',
  'تأخّر': 'Delay',
  'إلغاء بلا عذر': 'Unexcused cancellation',
  'تجاوز حدود المنطقة': 'Zone boundary breach',
  'سرعة غير طبيعية': 'Abnormal speed',
  'تلاعب بالصور': 'Photo tampering',
  'منخفض': 'Low',
  'متوسط': 'Medium',
  'عالٍ': 'High',
  'حرج': 'Critical',
  'مفتوح': 'Open',
  'محلول': 'Resolved',
  'بانتظار المراجعة': 'Awaiting review',
  'يحتاج تعديل': 'Needs changes',
  'فني': 'Technical',
  'نزاع معرض': 'Showroom dispute',
  'عدم تطابق موقع': 'Location mismatch',
  'دفع': 'Payment',
  'حساب': 'Account',
  'عادي': 'Normal',
  'عاجل': 'Urgent',
  'طارئ': 'Emergency',
  'اقتصادي': 'Economy',
  'فاخر': 'Luxury',
  'تجاري': 'Commercial',
  // Sign-in page: email + password option (components/auth/password-login.tsx).
  'الدخول بالبريد وكلمة المرور': 'Sign in with email and password',
  'إخفاء': 'Hide',
  'دخول': 'Sign in',
  'أدخل البريد وكلمة المرور.': 'Enter your email and password.',
  'البريد أو كلمة المرور غير صحيحة.': 'Incorrect email or password.',
  'تعذر تجهيز الحساب الآن. حاول مرة أخرى.': 'Could not prepare the account right now. Please try again.',
  'تعذر تسجيل الدخول. حاول مرة أخرى.': 'Could not sign in. Please try again.',
  'جارٍ تسجيل الدخول…': 'Signing in…',
}
