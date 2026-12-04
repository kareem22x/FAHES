-- ============================================================================
-- 19 — البث المباشر: الفاحصون القريبون والطلبات الفورية
-- ----------------------------------------------------------------------------
-- هذا الملف يضيف الطبقة التي تعمل عليها شاشة `/live` في الإنتاج:
--
--   inspectors            امتداد 1:1 لحساب الفاحص، يحمل موقعه الجغرافي الحيّ
--   inspection_requests   طلب فوري بحالات خمس، مستقل عن جدول `inspections`
--   accept_inspection_job قبول ذرّي: أول فاحص فقط يفوز بالطلب
--   nearby_inspectors     الفاحصون المتاحون داخل نطاق، بترتيب المسافة
--
-- ⚠️ لماذا جدول جديد ولا نستخدم `inspections`؟
-- `inspections` هو مسار المزايدة (فاحصون يقدّمون عروضًا، والعميل يختار).
-- البث المباشر مسار مختلف: طلب واحد يُعرض على فاحص واحد، وأول من يقبل يأخذه.
-- خلط المسارين في جدول واحد كان سيُفسد دلالة `inspection_offers` ويجعل كل
-- استعلام في اللوحة يفحص حالات لا تخصّه. الفصل هنا مقصود.
--
-- خريطة الحالات بين الواجهة والقاعدة (لا تُغيَّر إحداهما بمعزل عن الأخرى):
--   searching  → pending
--   en_route   → accepted
--   inspecting → in_progress
--   completed  → completed
--   cancelled  → cancelled
--
-- كل شيء idempotent: آمن لإعادة التشغيل على قاعدة قائمة.
-- ============================================================================


-- ═══════════════════════════════════════════════════════════ 1. PostGIS
-- Supabase تضع الامتدادات في مخطط `extensions` لا في `public`، حتى لا تلوّث
-- مساحة الأسماء المشتركة. كل إشارة إلى `geography` أو دوال `ST_*` أدناه
-- مقيَّدة بالمخطط صراحةً، لأن دوال هذا الملف تعمل بـ`search_path = ''`.
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;

-- إن كان PostGIS مثبَّتًا في مخطط آخر فلن يعمل `extensions.geography`، والرسالة
-- الافتراضية ستكون غامضة. نرفع رسالة صريحة بدلًا من ذلك.
do $$
begin
  if to_regtype('extensions.geography') is null then
    raise exception
      'PostGIS must be installed in the extensions schema (found elsewhere or missing)';
  end if;
end;
$$;


-- ═══════════════════════════════════════════ 2. ملف الفاحص الميداني
-- الجدول امتداد لحساب موجود، لا حساب جديد. الهوية والاعتماد والتوفّر تبقى في
-- `user_profiles` (مصدر الحقيقة الوحيد)، وهنا فقط ما يخصّ الإرسال:
-- الموقع اللحظي، حداثته، دقّته، وبيانات المركبة التي يظهر بها في الخريطة.
create table if not exists public.inspectors (
  id uuid primary key references public.user_profiles(id) on delete cascade,

  -- geography لا geometry: المسافات هنا تُقاس بالأمتار على سطح الأرض مباشرة،
  -- بلا حاجة إلى اختيار SRID أو تحويل في كل استعلام.
  location extensions.geography(Point, 4326),
  location_accuracy_m double precision check (location_accuracy_m >= 0),
  location_heading double precision check (location_heading between 0 and 360),
  last_location_at timestamptz,

  rating numeric(2,1) not null default 5.0 check (rating between 0 and 5),

  vehicle_make text,
  vehicle_model text,
  vehicle_year integer check (vehicle_year between 1950 and 2100),
  vehicle_plate text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- فهرس GiST هو ما يجعل `ST_DWithin` و`<->` بحثًا مباشرًا بدل مسح كامل.
-- بدونه يصبح استعلام «الفاحصون القريبون» خطيًّا مع كل زيادة في الأسطول.
create index if not exists inspectors_location_gix
  on public.inspectors using gist (location);


-- ═════════════════════════════════════════════════ 3. الطلب الفوري
create table if not exists public.inspection_requests (
  id text primary key,
  reference text not null unique,

  customer_id uuid not null references public.user_profiles(id) on delete restrict,
  customer_name text not null default '',
  customer_phone text not null default '',

  package_id text not null check (package_id in ('full', 'body')),
  package_name text not null,
  price numeric(10,2) not null check (price > 0),

  -- { make, model, year, plate } — تُحفظ كنسخة وقت الطلب، لأن المركبة قد
  -- تُعدَّل لاحقًا ولا يجوز أن يتغيّر سجل فحص قديم تبعًا لذلك.
  vehicle jsonb not null check (jsonb_typeof(vehicle) = 'object'),

  city text not null,
  address text not null default '',
  location extensions.geography(Point, 4326),

  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'in_progress', 'completed', 'cancelled')),

  -- لقطة الفاحص وقت القبول: الاسم والهاتف والتقييم والمركبة تُثبَّت هنا،
  -- فتبقى تفاصيل الطلب مقروءة حتى لو تغيّر ملف الفاحص بعد أسابيع.
  inspector_id uuid references public.user_profiles(id) on delete restrict,
  inspector_name text,
  inspector_phone text,
  inspector_rating numeric(2,1),
  inspector_car text,

  checklist jsonb not null default
    '{"engine": false, "transmission": false, "suspension": false, "electrical": false, "body": false}'::jsonb,
  -- بيانات وصفية فقط. الصور نفسها ترفع إلى Storage؛ تخزين data URL في صف
  -- قاعدة بيانات يضخّم الجدول مئات الأضعاف ويُبطئ كل نسخ احتياطي.
  photos jsonb not null default '[]'::jsonb check (jsonb_typeof(photos) = 'array'),
  report jsonb,

  accepted_at timestamptz,
  eta_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- لا طلب مقبول أو منتهٍ بلا فاحص. الحالة `pending` وحدها بلا فاحص.
  constraint inspection_requests_inspector_required
    check (status in ('pending', 'cancelled') or inspector_id is not null)
);

