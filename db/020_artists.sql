-- 020_artists.sql
-- The artists somebody follows (25 December 2026), so that they go along to another device, as the hearts for songs do. On the page that friends may
-- see, they stand beside the songs somebody loves, under the same switch. Only adds. Run once per project, after 019.

create table public.follows (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  artist  text not null check (artist ~ '^[0-9a-z]{6,24}$'),
  name    text not null check (length(name) between 1 and 200),
  art     text check (length(art) <= 200),
  cc      text not null default '' check (cc ~ '^([A-Z]{2})?$'),
  genres  text[] check (coalesce(array_length(genres, 1), 0) <= 3),
  at      timestamptz not null default now(),
  primary key (user_id, artist)
);
alter table public.follows enable row level security;
revoke all on public.follows from anon, authenticated;
grant select, delete on public.follows to authenticated;
grant insert (user_id, artist, name, art, cc, genres, at), update (user_id, artist, name, art, cc, genres, at) on public.follows to authenticated;
create policy "read own follows"   on public.follows for select to authenticated using (user_id = (select auth.uid()));
create policy "add own follows"    on public.follows for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own follows" on public.follows for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "remove own follows" on public.follows for delete to authenticated using (user_id = (select auth.uid()));

-- At most 1,000 artists are kept per person; the oldest go first.
create function public.follows_cap() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.follows f where f.user_id = new.user_id) >= 1000 then
    delete from public.follows where (user_id, artist) in (select f.user_id, f.artist from public.follows f where f.user_id = new.user_id and f.artist <> new.artist order by f.at limit 1);
  end if;
  return new;
end; $$;
revoke execute on function public.follows_cap() from public, anon, authenticated;
create trigger follows_cap before insert on public.follows for each row execute function public.follows_cap();

-- The page of somebody, as in 018, and now with the artists they follow.
create or replace function public.page_of(name text) returns json language plpgsql stable security definer set search_path = '' as $$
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
       from (select * from public.loves l where l.user_id = u order by l.at desc limit 100) x) end,
    'artists', case when all_of and g.loves then (select coalesce(json_agg(json_build_object('artist', x.artist, 'name', x.name, 'art', x.art, 'cc', x.cc) order by x.at desc), '[]'::json)
       from (select * from public.follows a where a.user_id = u order by a.at desc limit 60) x) end);
end; $$;
