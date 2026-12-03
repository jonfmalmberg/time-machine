-- 011_admin_usage_fixes.sql
-- Fixes to the owner's Usage page, found on 2 Dec 2026 by reading the live numbers:
--
--   1. Time per visit was the time between a visit's first and last row, so a
--      tab left open counted for hours (one visit: 13 hours). It is now the
--      time in use: the gaps between batches of rows, leaving out any gap over
--      five minutes; the page's own count of seconds on screen may add at
--      most five minutes to that.
--   2. Days were UTC days, so an evening in the owner's time zone fell on the
--      next day. admin_usage_series takes the time zone's name (tz).
--   3. Nearly every visit was the owner's own. Both functions take
--      others_only: when true, the owner account's rows are left out, and so
--      are visits made without signing in on a device the owner has signed in
--      on before (the page marks those from this release on; older ones
--      cannot be told apart).
--
-- The functions are replaced; they read and count, and nothing here deletes
-- or changes data. A page that still calls them with days alone gets the
-- same answer as before, apart from fix 1. Owner only, as before.
-- Run once per project, after 010 (dev) or 009 (prod; 010 is for dev only).

drop function public.admin_usage(int);
drop function public.admin_usage_raw(int);
drop function public.admin_usage_series(int);
drop function public.admin_usage_series_raw(int);

create function public.admin_usage_raw(days int, others_only boolean)
returns json
language sql
stable
security definer
set search_path = ''
as $$
with w as (select greatest(1, least(coalesce(days, 14), 90)) as d),
own as (select id from public.profiles where role = 'owner'),
-- visits made on a device where the owner has signed in before (the page marks them) while not signed in
mine as (select distinct a.session from public.anon_events a where a.action = 'session' and a.ref->>'own' = '1'),
u as (
  select 'member'::text as who, e.user_id, e.at, e.session, e.action, e.ref
    from public.events e, w where e.at > now() - make_interval(days => w.d)
     and not (coalesce(others_only, false) and e.user_id in (select id from own))
  union all
  select 'anon', null, a.at, a.session, a.action, a.ref
    from public.anon_events a, w where a.at > now() - make_interval(days => w.d)
     and not (coalesce(others_only, false) and a.session in (select session from mine))
),
-- one row per visit (the random id a page load gives itself)
s as (
  select who, session, min(at) as t0, max(at) as t1, count(*) as n,
         bool_or(action in ('filter', 'welcome', 'random'))                              as chose,
         bool_or(action in ('paneltab', 'listen', 'platform', 'play', 'copy', 'open_link')) as panel,
         bool_or(action = 'play')                                                        as played,
         bool_or(action in ('copy', 'listen', 'open_link'))                              as took,
         bool_or(action = 'share')                                                       as shared
    from u where session is not null group by who, session
),
f as (select * from u where action = 'filter')
select json_build_object(
  'days', (select d from w),
  'by_day', (select coalesce(json_agg(x order by x.d), '[]'::json) from (
      select (t0 at time zone 'UTC')::date as d,
             count(*) filter (where who = 'anon') as anon,
             count(*) filter (where who = 'member') as member
        from s group by 1) x),
  'funnel', (select coalesce(json_agg(x), '[]'::json) from (
      select who, count(*) as visits,
             count(*) filter (where n > 1)  as stayed,
             count(*) filter (where chose)  as chose,
             count(*) filter (where panel)  as panel,
             count(*) filter (where played) as played,
             count(*) filter (where took)   as took,
             count(*) filter (where shared) as shared,
             round(percentile_cont(0.5) within group (order by extract(epoch from t1 - t0))) as median_seconds
        from s group by who) x),
  'actions', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
      select action, count(*) as n, count(*) filter (where who = 'member') as member
        from u group by action) x),
  'views', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
      select ref->>'v' as k, count(distinct session) as n,
             count(distinct session) filter (where who = 'member') as member
        from u where action = 'view' and ref->>'v' is not null group by 1) x),
  'places', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
      select ref->>'pl' as k, count(distinct session) as n,
             count(distinct session) filter (where who = 'member') as member
        from f where ref->>'pl' is not null group by 1 order by 2 desc limit 15) x),
  'genres', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
      select ref->>'g' as k, count(distinct session) as n,
             count(distinct session) filter (where who = 'member') as member
        from f where ref->>'g' is not null group by 1 order by 2 desc limit 15) x),
  'decades', (select coalesce(json_agg(x order by x.k), '[]'::json) from (
      select (floor((ref->>'y0')::numeric / 10) * 10)::int as k, count(distinct session) as n,
             count(distinct session) filter (where who = 'member') as member
        from f where ref->>'y0' ~ '^-?[0-9]{1,5}$' and ref->>'y1' ~ '^-?[0-9]{1,5}$'
                 and (ref->>'y1')::int - (ref->>'y0')::int <= 30 and (ref->>'y0')::int >= 1900
       group by 1) x),
  'services', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
      select ref->>'on' as k, count(*) as n, count(*) filter (where who = 'member') as member
        from u where action in ('play', 'listen') and ref->>'on' is not null group by 1) x),
  'members', (select coalesce(json_agg(x order by x.last desc), '[]'::json) from (
      select p.id, p.handle, count(distinct e.session) as visits, count(*) as events, max(e.at) as last,
             (select count(*) from public.trips t where t.user_id = p.id) as trips,
             (select count(*) from public.trips t where t.user_id = p.id and (t.rating is not null or t.status <> 'copied')) as reviewed
        from u e join public.profiles p on p.id = e.user_id
       where e.who = 'member' group by p.id, p.handle order by max(e.at) desc limit 50) x),
  'trips', (select json_build_object(
      'total', count(*), 'rated', count(*) filter (where rating is not null),
      'reviewed', count(*) filter (where rating is not null or status <> 'copied'),
      'mean_rating', round(avg(rating)::numeric, 1),
      'by_status', (select coalesce(json_object_agg(status, c), '{}'::json) from (select status, count(*) c from public.trips group by status) z))
      from public.trips)
);
$$;

