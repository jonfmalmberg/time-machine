-- 016_connections.sql
-- An agent that works for a signed-in person (24 December 2026). The connector asks once whether it may; from then on the playlists made in
-- a chat are in the person's account by themselves.
--
--   connections       who may: the person, the program, since when. A person sees their own and can end one
--   connection_keys   the keys a program holds, as hashes only. Nobody can read them
--   connect_…()       the only ways in. The Worker shows a key and is answered for the person it belongs to, and for playlists only
--   playlists.key     the key of a person's own playlist, so it opens with everything in it on each of their devices
--
-- Only adds. Run once per project, after 015.

alter table public.playlists add column key text check (key ~ '^[A-Za-z0-9]{16}$');
grant insert (key), update (key) on public.playlists to authenticated;

create table public.connections (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  client  text not null check (length(client) between 1 and 2000),
  name    text not null check (length(name) between 1 and 80),
  live    boolean not null default false,
  made_at timestamptz not null default now(),
  used_at timestamptz
);
create index connections_user on public.connections (user_id);
alter table public.connections enable row level security;
revoke all on public.connections from anon, authenticated;
grant select (id, name, live, made_at, used_at), delete on public.connections to authenticated;
create policy "read own connections" on public.connections for select to authenticated using (user_id = (select auth.uid()));
create policy "end own connections"  on public.connections for delete to authenticated using (user_id = (select auth.uid()));

create table public.connection_keys (
  hash       text primary key,
  connection uuid not null references public.connections(id) on delete cascade,
  kind       text not null check (kind in ('code', 'access', 'refresh')),
  until      timestamptz not null,
  redirect   text check (length(redirect) <= 2000),
  challenge  text
);
create index connection_keys_connection on public.connection_keys (connection);
alter table public.connection_keys enable row level security;
revoke all on public.connection_keys from anon, authenticated;

create function public.connect_hash(t text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;
revoke execute on function public.connect_hash(text) from public, anon, authenticated;

-- The person says yes on the site's own page: a code that lasts five minutes and works once.
create function public.connect_allow(client text, name text, redirect text, challenge text, code text) returns boolean language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := auth.uid(); c uuid;
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me and p.status = 'active') then return false; end if;
  if coalesce(length($3), 0) not between 1 and 2000 or coalesce($4, '') !~ '^[A-Za-z0-9_-]{43}$' or coalesce(length($5), 0) < 32 then return false; end if;
  delete from public.connections x where x.user_id = me and not x.live and x.made_at < now() - interval '1 hour';
  -- 20 at most: the ones longest unused go
  delete from public.connections x where x.id in (
    select y.id from public.connections y where y.user_id = me order by coalesce(y.used_at, y.made_at) desc offset 19);
  insert into public.connections (user_id, client, name) values (me, $1, left($2, 80)) returning id into c;
  insert into public.connection_keys (hash, connection, kind, until, redirect, challenge) values (public.connect_hash($5), c, 'code', now() + interval '5 minutes', $3, $4);
  return true;
end; $$;
revoke execute on function public.connect_allow(text, text, text, text, text) from public, anon;
grant execute on function public.connect_allow(text, text, text, text, text) to authenticated;

-- The program turns the code into its keys. It has to prove that it is the one that asked: the verifier's hash is the challenge.
create function public.connect_exchange(code text, client text, redirect text, verifier text, access text, refresh text) returns boolean language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare k public.connection_keys; c public.connections;
begin
  if coalesce(length($5), 0) < 32 or coalesce(length($6), 0) < 32 then return false; end if;
  delete from public.connection_keys x where x.hash = public.connect_hash($1) and x.kind = 'code' returning * into k; -- used or wrong, it is gone
  if k.hash is null or k.until < now() then return false; end if;
  select * into c from public.connections x where x.id = k.connection;
  if c.client <> $2 or ($3 is not null and $3 <> k.redirect)
     or rtrim(translate(encode(sha256(convert_to(coalesce($4, ''), 'UTF8')), 'base64'), '+/', '-_'), '=') <> k.challenge then
    delete from public.connections x where x.id = c.id;
    return false;
  end if;
  update public.connections set live = true, used_at = now() where id = c.id;
  insert into public.connection_keys (hash, connection, kind, until) values
    (public.connect_hash($5), c.id, 'access', now() + interval '1 day'), (public.connect_hash($6), c.id, 'refresh', now() + interval '180 days');
  return true;
