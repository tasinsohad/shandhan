-- Track which circulars have been pushed to notification channels (Telegram),
-- so new ones are broadcast once and the backlog isn't re-sent.

alter table public.circulars add column if not exists notified_at timestamptz;

create index if not exists circulars_notify_idx
  on public.circulars (notified_at) where notified_at is null;
