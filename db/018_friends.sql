-- 018_friends.sql
-- People who know each other (25 December 2026):
--
--   pages         what somebody shows of themselves, and to whom. Nobody sees anything until it is switched on
--   friends       who is friends with whom. Both have said yes: one sends a link or asks, the other accepts
--   friend_codes  those links. Each makes one friendship, within 14 days
--   blocks        who does not want to hear from whom
--   messages      a song, a playlist or a room with a few words, or words alone, from one friend to another
--   flags         somebody, or a message, that was reported, with the words the person who reports has chosen to show the owner
--   listening     the song somebody heard last: for friends only, and only when switched on
--   playlists     gets a mark: shown on the page of its maker
--
-- Only adds. The new tables cannot be read or written directly, not by the owner either, except for the flags. Everything goes through the
-- functions below, and each asks who is asking. People know each other by the name they chose; no function gives away anybody's key.
-- Run once per project, after 017.

create table public.pages (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  seen       text not null default 'nobody' check (seen in ('nobody', 'friends', 'anyone')),
  about      text not null default '' check (length(about) <= 160),
  loves      boolean not null default false,
  listening  boolean not null default false,
  updated_at timestamptz not null default now()
);
create table public.friends (
  a     uuid not null references public.profiles(id) on delete cascade,
  b     uuid not null references public.profiles(id) on delete cascade,
  asked uuid not null,
  at    timestamptz not null default now(),
  -- Empty until the other one has said yes.
  since timestamptz,
  primary key (a, b),
  check (a < b),
  check (asked in (a, b))
);
create index friends_b on public.friends (b);
create table public.friend_codes (
  code    text primary key check (code ~ '^[0-9a-f]{16}$'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  at      timestamptz not null default now(),
  used_by uuid references public.profiles(id) on delete set null,
  used_at timestamptz
);
create index friend_codes_user on public.friend_codes (user_id, at);
create table public.blocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  other   uuid not null references public.profiles(id) on delete cascade,
  at      timestamptz not null default now(),
  primary key (user_id, other)
);
create index blocks_other on public.blocks (other);
create table public.messages (
  id      bigint generated always as identity primary key,
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id   uuid not null references public.profiles(id) on delete cascade,
  words   text not null default '' check (length(words) <= 500),
  -- {k: song, playlist or room, id, title, artist, art}
  item    jsonb check (item is null or pg_column_size(item) <= 900),
  at      timestamptz not null default now(),
  seen_at timestamptz,
  check (words <> '' or item is not null),
  check (from_id <> to_id)
);
create index messages_pair on public.messages (least(from_id, to_id), greatest(from_id, to_id), id desc);
create index messages_new on public.messages (to_id) where seen_at is null;
create index messages_from on public.messages (from_id, at desc);
create table public.flags (
  id      bigint generated always as identity primary key,
  by_id   uuid references public.profiles(id) on delete set null,
  about   uuid references public.profiles(id) on delete cascade,
  words   text not null default '' check (length(words) <= 1500),
  note    text not null default '' check (length(note) <= 300),
  at      timestamptz not null default now(),
  status  text not null default 'open' check (status in ('open', 'settled'))
);
create table public.listening (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  song    text not null check (length(song) between 1 and 24),
  title   text not null check (length(title) <= 200),
  artist  text not null default '' check (length(artist) <= 200),
  art     text check (length(art) <= 200),
  at      timestamptz not null default now()
);
alter table public.pages        enable row level security;
alter table public.friends      enable row level security;
alter table public.friend_codes enable row level security;
alter table public.blocks       enable row level security;
alter table public.messages     enable row level security;
alter table public.flags        enable row level security;
alter table public.listening    enable row level security;
revoke all on public.pages, public.friends, public.friend_codes, public.blocks, public.messages, public.flags, public.listening from anon, authenticated;
grant select on public.flags to authenticated;
grant update (status) on public.flags to authenticated;
create policy "owner reads flags"   on public.flags for select to authenticated using ((select public.is_owner()));
create policy "owner settles flags" on public.flags for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

alter table public.playlists add column shown boolean not null default false;
grant insert (shown), update (shown) on public.playlists to authenticated;

-- ---- what the functions share; nobody can call these ----
create function public.are_friends(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friends f where f.a = least(x, y) and f.b = greatest(x, y) and f.since is not null);
$$;
create function public.are_apart(x uuid, y uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks b where (b.user_id = x and b.other = y) or (b.user_id = y and b.other = x));
$$;
-- Who has this name, unless one of the two has blocked the other.
create function public.who_is(name text, me uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select p.id from public.profiles p where lower(p.handle) = lower(name) and p.status = 'active' and (me is null or not public.are_apart(p.id, me));
$$;
-- The one who asks, who has to be signed in and to have a name.
create function public.myself() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare me uuid;
begin
  if exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.status <> 'active') then raise exception 'This account is shut out.'; end if;
  select p.id into me from public.profiles p where p.id = (select auth.uid()) and p.handle is not null;
  if me is null then raise exception 'Choose a name first.'; end if;
  return me;
