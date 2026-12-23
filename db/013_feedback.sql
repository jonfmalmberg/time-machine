-- 013_feedback.sql
-- What listeners tell the site, by what they do and in words (23 December 2026):
--
--   loves     songs a signed-in person has given a heart, so the hearts follow them to another device
--   verdicts  how often a song was kept or turned down in a playlist, by place. Numbers only: no person, no playlist, no comment
--   reports   "this is wrong", sent from a song's menu, for the owner to settle
--
-- Only adds. Run once per project, after 012.

create table public.loves (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  song    text not null check (length(song) between 1 and 24),
  title   text not null check (length(title) <= 200),
  artist  text not null default '' check (length(artist) <= 200),
  art     text check (length(art) <= 200),
  genres  text[] check (coalesce(array_length(genres, 1), 0) <= 3),
  at      timestamptz not null default now(),
  primary key (user_id, song)
);
alter table public.loves enable row level security;
revoke all on public.loves from anon, authenticated;
grant select, delete on public.loves to authenticated;
grant insert (user_id, song, title, artist, art, genres, at), update (user_id, song, title, artist, art, genres, at) on public.loves to authenticated;
create policy "read own loves"   on public.loves for select to authenticated using (user_id = (select auth.uid()));
create policy "add own loves"    on public.loves for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own loves" on public.loves for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "remove own loves" on public.loves for delete to authenticated using (user_id = (select auth.uid()));

-- At most 5,000 hearts are kept per person; the oldest go first.
create function public.loves_cap() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.loves l where l.user_id = new.user_id) >= 5000 then
    delete from public.loves where (user_id, song) in (select l.user_id, l.song from public.loves l where l.user_id = new.user_id order by l.at limit 1);
  end if;
  return new;
end; $$;
revoke execute on function public.loves_cap() from public, anon, authenticated;
create trigger loves_cap before insert on public.loves for each row execute function public.loves_cap();

create table public.verdicts (
  song    text not null check (song ~ '^[0-9a-z]{6,24}$'),
  place   text not null default '' check (place ~ '^([A-Z]{2})?$'),
  kept    int not null default 0,
  out     int not null default 0,
  last_at timestamptz not null default now(),
  primary key (song, place)
);
alter table public.verdicts enable row level security;
revoke all on public.verdicts from anon, authenticated;
grant select on public.verdicts to authenticated;
create policy "owner reads verdicts" on public.verdicts for select to authenticated using ((select public.is_owner()));

-- Sent by the Worker when a playlist is sent back: [{"s": song, "p": place, "v": 1 or -1}], 120 at most.
-- Past 3,000 songs judged in an hour nothing more is counted, so nobody can bury the numbers.
create function public.add_verdicts(items jsonb) returns int language plpgsql security definer set search_path = '' as $$
declare c int;
begin
  if jsonb_typeof(items) <> 'array' then return 0; end if;
  if (select count(*) from public.verdicts v where v.last_at > now() - interval '1 hour') > 3000 then return 0; end if;
  insert into public.verdicts as t (song, place, kept, out)
    select x.s, x.p, count(*) filter (where x.v > 0), count(*) filter (where x.v < 0)
      from (select i->>'s' as s, case when i->>'p' ~ '^[A-Z]{2}$' then i->>'p' else '' end as p, case i->>'v' when '1' then 1 when '-1' then -1 else 0 end as v
              from jsonb_array_elements(items) with ordinality as e(i, k) where k <= 120) x
     where x.s ~ '^[0-9a-z]{6,24}$' and x.v <> 0 group by x.s, x.p
  on conflict (song, place) do update set kept = t.kept + excluded.kept, out = t.out + excluded.out, last_at = now();
  get diagnostics c = row_count;
  return c;
end; $$;
revoke execute on function public.add_verdicts(jsonb) from public;
grant execute on function public.add_verdicts(jsonb) to anon, authenticated;

create table public.reports (
  id       bigint generated always as identity primary key,
  song     text not null check (song ~ '^[0-9a-z]{6,24}$'),
  title    text not null check (length(title) between 1 and 200),
  artist   text not null default '' check (length(artist) <= 200),
  kind     text not null check (kind in ('year', 'place', 'credit', 'sound', 'genre', 'other')),
  note     text check (length(note) <= 300),
  n        int not null default 1,
  status   text not null default 'open' check (status in ('open', 'fixed', 'declined')),
  first_at timestamptz not null default now(),
  last_at  timestamptz not null default now(),
  unique (song, kind)
);
create index reports_status on public.reports (status, n desc, last_at desc);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant select, update (status) on public.reports to authenticated;
create policy "owner reads reports"   on public.reports for select to authenticated using ((select public.is_owner()));
create policy "owner settles reports" on public.reports for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

-- The only way in. The same complaint about the same song is counted, not repeated; a settled one opens again.
create function public.report_song(song text, title text, artist text, kind text, note text default null) returns boolean language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if $1 !~ '^[0-9a-z]{6,24}$' or coalesce($2, '') = '' or $4 not in ('year', 'place', 'credit', 'sound', 'genre', 'other') then return false; end if;
  if (select count(*) from public.reports r where r.last_at > now() - interval '1 hour') >= 200 then return false; end if;
  insert into public.reports as t (song, title, artist, kind, note) values ($1, left($2, 200), left(coalesce($3, ''), 200), $4, nullif(left(btrim(coalesce($5, '')), 300), ''))
  on conflict (song, kind) do update set n = t.n + 1, last_at = now(), status = 'open', note = coalesce(excluded.note, t.note);
  return true;
end; $$;
revoke execute on function public.report_song(text, text, text, text, text) from public;
grant execute on function public.report_song(text, text, text, text, text) to anon, authenticated;