-- لوحة الطلبات المفتوحة، وطلبات العميل، وملف الفاحص، كلها استعلامات مباشرة.
create index if not exists inspection_requests_status_created_idx
  on public.inspection_requests (status, created_at desc);

create index if not exists inspection_requests_customer_idx
  on public.inspection_requests (customer_id, created_at desc);

create index if not exists inspection_requests_city_status_idx
  on public.inspection_requests (city, status)
  where status = 'pending';

create index if not exists inspection_requests_inspector_active_idx
  on public.inspection_requests (inspector_id, status)
  where inspector_id is not null and status in ('accepted', 'in_progress');

-- فاحص واحد لا يعمل على طلبين في اللحظة نفسها. القفل في الدالة يمنع السباق،
-- وهذا الفهرس يمنعه حتى لو كُتب الصف مباشرةً بـSQL خارج الدالة.
create unique index if not exists inspection_requests_one_active_per_inspector_idx
  on public.inspection_requests (inspector_id)
  where inspector_id is not null and status in ('accepted', 'in_progress');


-- ═══════════════════════════════════ 4. حراسة الحالات وطوابع الوقت
-- القيود الحالية تمنع حالة غير معروفة، لكنها لا تمنع الانتقال من `completed`
-- إلى `pending` ولا تحدّث الطوابع الزمنية. هذا المُشغّل يفعل الاثنين:
--   (أ) جدول انتقالات صريح — أي قفزة غير مسموحة ترفض بـ23514.
--   (ب) تعبئة `accepted_at` / `started_at` / `completed_at` / `cancelled_at`
--       لحظة الانتقال فقط، فتصبح هذه الطوابع دقيقة بلا اعتماد على العميل.
create or replace function public.inspection_requests_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  allowed text[];
begin
  if new.status is distinct from old.status then
    allowed := case old.status
      when 'pending'     then array['accepted', 'cancelled']
      when 'accepted'    then array['in_progress', 'cancelled']
      when 'in_progress' then array['completed', 'cancelled']
      else array[]::text[]
    end;

    if new.status <> all (allowed) then
      raise exception 'illegal inspection request transition: % → %', old.status, new.status
        using errcode = 'check_violation';
    end if;

    case new.status
      when 'accepted' then
        new.accepted_at := coalesce(new.accepted_at, now());
        if new.inspector_id is null then
          raise exception 'an accepted inspection request must name its inspector'
            using errcode = 'check_violation';
        end if;
      when 'in_progress' then
        new.started_at := coalesce(new.started_at, now());
      when 'completed' then
        new.completed_at := coalesce(new.completed_at, now());
      when 'cancelled' then
        new.cancelled_at := coalesce(new.cancelled_at, now());
      else
        null;
    end case;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists inspection_requests_guard on public.inspection_requests;
create trigger inspection_requests_guard
  before update on public.inspection_requests
  for each row execute function public.inspection_requests_guard();