end; $$;
create function public.my_friend(name text) returns uuid language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid := public.who_is(name, me);
begin
  if u is null or not public.are_friends(me, u) then raise exception 'You are not friends.'; end if;
  return u;
end; $$;
create function public.heard_last(u uuid) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('song', l.song, 'title', l.title, 'artist', l.artist, 'art', l.art, 'at', l.at)
    from public.listening l join public.pages g on g.user_id = l.user_id and g.listening where l.user_id = u and l.at > now() - interval '7 days';
$$;

-- ---- becoming friends ----
create function public.friend_link() returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); c text;
begin
  if (select count(*) from public.friend_codes f where f.user_id = me and f.at > now() - interval '1 day') >= 30 then
    raise exception 'That is enough links for one day.';
  end if;
  delete from public.friend_codes f where f.user_id = me and f.used_by is null and f.at < now() - interval '14 days';
  c := left(replace(gen_random_uuid()::text, '-', ''), 16);
  insert into public.friend_codes (code, user_id) values (c, me);
  return c;
end; $$;
-- Whose link it is, for whoever has it, before they sign in. Null when it is used, too old or nobody's.
create function public.friend_peek(link text) returns json language sql stable security definer set search_path = '' as $$
  select json_build_object('name', p.handle, 'mine', p.id = (select auth.uid()))
    from public.friend_codes f join public.profiles p on p.id = f.user_id
   where f.code = link and f.used_by is null and f.at > now() - interval '14 days' and p.status = 'active'
     and ((select auth.uid()) is null or not public.are_apart(p.id, (select auth.uid())));
