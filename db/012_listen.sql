-- 012_listen.sql
-- What the listening site needs (23 December 2026):
--
--   plays        what a signed-in person has heard, so the passport follows them to another device
--   playlists    the list of a signed-in person's playlists (the playlists themselves live in Cloudflare rooms)
--   suggestions  songs the library should have, sent by agents and visitors, for the owner to accept or decline
--   awake()      a question the Worker asks once a day, so a free project is not paused for want of use
--   admin_dash() one answer with everything the owner's Admin page shows
--
-- Only adds. Nothing that people have stored is changed or removed. A person can read, add and remove their own plays and
-- playlists and nobody else's; the owner sees counts of them, never the rows. Run once per project, after 011.

create table public.plays (
  id      bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  song    text not null check (length(song) between 1 and 24),
  title   text not null check (length(title) <= 200),
  artist  text not null default '' check (length(artist) <= 200),
  art     text check (length(art) <= 200),
  place   text check (place ~ '^[A-Z]{2}$'),
  year    int  check (year between 0 and 3000),
  at      timestamptz not null default now()
);
create index plays_user_at on public.plays (user_id, at desc);
alter table public.plays enable row level security;
revoke all on public.plays from anon, authenticated;
grant select, delete on public.plays to authenticated;
grant insert (song, title, artist, art, place, year, at) on public.plays to authenticated;
create policy "read own plays"   on public.plays for select to authenticated using (user_id = (select auth.uid()));
create policy "add own plays"    on public.plays for insert to authenticated with check (user_id = (select auth.uid()));
create policy "remove own plays" on public.plays for delete to authenticated using (user_id = (select auth.uid()));

-- At most 20,000 plays are kept per person; the oldest go first.
create function public.plays_cap() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.at > now() + interval '1 day' then new.at := now(); end if;
  if (select count(*) from public.plays p where p.user_id = new.user_id) >= 20000 then
    delete from public.plays where id in (select p.id from public.plays p where p.user_id = new.user_id order by p.at limit 200);
  end if;
  return new;
end; $$;
revoke execute on function public.plays_cap() from public, anon, authenticated;
create trigger plays_cap before insert on public.plays for each row execute function public.plays_cap();

create table public.playlists (
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  room       text not null check (room ~ '^[A-Za-z0-9]{12}$'),
  title      text not null check (length(title) <= 80),
  for_whom   text check (length(for_whom) <= 60),
  art        text[] check (coalesce(array_length(art, 1), 0) <= 4),
  n          int not null default 0 check (n between 0 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, room)
);
alter table public.playlists enable row level security;
revoke all on public.playlists from anon, authenticated;
grant select, delete on public.playlists to authenticated;
grant insert (user_id, room, title, for_whom, art, n, updated_at), update (user_id, room, title, for_whom, art, n, updated_at) on public.playlists to authenticated;
create policy "read own playlists"   on public.playlists for select to authenticated using (user_id = (select auth.uid()));
create policy "add own playlists"    on public.playlists for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own playlists" on public.playlists for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "remove own playlists" on public.playlists for delete to authenticated using (user_id = (select auth.uid()));

-- At most 500 playlists are listed per person; the one longest untouched goes first.
create function public.playlists_cap() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.playlists p where p.user_id = new.user_id) >= 500 then
    delete from public.playlists where (user_id, room) in (select p.user_id, p.room from public.playlists p where p.user_id = new.user_id and p.room <> new.room order by p.updated_at limit 1);
  end if;
  return new;
end; $$;
revoke execute on function public.playlists_cap() from public, anon, authenticated;
create trigger playlists_cap before insert on public.playlists for each row execute function public.playlists_cap();

create table public.suggestions (
  id       bigint generated always as identity primary key,
  key      text not null unique,
  title    text not null check (length(title) between 1 and 200),
  artist   text not null check (length(artist) between 1 and 200),
  year     int check (year between 1800 and 2100),
  place    text check (place ~ '^[A-Z]{2}$'),
  why      text check (length(why) <= 400),
  apple    bigint,
  by       text check (length(by) <= 40),
  room     text check (length(room) <= 12),
  n        int not null default 1,
  status   text not null default 'open' check (status in ('open', 'added', 'declined')),
  first_at timestamptz not null default now(),
  last_at  timestamptz not null default now()
);
create index suggestions_status on public.suggestions (status, n desc, last_at desc);
alter table public.suggestions enable row level security;
revoke all on public.suggestions from anon, authenticated;
grant select on public.suggestions to authenticated;
grant update (status) on public.suggestions to authenticated;
create policy "owner reads suggestions"   on public.suggestions for select to authenticated using ((select public.is_owner()));
create policy "owner settles suggestions" on public.suggestions for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

