-- Accuracy fixes for the admin dashboard.
-- 1. A visitor who browses first and then signs up (same browser) was counted
--    twice: once as the anonymous browser, once as the account. Every event of
--    a browser session that ever carried an account now counts as that account.
-- 2. Admin-panel page views recorded before tracking skipped /admin are ignored.
-- 3. Per-user activity is aggregated here instead of by fetching rows, which
--    the API silently caps at 1000.

create or replace function public.admin_audience(p_days integer default 30)
returns json
language sql
stable security definer
set search_path to 'public'
as $function$
  with raw as (
    select user_id, session_id, type, path, created_at
    from public.events
    where created_at > now() - make_interval(days => greatest(p_days, 30))
      and coalesce(path, '') not like '/admin%'
  ),
  sess as (
    select session_id, min(user_id::text) as uid from raw
    where user_id is not null and session_id is not null group by session_id
  ),
  ev as (
    select coalesce(r.user_id::text, s.uid, 'a:' || coalesce(r.session_id, 'unknown')) as vid,
           r.user_id, r.type, r.path, r.created_at,
           (r.created_at at time zone 'Asia/Dhaka')::date as day
    from raw r left join sess s on s.session_id = r.session_id
  ),
  su as (
    select created_at, (created_at at time zone 'Asia/Dhaka')::date as day from auth.users
  ),
  days as (
    select generate_series(
      (now() at time zone 'Asia/Dhaka')::date - (p_days - 1),
      (now() at time zone 'Asia/Dhaka')::date, interval '1 day')::date as day
  )
  select json_build_object(
    'visitors', json_build_object(
      'd1',  (select count(distinct vid) from ev where created_at > now() - interval '1 day'),
      'd7',  (select count(distinct vid) from ev where created_at > now() - interval '7 days'),
      'd30', (select count(distinct vid) from ev where created_at > now() - interval '30 days')),
    'pageviews', json_build_object(
      'd1',  (select count(*) from ev where type = 'page_view' and created_at > now() - interval '1 day'),
      'd7',  (select count(*) from ev where type = 'page_view' and created_at > now() - interval '7 days'),
      'd30', (select count(*) from ev where type = 'page_view' and created_at > now() - interval '30 days')),
    'active_users', json_build_object(
      'd1',  (select count(distinct user_id) from ev where user_id is not null and created_at > now() - interval '1 day'),
      'd7',  (select count(distinct user_id) from ev where user_id is not null and created_at > now() - interval '7 days'),
      'd30', (select count(distinct user_id) from ev where user_id is not null and created_at > now() - interval '30 days')),
    'signups', json_build_object(
      'total', (select count(*) from su),
      'd1',  (select count(*) from su where created_at > now() - interval '1 day'),
      'd7',  (select count(*) from su where created_at > now() - interval '7 days'),
      'd30', (select count(*) from su where created_at > now() - interval '30 days')),
    'events', json_build_object(
      'total', (select count(*) from public.events where coalesce(path, '') not like '/admin%'),
      'd1',  (select count(*) from ev where created_at > now() - interval '1 day'),
      'd7',  (select count(*) from ev where created_at > now() - interval '7 days')),
    'daily', (
      select coalesce(json_agg(json_build_object(
        'day', to_char(d.day, 'MM-DD'),
        'visitors',  (select count(distinct vid) from ev where ev.day = d.day),
        'pageviews', (select count(*) from ev where ev.day = d.day and type = 'page_view'),
        'events',    (select count(*) from ev where ev.day = d.day),
        'signups',   (select count(*) from su where su.day = d.day)
      ) order by d.day), '[]'::json) from days d),
    'by_type', (
      select coalesce(json_agg(json_build_object('key', type, 'count', n) order by n desc), '[]'::json)
      from (select type, count(*) as n from ev where created_at > now() - interval '7 days' group by type) t),
    'top_pages', (
      select coalesce(json_agg(json_build_object('key', path, 'count', n) order by n desc), '[]'::json)
      from (select coalesce(path, '/') as path, count(*) as n from ev
            where type = 'page_view' and created_at > now() - interval '7 days'
            group by 1 order by n desc limit 8) t)
  );
$function$;

create or replace function public.admin_live(p_minutes int default 5)
returns json
language sql
stable security definer
set search_path to 'public'
as $$
  with sess as (
    select session_id, min(user_id::text) as uid from public.events
    where user_id is not null and session_id is not null and created_at > now() - interval '1 day'
    group by session_id
  ),
  ev as (
    select coalesce(e.user_id::text, s.uid, 'a:' || coalesce(e.session_id, 'unknown')) as vid,
           coalesce(e.user_id::text, s.uid) as uid, e.path, e.created_at
    from public.events e left join sess s on s.session_id = e.session_id
    where e.created_at > now() - make_interval(mins => greatest(p_minutes, 1))
      and coalesce(e.path, '') not like '/admin%'
  ),
  last as (
    select distinct on (vid) vid, coalesce(path, '/') as path from ev order by vid, created_at desc
  )
  select json_build_object(
    'minutes', greatest(p_minutes, 1),
    'visitors', (select count(*) from last),
    'users', (select count(distinct uid) from ev where uid is not null),
    'pages', (
      select coalesce(json_agg(json_build_object('key', path, 'count', n) order by n desc), '[]'::json)
      from (select path, count(*) as n from last group by path order by n desc limit 5) t)
  );
$$;

create or replace function public.admin_user_activity()
returns table (user_id uuid, events bigint, last_active timestamptz)
language sql
stable security definer
set search_path to 'public'
as $$
  select user_id, count(*) filter (where created_at > now() - interval '30 days'), max(created_at)
  from public.events where user_id is not null group by user_id;
$$;
revoke all on function public.admin_user_activity() from public, anon, authenticated;
grant execute on function public.admin_user_activity() to service_role;
