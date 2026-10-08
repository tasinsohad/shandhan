-- Who is on the site right now: distinct visitors with any event in the last
-- p_minutes, and the page each of them was last on. Service-role only.
create or replace function public.admin_live(p_minutes int default 5)
returns json
language sql
stable security definer
set search_path to 'public'
as $$
  with ev as (
    select coalesce(user_id::text, 'a:' || coalesce(session_id, 'unknown')) as vid,
           user_id, type, path, created_at
    from public.events
    where created_at > now() - make_interval(mins => greatest(p_minutes, 1))
  ),
  last as (
    select distinct on (vid) vid, coalesce(path, '/') as path from ev order by vid, created_at desc
  )
  select json_build_object(
    'minutes', greatest(p_minutes, 1),
    'visitors', (select count(*) from last),
    'users', (select count(distinct user_id) from ev where user_id is not null),
    'pages', (
      select coalesce(json_agg(json_build_object('key', path, 'count', n) order by n desc), '[]'::json)
      from (select path, count(*) as n from last group by path order by n desc limit 5) t)
  );
$$;
revoke all on function public.admin_live(int) from public, anon, authenticated;
grant execute on function public.admin_live(int) to service_role;
