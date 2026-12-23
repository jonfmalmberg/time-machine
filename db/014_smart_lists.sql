-- 014_smart_lists.sql
-- Lists that keep themselves, made by a listener (23 December 2026): "loved, from Japan, 1980s" under a name. Only the rule is stored;
-- the songs come from the hearts and the history, which have tables of their own. Only adds. Run once per project, after 013.

create table public.smart_lists (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  id      text not null check (id ~ '^[0-9a-z]{6,12}$'),
  name    text not null check (length(name) between 1 and 60),
  rule    jsonb not null check (jsonb_typeof(rule) = 'object' and length(rule::text) <= 400),
  at      timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.smart_lists enable row level security;
revoke all on public.smart_lists from anon, authenticated;
grant select, delete on public.smart_lists to authenticated;
grant insert (user_id, id, name, rule), update (user_id, id, name, rule) on public.smart_lists to authenticated;
create policy "read own lists"   on public.smart_lists for select to authenticated using (user_id = (select auth.uid()));
create policy "add own lists"    on public.smart_lists for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change own lists" on public.smart_lists for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "remove own lists" on public.smart_lists for delete to authenticated using (user_id = (select auth.uid()));

-- At most 50 lists are kept per person; the oldest go first.
create function public.smart_lists_cap() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.smart_lists l where l.user_id = new.user_id) >= 50 then
    delete from public.smart_lists where (user_id, id) in (select l.user_id, l.id from public.smart_lists l where l.user_id = new.user_id and l.id <> new.id order by l.at limit 1);
  end if;
  return new;
end; $$;
revoke execute on function public.smart_lists_cap() from public, anon, authenticated;
create trigger smart_lists_cap before insert on public.smart_lists for each row execute function public.smart_lists_cap();
