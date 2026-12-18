-- ============================================================================
--  فاحص — إسقاط مخطط public بالكامل (تصفير من الصفر)
--  FAHES — drop and recreate `public` for a from-scratch rebuild
-- ----------------------------------------------------------------------------
--  ⚠️  الخطوة ١ من ٢ فقط. بعد تشغيل هذا الملف **سيتعطل الموقع** حتى تشغّل
--      الملف الثاني: `supabase/FAHES_FULL_SCHEMA.sql` (يُعيد بناء كل الجداول
--      والدوال والسياسات والبيانات الأولية، ويطبّق أيضًا ترحيل الدفع Moyasar
--      وأعمدة `payment_*` ودالة `settle_inspection_payment` وترحيل
--      `20261218000000_public_inspector_applications.sql`).
--
--  ⚠️  لا يمكن التراجع. خذ نسخة احتياطية أولًا من:
--      Supabase Dashboard → Database → Backups
--
--  ℹ️  لا يمسّ:
--      • Supabase Storage (ملفات الوسائط والمرفقات تبقى كما هي).
--      • مستخدمي Clerk.
--      • مخططات auth / storage / extensions (امتداد PostGIS يبقى مثبتًا).
--
--  ▶️  الخطوات في محرر SQL:
--        1. الصق هذا الملف كاملًا ثم Run.
--        2. افتح supabase/FAHES_FULL_SCHEMA.sql والصقه كاملًا ثم Run.
-- ============================================================================

drop schema if exists public cascade;
create schema public;

-- Supabase grants that exist on a fresh project. The schema itself applies
-- RLS deny-by-default and grants table access to service_role only.
grant usage on schema public to anon, authenticated, service_role;
grant all on schema public to postgres, service_role;

alter default privileges in schema public grant all on tables to postgres, service_role;
alter default privileges in schema public grant all on sequences to postgres, service_role;
alter default privileges in schema public grant all on functions to postgres, service_role;
