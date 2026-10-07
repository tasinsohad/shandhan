-- Bangladesh job-circular tracking table.
-- Populated on a schedule by /api/cron/circulars (service-role writes);
-- read publicly by the /circulars feed via RLS.

create table if not exists public.circulars (
  id bigint generated always as identity primary key,
  source text not null,
  source_ref text not null,
  title text not null,
  organization text,
  type text not null default 'other',
  location text,
  deadline date,
  published_at timestamptz,
  apply_link text not null,
  image_url text,
  excerpt text,
  first_seen_at timestamptz not null default now(),
  unique (source, source_ref)
);

alter table public.circulars enable row level security;

drop policy if exists circulars_public_read on public.circulars;
create policy circulars_public_read on public.circulars for select using (true);

grant select on public.circulars to anon, authenticated;

create index if not exists circulars_feed_idx on public.circulars (published_at desc nulls last, first_seen_at desc);
create index if not exists circulars_prune_idx on public.circulars (deadline, first_seen_at);
create index if not exists circulars_type_idx on public.circulars (type, published_at desc nulls last);