-- The only way in. A song asked for twice is counted, not repeated. 300 new ones an hour at most, from everyone together.
create function public.suggest_songs(items jsonb) returns int language plpgsql security definer set search_path = '' as $$
declare x jsonb; k text; c int := 0; room_left int;
begin
  if jsonb_typeof(items) <> 'array' then return 0; end if;
  select 300 - count(*) into room_left from public.suggestions s where s.first_at > now() - interval '1 hour';
  for x in select * from jsonb_array_elements(items) limit 40 loop
    if coalesce(x->>'title', '') = '' or coalesce(x->>'artist', '') = '' then continue; end if;
    k := left(lower(regexp_replace(x->>'artist', '\s+', ' ', 'g')) || '|' || lower(regexp_replace(x->>'title', '\s+', ' ', 'g')), 400);
    update public.suggestions set n = n + 1, last_at = now(), why = coalesce(why, left(x->>'why', 400)) where key = k;
    if found then c := c + 1; continue; end if;
    if room_left <= 0 then exit; end if;
    insert into public.suggestions (key, title, artist, year, place, why, apple, by, room) values (
      k, left(x->>'title', 200), left(x->>'artist', 200),
      case when x->>'year' ~ '^(1[89]|20)[0-9]{2}$' then (x->>'year')::int end,
      case when x->>'place' ~ '^[A-Z]{2}$' then x->>'place' end, nullif(left(x->>'why', 400), ''),
      case when x->>'apple' ~ '^[0-9]{1,15}$' then (x->>'apple')::bigint end, left(coalesce(x->>'by', 'visitor'), 40), left(x->>'room', 12))
    on conflict (key) do nothing;
    room_left := room_left - 1; c := c + 1;
  end loop;
  return c;
end; $$;
revoke execute on function public.suggest_songs(jsonb) from public;
grant execute on function public.suggest_songs(jsonb) to anon, authenticated;

create function public.awake() returns int language sql stable security definer set search_path = '' as $$ select 1 from public.profiles limit 1 $$;
revoke execute on function public.awake() from public;
grant execute on function public.awake() to anon, authenticated;

