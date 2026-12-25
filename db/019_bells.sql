-- 019_bells.sql
-- A sign on the phone when a friend has written (25 December 2026):
--
--   bells          the devices on which somebody wants to be told, each by a number. What stands behind the number only the Worker knows
--   messages.rung  whether a sign was sent for this message
--
-- Only adds. Nobody reads the table; whoever writes to a friend gets the numbers of that friend's devices through the Worker, and only as
-- long as there is something the friend has not read. Run once per project, after 018.

create table public.bells (
  user_id uuid not null references public.profiles(id) on delete cascade,
  bell    text not null check (bell ~ '^[A-Za-z0-9]{24}$'),
  at      timestamptz not null default now(),
  primary key (user_id, bell)
);
create index bells_bell on public.bells (bell);
alter table public.bells enable row level security;
revoke all on public.bells from anon, authenticated;
alter table public.messages add column rung boolean not null default false;

-- A device tells of one person's messages: of whoever switched it on last. A person has at most ten.
create function public.bell_set(device text, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself();
begin
  delete from public.bells b where b.bell = device and (b.user_id <> me or not yes);
  if not yes then return; end if;
  insert into public.bells (user_id, bell) values (me, device) on conflict (user_id, bell) do update set at = now();
  delete from public.bells b where b.user_id = me and b.bell not in (select x.bell from public.bells x where x.user_id = me order by x.at desc limit 10);
end; $$;
-- What this person has written to a friend that is not read yet and was not told of: the newest of it, and where to tell it. Each message
-- is told of once.
create function public.ring(name text) returns json language plpgsql security definer set search_path = '' as $$
declare me uuid := public.myself(); u uuid := public.my_friend(name); m public.messages;
begin
  select * into m from public.messages x where x.from_id = me and x.to_id = u and x.seen_at is null and not x.rung order by x.id desc limit 1;
  if m.id is null then return null; end if;
  update public.messages x set rung = true where x.from_id = me and x.to_id = u and not x.rung;
  return json_build_object('from', (select p.handle from public.profiles p where p.id = me), 'words', m.words, 'item', m.item,
    'bells', (select coalesce(json_agg(b.bell), '[]'::json) from public.bells b where b.user_id = u));
end; $$;
revoke execute on function public.bell_set(text, boolean), public.ring(text) from public, anon;
grant execute on function public.bell_set(text, boolean), public.ring(text) to authenticated;