end; $$;
revoke execute on function public.connect_exchange(text, text, text, text, text, text) from public;
grant execute on function public.connect_exchange(text, text, text, text, text, text) to anon, authenticated;

-- New keys for old. The old one works for ten more minutes, because a program may ask twice at the same moment.
create function public.connect_refresh(refresh text, client text, access text, fresh text) returns boolean language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare c uuid;
begin
  if coalesce(length($3), 0) < 32 or coalesce(length($4), 0) < 32 then return false; end if;
  select x.connection into c from public.connection_keys x join public.connections y on y.id = x.connection
   where x.hash = public.connect_hash($1) and x.kind = 'refresh' and x.until > now() and ($2 is null or y.client = $2);
  if c is null then return false; end if;
  update public.connection_keys set until = least(until, now() + interval '10 minutes') where hash = public.connect_hash($1);
  delete from public.connection_keys x where x.connection = c and x.until < now();
  insert into public.connection_keys (hash, connection, kind, until) values
    (public.connect_hash($3), c, 'access', now() + interval '1 day'), (public.connect_hash($4), c, 'refresh', now() + interval '180 days');
  return true;
end; $$;
revoke execute on function public.connect_refresh(text, text, text, text) from public;
grant execute on function public.connect_refresh(text, text, text, text) to anon, authenticated;

-- Whose key it is, for the functions below.
create function public.connect_user(access text) returns uuid language sql stable security definer set search_path = '' as $$
  select c.user_id from public.connection_keys k join public.connections c on c.id = k.connection join public.profiles p on p.id = c.user_id
   where k.hash = public.connect_hash(access) and k.kind = 'access' and k.until > now() and p.status = 'active'
$$;
revoke execute on function public.connect_user(text) from public, anon, authenticated;

create function public.connect_who(access text) returns json language plpgsql security definer set search_path = '' as $$
declare u uuid := public.connect_user(access);
begin
  if u is null then return null; end if;
  update public.connections c set used_at = now() from public.connection_keys k
   where k.hash = public.connect_hash(access) and c.id = k.connection and (c.used_at is null or c.used_at < now() - interval '1 hour');
  return json_build_object('handle', (select p.handle from public.profiles p where p.id = u));
end; $$;
revoke execute on function public.connect_who(text) from public;
grant execute on function public.connect_who(text) to anon, authenticated;

create function public.connect_keep(access text, room text, key text, title text, for_whom text default null, art text[] default null, n int default 0) returns boolean language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare u uuid := public.connect_user($1);
begin
  if u is null then return false; end if;
  insert into public.playlists as p (user_id, room, key, title, for_whom, art, n) values
    (u, $2, $3, left($4, 80), nullif(left($5, 60), ''), $6[1:4], least(greatest(coalesce($7, 0), 0), 1000))
  on conflict (user_id, room) do update set key = coalesce(excluded.key, p.key), title = excluded.title, for_whom = excluded.for_whom,
    art = excluded.art, n = excluded.n, updated_at = now();
  return true;
end; $$;
revoke execute on function public.connect_keep(text, text, text, text, text, text[], int) from public;
grant execute on function public.connect_keep(text, text, text, text, text, text[], int) to anon, authenticated;

-- The person's playlists, newest first; with words, those that have them in the title or the name; with a room, that one.
create function public.connect_lists(access text, words text default null, only_room text default null) returns json language plpgsql stable security definer set search_path = '' as $$
declare u uuid := public.connect_user(access);
begin
  if u is null then return null; end if;
  return (select coalesce(json_agg(x), '[]'::json) from (
    select p.room, p.key, p.title, p.for_whom, p.n, p.updated_at from public.playlists p
     where p.user_id = u and (only_room is null or p.room = only_room)
       and (coalesce(words, '') = '' or strpos(lower(p.title || ' ' || coalesce(p.for_whom, '')), lower(words)) > 0)
     order by p.updated_at desc limit 50) x);
end; $$;
revoke execute on function public.connect_lists(text, text, text) from public;
grant execute on function public.connect_lists(text, text, text) to anon, authenticated;

-- The program itself ends the connection, with any of its keys.
create function public.connect_end(token text) returns boolean language sql security definer set search_path = '' as $$
  delete from public.connections c using public.connection_keys k where k.hash = public.connect_hash(token) and k.connection = c.id and k.kind <> 'code';
  select true;
$$;
revoke execute on function public.connect_end(text) from public;
grant execute on function public.connect_end(text) to anon, authenticated;
