-- 010_review_marks.sql
-- The owner's review of what the lead puts on the test site. The release notes
-- themselves are a file in the repository (docs/releases/notes.json), written
-- beside the page at build time; this table holds only the owner's mark and
-- comment on each item of those notes. Owner only: nobody else can read or
-- change a row. The lead reads it from the database at the start of a session.
--
-- For the dev project, where the owner reviews. It is not needed on prod: the
-- Review tab is shown on the test site only. Run once, after
-- 009_admin_usage_series.sql. Nothing here touches existing data.

create table public.review_marks (
  item       text primary key check (char_length(item) between 1 and 80),
  status     text not null default 'open' check (status in ('open', 'ok', 'fix', 'later')),
  comment    text check (comment is null or char_length(comment) <= 4000),
  updated_at timestamptz not null default now()
);
alter table public.review_marks enable row level security;
revoke all on public.review_marks from public, anon, authenticated;
grant select, insert, update, delete on public.review_marks to authenticated;
create policy review_marks_owner_all on public.review_marks for all to authenticated using (public.is_owner()) with check (public.is_owner());
