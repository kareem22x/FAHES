-- ============================================================================
-- 21 — التوظيف وعقود الفاحصين (inspector_contracts)
-- ----------------------------------------------------------------------------
-- يمنح مالك المنصة (والمدير المصرّح) دورة توظيف كاملة: إنشاء عقد لفاحص من
-- طلب تقديم أو من قائمة الفاحصين أو يدويًّا، حفظه، إرساله، تسجيل توقيعه،
-- تفعيله، ثم إنهاؤه أو إلغاؤه — مع ترقيم تلقائي وطباعة/PDF وسجل تدقيق.
--
-- لا يحمل الجدول أي سياسة RLS: الوصول كله عبر الخادم بمفتاح الخدمة
-- (service_role) بعد `requireAdminPage()`، والقراءة/الكتابة المباشرة من
-- المتصفح ممنوعة (revoke + force row level security) — كبقية جداول اللوحة.
--
-- الترحيل idempotent — يُعاد تشغيله بلا أثر.
-- ============================================================================

create sequence if not exists public.inspector_contract_seq;

create table if not exists public.inspector_contracts (
  id                 uuid primary key default gen_random_uuid(),
  contract_number    text not null unique default (
    'CTR-' || to_char(now(), 'YYYY') || '-' ||
    lpad(nextval('public.inspector_contract_seq')::text, 4, '0')
  ),
  inspector_user_id  uuid references public.user_profiles(id) on delete set null,
  application_id     uuid,
  inspector_name     text not null check (char_length(btrim(inspector_name)) between 2 and 120),
  national_id        text not null default '',
  phone              text not null default '',
  email              text not null default '',
  city               text not null default '',
  contract_type      text not null default 'service'
                     check (contract_type in ('service', 'employment', 'trial')),
  start_date         date not null,
  end_date           date,
  fee_model          text not null default 'per_inspection'
                     check (fee_model in ('per_inspection', 'percentage', 'monthly', 'fixed')),
  fee_amount         numeric(12, 2) not null default 0 check (fee_amount >= 0),
  fee_percent        numeric(5, 2)
                     check (fee_percent is null or (fee_percent >= 0 and fee_percent <= 100)),
  cities             text[] not null default '{}',
  scope              text not null default '',
  clauses            jsonb not null default '[]'::jsonb,
  notes              text not null default '',
  status             text not null default 'draft'
                     check (status in ('draft', 'sent', 'signed', 'active', 'terminated', 'cancelled')),
  signed_at          timestamptz,
  signed_by_name     text not null default '',
  created_by         uuid references public.user_profiles(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint inspector_contracts_dates_check
    check (end_date is null or end_date >= start_date)
);

create index if not exists inspector_contracts_status_idx
  on public.inspector_contracts (status, created_at desc);

create index if not exists inspector_contracts_inspector_idx
  on public.inspector_contracts (inspector_user_id);

create index if not exists inspector_contracts_application_idx
  on public.inspector_contracts (application_id);

-- ربط اختياري بطلب التقديم إن كان جدول الطلبات موجودًا (الترحيل 20 قد لا يكون
-- مُطبَّقًا بعد؛ لا نُفشل هذا الترحيل بسببه).
do $$
begin
  if to_regclass('public.inspector_applications') is not null
     and not exists (
       select 1 from pg_constraint
       where conrelid = 'public.inspector_contracts'::regclass
         and conname = 'inspector_contracts_application_fk'
     ) then
    alter table public.inspector_contracts
      add constraint inspector_contracts_application_fk
      foreign key (application_id) references public.inspector_applications(id) on delete set null;
  end if;
end;
$$;

-- RLS: رفض افتراضيًا — الخادم وحده يقرأ ويكتب بمفتاح الخدمة.
alter table public.inspector_contracts enable row level security;
alter table public.inspector_contracts force row level security;
revoke all on public.inspector_contracts from public, anon, authenticated;
grant all on public.inspector_contracts to service_role;

revoke all on sequence public.inspector_contract_seq from public, anon, authenticated;
grant usage, select on sequence public.inspector_contract_seq to service_role;