$$;
create function public.friend_take(link text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid;
begin
  update public.friend_codes f set used_by = me, used_at = now()
   where f.code = link and f.used_by is null and f.at > now() - interval '14 days' and f.user_id <> me and not public.are_apart(f.user_id, me)
  returning f.user_id into u;
  if u is null then raise exception 'This link does not work any more. Ask for a new one.'; end if;
  insert into public.friends (a, b, asked, since) values (least(me, u), greatest(me, u), u, now())
  on conflict (a, b) do update set since = coalesce(public.friends.since, now());
  return (select p.handle from public.profiles p where p.id = u);
end; $$;
-- Asks somebody whose page one can see. When the other has asked already, this is the yes.
create function public.friend_ask(name text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid := public.who_is(name, me); f public.friends;
begin
  if u is null or u = me then raise exception 'Nobody by that name.'; end if;
  select * into f from public.friends x where x.a = least(me, u) and x.b = greatest(me, u);
  if f.a is null then
    if not exists (select 1 from public.pages g where g.user_id = u and g.seen <> 'nobody') then raise exception 'Nobody by that name.'; end if;
    if (select count(*) from public.friends x where x.asked = me and x.since is null and x.at > now() - interval '1 day') >= 20 then
      raise exception 'That is enough for one day.';
    end if;
    insert into public.friends (a, b, asked) values (least(me, u), greatest(me, u), me);
    return 'asked';
  end if;
  if f.since is null and f.asked = u then
    update public.friends x set since = now() where x.a = f.a and x.b = f.b;
    return 'yes';
  end if;
  return case when f.since is null then 'asked' else 'yes' end;
end; $$;
create function public.friend_answer(name text, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid := public.who_is(name, me);
begin
  if yes then update public.friends f set since = now() where f.a = least(me, u) and f.b = greatest(me, u) and f.asked = u and f.since is null;
  else delete from public.friends f where f.a = least(me, u) and f.b = greatest(me, u) and f.since is null;
  end if;
end; $$;
create function public.friend_end(name text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid := public.who_is(name, me);
begin
  delete from public.friends f where f.a = least(me, u) and f.b = greatest(me, u);
end; $$;
-- Whoever is blocked is no friend any more, finds neither page nor name, and is not told.
create function public.block(name text, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid;
begin
  select p.id into u from public.profiles p where lower(p.handle) = lower(name) and p.id <> me;
  if u is null then return; end if;
  if yes then
    insert into public.blocks (user_id, other) values (me, u) on conflict do nothing;
    delete from public.friends f where f.a = least(me, u) and f.b = greatest(me, u);
  else delete from public.blocks b where b.user_id = me and b.other = u;
  end if;
end; $$;

-- ---- messages ----
create function public.send(name text, words text, item jsonb) returns json language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid := public.my_friend(name); t jsonb; m public.messages;
begin
  if (select count(*) from public.messages x where x.from_id = me and x.at > now() - interval '1 minute') >= 20
     or (select count(*) from public.messages x where x.from_id = me and x.at > now() - interval '1 day') >= 500 then
    raise exception 'That is a lot of messages. Wait a moment.';
  end if;
  if jsonb_typeof(item) = 'object' and item->>'k' in ('song', 'playlist', 'room') and coalesce(item->>'id', '') ~ '^[A-Za-z0-9]{1,24}$' then
    t := jsonb_strip_nulls(jsonb_build_object('k', item->>'k', 'id', item->>'id', 'title', left(item->>'title', 120),
                                              'artist', left(item->>'artist', 120), 'art', left(item->>'art', 120)));
  end if;
  insert into public.messages (from_id, to_id, words, item) values (me, u, left(btrim(coalesce(words, '')), 500), t) returning * into m;
  -- Two people keep their last 2,000.
  if m.id % 100 = 0 then
    delete from public.messages x where x.id in (
      select y.id from public.messages y where least(y.from_id, y.to_id) = least(me, u) and greatest(y.from_id, y.to_id) = greatest(me, u) order by y.id desc offset 2000);
  end if;
  return json_build_object('id', m.id, 'mine', true, 'words', m.words, 'item', m.item, 'at', m.at);
end; $$;
-- The last fifty between two friends, or the fifty before one of them; reading them marks them as seen.
create function public.talk(name text, before bigint default null) returns json language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid := public.my_friend(name); r json;
begin
  update public.messages m set seen_at = now() where m.to_id = me and m.from_id = u and m.seen_at is null;
  select json_build_object('name', (select p.handle from public.profiles p where p.id = u), 'now', public.heard_last(u),
    'messages', coalesce(json_agg(json_build_object('id', x.id, 'mine', x.from_id = me, 'words', x.words, 'item', x.item, 'at', x.at,
                                                    'seen', x.from_id = me and x.seen_at is not null) order by x.id), '[]'::json)) into r
    from (select * from public.messages m where least(m.from_id, m.to_id) = least(me, u) and greatest(m.from_id, m.to_id) = greatest(me, u)
             and (before is null or m.id < before) order by m.id desc limit 50) x;
  return r;
end; $$;
create function public.unsend(message bigint) returns void language sql security definer set search_path = '' as $$
  delete from public.messages m where m.id = message and m.from_id = (select auth.uid());
$$;
-- Tells the owner about somebody. What they wrote is shown to the owner only because the one who got it hands it on.
create function public.flag(name text, message bigint, note text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid; w text;
begin
  select p.id into u from public.profiles p where lower(p.handle) = lower(name) and p.id <> me;
  if u is null then return; end if;
  if (select count(*) from public.flags f where f.by_id = me and f.at > now() - interval '1 day') >= 20 then return; end if;
  select m.words || coalesce(' [' || (m.item->>'title') || ']', '') into w from public.messages m where m.id = message and m.from_id = u and m.to_id = me;
  insert into public.flags (by_id, about, words, note) values (me, u, coalesce(w, ''), left(btrim(coalesce(note, '')), 300));
end; $$;

-- ---- pages ----
create function public.page_set(seen text, about text, loves boolean, listening boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself();
begin
  insert into public.pages (user_id, seen, about, loves, listening) values (me, page_set.seen, left(btrim(coalesce(page_set.about, '')), 160), page_set.loves, page_set.listening)
  on conflict (user_id) do update set seen = excluded.seen, about = excluded.about, loves = excluded.loves, listening = excluded.listening, updated_at = now();
  if not page_set.listening then delete from public.listening l where l.user_id = me; end if;
end; $$;
-- The page of somebody, as far as whoever asks may see it. Null when there is nothing to see.
create function public.page_of(name text) returns json language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); u uuid := public.who_is(name, me); g public.pages; f public.friends; is_friend boolean; all_of boolean;
begin
  if u is null then return null; end if;
  select * into g from public.pages x where x.user_id = u;
  select * into f from public.friends x where x.a = least(me, u) and x.b = greatest(me, u);
  is_friend := f.since is not null;
  all_of := u = me or coalesce(g.seen, 'nobody') = 'anyone' or (coalesce(g.seen, 'nobody') = 'friends' and is_friend);
  if not coalesce(all_of, false) and coalesce(g.seen, 'nobody') = 'nobody' and f.a is null then return null; end if;
  return json_build_object(
    'name', (select p.handle from public.profiles p where p.id = u), 'mine', coalesce(u = me, false), 'seen', coalesce(g.seen, 'nobody'), 'open', coalesce(all_of, false),
    'friend', case when f.a is null then '' when is_friend then 'yes' when f.asked = me then 'asked' else 'asks' end,
    'about', case when all_of then coalesce(g.about, '') else '' end,
    'now', case when is_friend then public.heard_last(u) end,
    'playlists', case when all_of then (select coalesce(json_agg(json_build_object('room', x.room, 'title', x.title, 'art', x.art, 'n', x.n) order by x.updated_at desc), '[]'::json)
       from (select * from public.playlists p where p.user_id = u and p.shown order by p.updated_at desc limit 60) x) end,
    'loves', case when all_of and g.loves then (select coalesce(json_agg(json_build_object('song', x.song, 'title', x.title, 'artist', x.artist, 'art', x.art) order by x.at desc), '[]'::json)
       from (select * from public.loves l where l.user_id = u order by l.at desc limit 100) x) end);
end; $$;
-- What somebody hears now, written down only for those who switched it on.
create function public.hears(song text, title text, artist text, art text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if not exists (select 1 from public.pages g where g.user_id = me and g.listening) then return; end if;
  insert into public.listening (user_id, song, title, artist, art) values (me, left(hears.song, 24), left(hears.title, 200), left(coalesce(hears.artist, ''), 200), left(hears.art, 200))
  on conflict (user_id) do update set song = excluded.song, title = excluded.title, artist = excluded.artist, art = excluded.art, at = now();
end; $$;

-- ---- everybody at once: what the page asks for when it is looked at ----
create function public.people() returns json language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then return null; end if;
  return json_build_object(
    'page', (select json_build_object('seen', g.seen, 'about', g.about, 'loves', g.loves, 'listening', g.listening) from public.pages g where g.user_id = me),
    'friends', (select coalesce(json_agg(json_build_object('name', x.handle, 'new', x.new, 'last', x.last, 'now', x.now) order by x.at desc nulls last, x.handle), '[]'::json) from (
       select p.handle, l.at, (select count(*) from public.messages m where m.to_id = me and m.from_id = o.id and m.seen_at is null) as new,
              case when l.id is not null then json_build_object('mine', l.from_id = me, 'words', left(l.words, 120), 'item', l.item, 'at', l.at) end as last,
              public.heard_last(o.id) as now
         from (select case when f.a = me then f.b else f.a end as id from public.friends f where (f.a = me or f.b = me) and f.since is not null) o
         join public.profiles p on p.id = o.id and p.status = 'active'
         left join lateral (select * from public.messages m where least(m.from_id, m.to_id) = least(me, o.id) and greatest(m.from_id, m.to_id) = greatest(me, o.id) order by m.id desc limit 1) l on true) x),
    'asks', (select coalesce(json_agg(p.handle order by f.at desc), '[]'::json) from public.friends f join public.profiles p on p.id = f.asked where (f.a = me or f.b = me) and f.since is null and f.asked <> me),
    'asked', (select coalesce(json_agg(p.handle order by f.at desc), '[]'::json) from public.friends f join public.profiles p on p.id = case when f.a = me then f.b else f.a end where f.asked = me and f.since is null),
    'blocked', (select coalesce(json_agg(p.handle order by b.at desc), '[]'::json) from public.blocks b join public.profiles p on p.id = b.other where b.user_id = me),
    'loves', (select coalesce(json_agg(json_build_object('name', x.handle, 'song', x.song, 'title', x.title, 'artist', x.artist, 'art', x.art, 'at', x.at) order by x.at desc), '[]'::json) from (
       select p.handle, l.* from public.friends f join public.profiles p on p.id = case when f.a = me then f.b else f.a end
         join public.pages g on g.user_id = p.id and g.loves and g.seen <> 'nobody' join public.loves l on l.user_id = p.id
        where (f.a = me or f.b = me) and f.since is not null order by l.at desc limit 30) x));
end; $$;

-- ---- who may call what ----
revoke execute on function public.are_friends(uuid, uuid), public.are_apart(uuid, uuid), public.who_is(text, uuid), public.myself(), public.my_friend(text), public.heard_last(uuid) from public, anon, authenticated;
revoke execute on function public.friend_link(), public.friend_take(text), public.friend_ask(text), public.friend_answer(text, boolean), public.friend_end(text), public.block(text, boolean),
  public.send(text, text, jsonb), public.talk(text, bigint), public.unsend(bigint), public.flag(text, bigint, text), public.page_set(text, text, boolean, boolean),
  public.hears(text, text, text, text), public.people() from public, anon;
grant execute on function public.friend_link(), public.friend_take(text), public.friend_ask(text), public.friend_answer(text, boolean), public.friend_end(text), public.block(text, boolean),
  public.send(text, text, jsonb), public.talk(text, bigint), public.unsend(bigint), public.flag(text, bigint, text), public.page_set(text, text, boolean, boolean),
  public.hears(text, text, text, text), public.people() to authenticated;
revoke execute on function public.friend_peek(text), public.page_of(text) from public;
grant execute on function public.friend_peek(text), public.page_of(text) to anon, authenticated;
