-- 015_problems.sql
-- What went wrong while an agent used the site, told by the agent itself (24 December 2026), for the owner to act on: a tool that gave the
-- wrong recording, an order that was lost, an error. Kept are the tool, what was asked of it, what came back and what was expected. The
-- Worker takes out playlist addresses and e-mail addresses before it sends one here, and no person is stored with it. Only adds.
-- Run once per project, after 014.

create table public.problems (
  id       bigint generated always as identity primary key,
  key      text not null unique,
  kind     text not null check (kind in ('wrong_song', 'missing', 'order', 'error', 'confusing', 'other')),
  tool     text not null default '' check (length(tool) <= 40),
  what     text not null check (length(what) between 1 and 600),
  wanted   text check (length(wanted) <= 400),
  song     text check (song ~ '^[0-9a-z]{6,24}$'),
  by       text check (length(by) <= 40),
  n        int not null default 1,
  status   text not null default 'open' check (status in ('open', 'fixed', 'declined')),
  first_at timestamptz not null default now(),
  last_at  timestamptz not null default now()
);
create index problems_status on public.problems (status, n desc, last_at desc);
alter table public.problems enable row level security;
revoke all on public.problems from anon, authenticated;
grant select, update (status) on public.problems to authenticated;
create policy "owner reads problems"   on public.problems for select to authenticated using ((select public.is_owner()));
create policy "owner settles problems" on public.problems for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

-- The only way in. The same words about the same tool are counted, not repeated; a settled one opens again. 60 new ones an hour from
-- everyone together, and 2,000 open ones at most.
create function public.report_problem(kind text, tool text, what text, wanted text default null, song text default null, by text default null) returns boolean language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare k text;
begin
  if $1 not in ('wrong_song', 'missing', 'order', 'error', 'confusing', 'other') or btrim(coalesce($3, '')) = '' then return false; end if;
  k := md5($1 || '|' || coalesce($2, '') || '|' || lower(regexp_replace(btrim($3), '\s+', ' ', 'g')));
  update public.problems set n = n + 1, last_at = now(), status = 'open' where key = k;
  if found then return true; end if;
  if (select count(*) from public.problems p where p.first_at > now() - interval '1 hour') >= 60
     or (select count(*) from public.problems p where p.status = 'open') >= 2000 then return false; end if;
  insert into public.problems (key, kind, tool, what, wanted, song, by) values (
    k, $1, left(coalesce($2, ''), 40), left(btrim($3), 600), nullif(left(btrim(coalesce($4, '')), 400), ''),
    case when $5 ~ '^[0-9a-z]{6,24}$' then $5 end, nullif(left(coalesce($6, ''), 40), ''))
  on conflict (key) do nothing;
  return true;
end; $$;
revoke execute on function public.report_problem(text, text, text, text, text, text) from public;
grant execute on function public.report_problem(text, text, text, text, text, text) to anon, authenticated;
