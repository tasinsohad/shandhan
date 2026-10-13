-- Referral programme for the paid Philippines version: every account gets a
-- share link; when someone signs up through it (and, later, pays for a
-- subscription) the sharer earns a reward the admin sets. Rewards are paid out
-- by hand, like subscriptions, and recorded here. Reached only through the
-- server (service role): RLS is on with no policies.

create table if not exists public.referral_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);

-- One row per referred account (an account can be referred only once).
create table if not exists public.referrals (
  id bigint generated always as identity primary key,
  referrer_id uuid not null references auth.users (id) on delete cascade,
  referred_id uuid not null unique references auth.users (id) on delete cascade,
  signup_reward numeric(10, 2) not null default 0,
  paid_reward numeric(10, 2) not null default 0,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  check (referrer_id <> referred_id)
);
create index if not exists referrals_referrer_idx on public.referrals (referrer_id, created_at desc);

-- Rewards the admin has paid out to a referrer.
create table if not exists public.referral_payouts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  note text,
  paid_by text,
  created_at timestamptz not null default now()
);
create index if not exists referral_payouts_user_idx on public.referral_payouts (user_id, created_at desc);

alter table public.referral_codes enable row level security;
alter table public.referrals enable row level security;
alter table public.referral_payouts enable row level security;

insert into public.app_settings (key, value) values ('ph_referral', jsonb_build_object(
  'enabled', true,
  'currency', '₱',
  'signupReward', 0,
  'subscribeReward', 0,
  'note', ''
)) on conflict (key) do nothing;