-- ---- the owner's page ----
create function public.admin_dash_raw(days int, tz text, others_only boolean) returns json language sql stable security definer set search_path = '' as $$
with w as (select greatest(1, least(coalesce(days, 30), 365)) as d),
z as (select case when exists (select 1 from pg_catalog.pg_timezone_names n where n.name = tz) then tz else 'UTC' end as z),
own as (select id from public.profiles where role = 'owner'),
mine as (select distinct a.session from public.anon_events a where a.action = 'session' and a.ref->>'own' = '1'),
u as (
  select e.user_id, e.at, e.session, e.action, e.ref, (e.at > now() - make_interval(days => w.d)) as cur from public.events e, w
   where e.at > now() - make_interval(days => w.d * 2) and not (coalesce(others_only, false) and e.user_id in (select id from own))
  union all
  select null, a.at, a.session, a.action, a.ref, (a.at > now() - make_interval(days => w.d)) from public.anon_events a, w
   where a.at > now() - make_interval(days => w.d * 2) and not (coalesce(others_only, false) and a.session in (select session from mine))
),
s as (
  select session, cur, bool_or(user_id is not null) as member, min(at) as t0,
         count(*) filter (where action = 'played') as heard, bool_or(action in ('play', 'played')) as played,
         bool_or(action = 'cook') as cooked, bool_or(action = 'review') as reviewed,
         max(case when action = 'session' then least((ref->>'w')::int, 9999) end) as wide,
         max(case when action = 'session' then ref->>'ref' end) as src, max(case when action = 'session' then left(ref->>'lang', 5) end) as lang
    from u where session is not null and (action <> 'session' or coalesce(ref->>'w', '0') ~ '^[0-9]{1,6}$') group by session, cur
),
tot as (
  select cur, count(*) as visits, count(*) filter (where member) as signed_in, count(*) filter (where played) as played,
         count(*) filter (where heard >= 3) as three, count(*) filter (where cooked) as cooked, count(*) filter (where reviewed) as reviewed, sum(heard) as songs
    from s group by cur
),
c as (select * from u where cur)
select json_build_object(
  'days', (select d from w), 'tz', (select z from z),
  'now',  (select row_to_json(t) from tot t where cur), 'before', (select row_to_json(t) from tot t where not cur),
  'by_day', (select coalesce(json_agg(x order by x.d), '[]'::json) from (select (t0 at time zone (select z from z))::date as d, count(*) as visits, count(*) filter (where member) as signed_in, count(*) filter (where played) as played, coalesce(sum(heard), 0) as songs from s where cur group by 1) x),
  'places', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (select ref->>'p' as k, count(*) as n, count(distinct session) as v from c where action in ('play', 'random', 'place') and ref->>'p' ~ '^[A-Z]{2}$' group by 1 order by 2 desc limit 24) x),
  'decades', (select coalesce(json_agg(x order by x.k), '[]'::json) from (select ((ref->>'y')::int / 10) * 10 as k, count(*) as n from c where action in ('play', 'random') and ref->>'y' ~ '^(19|20)[0-9]{2}$' group by 1) x),
  'genres', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (select ref->>'g' as k, count(*) as n from c where action = 'play' and coalesce(ref->>'g', '') <> '' group by 1 order by 2 desc limit 16) x),
  'songs', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (select ref->>'s' as k, count(*) as n, count(distinct session) as v from c where action = 'played' and coalesce(ref->>'s', '') <> '' group by 1 order by 3 desc, 2 desc limit 20) x),
  'views', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (select ref->>'v' as k, count(distinct session) as n from c where action = 'view' and ref->>'v' is not null group by 1 order by 2 desc limit 20) x),
  'searches', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (select lower(ref->>'q') as k, count(*) as n, max(case when ref->>'n' ~ '^-?[0-9]{1,6}$' then (ref->>'n')::int end) as found from c where action = 'search' and coalesce(ref->>'q', '') <> '' group by 1 order by 2 desc limit 40) x),
  'full', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (select ref->>'k' as k, count(*) as n from c where action = 'full' group by 1) x),
  'sources', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (select coalesce(nullif(src, ''), 'direct') as k, count(*) as n from s where cur group by 1 order by 2 desc limit 12) x),
  'devices', (select json_build_object('phone', count(*) filter (where wide < 700), 'tablet', count(*) filter (where wide >= 700 and wide < 1100), 'computer', count(*) filter (where wide >= 1100)) from s where cur),
  'langs', (select coalesce(json_agg(x order by x.n desc), '[]'::json) from (select lang as k, count(*) as n from s where cur and lang is not null group by 1 order by 2 desc limit 10) x),
  'people', (select coalesce(json_agg(x order by x.last desc nulls last), '[]'::json) from (
      select p.id, p.handle, p.role, p.status, p.joined, (select max(e.at) from public.events e where e.user_id = p.id) as last,
             (select count(distinct e.session) from public.events e where e.user_id = p.id) as visits,
             (select count(*) from public.plays q where q.user_id = p.id) as plays, (select count(*) from public.playlists q where q.user_id = p.id) as playlists
        from public.profiles p order by p.joined desc limit 200) x),
  'open_suggestions', (select count(*) from public.suggestions where status = 'open'),
  'rows', json_build_object('events', (select count(*) from public.events), 'anon_events', (select count(*) from public.anon_events), 'plays', (select count(*) from public.plays), 'trips', (select count(*) from public.trips)),
  'bytes', pg_database_size(current_database())
);
$$;
revoke execute on function public.admin_dash_raw(int, text, boolean) from public, anon, authenticated;
create function public.admin_dash(days int default 30, tz text default 'UTC', others_only boolean default true) returns json language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'Owner only.'; end if;
  return public.admin_dash_raw(days, tz, others_only);
end; $$;
revoke execute on function public.admin_dash(int, text, boolean) from public, anon;
grant execute on function public.admin_dash(int, text, boolean) to authenticated;