-- ═══════════════════════════════ 5. القبول الذرّي — أول فاحص يفوز
/**
 * تحاول كل الواجهات استدعاء هذه الدالة عند قبول عرض. الضمانة المطلوبة:
 * مهما وصلت طلبات القبول متزامنة، ينجح واحد فقط.
 *
 * كيف تُضمن؟
 *   1. `for update` على صف الطلب: أول معاملة تحصل على القفل، والباقي ينتظر.
 *      عند استيقاظه يرى الحالة `accepted` لا `pending` فينسحب فورًا.
 *   2. `for update` على صف الفاحص: يمثّل كل فاحص بدوره. القبول بلا هذا القفل
 *      كان يسمح لفاحص واحد بقبول طلبين مختلفين في اللحظة نفسها (كل معاملة
 *      تقفل صف طلب مختلف، فلا تتصادمان).
 *   3. فهرس فريد جزئي على الطلبات النشطة، كخط دفاع أخير أمام SQL المباشر.
 *
 * `already_accepted` ليست خطأ: إعادة المحاولة بعد انقطاع شبكة يجب أن تكون
 * آمنة، ولذلك يعيد الطلب نفسه بدل رفضه بـ`closed`.
 *
 * الأهلية تُفحص عبر `public.inspector_is_eligible` — نفس الدالة التي تحكم
 * مسار المزايدة. لا نكرّر شروط الاعتماد والتوفّر والمدينة هنا، كي لا ينحرف
 * مساران في تقييم الحساب نفسه.
 */
