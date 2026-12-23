# How the site is built

A high-level account for the owner: enough to judge whether the shape suits the goal, and to ask the next question. It is updated in the same change as any work that alters the shape (principle 26). Where something is not known, it says so.

Last checked against the code: 23 December 2026. The site was rebuilt that night; the first version is in the git branch `checkpoint/2026-12-23`.

## The shape in one paragraph

The site is a small app that runs in the visitor's browser, and a library of songs cut into about six thousand small files that the app fetches as it needs them. Both are plain files that Cloudflare serves for nothing. A small program at Cloudflare, called the Worker, does the three things files cannot: it keeps playlists and lets an agent work on them, it answers outside agents such as Claude, and it gives each shared link its own title and picture. A separate database at Supabase holds only what belongs to people: accounts, what they heard, their hearts, and the usage counts. The songs themselves are never stored or served by us; the sound comes from Apple, Deezer, YouTube or Spotify.

```
 visitor's browser                         Cloudflare                          elsewhere
 ┌──────────────────────┐   files    ┌─────────────────────────┐
 │ the app (src/app)    │ ─────────▶ │ dist/: page, library    │
 │ globe, lists, player │            ├─────────────────────────┤
 │                      │ live line  │ Worker (src/worker)     │  model   ┌───────────────┐
 │ a playlist           │ ◀────────▶ │  Room: one playlist     │ ───────▶ │ gpt-oss-120b  │ (at Cloudflare)
 │                      │            │  Desk: outside agents   │ ◀─────── │ Claude, others│
 │                      │            └─────────────────────────┘   /mcp   └───────────────┘
 │ sound and pictures   │ ◀──────────────────────────────────────────────  Apple, Deezer, YouTube, Spotify
 │ account, passport    │ ◀──────────────────────────────────────────────  Supabase
 └──────────────────────┘
```

## The parts

| Part | Where | What it does |
| :- | :- | :- |
| The app | `src/app/` | Every screen. `core/` is what it knows (addresses, library, player, account, passport), `ui/` the pieces screens are built from, `views/` one file per screen, `styles/` the look |
| Shared rules | `src/shared/` | What the app and the Worker must agree on: how a song is packed, how names are compared, the playlist engine (`cook.js`), the export and paste formats |
| The Worker | `src/worker/` | `index.js` the front door, `room.js` one playlist, `agent.js` the site's own agent, `desk.js` and `mcp.js` outside agents, `shelf.js` the library as the Worker reads it |
| The player in a chat | `src/widget/` | The same playlist inside Claude or another assistant |
| The music data | `data/` | Songs, artists, charts, genres and places, one record per line, so a change can be read |
| The build | `build.py`, `tools/site_data.py` | Turns `data/` into the small files, joins the app with esbuild, copies pictures and fonts. About a minute |
| Library tools | `tools/library/`, `tools/charts/` | Scripts that collect songs from open catalogues and charts from Wikipedia. Run by hand, twice a year |
| The accounts database | `db/NNN_name.sql` | Numbered files, run in order on both databases (one for the test site, one for the live site) |
| Tests | `tests/`, `db/test.sh` | `python3 tests/run.py` runs all of them |

The app is written with Preact, a 5 KB version of React. **Why:** it is the most widely known way of building an interface, so any developer or agent can continue the work, and it adds almost nothing to the download. **What it costs:** a build step and a handful of packages, all pinned to exact versions.

## What happens on a visit

1. The page arrives with the app's script (115 KB) and one file about the library as a whole: countries, genres, how much there is to hear in each year (62 KB). That is enough to draw the first screen.
2. Opening a place loads one file per decade, for example `c/BR/1970.json`: every song made in Brazil or charted there in the 1970s. Nine in ten are under 30 KB.
3. Pressing play fetches half a minute of sound from Apple or Deezer. The next song is fetched while the present one plays.
4. The search field loads all artists and the 50,000 best known songs (1.6 MB) when someone first types, and the other songs (2.7 MB) after that.

Sizes are as they travel, compressed.

The files of the library sit under an address that changes when the library does (`/d/<version>/`), so a browser may keep them for a year and never shows old data. A page that was open while the site changed notices that a file is missing, asks which version is current, and loads itself again.

**Why small files and not a database:** files cost nothing to serve however many people come, and are fast everywhere. **What it costs:** the library changes only with a new build, and Cloudflare allows 20,000 files; we use about 6,500.

## The library

Everything is in `data/`, one record per line, and records point at each other by key: songs `s_`, artists `a_`, sources `e_`, each followed by ten characters that never change.

| Files | Records | Hold |
| :- | -: | :- |
| `songs/` | 167,336 | A recording: title, credits, first year, genres |
| `artists/` | 30,100 | A person or group: name, other names, country, city, years |
| `media/` | 167,336 | Per song: its preview, artwork, addresses at the services, and how well known it is, 0 to 100 |
| `links/c/` | 383 files | Which song was on which chart: country, year, position, weeks at number one, and the page it was read from |
| `links/g/` | 539 files | Which songs define a genre |
| `evidence/` | 11,418 | The pages behind the charts |
| `genres.json`, `parentage.json`, `presence.json` | 625, 1,236, 5,634 | Genres, what came from what, and where each was heard |
| `stories.json`, `course.json`, `moments.json` | 55, 11 chapters, 48 | The history: genre stories, the course, moments for the globe |
| `countries.json`, `cities.json`, `groups.json` | 226, 1,619, 732 | Places, and artists who are groups |

