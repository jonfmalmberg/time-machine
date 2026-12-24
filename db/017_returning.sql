-- 017_returning.sql
-- Who comes back, who is asked to sign in and does, and how songs are heard (24 December 2026). For the owner alone, from the usage counts
-- that are there already. A visit says how many times its device has been here and nothing that tells whose device it is, so the number of
-- devices that came a second time can be told without knowing any of them. Only adds. Run once per project, after 016.

create function public.admin_more(days int default 30, others_only boolean default true) returns json language plpgsql stable security definer set search_path = '' as $$
declare d int := greatest(1, least(coalesce($1, 30), 365));
begin
  if not public.is_owner() then raise exception 'Owner only.'; end if;
  return (
    with own as (select id from public.profiles where role = 'owner'),
    mine as (select distinct a.session from public.anon_events a where a.action = 'session' and a.ref->>'own' = '1'),
    u as (
      select e.session, e.action, e.ref, e.at > now() - make_interval(days => d) as cur from public.events e
       where e.at > now() - make_interval(days => d * 2) and not (coalesce($2, false) and e.user_id in (select id from own))
      union all
      select a.session, a.action, a.ref, a.at > now() - make_interval(days => d) from public.anon_events a
       where a.at > now() - make_interval(days => d * 2) and not (coalesce($2, false) and a.session in (select session from mine))
    ),
    t as (
      select cur,
             count(distinct session) filter (where action = 'session' and ref->>'n' = '1') as first_visits,
             count(distinct session) filter (where action = 'session' and ref->>'n' = '2') as second_visits,
             count(distinct session) filter (where action = 'session' and ref->>'n' ~ '^([3-9]|[1-9][0-9]{1,5})$') as later_visits,
             count(distinct session) filter (where action = 'asked') as asked,
             count(distinct session) filter (where action = 'signin') as began,
             count(distinct session) filter (where action = 'signed') as signed
        from u group by cur
    )
    select json_build_object(
      'now', (select row_to_json(t) from t where cur), 'before', (select row_to_json(t) from t where not cur),
      'asked_at', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
         select ref->>'at' as k, count(distinct session) as n from u where cur and action = 'asked' and ref->>'at' is not null group by 1) x),
      'ways', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
         select coalesce(ref->>'w', 'preview') as k, count(*) as n from u where cur and action = 'played' group by 1) x),
      -- videos a service would not play, for the library to drop
      'refused', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (
         select ref->>'s' as k, ref->>'v' as v, count(distinct session) as n from u where action = 'refused' and ref->>'s' ~ '^[0-9a-z]{6,24}$'
          group by 1, 2 order by 3 desc limit 60) x)
    ));
end; $$;
revoke execute on function public.admin_more(int, boolean) from public, anon;
grant execute on function public.admin_more(int, boolean) to authenticated;