create or replace function public.accept_inspection_job(
  p_request_id text,
  p_inspector_id uuid,
  p_eta_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  request public.inspection_requests%rowtype;
  profile public.user_profiles%rowtype;
  inspector public.inspectors%rowtype;
  active_request_id text;
  inspector_car text;
begin
  select * into request
    from public.inspection_requests
    where id = p_request_id
    for update;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  -- إعادة محاولة من الفاحص نفسه بعد أن نجح القبول: ليست سباقًا.
  if request.status = 'accepted' and request.inspector_id = p_inspector_id then
    return jsonb_build_object(
      'status', 'already_accepted',
      'request', to_jsonb(request)
    );
  end if;

  if request.status <> 'pending' then
    return jsonb_build_object('status', 'closed', 'requestStatus', request.status);
  end if;

  select * into profile
    from public.user_profiles
    where id = p_inspector_id
    for update;

  if not found then
    return jsonb_build_object('status', 'unknown_inspector');
  end if;

  if not public.inspector_is_eligible(p_inspector_id, request.city, null) then
    return jsonb_build_object('status', 'forbidden');
  end if;

  select id into active_request_id
    from public.inspection_requests
    where inspector_id = p_inspector_id
      and status in ('accepted', 'in_progress')
    limit 1;

  if active_request_id is not null then
    return jsonb_build_object('status', 'busy', 'activeRequestId', active_request_id);
  end if;

  select * into inspector from public.inspectors where id = p_inspector_id;
  inspector_car := nullif(btrim(concat_ws(' ', inspector.vehicle_make, inspector.vehicle_model)), '');

  update public.inspection_requests
     set status = 'accepted',
         inspector_id = p_inspector_id,
         inspector_name = profile.name,
         inspector_phone = profile.phone,
         inspector_rating = inspector.rating,
         inspector_car = inspector_car,
         eta_at = p_eta_at
   where id = p_request_id
   returning * into request;

  return jsonb_build_object(
    'status', 'ok',
    'request', to_jsonb(request),
    'inspector', jsonb_build_object(
      'id', p_inspector_id,
      'name', profile.name,
      'phone', profile.phone,
      'rating', inspector.rating,
      'car', inspector_car
    )
  );
end;
$$;


-- ═════════════════════════════════ 6. الفاحصون القريبون من نقطة
/**
 * يُرجع الفاحصين المعتمدين المتاحين داخل نصف قطر، مرتّبين بالأقرب.
 *
 * الدالة لا تُرجع رقم الهاتف: خريطة العميل تعرض الاسم والتقييم والمسافة فقط،
 * والهاتف لا يُكشف إلا بعد قبول الطلب. أي واجهة تحتاجه تقرأه من الطلب نفسه.
 *
 * إحداثيات غير صالحة تُرجع مجموعة فارغة بدل خطأ: الأصل هنا شرط على CTE،
 * فلا صفوف إن كان `p_lat` أو `p_lng` خارج النطاق أو NULL.
 */
create or replace function public.nearby_inspectors(
  p_lat double precision,
  p_lng double precision,
  p_radius_m double precision default 5000,
  p_limit integer default 20
)
returns table (
  inspector_id uuid,
  full_name text,
  rating numeric(2,1),
  vehicle text,
  distance_m double precision,
  latitude double precision,
  longitude double precision,
  last_location_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with origin as (
    select extensions.st_setsrid(
             extensions.st_makepoint(p_lng, p_lat), 4326
           )::extensions.geography as point
    where p_lat between -90 and 90
      and p_lng between -180 and 180
  )
  select
    i.id,
    p.name,
    i.rating,
    nullif(btrim(concat_ws(' ', i.vehicle_make, i.vehicle_model)), ''),
    extensions.st_distance(i.location, origin.point),
    extensions.st_y(i.location::extensions.geometry),
    extensions.st_x(i.location::extensions.geometry),
    i.last_location_at
  from public.inspectors i
  join public.user_profiles p on p.id = i.id
  cross join origin
  where i.location is not null
    and p.inspector_status = 'approved'
    and p.is_online
    and extensions.st_dwithin(
          i.location,
          origin.point,
          -- حد أعلى 100 كم يمنع استعلامًا بنصف قطر كوكبي من خدمة عامة.
          greatest(100, least(coalesce(p_radius_m, 5000), 100000))
        )
  order by extensions.st_distance(i.location, origin.point) asc
  limit greatest(1, least(coalesce(p_limit, 20), 100));
$$;


-- ══════════════════════════════════════════════════════════ 7. الصلاحيات
-- المنصّة لا تستخدم مفتاح anon إطلاقًا؛ كل وصول يمرّ بـservice_role من الخادم.
-- RLS مفعّلة ومفروضة وسياسة رفض صريحة، حتى لو أُضيف مفتاح عام يومًا.
alter table public.inspectors enable row level security;
alter table public.inspectors force row level security;
alter table public.inspection_requests enable row level security;
alter table public.inspection_requests force row level security;

revoke all on table public.inspectors from public, anon, authenticated;
revoke all on table public.inspection_requests from public, anon, authenticated;
grant all on table public.inspectors to service_role;
grant all on table public.inspection_requests to service_role;

do $$
declare
  tbl text;
begin
  foreach tbl in array array['inspectors', 'inspection_requests']
  loop
    execute format('drop policy if exists %I_deny_all on public.%I', tbl, tbl);
    execute format(
      'create policy %I_deny_all on public.%I as restrictive for all to anon, authenticated using (false) with check (false)',
      tbl, tbl
    );
  end loop;
end;
$$;

do $$
declare
  sig text;
  fns text[] := array[
    'public.accept_inspection_job(text, uuid, timestamp with time zone)',
    'public.nearby_inspectors(double precision, double precision, double precision, integer)'
  ];
begin
  foreach sig in array fns
  loop
    if to_regprocedure(sig) is null then
      raise notice 'skipping missing function: %', sig;
      continue;
    end if;
    execute format('revoke all on function %s from public, anon, authenticated', sig);
    execute format('grant execute on function %s to service_role', sig);
  end loop;
end;
$$;


-- ═════════════════════════════════════════ 8. Realtime — مشروط بوجوده
-- Supabase تنشئ منشور `supabase_realtime` مسبقًا. نضيف جدول الطلبات فقط:
-- تغيّر الحالة هو ما تحتاجه الشاشتان، أما مواقع الفاحصين فتتحدّث بمعدل أعلى
-- ولا يصلح بثّها صفًّا بصف عبر المنشور نفسه.
--
-- ملاحظة معمارية: مع RLS المفعّلة بلا سياسة قراءة، لن يستقبل عميل anon/authenticated
-- أي صف. إضافة الجدول هنا تجهّز المسار لعميل مُصادَق لاحقًا ولا تفتح شيئًا الآن.
do $$
begin
  if exists (
    select 1 from pg_catalog.pg_publication
     where pubname = 'supabase_realtime'
       and not puballtables
  ) and not exists (
    select 1 from pg_catalog.pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'inspection_requests'
  ) then
    execute 'alter publication supabase_realtime add table public.inspection_requests';
  end if;
end;
$$;


-- ══════════════════════════════════════════════ 9. التحقق الذاتي
do $$
declare
  n_inspectors integer;
  n_requests integer;
  postgis_version text;
begin
  select count(*) into n_inspectors from public.inspectors;
  select count(*) into n_requests from public.inspection_requests;
  select extversion into postgis_version from pg_extension where extname = 'postgis';

  raise notice 'postgis: %, inspectors: %, inspection_requests: %',
    postgis_version, n_inspectors, n_requests;
end;
$$;
