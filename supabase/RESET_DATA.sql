-- ============================================================================
--  فاحص — تصفير كل البيانات (مع الإبقاء على الجداول والدوال والسياسات)
--  FAHES — wipe every row in `public`, keep the schema itself
-- ----------------------------------------------------------------------------
--  ✅ ماذا يفعل هذا الملف؟
--     1) يفرّغ **كل** جداول مخطط `public` (٣٨ جدولًا) ويصفّر العدّادات (identity).
--        يشمل: المستخدمون، الطلبات، الفحوصات، العروض، التقارير، الوسائط،
--        الإشعارات، التذاكر، سجل التدقيق، المخالفات، الإعدادات، التسعير… إلخ.
--     2) يعيد إدراج **البيانات الأولية فقط** التي يحتاجها التطبيق ليعمل:
--          • system_settings (٤ مفاتيح: kill_switch, audit_sample_rate,
--            pricing_defaults, dispatch_settings)
--          • support_canned_responses (٣ ردود جاهزة للدعم)
--     3) لا يلمس:
--          • ملفات التخزين في Supabase Storage (bucket `inspection-media`
--            و`support-attachments`) — تبقى كما هي.
--          • مستخدمي Clerk — حسابات الدخول خارج قاعدة البيانات أصلًا.
--          • مخطط `auth` / `storage` / `extensions`.
--
--  ⚠️  لا يمكن التراجع عن هذا الملف. خذ نسخة احتياطية أولًا من:
--      Supabase Dashboard → Database → Backups
--
--  ▶️  التشغيل: الصق الملف كاملًا في محرر SQL ثم Run.
-- ============================================================================

do $$
declare
  tables_list text;
begin
  select string_agg(format('%I.%I', schemaname, tablename), ', ')
    into tables_list
  from pg_tables
  where schemaname = 'public';

  if tables_list is not null then
    execute 'truncate table ' || tables_list || ' restart identity cascade';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- إعادة البيانات الأولية (نفس ما يزرعه FAHES_FULL_SCHEMA.sql)
-- ---------------------------------------------------------------------------

insert into public.system_settings (key, value, description)
values
  ('kill_switch', '{"global_disabled": false, "disabled_cities": []}'::jsonb, 'مفتاح الطوارئ: تعطيل عالمي أو حسب المدينة'),
  ('audit_sample_rate', '{"rate": 0.10}'::jsonb, 'نسبة التقارير المُحالة لمراجعة الجودة'),
  ('pricing_defaults', '{"base": 250, "surge_multiplier": 1.0, "peak_hours": []}'::jsonb, 'إعدادات التسعير الافتراضية'),
  ('dispatch_settings', '{"auto_dispatch": true, "max_distance_km": 30, "min_rating": 3.5}'::jsonb, 'إعدادات التوجيه التلقائي')
on conflict (key) do nothing;

insert into public.support_canned_responses (label, body, category) values
  (
    'سياسة الاسترداد',
    'شكرًا لتواصلك. المبالغ المستردة تُعاد إلى وسيلة الدفع نفسها خلال 5 إلى 7 أيام عمل بعد اعتماد الطلب. لا نحتفظ ببيانات البطاقة على منصتنا، وستصلك رسالة تأكيد فور تنفيذ الاسترداد.',
    'payment'
  ),
  (
    'إصلاح الموقع (GPS)',
    'يبدو أن إحداثياتك غير دقيقة. من فضلك افتح إعدادات الجهاز، ثم التطبيقات، ثم تطبيق فاحص، واختر الصلاحيات وفعّل «الموقع أثناء الاستخدام»، ثم أعد فتح لوحة الميدان. إن استمرت المشكلة أرسل لقطة شاشة وسنراجعها فورًا.',
    'app_bug'
  ),
  (
    'الأسئلة الشائعة — التحقق',
    'لإكمال التحقق نحتاج: رقم جوال سعودي موثّق، ورقم هوية وطنية من 10 أرقام، وبريدًا إلكترونيًا مؤكدًا. إن كان أحدها ناقصًا فستظهر لك خطوة التحقق عند تسجيل الدخول. بعد إكمالها يُفعَّل حسابك تلقائيًا دون الحاجة إلى إعادة التسجيل.',
    'account_lock'
  )
on conflict (label) do nothing;

-- تحديث ذاكرة PostgREST بعد التصفير (اختياري لكنه غير ضار).
notify pgrst, 'reload schema';
