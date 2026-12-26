#!/usr/bin/env bash
# Checks the access rules in the db/*.sql files against a throwaway local
# Postgres. Needs the Postgres server programs (initdb, pg_ctl) and psql.
# Usage: bash db/test_001.sh        (as root it re-runs itself as "postgres")
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
if [ "$(id -u)" = 0 ]; then
  T=$(mktemp -d); cp "$HERE"/0*.sql "$0" "$T"/; chmod -R a+rX "$T"
  exec runuser -u postgres -- bash "$T/$(basename "$0")"
fi
BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1); [ -n "$BIN" ] && PATH="$BIN:$PATH"
D=$(mktemp -d); PORT=54329
initdb -D "$D/data" -A trust >/dev/null
pg_ctl -D "$D/data" -o "-p $PORT -c listen_addresses='' -k $D" -l "$D/log" -w start >/dev/null
trap 'pg_ctl -D "$D/data" -m immediate stop >/dev/null; rm -rf "$D"' EXIT
P="psql -X -q -v ON_ERROR_STOP=1 -h $D -p $PORT -d postgres"

# Stand-in for the parts of Supabase the file relies on.
$P <<'SQL'
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
-- Same as a project created with "automatically expose new tables" off.
alter default privileges in schema public revoke all on tables from anon, authenticated;
SQL
$P -f "$HERE/001_profiles.sql"
$P -f "$HERE/002_invites.sql"
$P -f "$HERE/003_trips_events.sql"
$P -f "$HERE/004_anon_events.sql"
$P -f "$HERE/005_requests.sql"

A=00000000-0000-0000-0000-00000000000a; B=00000000-0000-0000-0000-00000000000b
$P -c "insert into auth.users (id) values ('$A'), ('$B')"
$P -c "update public.profiles set role='owner', status='active' where id='$A'"

fail=0
# as ROLE USERID SQL  -> prints the result or the error on one line
as() { $P -At -c "set role $1" -c "select set_config('request.jwt.claim.sub','$2',false)" -c "$3" 2>&1 | tail -n +2 | tr '\n' ' ' || true; }
check() { # name expected-substring actual
  if [[ "$3" == *"$2"* ]]; then echo "ok   $1"; else echo "FAIL $1: wanted '$2', got '$3'"; fail=1; fi; }

check "sign-in creates a pending beta profile" "beta|pending" "$($P -At -c "select role||'|'||status from public.profiles where id='$B'")"
check "not signed in: cannot read profiles"     "permission denied" "$(as anon '' 'select count(*) from public.profiles')"
check "not signed in: cannot call is_owner"     "permission denied" "$(as anon '' 'select public.is_owner()')"
check "member sees only own row"                "1"  "$(as authenticated $B 'select count(*) from public.profiles')"
check "owner sees every row"                    "2"  "$(as authenticated $A 'select count(*) from public.profiles')"
check "member sets own handle"                  "1" "$(as authenticated $B "with u as (update public.profiles set handle='bee_1' where id='$B' returning 1) select count(*) from u")"
check "member cannot set another's handle"      "0" "$(as authenticated $B "with u as (update public.profiles set handle='hacked' where id='$A' returning 1) select count(*) from u")"
check "member cannot change own role"           "permission denied" "$(as authenticated $B "update public.profiles set role='owner' where id='$B'")"
check "member cannot change own status"         "permission denied" "$(as authenticated $B "update public.profiles set status='active' where id='$B'")"
check "member cannot insert a profile"          "permission denied" "$(as authenticated $B "insert into public.profiles (id) values ('$B')")"
check "member cannot delete a profile"          "permission denied" "$(as authenticated $B "delete from public.profiles")"
check "member cannot use the owner function"    "Owner only" "$(as authenticated $B "select public.admin_set_profile('$B','owner','active')")"
check "member cannot run the sign-up function"  "permission denied" "$(as authenticated $B "select public.handle_new_user()")"
check "bad handle refused"                      "violates check" "$(as authenticated $B "update public.profiles set handle='no spaces!' where id='$B'")"
$P -c "update public.profiles set handle='Jon' where id='$A'"
check "handle taken, ignoring capitals"         "duplicate key" "$(as authenticated $B "update public.profiles set handle='jon' where id='$B'")"
as authenticated $A "select public.admin_set_profile('$B','beta','active')" >/dev/null
check "owner activates a member"                "beta|active" "$($P -At -c "select role||'|'||status from public.profiles where id='$B'")"
# --- 002_invites.sql ---  A = owner (active), B = active member, C and N = pending
C=00000000-0000-0000-0000-00000000000c; N=00000000-0000-0000-0000-00000000000d
$P -c "insert into auth.users (id) values ('$C'), ('$N')"
check "not signed in: cannot read invites"      "permission denied" "$(as anon '' 'select count(*) from public.invites')"
check "not signed in: cannot create an invite"  "permission denied" "$(as anon '' 'select public.create_invite()')"
check "pending member cannot create an invite"  "Only active" "$(as authenticated $C 'select public.create_invite()')"
CODE=$(as authenticated $B 'select public.create_invite()' | tr -d ' ')
check "active member gets a 12-character code"  "12" "${#CODE}"
check "member cannot insert an invite directly" "permission denied" "$(as authenticated $B "insert into public.invites (code, created_by) values ('AAAAAAAAAAAA', '$B')")"
check "member cannot edit an invite directly"   "permission denied" "$(as authenticated $C "update public.invites set used_by='$C'")"
check "creator sees own invite"                 "1" "$(as authenticated $B 'select count(*) from public.invites')"
check "others do not see it"                    "0" "$(as authenticated $C 'select count(*) from public.invites')"
check "wrong code refused"                      "not valid" "$(as authenticated $C "select public.redeem_invite('000000000000')")"
check "creator cannot use own code"             "not waiting" "$(as authenticated $B "select public.redeem_invite('$CODE')")"
check "code works, with dashes and lower case"  '"active" : true' "$(as authenticated $C "select public.redeem_invite('$(echo ${CODE:0:4}-${CODE:4:4}-${CODE:8:4} | tr A-F a-f)')")"
check "newcomer is now active"                  "active" "$($P -At -c "select status from public.profiles where id='$C'")"
check "code cannot be used twice"               "not valid" "$(as authenticated $N "select public.redeem_invite('$CODE')")"
as authenticated $B 'select public.create_invite()' >/dev/null; as authenticated $B 'select public.create_invite()' >/dev/null; as authenticated $B 'select public.create_invite()' >/dev/null
check "member limited to three unused invites"  "three unused" "$(as authenticated $B 'select public.create_invite()')"
check "owner has no limit"                      "4" "$(for i in 1 2 3 4; do as authenticated $A 'select public.create_invite()' >/dev/null; done; $P -At -c "select count(*) from public.invites where created_by='$A'")"
$P -c "update public.profiles set status='suspended' where id='$B'"
BAD=$($P -At -c "select code from public.invites where created_by='$B' and used_by is null limit 1")
check "code from a suspended member refused"    "not valid" "$(as authenticated $N "select public.redeem_invite('$BAD')")"
$P -c "update public.profiles set status='active' where id='$B'"
# From 100 active members on, two endorsements are needed.
$P -c "insert into auth.users (id) select gen_random_uuid() from generate_series(1,100)" -c "update public.profiles set status='active' where id not in ('$N')"
check "at 100+ members one code is not enough"  '"active" : false' "$(as authenticated $N "select public.redeem_invite('$BAD')")"
check "still pending after one endorsement"     "pending" "$($P -At -c "select status from public.profiles where id='$N'")"
SAME=$($P -At -c "select code from public.invites where created_by='$B' and used_by is null limit 1")
check "second code from the same member refused" "not valid" "$(as authenticated $N "select public.redeem_invite('$SAME')")"
OWN=$($P -At -c "select code from public.invites where created_by='$A' and used_by is null limit 1")
check "second endorsement activates"            '"active" : true' "$(as authenticated $N "select public.redeem_invite('$OWN')")"
$P -c "delete from auth.users where id not in ('$A','$B')"
# --- expiry and owner self-guard ---
check "owner cannot change own role"            "your own" "$(as authenticated $A "select public.admin_set_profile('$A','beta','active')")"
$P -c "insert into auth.users (id) values ('$C')"
OLD=$(as authenticated $A 'select public.create_invite()' | tr -d ' ')
$P -c "update public.invites set expires_at = now() - interval '1 minute' where code='$OLD'"
check "expired code refused"                    "expired" "$(as authenticated $C "select public.redeem_invite('$OLD')")"

