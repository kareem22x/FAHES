-- ============================================================================
-- 18 — طلبات الانضمام كفاحص عبر البريد الإلكتروني والجوال (بدون حساب)
-- ----------------------------------------------------------------------------
-- التوظيف صار يستقبل الطلب من أي زائر يعبّي: الاسم · البريد · الجوال · الهوية
-- · الخبرة · المدن. لا يُنشأ حساب Clerk وقت التقديم، ولا كلمة سر ولا OTP.
--
-- التغييرات:
--   1. `inspector_applications.user_id` يصبح nullable (طلب بلا حساب بعد).
--   2. مفتاح أساسي جديد `id uuid` بدل `user_id`، مع قيد unique على user_id
--      ليبقى `on conflict (user_id)` في دالة الطلب القديمة صالحًا.
--   3. أعمدة: email · status (pending/approved/rejected) · reviewed_at ·
--      reviewed_by · decision_note.
--   4. دالة `submit_public_inspector_application(...)` للطلبات المجهولة.
--
-- الترحيل idempotent — يُعاد تشغيله بلا أثر.
-- ============================================================================

alter table public.inspector_applications
  add column if not exists id uuid default gen_random_uuid(),
  add column if not exists email text,
  add column if not exists status text not null default 'pending',
  add column if not exists reviewed_at timestamptz,
  add column if not exists reviewed_by uuid references public.user_profiles(id) on delete set null,
  add column if not exists decision_note text not null default '';

-- تعبئة id للصفوف القديمة إن وُجدت (العمود الجديد بقيمة افتراضية متطايرة
-- يملأ الصفوف الموجودة تلقائيًا في PG 11+، وهذا احتياط فقط).
update public.inspector_applications set id = gen_random_uuid() where id is null;

