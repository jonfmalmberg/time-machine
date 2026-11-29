-- 009_admin_usage_series.sql
-- For the owner's admin page, Usage tab (second version).
--
-- admin_usage_series(days): what happened on the site day by day over the
-- last N days (1 to 90), kept apart for signed-in people ('member') and
-- visitors who are not signed in ('anon'), so that any one measure can be
-- drawn as a chart over time. It returns counts only:
--
--   days     one row per day and kind of visitor: visits (page loads),
--            people (different signed-in accounts; not known for visitors),
--            actions (everything recorded except the page load itself),
--            and the total and the median seconds a visit lasted.
--   actions  one row per day, kind of visitor and action: how many times it
--            was done (n), in how many visits (visits), and by how many
--            different signed-in accounts (people).
--   search, searchmiss   the search results people chose and the words that
--            found nothing, most frequent first (40 each).
--   totals   the same two shapes over the whole period, because people and
--            medians cannot be added up from the daily rows.
--
-- Owner only. The inner function does the counting and cannot be called
-- through the website. Nothing here deletes or changes data. Run once per
-- project, after 008_ideas_seed.sql.

create function public.admin_usage_series_raw(days int)
returns json
language sql
stable
security definer
set search_path = ''
as $$
with w as (select greatest(1, least(coalesce(days, 14), 90)) as d),
u as (
  select 'member'::text as who, e.user_id, e.at, e.session, e.action, e.ref
    from public.events e, w where e.at > now() - make_interval(days => w.d)
  union all
  select 'anon', null, a.at, a.session, a.action, a.ref
    from public.anon_events a, w where a.at > now() - make_interval(days => w.d)
),
-- one row per visit (the random id a page load gives itself)
s as (
  select who, session, min(user_id::text) as uid, min(at) as t0,
         -- how long the visit lasted: the page reports the seconds it was on screen ('time'); older visits have only
         -- the gap between their first and last recorded action, which misses anything before the first 20-second batch
         greatest(extract(epoch from max(at) - min(at)),
                  coalesce(max(case when action = 'time' and ref->>'s' ~ '^[0-9]{1,6}$' then (ref->>'s')::int end), 0)) as secs,
         count(*) filter (where action not in ('session', 'time')) as acts
    from u where session is not null group by who, session
),
sd as (select s.*, (t0 at time zone 'UTC')::date as d from s),
ua as (
  select u.who, u.session, u.user_id, u.action, sd.d
    from u join sd on sd.who = u.who and sd.session = u.session
   where u.action not in ('session', 'time')
)
select json_build_object(
  'days', (select d from w),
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

revoke execute on function public.admin_usage_series_raw(int) from public, anon, authenticated;

create function public.admin_usage_series(days int default 14)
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
  return public.admin_usage_series_raw(days);
end;
$$;

revoke execute on function public.admin_usage_series(int) from public, anon;
grant  execute on function public.admin_usage_series(int) to authenticated;
