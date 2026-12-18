# تصفير قاعدة البيانات — دليل مختصر

كل الملفات تُشغَّل من: **Supabase Dashboard → SQL Editor → New query → الصق → Run**.
المشروع: `https://supabase.com/dashboard/project/xaainchpmehfwdezxfwo/sql/new`

> ⚠️ لا يمكن التراجع. خذ نسخة احتياطية أولًا من **Database → Backups**.
> ✅ مستخدمو **Clerk** لا يُمسّون (حسابات الدخول خارج قاعدة البيانات)، وملفات **Storage**
> (bucket `inspection-media` والمرفقات) تبقى كما هي — يُحذف الصفوف فقط.
> عند أول تسجيل دخول بعد التصفير يُنشئ التطبيق ملف المستخدم من جديد تلقائيًا،
> وحساب المالك يعود مالكًا لأن بريده في `ADMIN_OWNER_EMAILS`.

## الخيار (أ) — تصفير البيانات مع الإبقاء على الجداول

شغّل ملفًا واحدًا:

1. `supabase/RESET_DATA.sql`

يفرّغ كل جداول `public` (٣٨ جدولًا) ويصفّر العدّادات، ثم يعيد إدراج البيانات الأولية فقط
(`system_settings` ٤ مفاتيح + `support_canned_responses` ٣ ردود).

## الخيار (ب) — إعادة البناء من الصفر (الأنسب الآن)

شغّل الملفين بالترتيب، في نفس محرر SQL:

1. `supabase/RESET_DATABASE.sql` — يُسقط مخطط `public` ويعيد إنشاءه وصلاحياته.
   (بعد هذه الخطوة يتعطل الموقع مؤقتًا حتى الخطوة ٢ — هذا متوقع.)
2. `supabase/FAHES_FULL_SCHEMA.sql` — يُعيد بناء كل الجداول والدوال والمُشغّلات
   والسياسات والبيانات الأولية (٢٠ ترحيلًا، ٢١٠ كيلوبايت).

هذا الخيار يطبّق أيضًا ما لم يكن مطبَّقًا على القاعدة الحيّة:

- ترحيل الدفع `20261007000000_moyasar_payments.sql`: أعمدة `payment_*` في `inspections`
  ودالة `settle_inspection_payment`.
- ترحيل `20261218000000_public_inspector_applications.sql` (نموذج التقديم العام كفاحص).

## التحقق بعد التشغيل

```sql
-- يجب أن تكون كلها 0 ما عدا system_settings = 4 و support_canned_responses = 3
select 'user_profiles' t, count(*) from public.user_profiles
union all select 'inspections', count(*) from public.inspections
union all select 'inspection_offers', count(*) from public.inspection_offers
union all select 'support_tickets', count(*) from public.support_tickets
union all select 'audit_events', count(*) from public.audit_events
union all select 'admin_audit_logs', count(*) from public.admin_audit_logs
union all select 'system_settings', count(*) from public.system_settings
union all select 'support_canned_responses', count(*) from public.support_canned_responses
order by 1;

-- يجب أن تظهر أعمدة payment_* ودالة التسوية (بعد الخيار ب)
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'inspections' and column_name like 'payment_%';

select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and proname = 'settle_inspection_payment';
```

## ملاحظات

- بعد التصفير يظهر الموقع فارغًا (لا طلبات، لا فاحصين، لا تذاكر) — هذا هو المطلوب.
- إن أردت إزالة البيانات الأولية أيضًا (`system_settings` / `support_canned_responses`)،
  احذف قسم `insert into …` من نهاية `RESET_DATA.sql` قبل تشغيله.
- ملفات Storage القديمة تبقى بلا صفوف مرتبطة بها؛ تنظيفها لاحقًا يكون من
  **Storage → inspection-media** يدويًا.