do $$
begin
  -- المفتاح الأساسي القديم على user_id يمنع أكثر من طلب بلا حساب (NULL متعدد
  -- مسموح في unique لا في primary key)، فنستبدله بمفتاح على id.
  if exists (
    select 1
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any(c.conkey)
    where c.conrelid = 'public.inspector_applications'::regclass
      and c.contype = 'p'
      and a.attname = 'user_id'
  ) then
    alter table public.inspector_applications drop constraint inspector_applications_pkey;
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.inspector_applications'::regclass and contype = 'p'
  ) then
    alter table public.inspector_applications alter column id set not null;
    alter table public.inspector_applications add primary key (id);
  end if;

  alter table public.inspector_applications alter column user_id drop not null;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.inspector_applications'::regclass
      and conname = 'inspector_applications_user_id_key'
  ) then
    alter table public.inspector_applications
      add constraint inspector_applications_user_id_key unique (user_id);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.inspector_applications'::regclass
      and conname = 'inspector_applications_status_check'
  ) then
    alter table public.inspector_applications
      add constraint inspector_applications_status_check
      check (status in ('pending', 'approved', 'rejected'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.inspector_applications'::regclass
      and conname = 'inspector_applications_email_format'
  ) then
    alter table public.inspector_applications
      add constraint inspector_applications_email_format
      check (email is null or email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');
  end if;
end;
$$;

create index if not exists inspector_applications_email_idx
  on public.inspector_applications (lower(email));

create index if not exists inspector_applications_status_idx
  on public.inspector_applications (status, submitted_at desc);

-- الدالة القديمة (المستخدم المسجّل): تُستبدل لتحدّث status إلى pending عند
-- إعادة التقديم بعد الرفض، ولتحفظ البريد إن مُرّر.
drop function if exists public.submit_inspector_application(
  uuid, text, text, text, smallint, smallint, text, boolean, text, text[], text[], text, boolean, text
);

create or replace function public.submit_inspector_application(
  p_user_id            uuid,
  p_full_name          text,
  p_national_id        text,
  p_phone              text,
  p_age                smallint,
  p_experience_years   smallint,
  p_experience_details text,
  p_has_certificates   boolean,
  p_qualification      text,
  p_cities             text[],
  p_specialties        text[],
  p_availability       text,
  p_has_equipment      boolean,
  p_notes              text,
  p_email              text
)
returns setof public.user_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile public.user_profiles%rowtype;
  normalized_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
begin
  select * into profile
    from public.user_profiles
    where id = p_user_id
    for update;

  if not found or profile.role = 'admin' then
    raise exception 'Inspector application is not allowed for this account';
  end if;

  if profile.phone is null or profile.inspector_status not in ('none', 'pending', 'rejected') then
    raise exception 'Inspector application cannot be submitted in the current account state';
  end if;

  insert into public.inspector_applications (
    user_id, full_name, email, national_id, phone, age,
    experience_years, experience_details, has_certificates, qualification,
    cities, specialties, availability, has_equipment, notes, status, submitted_at
  ) values (
    p_user_id, p_full_name, normalized_email, p_national_id, p_phone, p_age,
    p_experience_years, p_experience_details, p_has_certificates, p_qualification,
    p_cities, p_specialties, p_availability, p_has_equipment, p_notes, 'pending', now()
  )
  on conflict (user_id) do update set
    full_name = excluded.full_name,
    email = coalesce(excluded.email, public.inspector_applications.email),
    national_id = excluded.national_id,
    phone = excluded.phone,
    age = excluded.age,
    experience_years = excluded.experience_years,
    experience_details = excluded.experience_details,
    has_certificates = excluded.has_certificates,
    qualification = excluded.qualification,
    cities = excluded.cities,
    specialties = excluded.specialties,
    availability = excluded.availability,
    has_equipment = excluded.has_equipment,
    notes = excluded.notes,
    status = 'pending',
    reviewed_at = null,
    reviewed_by = null,
    decision_note = '',
    submitted_at = excluded.submitted_at;

  update public.user_profiles
    set inspector_status = 'pending'
    where id = p_user_id
    returning * into profile;

  insert into public.audit_events (actor_id, event_type, resource_type, resource_id)
  values (p_user_id, 'inspector.application_submitted', 'user', p_user_id::text);

  return next profile;
end;
$$;

do $$
begin
  if to_regprocedure('public.submit_inspector_application(uuid, text, text, text, smallint, smallint, text, boolean, text, text[], text[], text, boolean, text, text)') is not null then
    revoke all on function public.submit_inspector_application(uuid, text, text, text, smallint, smallint, text, boolean, text, text[], text[], text, boolean, text, text)
      from public, anon, authenticated;
    grant execute on function public.submit_inspector_application(uuid, text, text, text, smallint, smallint, text, boolean, text, text[], text[], text, boolean, text, text)
      to service_role;
  end if;
end;
$$;

-- ============================================================================
-- الدالة الجديدة: تقديم طلب من زائر بلا حساب (بريد + جوال)
-- ============================================================================

create or replace function public.submit_public_inspector_application(
  p_full_name          text,
  p_email              text,
  p_phone              text,
  p_national_id        text,
  p_age                smallint,
  p_experience_years   smallint,
  p_experience_details text,
  p_has_certificates   boolean,
  p_qualification      text,
  p_cities             text[],
  p_specialties        text[],
  p_availability       text,
  p_has_equipment      boolean,
  p_notes              text
)
returns setof public.inspector_applications
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(coalesce(p_email, '')));
  normalized_phone text := btrim(coalesce(p_phone, ''));
  existing public.inspector_applications%rowtype;
  row_out public.inspector_applications%rowtype;
begin
  if normalized_email !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid_email';
  end if;

  -- بريد قدّم سابقًا: الطلب المعلّق أو المعتمد يمنع تكرارًا، والمرفوض يُعاد
  -- استخدام صفّه بدل تكديس طلبات لنفس الشخص.
  select * into existing
    from public.inspector_applications
    where lower(coalesce(email, '')) = normalized_email
    order by submitted_at desc
    limit 1
    for update;

  if found then
    if existing.status in ('pending', 'approved') then
      raise exception 'application_exists';
    end if;

    update public.inspector_applications
      set full_name = p_full_name,
          phone = normalized_phone,
          national_id = p_national_id,
          age = p_age,
          experience_years = p_experience_years,
          experience_details = p_experience_details,
          has_certificates = p_has_certificates,
          qualification = p_qualification,
          cities = p_cities,
          specialties = p_specialties,
          availability = p_availability,
          has_equipment = p_has_equipment,
          notes = p_notes,
          status = 'pending',
          reviewed_at = null,
          reviewed_by = null,
          decision_note = '',
          submitted_at = now()
      where id = existing.id
      returning * into row_out;
    return next row_out;
    return;
  end if;

  if exists (
    select 1 from public.inspector_applications
    where phone = normalized_phone and status in ('pending', 'approved')
  ) then
    raise exception 'phone_in_use';
  end if;

  if exists (
    select 1 from public.inspector_applications
    where national_id = p_national_id and status in ('pending', 'approved')
  ) then
    raise exception 'national_id_in_use';
  end if;

  insert into public.inspector_applications (
    user_id, full_name, email, national_id, phone, age,
    experience_years, experience_details, has_certificates, qualification,
    cities, specialties, availability, has_equipment, notes, status, submitted_at
  ) values (
    null, p_full_name, normalized_email, p_national_id, normalized_phone, p_age,
    p_experience_years, p_experience_details, p_has_certificates, p_qualification,
    p_cities, p_specialties, p_availability, p_has_equipment, p_notes, 'pending', now()
  )
  returning * into row_out;

  return next row_out;
end;
$$;

do $$
begin
  if to_regprocedure('public.submit_public_inspector_application(text, text, text, text, smallint, smallint, text, boolean, text, text[], text[], text, boolean, text)') is not null then
    revoke all on function public.submit_public_inspector_application(text, text, text, text, smallint, smallint, text, boolean, text, text[], text[], text, boolean, text)
      from public, anon, authenticated;
    grant execute on function public.submit_public_inspector_application(text, text, text, text, smallint, smallint, text, boolean, text, text[], text[], text, boolean, text)
      to service_role;
  end if;
end;
$$;
