# Database

Each numbered `.sql` file is one change to the Supabase database, kept here so the database can always be rebuilt from the repository and every change can be reviewed.

| File | What it does | Dev | Prod |
| :- | :- | :- | :- |
| `001_profiles.sql` | Profiles table, sign-up trigger with the 1,000 cap, access rules, owner-only role changes | 22 Nov 2026 | 22 Nov 2026 |
| `002_invites.sql` | One-time invite codes that expire after 14 days; a used code is an endorsement; activation at 1 endorsement (2 from 100 members), closed at 1,000 | 22 Nov 2026 | 22 Nov 2026 |
| `003_trips_events.sql` | Travel history and usage events for active testers, per-person limits, totals for the owner | 22 Nov 2026 | 22 Nov 2026 |
| `004_anon_events.sql` | Bounded log of what visitors who are not signed in do: newest 250,000 rows kept, 600 a minute accepted, owner-only reading | 22 Nov 2026 | 22 Nov 2026 |
| `005_requests.sql` | Requests for a listener test or for research: anyone may ask, repeats add to a count, one ask spread over several decades gives each an equal share, owner-only reading and settling, flood guard and a 5,000 limit | 23 Nov 2026 | 23 Nov 2026 |
| `006_open_signups.sql` | New accounts start active (a travel log needs no approval); those waiting are let in. Approval is kept for issue filing and voting, not built yet | 23 Nov 2026 | 23 Nov 2026 |
| `007_admin_usage_ideas.sql` | `admin_usage(days)`: one usage summary for signed-in and anonymous visits, owner only; the table `ideas`, owner only | 24 Nov 2026 | 24 Nov 2026 |
| `008_ideas_seed.sql` | Thirty feature ideas from the lead, for the owner to reorder | 24 Nov 2026 | 24 Nov 2026 |
| `009_admin_usage_series.sql` | `admin_usage_series(days)`: day-by-day visits, people, actions and time, and what was searched for; owner only | 28 Nov 2026 | 2 Dec 2026 |
| `010_review_marks.sql` | The owner's marks on release notes (test site only) | 28 Nov 2026 | not for prod |
| `011_admin_usage_fixes.sql` | Replaces the two usage functions: time per visit no longer counts a tab left open, days follow the owner's time zone, and the owner's own visits can be left out | 3 Dec 2026 | 3 Dec 2026 |
| `012_listen.sql` | What the new app keeps: songs heard, the list of a person's playlists, songs an agent asks for; usage counts for the owner | 23 Dec 2026 | 24 Dec 2026 |
| `013_feedback.sql` | Hearts that follow an account, counts of songs kept and turned down, and reports of mistakes | 23 Dec 2026 | 24 Dec 2026 |
| `014_smart_lists.sql` | Lists that keep themselves, made by a listener: only the rule is stored | 23 Dec 2026 | 24 Dec 2026 |
| `017_returning.sql` | How many devices come back, how many are asked to sign in and do, how songs are heard, which videos were refused: the owner's page only | 24 Dec 2026 | 24 Dec 2026 |
| `015_problems.sql` | What agents say went wrong with a tool: owner-only reading and settling, no person and no playlist stored with it | 24 Dec 2026 | 24 Dec 2026 |
| `016_connections.sql` | Which assistant may reach a person's playlists, hashes of its keys, and the only functions that take one; the key of a playlist in its maker's list | 24 Dec 2026 | 24 Dec 2026 |
| `018_friends.sql` | Pages people show of themselves, friends made by a link, messages with songs in them, blocking and reporting, and the song somebody heard last, for friends who may see it. Nobody reads these tables; every way in is a function | 24 Dec 2026 | |
| `019_bells.sql` | On which devices somebody wants a notification when a friend has written, and that each message is told of once | 25 Dec 2026 | |
| `020_artists.sql` | The artists somebody follows, so that they go along with the account; on the page friends may see they stand beside the songs | 25 Dec 2026 | |
| `001_make_owner.sql` | Makes the first signed-in person the owner | 22 Nov 2026 | 22 Nov 2026 |

## How changes are applied
- **Dev** is the working database. Changes are tried there freely while a feature is built.
- **Prod** is changed only when the owner approves a release, by running the same files that were proven in dev.
- **User data in prod is treated as immutable.** No change may delete, rewrite or break existing user rows without the owner's explicit approval. Changes to prod add tables, columns and rules; anything that would drop or alter stored data is written as a separate file and flagged for approval.
- A file is never edited after it has run in prod; a later change is a new numbered file.

## Rules every file follows
- Visitors who are not signed in can read nothing. The only things they can do are add rows to `anon_events` and call functions made for it: ask for a song, report a mistake or a problem, count a verdict, and, with the key of a connected assistant, reach that person's playlists. Each is bounded in size and rate.
- Every table has row-level security on and an explicit `grant` for exactly the columns and actions the site uses.
- No keys or email addresses are written in these files.

`test.sh` runs the numbered files against a throwaway local Postgres with a stand-in for Supabase's sign-in tables and checks the access rules.