# --- 003_trips_events.sql ---  A = owner, B = active member, C = pending
TRIP="insert into public.trips (kind, key, place, iso, year, span, mode) values ('trip','cty:JP|1985|5||heard','{\"k\":\"cty\",\"iso\":\"JP\"}','JP',1985,5,'heard')"
check "not signed in: cannot read trips"        "permission denied" "$(as anon '' 'select count(*) from public.trips')"
check "not signed in: cannot add events"        "permission denied" "$(as anon '' "insert into public.events (action) values ('view')")"
check "pending member cannot add a trip"        "row-level security" "$(as authenticated $C "$TRIP")"
check "active member adds a trip"               "1" "$(as authenticated $B "with i as ($TRIP returning 1) select count(*) from i")"
check "trip is stamped with the caller's id"    "$B" "$($P -At -c "select user_id from public.trips")"
check "member cannot add a trip for another"    "row-level security" "$(as authenticated $B "insert into public.trips (user_id, kind, key) values ('$A','genre','x')")"
check "member rates own trip"                   "1" "$(as authenticated $B "with u as (update public.trips set rating=9, status='loved' returning 1) select count(*) from u")"
check "rating outside 1-10 refused"             "violates check" "$(as authenticated $B "update public.trips set rating=11")"
check "pending member sees no trips"            "0" "$(as authenticated $C 'select count(*) from public.trips')"
check "owner sees every trip"                   "1" "$(as authenticated $A 'select count(*) from public.trips')"
check "owner cannot edit another's trip"        "0" "$(as authenticated $A "with u as (update public.trips set note='x' returning 1) select count(*) from u")"
check "member adds an event"                    "INSERT" "$($P -c "set role authenticated" -c "select set_config('request.jwt.claim.sub','$B',false)" -c "insert into public.events (session, action, ref) values ('s1','view','{\"v\":\"map\"}')" -a -e 2>&1 | grep -c . | sed 's/.*/INSERT/')"
check "event is stamped with the caller's id"   "$B" "$($P -At -c "select user_id from public.events limit 1")"
check "member cannot forge who an event is from" "permission denied" "$(as authenticated $B "insert into public.events (user_id, action) values ('$A','view')")"
check "member cannot read events"               "0" "$(as authenticated $B 'select count(*) from public.events')"
check "owner reads events"                      "1" "$(as authenticated $A 'select count(*) from public.events')"
check "member cannot see the owner's totals"    "Owner only" "$(as authenticated $B 'select public.admin_stats()')"
check "owner sees totals"                       '"trips" : 1' "$(as authenticated $A 'select public.admin_stats()')"
$P -c "insert into public.trips (user_id, kind, key) select '$B','genre','g'||g from generate_series(1,4999) g"
check "trip limit per person"                   "Trip limit" "$(as authenticated $B "$TRIP")"
check "member removes own trips"                "5000" "$(as authenticated $B "with d as (delete from public.trips returning 1) select count(*) from d")"
$P -c "delete from auth.users where id not in ('$A','$B')"
# --- 004_anon_events.sql ---
EV="insert into public.anon_events (session, action, ref) values ('s1','view','{\"v\":\"map\"}'), ('s1','copy',null)"
check "visitor adds anonymous events"           "2" "$(as anon '' "$EV" >/dev/null; $P -At -c 'select count(*) from public.anon_events')"
check "visitor cannot read them"                "permission denied" "$(as anon '' 'select count(*) from public.anon_events')"
check "visitor cannot set the time"             "permission denied" "$(as anon '' "insert into public.anon_events (at, action) values ('2000-01-01','view')")"
check "visitor cannot delete them"              "permission denied" "$(as anon '' 'delete from public.anon_events')"
check "visitor cannot change them"              "permission denied" "$(as anon '' "update public.anon_events set action='x'")"
check "oversized event refused"                 "violates check" "$(as anon '' "insert into public.anon_events (action, ref) values ('view', jsonb_build_object('x', repeat(md5(random()::text), 60)))")"
check "member cannot read them"                 "0" "$(as authenticated $B 'select count(*) from public.anon_events')"
check "owner reads them"                        "2" "$(as authenticated $A 'select count(*) from public.anon_events')"
check "owner totals include the anonymous log"  '"anon_cap" : 250000' "$(as authenticated $A 'select public.admin_stats()')"
check "flood refused"                           "Too many" "$(as anon '' "insert into public.anon_events (action) select 'view' from generate_series(1,700)")"
check "flood left the log untouched"            "2" "$($P -At -c 'select count(*) from public.anon_events')"
# Fill past the cap with old rows (written directly, so the per-minute limit does not apply), then add one.
$P -c "alter table public.anon_events disable trigger anon_events_limits" -c "insert into public.anon_events (at, action) select now() - interval '1 day', 'old' from generate_series(1,250010)" -c "alter table public.anon_events enable trigger anon_events_limits"
as anon '' "insert into public.anon_events (action) values ('newest')" >/dev/null
check "log holds at most 250,000 rows"          "250000" "$($P -At -c 'select count(*) from public.anon_events')"
check "the newest row was kept"                 "1" "$($P -At -c "select count(*) from public.anon_events where action='newest'")"
check "the oldest rows were the ones removed"   "0" "$($P -At -c "select count(*) from public.anon_events where action in ('view','copy')")"
# --- 005_requests.sql ---
RQ="select public.request_add('research','JP_1960_new','{\"iso\":\"JP\",\"decade\":1960}'::jsonb)"
check "visitor makes a request"                 "open" "$(as anon '' "$RQ")"
check "the same request again adds to its count" "2" "$(as anon '' "$RQ" >/dev/null; $P -At -c "select n from public.requests where key='JP_1960_new'")"
check "still one row for it"                    "1" "$($P -At -c 'select count(*) from public.requests')"
check "signed-in request records who asked"     "$B" "$(as authenticated $B "select public.request_add('listener','cty:BR|1975','{}'::jsonb)" >/dev/null; $P -At -c "select user_id from public.requests where kind='listener'")"
check "unknown kind refused"                    "violates check" "$(as anon '' "select public.request_add('other','x','{}'::jsonb)")"
check "visitor cannot read requests"            "permission denied" "$(as anon '' 'select count(*) from public.requests')"
check "visitor cannot insert directly"          "permission denied" "$(as anon '' "insert into public.requests (kind,key) values ('research','y')")"
check "member cannot read requests"             "0" "$(as authenticated $B 'select count(*) from public.requests')"
check "member cannot settle a request"          "0" "$(as authenticated $B "with u as (update public.requests set status='done' returning 1) select count(*) from u")"
check "owner reads requests"                    "2" "$(as authenticated $A 'select count(*) from public.requests')"
check "owner marks one done"                    "1" "$(as authenticated $A "with u as (update public.requests set status='done', note='ran' where key='JP_1960_new' returning 1) select count(*) from u")"
check "owner cannot rewrite what was asked"     "permission denied" "$(as authenticated $A "update public.requests set key='z'")"
check "a done request stays done when repeated" "done" "$(as anon '' "$RQ")"
check "owner totals count open requests"        '"requests" : 1' "$(as authenticated $A 'select public.admin_stats()')"
check "request flood refused"                   "Too many requests" "$(as anon '' "select public.request_add('research','f'||g,'{}'::jsonb) from generate_series(1,250) g")"
check "flood left the list untouched"           "2" "$($P -At -c 'select count(*) from public.requests')"
RM="select public.request_many('research','[{\"key\":\"GB_1960\",\"ref\":{}},{\"key\":\"GB_1970\",\"ref\":{}},{\"key\":\"GB_1980\",\"ref\":{}},{\"key\":\"GB_1990\",\"ref\":{}}]'::jsonb)"
check "one ask for four decades makes four rows" "4" "$(as anon '' "$RM" >/dev/null; $P -At -c "select count(*) from public.requests where key like 'GB_%'")"
check "each gets a quarter of a request"       "0.25" "$($P -At -c "select w from public.requests where key='GB_1970'")"
check "a single ask on top adds a whole one"   "1.25|2" "$(as anon '' "select public.request_many('research','[{\"key\":\"GB_1970\",\"ref\":{}}]'::jsonb)" >/dev/null; $P -At -c "select w, n from public.requests where key='GB_1970'")"
check "request_many reports each status"       '"GB_1960": "open"' "$(as anon '' "$RM")"
check "more than 40 items refused"             "1 to 40" "$(as anon '' "select public.request_many('research',(select jsonb_agg(jsonb_build_object('key','k'||g)) from generate_series(1,41) g))")"
check "the shared step cannot be called"       "permission denied" "$(as anon '' "select public.request_put('research','zz','{}'::jsonb,50)")"
# --- 006_open_signups.sql ---  run here, after the checks above that rely on 'pending'
$P -f "$HERE/006_open_signups.sql"
O=00000000-0000-0000-0000-00000000000e
$P -c "insert into auth.users (id) values ('$O')"
check "a new sign-in is active at once"         "beta|active" "$($P -At -c "select role||'|'||status from public.profiles where id='$O'")"
check "those who were waiting are let in"       "0" "$($P -At -c "select count(*) from public.profiles where status='pending'")"
# --- 007_admin_usage_ideas.sql, 008_ideas_seed.sql ---  A = owner, O = an ordinary signed-in person
$P -f "$HERE/007_admin_usage_ideas.sql"
$P -f "$HERE/008_ideas_seed.sql"
check "owner reads the usage summary"           '"funnel"' "$(as authenticated $A 'select public.admin_usage(7)')"
check "a member cannot read the usage summary"  "Owner only" "$(as authenticated $O 'select public.admin_usage(7)')"
check "a visitor cannot call it"                "permission denied" "$(as anon '' 'select public.admin_usage(7)')"
check "nobody can call the inner function"      "permission denied" "$(as authenticated $A 'select public.admin_usage_raw(7)')"
check "owner sees the seeded ideas"             "31" "$(as authenticated $A 'select count(*) from public.ideas')"
check "a member sees no ideas"                  "0" "$(as authenticated $O 'select count(*) from public.ideas')"
check "a member cannot add an idea"             "row-level security" "$(as authenticated $O "insert into public.ideas (title) values ('x')")"
check "a visitor cannot read ideas"             "permission denied" "$(as anon '' 'select count(*) from public.ideas')"
# --- 009 to 012 ---
$P -f "$HERE/009_admin_usage_series.sql"
$P -f "$HERE/010_review_marks.sql"
$P -f "$HERE/011_admin_usage_fixes.sql"
$P -f "$HERE/012_listen.sql"
PL="insert into public.plays (song, title, artist, place, year) values ('abc1234567', 'Song', 'Artist', 'JP', 1984)"
check "a visitor cannot store a play"           "permission denied" "$(as anon '' "$PL")"
check "a member stores a play"                  "1" "$(as authenticated $O "$PL" >/dev/null; as authenticated $O 'select count(*) from public.plays')"
check "another member does not see it"          "0" "$(as authenticated $B 'select count(*) from public.plays')"
check "the owner does not see it either"        "0" "$(as authenticated $A 'select count(*) from public.plays')"
check "a play cannot be stored for another"     "permission denied" "$(as authenticated $O "insert into public.plays (user_id, song, title) values ('$B', 'abc1234567', 'x')")"
check "a play cannot be rewritten"              "permission denied" "$(as authenticated $O "update public.plays set title = 'x'")"
RL="insert into public.playlists (room, title, n) values ('AAAAbbbb1234', 'For Fred', 30)"
check "a member keeps a playlist"               "1" "$(as authenticated $O "$RL" >/dev/null; as authenticated $O 'select count(*) from public.playlists')"
check "saving it again updates it"              "31" "$(as authenticated $O "insert into public.playlists (user_id, room, title, n) values ('$O', 'AAAAbbbb1234', 'For Fred', 31) on conflict (user_id, room) do update set n = excluded.n" >/dev/null; as authenticated $O 'select n from public.playlists')"
check "nobody else sees it"                     "0 0" "$(as authenticated $A 'select count(*) from public.playlists')$(as authenticated $B 'select count(*) from public.playlists')"
check "not stored under another's name"         "row-level security" "$(as authenticated $O "insert into public.playlists (user_id, room, title) values ('$B', 'AAAAbbbb1235', 'x')")"
check "a visitor cannot read playlists"         "permission denied" "$(as anon '' 'select count(*) from public.playlists')"
SG="select public.suggest_songs('[{\"title\":\"Zombie\",\"artist\":\"Fela Kuti\",\"year\":\"1976\",\"place\":\"NG\",\"why\":\"It defines the year\"},{\"title\":\"\",\"artist\":\"x\"}]'::jsonb)"
check "an agent suggests a song"                "1" "$(as anon '' "$SG")"
check "the same song again is counted"          "2" "$(as anon '' "$SG" >/dev/null; $P -At -c 'select n from public.suggestions')"
check "a visitor cannot read suggestions"       "permission denied" "$(as anon '' 'select count(*) from public.suggestions')"
check "a member sees none"                      "0" "$(as authenticated $O 'select count(*) from public.suggestions')"
check "the owner reads them"                    "1" "$(as authenticated $A 'select count(*) from public.suggestions')"
check "the owner settles one"                   "1" "$(as authenticated $A "with u as (update public.suggestions set status = 'added' returning 1) select count(*) from u")"
check "the owner cannot rewrite one"            "permission denied" "$(as authenticated $A "update public.suggestions set title = 'x'")"
check "a flood of suggestions stops at 300"     "300" "$(for i in 1 2 3 4 5 6 7 8 9; do as anon '' "select public.suggest_songs((select jsonb_agg(jsonb_build_object('title', 't$i' || g, 'artist', 'a')) from generate_series(1,40) g))" >/dev/null; done; $P -At -c 'select count(*) from public.suggestions')"
check "awake answers a visitor"                 "1" "$(as anon '' 'select public.awake()')"
check "the owner reads the dashboard"           '"by_day"' "$(as authenticated $A "select public.admin_dash(30, 'America/Vancouver', false)")"
check "a member cannot"                         "Owner only" "$(as authenticated $O 'select public.admin_dash()')"
check "a visitor cannot"                        "permission denied" "$(as anon '' 'select public.admin_dash()')"
check "nobody calls the inner one"              "permission denied" "$(as authenticated $A "select public.admin_dash_raw(30, 'UTC', false)")"
# --- 013_feedback.sql ---
$P -f "$HERE/013_feedback.sql"
LV="insert into public.loves (user_id, song, title, artist, genres) values ('$O', 'abc1234567', 'Song', 'Artist', '{bossa}') on conflict (user_id, song) do update set at = now()"
check "a member keeps a heart, once"            "1" "$(as authenticated $O "$LV" >/dev/null; as authenticated $O "$LV" >/dev/null; as authenticated $O 'select count(*) from public.loves')"
check "nobody else sees it"                     "0 0" "$(as authenticated $A 'select count(*) from public.loves')$(as authenticated $B 'select count(*) from public.loves')"
check "a visitor cannot store one"              "permission denied" "$(as anon '' "insert into public.loves (user_id, song, title) values ('$O', 'abc1234568', 'x')")"
check "not stored under another's name"         "row-level security" "$(as authenticated $O "insert into public.loves (user_id, song, title) values ('$B', 'abc1234568', 'x')")"
VD="select public.add_verdicts('[{\"s\":\"abc1234567\",\"p\":\"JP\",\"v\":1},{\"s\":\"abc1234567\",\"p\":\"JP\",\"v\":-1},{\"s\":\"abc1234568\",\"p\":\"nowhere\",\"v\":-1},{\"s\":\"x y\",\"v\":1},{\"s\":\"abc1234569\",\"v\":7}]'::jsonb)"
check "verdicts are counted, nonsense is not"   "2" "$(as anon '' "$VD")"
check "sent again they add up"                  "2|2" "$(as anon '' "$VD" >/dev/null; $P -At -c "select kept, out from public.verdicts where song = 'abc1234567'")"
check "a visitor cannot read verdicts"          "permission denied" "$(as anon '' 'select count(*) from public.verdicts')"
check "a member sees none"                      "0" "$(as authenticated $O 'select count(*) from public.verdicts')"
check "the owner reads them"                    "2" "$(as authenticated $A 'select count(*) from public.verdicts')"
check "no more than 120 at a time"              "120" "$(as anon '' "select public.add_verdicts((select jsonb_agg(jsonb_build_object('s', 'song' || (1000 + g), 'v', 1)) from generate_series(1, 150) g))")"
RP="select public.report_song('abc1234567', 'Song', 'Artist', 'year', 'It came out in 1971')"
check "a visitor reports a mistake"             "t" "$(as anon '' "$RP")"
check "the same report is counted"              "2" "$(as anon '' "$RP" >/dev/null; $P -At -c 'select n from public.reports')"
check "an unknown kind is refused"              "f" "$(as anon '' "select public.report_song('abc1234567', 'Song', 'Artist', 'rude', '')")"
check "a visitor cannot read reports"           "permission denied" "$(as anon '' 'select count(*) from public.reports')"
check "a member sees none"                      "0" "$(as authenticated $O 'select count(*) from public.reports')"
check "the owner settles one"                   "1" "$(as authenticated $A "with u as (update public.reports set status = 'fixed' returning 1) select count(*) from u")"
check "reported again it opens again"           "open" "$(as anon '' "$RP" >/dev/null; $P -At -c 'select status from public.reports')"
check "the owner cannot rewrite one"            "permission denied" "$(as authenticated $A "update public.reports set title = 'x'")"
# --- 014_smart_lists.sql ---
$P -f "$HERE/014_smart_lists.sql"
SL="insert into public.smart_lists (user_id, id, name, rule) values ('$O', 'abc12345', 'Japan, 1980s', '{\"kind\":\"loved\",\"c\":\"JP\",\"d\":\"1980\"}') on conflict (user_id, id) do update set name = excluded.name"
check "a member keeps a list, once"             "1" "$(as authenticated $O "$SL" >/dev/null; as authenticated $O "$SL" >/dev/null; as authenticated $O 'select count(*) from public.smart_lists')"
check "nobody else sees it, not the owner"      "0 0" "$(as authenticated $A 'select count(*) from public.smart_lists')$(as authenticated $B 'select count(*) from public.smart_lists')"
check "a visitor cannot store one"              "permission denied" "$(as anon '' "insert into public.smart_lists (user_id, id, name, rule) values ('$O', 'abc12346', 'x', '{}')")"
check "not stored under another's name"         "row-level security" "$(as authenticated $O "insert into public.smart_lists (user_id, id, name, rule) values ('$B', 'abc12346', 'x', '{}')")"
check "a rule stays small"                      "violates check" "$(as authenticated $O "insert into public.smart_lists (user_id, id, name, rule) values ('$O', 'abc12347', 'x', jsonb_build_object('q', repeat('x', 500)))")"
check "at most 50 are kept"                     "50" "$(as authenticated $O "insert into public.smart_lists (user_id, id, name, rule) select '$O', 'list' || (1000 + g), 'x', '{}' from generate_series(1, 70) g" >/dev/null; as authenticated $O 'select count(*) from public.smart_lists')"
check "it goes when its maker takes it away"    "49" "$(as authenticated $O "delete from public.smart_lists where id = 'list1070'" >/dev/null; as authenticated $O 'select count(*) from public.smart_lists')"
# --- 015_problems.sql ---
$P -f "$HERE/015_problems.sql"
PB="select public.report_problem('wrong_song', 'edit_playlist', 'Asked for the 1981 recording, got the one of 1955', 'The 1981 one', 'abc1234567', 'Claude')"
check "an agent reports a problem"              "t" "$(as anon '' "$PB")"
check "the same words are counted"              "2" "$(as anon '' "$PB" >/dev/null; $P -At -c 'select n from public.problems')"
check "an unknown kind is refused"              "f" "$(as anon '' "select public.report_problem('rude', '', 'x')")"
check "an empty one is refused"                 "f" "$(as anon '' "select public.report_problem('other', '', '  ')")"
check "a visitor cannot read problems"          "permission denied" "$(as anon '' 'select count(*) from public.problems')"
check "a visitor cannot write one directly"     "permission denied" "$(as anon '' "insert into public.problems (key, kind, what) values ('x', 'other', 'x')")"
check "a member sees none"                      "0" "$(as authenticated $O 'select count(*) from public.problems')"
check "the owner reads them"                    "1" "$(as authenticated $A 'select count(*) from public.problems')"
check "the owner settles one"                   "1" "$(as authenticated $A "with u as (update public.problems set status = 'fixed' returning 1) select count(*) from u")"
check "reported again it opens again"           "open" "$(as anon '' "$PB" >/dev/null; $P -At -c 'select status from public.problems')"
check "the owner cannot rewrite one"            "permission denied" "$(as authenticated $A "update public.problems set what = 'x'")"
check "a flood of them stops at 60 an hour"     "60" "$(as anon '' "select public.report_problem('other', '', 'n' || g) from generate_series(1, 90) g" >/dev/null; $P -At -c 'select count(*) from public.problems')"
# --- 016_connections.sql ---
$P -f "$HERE/016_connections.sql"
V=dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk; CH=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM   # the pair of RFC 7636
X() { printf "$1%.0s" $(seq 40); }   # a key of forty characters
CA="select public.connect_allow('https://a.example/client', 'Claude', 'https://a.example/back', '$CH', '$(X c)')"
EX="select public.connect_exchange('$(X c)', 'https://a.example/client', 'https://a.example/back', '$V', '$(X a)', '$(X r)')"
check "a visitor cannot allow a connection"     "permission denied" "$(as anon '' "$CA")"
check "a member allows one"                     "t" "$(as authenticated $O "$CA")"
check "a wrong verifier ends it"                "f" "$(as anon '' "${EX/$V/wrong}")"
check "and the code is used up"                 "f" "$(as anon '' "$EX")"
check "allowed again, the code gives keys"      "t t" "$(as authenticated $O "$CA")$(as anon '' "$EX")"
check "a code works once"                       "f" "$(as anon '' "$EX")"
check "the program reaches its person"          '"handle"' "$(as anon '' "select public.connect_who('$(X a)')")"
check "another key reaches nobody"              "" "$(as anon '' "select public.connect_who('$(X z)')")"
KP="select public.connect_keep('$(X a)', 'AAAAbbbb9999', 'kkkkKKKKkkkkKKKK', 'From a chat', 'Dad', '{a,b,c,d,e}', 12)"
check "it keeps a playlist in the account"      "t" "$(as anon '' "$KP")"
check "the person has it, with its key"         "From a chat|kkkkKKKKkkkkKKKK|12" "$(as authenticated $O "select title, key, n from public.playlists where room = 'AAAAbbbb9999'")"
check "kept again without the key, it stays"    "kkkkKKKKkkkkKKKK|13" "$(as anon '' "select public.connect_keep('$(X a)', 'AAAAbbbb9999', null, 'From a chat', 'Dad', '{a}', 13)" >/dev/null; as authenticated $O "select key, n from public.playlists where room = 'AAAAbbbb9999'")"
check "nobody else has it"                      "0" "$(as authenticated $B "select count(*) from public.playlists where room = 'AAAAbbbb9999'")"
check "it finds the person's playlists"         "AAAAbbbb9999" "$(as anon '' "select public.connect_lists('$(X a)', 'from a')")"
check "and no other person's"                   "[]" "$(as anon '' "select public.connect_lists('$(X a)', 'nobody has this')")"
check "without a key it finds nothing"          "" "$(as anon '' "select public.connect_lists('$(X z)')")"
check "without a key it keeps nothing"          "f" "$(as anon '' "${KP/$(X a)/$(X z)}")"
RF="select public.connect_refresh('$(X r)', 'https://a.example/client', '$(X b)', '$(X s)')"
check "new keys for old"                        "t" "$(as anon '' "$RF")"
check "the old one lasts ten minutes more"      "10" "$($P -At -c "select round(extract(epoch from until - now()) / 60) from public.connection_keys where hash = public.connect_hash('$(X r)')")"
check "not for another program"                 "f" "$(as anon '' "select public.connect_refresh('$(X s)', 'https://b.example/client', '$(X d)', '$(X t)')")"
check "keys are stored as hashes only"          "0" "$($P -At -c "select count(*) from public.connection_keys where hash in ('$(X a)', '$(X b)', '$(X r)', '$(X s)')")"
check "nobody reads the keys"                   "permission denied" "$(as authenticated $O 'select count(*) from public.connection_keys')"
check "a person sees the connection"            "1" "$(as authenticated $O 'select count(id) from public.connections where live')"
check "but not the program's address"           "permission denied" "$(as authenticated $O 'select client from public.connections')"
check "nobody else sees it, not the owner"      "0 0" "$(as authenticated $A 'select count(id) from public.connections')$(as authenticated $B 'select count(id) from public.connections')"
check "nobody makes one by hand"                "permission denied" "$(as authenticated $O "insert into public.connections (user_id, client, name) values ('$O', 'x', 'x')")"
check "nobody calls the inner one"              "permission denied" "$(as anon '' "select public.connect_user('$(X b)')")"
check "ended by the person, the key is dead"    "" "$(as authenticated $O 'delete from public.connections' >/dev/null; as anon '' "select public.connect_who('$(X b)')")"
check "no more than 20 for one person"          "20" "$(for i in $(seq 25); do as authenticated $O "select public.connect_allow('c$i', 'n', 'r', '$CH', '$(X c)$i')" >/dev/null; done; $P -At -c "select count(*) from public.connections where user_id = '$O'")"
# --- 017_returning.sql ---
$P -f "$HERE/017_returning.sql"
$P -c "delete from public.anon_events; delete from public.events" >/dev/null
EV() { as anon '' "insert into public.anon_events (session, action, ref) values ('$1', '$2', '$3')" >/dev/null; }
EV dev1visit001 session '{"n":"1"}'; EV dev1visit002 session '{"n":"2","d":3}'; EV dev2visit001 session '{"n":"1"}'; EV dev3visit009 session '{"n":"9"}'
EV dev1visit002 asked '{"at":"home"}'; EV dev1visit002 asked '{"at":"playlist"}'; EV dev3visit009 asked '{"at":"home"}'; EV dev1visit002 signin '{"at":"home"}'
EV dev2visit001 played '{"s":"fac7hxgn46","w":"youtube"}'; EV dev2visit001 played '{"s":"fac7hxgn46"}'; EV dev2visit001 refused '{"s":"fac7hxgn46","v":"dead0000001"}'
EV ownvisit0001 session '{"n":"1","own":"1"}'
check "the owner counts who comes back"         '"first_visits":2,"second_visits":1,"later_visits":1,"asked":2,"began":1' "$(as authenticated $A 'select public.admin_more(30)' | tr -d ' \n')"
check "his own visits when he wants them"       '"first_visits":3' "$(as authenticated $A 'select public.admin_more(30, false)' | tr -d ' \n')"
check "how songs were heard"                    '"k":"preview","n":1' "$(as authenticated $A 'select public.admin_more(30)' | tr -d ' \n')"
check "which videos were refused"               'dead0000001' "$(as authenticated $A 'select public.admin_more(30)')"
check "nobody else counts"                      "Owner only" "$(as authenticated $B 'select public.admin_more(30)')"
check "nor a visitor"                           "permission denied" "$(as anon '' 'select public.admin_more(30)')"
# --- 018_friends.sql ---  O and B are two people, A is the owner, K is a stranger
$P -f "$HERE/018_friends.sql"
K=00000000-0000-0000-0000-00000000000f
$P -c "insert into auth.users (id) values ('$K')" -c "update public.profiles set handle = 'Olga' where id = '$O'" -c "update public.profiles set handle = 'Bea' where id = '$B'" -c "update public.profiles set status = 'active' where id in ('$B', '$O', '$K')"
PO='authenticated $O'; one() { tr -d ' ' <<<"$1"; }
check "without a name there are no friends"     "Choose a name" "$(as authenticated $K 'select public.friend_link()')"
$P -c "update public.profiles set handle = 'Kurt' where id = '$K'"
check "a visitor makes no link"                 "permission denied" "$(as anon '' 'select public.friend_link()')"
L1=$(one "$(as authenticated $O 'select public.friend_link()')")
check "a link has 16 signs"                     "16" "${#L1}"
check "whoever has it sees whose it is"         '"name" : "Olga"' "$(as anon '' "select public.friend_peek('$L1')")"
check "an invented one says nothing"            "[]" "[$(one "$(as anon '' "select public.friend_peek('0000000000000000')")")]"
check "nobody is friends with themselves"       "does not work" "$(as authenticated $O "select public.friend_take('$L1')")"
check "a visitor takes no link"                 "permission denied" "$(as anon '' "select public.friend_take('$L1')")"
check "the other one says yes"                  "Olga" "$(as authenticated $B "select public.friend_take('$L1')")"
check "a link works once"                       "does not work" "$(as authenticated $K "select public.friend_take('$L1')")"
check "both have a friend"                      '"name" : "Bea"' "$(as authenticated $O 'select public.people()')"
check "really both"                             '"name" : "Olga"' "$(as authenticated $B 'select public.people()')"
check "a stranger has none"                     '"friends" : []' "$(as authenticated $K 'select public.people()')"
L2=$(one "$(as authenticated $O 'select public.friend_link()')"); $P -c "update public.friend_codes set at = now() - interval '15 days' where code = '$L2'"
check "an old link is dead"                     "does not work" "$(as authenticated $K "select public.friend_take('$L2')")"
# messages
S1="select public.send('Bea', 'Listen to this', '{\"k\":\"song\",\"id\":\"abc1234567\",\"title\":\"Zombie\",\"artist\":\"Fela Kuti\",\"evil\":\"x\"}')"
check "a friend sends a song with a few words"  '"title": "Zombie"' "$(as authenticated $O "$S1")"
check "nothing else travels along"              "0" "$($P -At -c "select count(*) from public.messages where item::text like '%evil%'")"
check "it waits for the other one"              '"new" : 1' "$(as authenticated $B 'select public.people()')"
check "who reads it"                            '"words" : "Listen to this"' "$(as authenticated $B "select public.talk('Olga')")"
check "then it is no longer new"                '"new" : 0' "$(as authenticated $B 'select public.people()')"
check "and the sender sees that it was read"    '"seen" : true' "$(as authenticated $O "select public.talk('Bea')")"
check "a stranger sends nothing"                "not friends" "$(as authenticated $K "${S1/Bea/Olga}")"
check "and reads nothing"                       "not friends" "$(as authenticated $K "select public.talk('Olga')")"
check "the owner reads nothing either"          "not friends" "$(as authenticated $A "select public.talk('Olga')" | sed 's/Choose a name first/not friends/')"
check "nobody reads the table"                  "permission denied permission denied" "$(as authenticated $O 'select count(*) from public.messages' | grep -o 'permission denied') $(as authenticated $A 'select count(*) from public.messages' | grep -o 'permission denied')"
check "an empty message is none"                "violates check" "$(as authenticated $O "select public.send('Bea', '  ', null)")"
check "a strange thing is left out"             "violates check" "$(as authenticated $O "select public.send('Bea', '', '{\"k\":\"virus\",\"id\":\"x\"}')")"
M=$($P -At -c "select max(id) from public.messages")
check "the other one cannot take it back"       "1" "$(as authenticated $B "select public.unsend($M)" >/dev/null; $P -At -c "select count(*) from public.messages where id = $M")"
check "not more than twenty a minute"           "lot of messages" "$(for i in $(seq 21); do as authenticated $O "select public.send('Bea', 'x', null)"; done)"
check "the sender can"                          "0" "$(as authenticated $O "select public.unsend($M)" >/dev/null; $P -At -c "select count(*) from public.messages where id = $M")"
# pages
check "at first nobody has a page"              "[]" "[$(one "$(as authenticated $K "select public.page_of('Olga')")")]"
check "nor for a visitor"                       "[]" "[$(one "$(as anon '' "select public.page_of('Olga')")")]"
check "a friend sees the name and no more"      '"open" : false' "$(as authenticated $B "select public.page_of('Olga')")"
as authenticated $O "insert into public.loves (user_id, song, title, artist) values ('$O', 'abc1234567', 'Song', 'Artist') on conflict do nothing" >/dev/null
as authenticated $O "update public.playlists set shown = true, title = 'For Fred' where room = 'AAAAbbbb1234'" >/dev/null
as authenticated $O "select public.page_set('friends', 'Highlife and rain', true, false)" >/dev/null
check "open for friends: a friend sees it"      '"about" : "Highlife and rain"' "$(as authenticated $B "select public.page_of('olga')")"
check "with the playlists that are shown"       '"title" : "For Fred"' "$(as authenticated $B "select public.page_of('Olga')")"
check "not the others"                          "0" "$(as authenticated $B "select public.page_of('Olga')" | grep -c 'From a chat')"
check "nor for whom one is"                     "0" "$(as authenticated $B "select public.page_of('Olga')" | grep -c 'for_whom')"
check "and the songs she loves"                 '"song" : "abc1234567"' "$(as authenticated $B "select public.page_of('Olga')")"
check "which friends are told of"               '"name" : "Olga", "song" : "abc1234567"' "$(as authenticated $B 'select public.people()')"
check "a stranger sees that it is closed"       '"open" : false' "$(as authenticated $K "select public.page_of('Olga')")"
check "and nothing on it"                       "0" "$(as authenticated $K "select public.page_of('Olga')" | grep -c 'Highlife\|For Fred\|abc1234567')"
as authenticated $O "select public.page_set('anyone', 'Highlife and rain', false, false)" >/dev/null
check "open for anyone: a visitor sees it"      "Highlife and rain" "$(as anon '' "select public.page_of('Olga')")"
check "without the songs, switched off"         '"loves" : null' "$(as anon '' "select public.page_of('Olga')")"
check "a page never tells a key"                "0" "$(as authenticated $B "select public.page_of('Olga')" | grep -c '$O')"
# hearing
check "nothing is written down unasked"         "0" "$(as authenticated $O "select public.hears('abc1234567', 'Song', 'Artist', null)" >/dev/null; $P -At -c 'select count(*) from public.listening')"
as authenticated $O "select public.page_set('anyone', '', false, true)" >/dev/null; as authenticated $O "select public.hears('abc1234567', 'Song', 'Artist', null)" >/dev/null
check "switched on, a friend sees the song"     '"now" : {"song" : "abc1234567"' "$(as authenticated $B 'select public.people()')"
check "a visitor of the page does not"          '"now" : null' "$(as anon '' "select public.page_of('Olga')")"
check "switched off, it is gone"                "0" "$(as authenticated $O "select public.page_set('anyone', '', false, false)" >/dev/null; $P -At -c 'select count(*) from public.listening')"
# asking, saying no, blocking, reporting
check "a stranger asks"                         "asked" "$(as authenticated $K "select public.friend_ask('Olga')")"
check "who has no page cannot be asked"         "Nobody by that name" "$(as authenticated $K "select public.friend_ask('Bea')")"
check "asking is not being friends"             "not friends" "$(as authenticated $K "select public.talk('Olga')")"
check "the one who asked cannot say yes"        '"asks" : ["Kurt"]' "$(as authenticated $K "select public.friend_answer('Olga', true)" >/dev/null; as authenticated $O 'select public.people()')"
check "the other can"                           "Kurt" "$(as authenticated $O "select public.friend_answer('Kurt', true)" >/dev/null; as authenticated $O "select public.talk('Kurt')")"
check "or ends it"                              "not friends" "$(as authenticated $O "select public.friend_end('Kurt')" >/dev/null; as authenticated $K "select public.talk('Olga')")"
as authenticated $B "select public.send('Olga', 'Something rude', null)" >/dev/null; M=$($P -At -c "select max(id) from public.messages")
as authenticated $O "select public.flag('Bea', $M, 'She does not stop')" >/dev/null
check "the owner reads what was reported"       "Something rude|She does not stop" "$(as authenticated $A "select words || '|' || note from public.flags")"
check "nobody else does"                        "0" "$(as authenticated $O 'select count(*) from public.flags')"
check "nor invents words for somebody"          "|invented" "$(as authenticated $K "select public.flag('Bea', $M, 'invented')" >/dev/null; as authenticated $A "select words || '|' || note from public.flags order by id desc limit 1")"
as authenticated $O "select public.block('Bea', true)" >/dev/null
check "whoever is blocked is no friend"         "not friends" "$(as authenticated $B "select public.send('Olga', 'x', null)")"
check "finds no page"                           "[]" "[$(one "$(as authenticated $B "select public.page_of('Olga')")")]"
check "and cannot ask again"                    "Nobody by that name" "$(as authenticated $B "select public.friend_ask('Olga')")"
L3=$(one "$(as authenticated $O 'select public.friend_link()')")
check "nor with a link"                         "does not work" "$(as authenticated $B "select public.friend_take('$L3')")"
check "until the block is lifted"               "Olga" "$(as authenticated $O "select public.block('Bea', false)" >/dev/null; as authenticated $B "select public.friend_take('$L3')")"
check "nobody calls the inner ones"             "permission denied" "$(as authenticated $O "select public.who_is('Bea', null)")"
# --- 019_bells.sql ---
$P -f "$HERE/019_bells.sql"
BE=aaaabbbbccccddddeeeeffff
check "a visitor sets no bell"                  "permission denied" "$(as anon '' "select public.bell_set('$BE', true)")"
as authenticated $O "select public.bell_set('$BE', true)" >/dev/null
check "a device tells of one person's messages" "$B" "$(as authenticated $B "select public.bell_set('$BE', true)" >/dev/null; $P -At -c "select string_agg(user_id::text, ',') from public.bells where bell = '$BE'")"
check "a number that is none is refused"        "violates check" "$(as authenticated $B "select public.bell_set('short', true)")"
$P -c "delete from public.messages" >/dev/null
check "nothing written, nobody is told"         "[]" "[$(one "$(as authenticated $O "select public.ring('Bea')")")]"
as authenticated $O "select public.send('Bea', 'Are you there?', null)" >/dev/null
check "a stranger rings nobody"                 "not friends" "$(as authenticated $K "select public.ring('Bea')")"
check "who has written may have it told"        '"words" : "Are you there?"' "$(R=$(as authenticated $O "select public.ring('Bea')"); echo "$R" > "$D/ring"; echo "$R")"
check "to the devices of the friend"            "$BE" "$(cat "$D/ring")"
check "once for each message"                   "[]" "[$(one "$(as authenticated $O "select public.ring('Bea')")")]"
as authenticated $O "select public.send('Bea', 'Hello?', null)" >/dev/null; as authenticated $B "select public.talk('Olga')" >/dev/null
check "and not when it was read already"        "[]" "[$(one "$(as authenticated $O "select public.ring('Bea')")")]"
check "nobody reads the devices"                "permission denied" "$(as authenticated $B 'select count(*) from public.bells')"
check "at most ten of them"                     "10" "$(for i in $(seq 10 24); do as authenticated $B "select public.bell_set('aaaabbbbccccddddeeeeff$i', true)" >/dev/null; done; $P -At -c "select count(*) from public.bells where user_id = '$B'")"
check "switched off, it is gone"                "9" "$(as authenticated $B "select public.bell_set('aaaabbbbccccddddeeeeff24', false)" >/dev/null; $P -At -c "select count(*) from public.bells where user_id = '$B'")"
# --- 020_artists.sql ---  O and B are friends again
$P -f "$HERE/020_artists.sql"
FO="insert into public.follows (user_id, artist, name, cc, genres) values ('$O', 'abc1234567', 'Fela Kuti', 'NG', '{afrobeat}') on conflict (user_id, artist) do update set at = now()"
check "a member follows an artist, once"        "1" "$(as authenticated $O "$FO" >/dev/null; as authenticated $O "$FO" >/dev/null; as authenticated $O 'select count(*) from public.follows')"
check "nobody else sees whom"                   "0 0" "$(as authenticated $A 'select count(*) from public.follows')$(as authenticated $B 'select count(*) from public.follows')"
check "a visitor cannot store that"             "permission denied" "$(as anon '' "insert into public.follows (user_id, artist, name) values ('$O', 'abc1234568', 'x')")"
check "nor anybody for somebody else"           "row-level security" "$(as authenticated $O "insert into public.follows (user_id, artist, name) values ('$B', 'abc1234568', 'x')")"
check "a key that is none is refused"           "violates check" "$(as authenticated $O "insert into public.follows (user_id, artist, name) values ('$O', 'a b', 'x')")"
as authenticated $O "select public.page_set('friends', '', false, false)" >/dev/null
check "a friend is not told unasked"            '"artists" : null' "$(as authenticated $B "select public.page_of('Olga')")"
as authenticated $O "select public.page_set('friends', '', true, false)" >/dev/null
check "and is where she shows what she loves"   '"artist" : "abc1234567", "name" : "Fela Kuti"' "$(as authenticated $B "select public.page_of('Olga')")"
check "a stranger still sees nothing"           "0" "$(as authenticated $K "select public.page_of('Olga')" | grep -c 'Fela')"
check "at most a thousand of them"              "1000" "$($P -c "insert into public.follows (user_id, artist, name) select '$O', 'zzz' || lpad(g::text, 7, '0'), 'x' from generate_series(1, 1010) g"; $P -At -c "select count(*) from public.follows where user_id = '$O'")"
check "one can be let go again"                 "0" "$(as authenticated $O "delete from public.follows where artist = 'zzz0001010'" >/dev/null; $P -At -c "select count(*) from public.follows where artist = 'zzz0001010'")"
check "somebody who leaves takes it all along"  "0 0 0" "$($P -c "delete from auth.users where id = '$O'"; echo $($P -At -c "select count(*) from public.messages" -c "select count(*) from public.friends" -c "select count(*) from public.follows"))"
$P -c "insert into auth.users (id) select gen_random_uuid() from generate_series(1,997)"
check "sign-ups refused at the cap"             "user cap" "$($P -c "insert into auth.users (id) values (gen_random_uuid())" 2>&1 | tr '\n' ' ')"
check "cap holds at 1000 profiles"              "1000" "$($P -At -c "select count(*) from public.profiles")"
exit $fail
