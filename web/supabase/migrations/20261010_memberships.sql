-- Paid Philippines version: which version an account belongs to, who is
-- subscribed, the free tier's daily search allowance, manual payment requests,
-- and admin-editable settings. Everything here is reached only through the
-- server (service role): RLS is on with no policies.

create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  region text not null default 'bd' check (region in ('bd', 'ph')),
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  plan text,
  note text,
  granted_by text,
  updated_at timestamptz not null default now()
);

create table if not exists public.search_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count int not null default 0,
  primary key (user_id, day)
);

create table if not exists public.payment_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null,
  reference text not null,
  note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by text
);
create index if not exists payment_requests_status_idx on public.payment_requests (status, created_at desc);

create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.search_usage enable row level security;
alter table public.payment_requests enable row level security;
alter table public.app_settings enable row level security;

-- Take one search from today's free allowance (Philippine day). Returns the
-- number used after this call, or -1 when the allowance is already spent.
-- One statement, so two tabs searching at once can't both slip through.
create or replace function public.use_search(p_user uuid, p_limit int)
returns int
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  d date := (now() at time zone 'Asia/Manila')::date;
  n int;
begin
  insert into public.search_usage (user_id, day, count) values (p_user, d, 1)
  on conflict (user_id, day) do update set count = search_usage.count + 1
    where search_usage.count < p_limit
  returning count into n;
  return coalesce(n, -1);
end;
$$;
revoke all on function public.use_search(uuid, int) from public, anon, authenticated;
grant execute on function public.use_search(uuid, int) to service_role;

insert into public.app_settings (key, value) values ('ph_upgrade', jsonb_build_object(
  'plans', jsonb_build_array(
    jsonb_build_object('id', '1m', 'label', '1 month', 'months', 1, 'price', ''),
    jsonb_build_object('id', '3m', 'label', '3 months', 'months', 3, 'price', ''),
    jsonb_build_object('id', '6m', 'label', '6 months', 'months', 6, 'price', ''),
    jsonb_build_object('id', '12m', 'label', '1 year', 'months', 12, 'price', '')
  ),
  'instructions', ''
)) on conflict (key) do nothing;