`tests/data.py` checks the rules on every run: every key points at something, no song is there twice, no title is a table's leftovers, no year is impossible.

Three ideas carry the rest:

- **Made there, and on the charts there.** They are different questions. The first list comes from the artist's country and the year of release, ordered by how well known a song is. The second comes from published charts and year lists.
- **How well known** (0 to 100) mixes plays on Deezer, listeners on ListenBrainz and time on the charts. Outside the West, where ListenBrainz has few listeners, charts and Deezer count for more. It favours what is streamed today, so older music sits lower than it deserves; the page says so.
- **Neighbours.** Countries that hear much the same music are grouped (`NEAR` in `tools/site_data.py`), so that Chile in 2001, which has no chart on record, can show what the Spanish-speaking world was playing.

## Playlists and the agent

A playlist is a *room*: a small object at Cloudflare that holds the brief, the chapters, the songs, the verdicts and the conversation, and tells everyone who has it open when something changes. Whoever has the address can open it. There is no other lock, as with a shared document set to "anyone with the link".

**How the site's own agent works.** A language model is good at reading a request and at judging, and bad at remembering facts. So it is never asked to name a song.

1. *Read.* The model turns "my dad, born 1973, Vancouver, worked in Antofagasta" into places and years.
2. *Gather.* The engine (`cook.js`, ordinary code) collects candidates for each chapter from the library: made there, charted there, the neighbours, the world, and home for someone who moved as an adult. Each is weighed by the listener's age that year, since songs from about 10 to 22 stay longest.
3. *Choose.* The model picks from a numbered list of about three times as many songs as needed.
4. *Look again.* The model reads the whole list once more and may swap a few songs for spares.
5. *Revise.* When the playlist comes back, the model reads what was kept, what was turned down and why, and says what to look for; the engine finds it.

The model is `gpt-oss-120b`, run by Cloudflare inside its free daily allowance, which I estimate at 30 playlists a day. When the allowance is used up or the model fails, the engine does the whole job by rule: the list is still sound, only less considered.

**How an outside agent works.** `/mcp` speaks the Model Context Protocol, the standard Claude and others use for connectors. It offers ten tools: search, songs from a place and time, about a genre or place, a first draft by the engine, start a playlist, read it, wait for the listener's review, edit, export, and ask for a missing song. The agent and the listener work on the same room. An assistant that can show small apps in its chat gets the player as well (`src/widget/`).

**What it learns.** When a playlist is sent back, each verdict is counted by song and place, without a name, a playlist or a comment. Admin shows the totals. Nothing uses them yet (roadmap 3.14).

## Sound

| Service | In our player | Whole songs in the page |
| :- | :- | :- |
| Apple Music | Half a minute, to anyone | In Apple's own player, for a signed-in subscriber |
| Deezer | Half a minute, to anyone | No |
| YouTube | No | Yes, in YouTube's player, to anyone |
| Spotify | No | In Spotify's own player, for someone signed in |

Nine songs in ten carry a known preview address. For the rest, and when an address has gone stale, the app asks Apple's public search and then Deezer at that moment. Browsers on phones do not allow sound before the first tap, so the first song always needs one.

## People's data

| Table | Holds | Who can read it |
| :- | :- | :- |
| `profiles` | A handle, a role, a status | The person; the owner |
| `plays`, `loves`, `playlists` | What a signed-in person heard, gave a heart, and made | The person alone. The owner sees counts |
| `trips` | Playlists asked for with the first version | The person; never written to any more |
| `events`, `anon_events` | An action and a place, song or screen, for a visit; no name, no address | The owner, as totals |
| `suggestions`, `reports`, `verdicts` | Songs asked for, mistakes reported, how songs fared | The owner |

The access rules live in the database itself, so a mistake in the page cannot open what they close. `db/test.sh` tries every rule as a visitor, a member, another member and the owner. The keys in the source are the public kind and can do only what the rules allow.

Someone who does not sign in has all of this on their own device instead, and nothing asks them to sign in.

## Hosting, and what happens at the limits

`main` is the live site; every other branch gets its own test address and its own playlists. Everything is on free plans without a payment card.

| Limit | Allowance | What happens at the limit |
| :- | :- | :- |
| Page openings and playlist actions | 100,000 a day | New visits fail until midnight UTC. Files that are already loaded keep working |
| Library files, pictures, script | None | |
| Model time | 10,000 units a day, about 30 playlists | The agent works by rule until midnight UTC |
| Builds | 3,000 minutes a month; one takes about two | No new version until the month ends |
| The accounts databases | 500 MB each; the live one holds 12 MB | Signing in fails; the rest works |
| A free database sleeps after a week without use | | The Worker asks each one a small question once a day |

## What the tests prove, and what they do not

| Test | Proves | Does not prove |
| :- | :- | :- |
| `data.py` | The library keeps its own rules | That a year or a country is right |
| `layout.py` | The tree's rows do not cross where they need not | That it is pleasant to read |
| `unit.mjs` | The engine keeps to the years, the length and the taste asked for | That the playlist is good |
| `worker.py` | A playlist is made, judged, sent back and changed; outside agents are answered by the standard; links show their titles | That a particular assistant's app behaves |
| `app.py` | Every screen opens on a phone and a desktop, fits the width, raises no error; songs play one after another | How it feels |
| `db/test.sh` | Nobody reads or writes what they should not | |

Whether a playlist is good is judged by the person it is for. That is what the two buttons are for.

## Main decisions

They are in [`DECISIONS.md`](DECISIONS.md), newest first, each with its reason. The ones that shaped this version are D71 to D86.