revoke execute on function public.admin_usage_raw(int, boolean) from public, anon, authenticated;

create function public.admin_usage(days int default 14, others_only boolean default false)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Owner only.';
  end if;
  return public.admin_usage_raw(days, others_only);
end;
$$;

revoke execute on function public.admin_usage(int, boolean) from public, anon;
grant  execute on function public.admin_usage(int, boolean) to authenticated;

create function public.admin_usage_series_raw(days int, tz text, others_only boolean)
returns json
language sql
stable
security definer
set search_path = ''
as $$
with w as (select greatest(1, least(coalesce(days, 14), 90)) as d),
own as (select id from public.profiles where role = 'owner'),
-- visits made on a device where the owner has signed in before (the page marks them) while not signed in
mine as (select distinct a.session from public.anon_events a where a.action = 'session' and a.ref->>'own' = '1'),
u as (
  select 'member'::text as who, e.user_id, e.at, e.session, e.action, e.ref
    from public.events e, w where e.at > now() - make_interval(days => w.d)
     and not (coalesce(others_only, false) and e.user_id in (select id from own))
  union all
  select 'anon', null, a.at, a.session, a.action, a.ref
    from public.anon_events a, w where a.at > now() - make_interval(days => w.d)
     and not (coalesce(others_only, false) and a.session in (select session from mine))
),
-- the owner's own time zone for the days, if it is one the database knows
z as (select case when exists (select 1 from pg_catalog.pg_timezone_names n where n.name = tz) then tz else 'UTC' end as z),
-- time spent: rows arrive in batches about every 20 seconds, so the time a visit was in use is the sum of the gaps
-- between its batches, leaving out any gap over five minutes (a tab left open is not a visit in progress)
b as (select distinct who, session, at from u where session is not null),
g as (select who, session, coalesce(sum(case when gap <= 300 then gap else 0 end), 0) as act
        from (select who, session, extract(epoch from at - lag(at) over (partition by who, session order by at)) as gap from b) q
       group by who, session),
-- one row per visit (the random id a page load gives itself)
s0 as (
  select who, session, min(user_id::text) as uid, min(at) as t0,
         max(case when action = 'time' and ref->>'s' ~ '^[0-9]{1,6}$' then (ref->>'s')::int end) as tsec,
         count(*) filter (where action not in ('session', 'time')) as acts
    from u where session is not null group by who, session
),
-- the page also reports the seconds it was on screen ('time'); that may add at most five minutes to the time in use
s as (
  select s0.who, s0.session, s0.uid, s0.t0, s0.acts,
         greatest(g.act, least(coalesce(s0.tsec, 0), g.act + 300)) as secs
    from s0 join g on g.who = s0.who and g.session = s0.session
),
sd as (select s.*, (t0 at time zone (select z from z))::date as d from s),
ua as (
  select u.who, u.session, u.user_id, u.action, sd.d
    from u join sd on sd.who = u.who and sd.session = u.session
   where u.action not in ('session', 'time')
)
select json_build_object(
  'days', (select d from w),
  'tz', (select z from z),
  'by_day', (select coalesce(json_agg(x order by x.d, x.who), '[]'::json) from (
      select d, who, count(*) as visits, count(distinct uid) as people, coalesce(sum(acts), 0) as actions,
             round(coalesce(sum(secs), 0)) as seconds,
             round(percentile_cont(0.5) within group (order by secs)) as median_seconds
        from sd group by d, who) x),
  'actions', (select coalesce(json_agg(x order by x.d, x.who, x.action), '[]'::json) from (
      select d, who, action, count(*) as n, count(distinct session) as visits, count(distinct user_id) as people
        from ua group by d, who, action) x),
  -- what people look for: the search rows chosen (kind 'near' is a style the tree does not hold yet), and words that found nothing
  'search', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
      select ref->>'k' as kind, ref->>'as' as term, count(*) as n, count(distinct session) as visits
        from u where action = 'search' and ref->>'as' is not null group by 1, 2 order by 3 desc limit 40) x),
  'searchmiss', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
      select lower(ref->>'q') as term, count(*) as n, count(distinct session) as visits
        from u where action = 'searchmiss' and ref->>'q' is not null group by 1 order by 2 desc limit 40) x),
  'totals', json_build_object(
    'who', (select coalesce(json_agg(x), '[]'::json) from (
      select who, count(*) as visits, count(distinct uid) as people, coalesce(sum(acts), 0) as actions,
             count(*) filter (where acts > 0) as active_visits,
             round(coalesce(sum(secs), 0)) as seconds,
             round(percentile_cont(0.5) within group (order by secs)) as median_seconds,
             round(percentile_cont(0.5) within group (order by secs) filter (where acts > 0)) as median_seconds_active
        from sd group by who) x),
    'actions', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
      select who, action, count(*) as n, count(distinct session) as visits, count(distinct user_id) as people
        from ua group by who, action) x))
);
$$;

revoke execute on function public.admin_usage_series_raw(int, text, boolean) from public, anon, authenticated;

create function public.admin_usage_series(days int default 14, tz text default 'UTC', others_only boolean default false)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Owner only.';
  end if;
  return public.admin_usage_series_raw(days, tz, others_only);
end;
$$;

revoke execute on function public.admin_usage_series(int, text, boolean) from public, anon;
grant  execute on function public.admin_usage_series(int, text, boolean) to authenticated;
