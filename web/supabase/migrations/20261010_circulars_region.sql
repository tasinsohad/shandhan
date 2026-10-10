-- Circulars now belong to a version of the site: Bangladesh (free) or Philippines (paid).
alter table public.circulars add column if not exists region text not null default 'bd' check (region in ('bd', 'ph'));
create index if not exists circulars_region_idx on public.circulars (region, published_at desc);
