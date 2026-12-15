# Roadmap

The plan from where the project stands to the product described in [`vision/2026-11-23-direction.md`](vision/2026-11-23-direction.md). The intent the app grew from is in [`vision/2026-11-23-origins.md`](vision/2026-11-23-origins.md). It changes as we learn; every change of order or scope gets a line in [`WORKLOG.md`](WORKLOG.md) saying why. Judgement calls follow [`PRINCIPLES.md`](PRINCIPLES.md).

**Status of this file:** reviewed and accepted by the owner on 23 November 2026 as ready to work from, with one emphasis added: every design must be presentable to him from a high level (principle 26, [`ARCHITECTURE.md`](ARCHITECTURE.md)). Individual items marked Proposal or Report still come to him before anything is built from them.

## How to read it

- A **milestone** is a goal with a "done when". On GitHub it is a milestone with a progress bar.
- An **item** is a piece of work Claude can finish in one run. On GitHub it is an issue. Items marked **(owner)** need Jon.
- Item states: `todo`, `doing`, `review` (waiting for Jon, with a link to where to look), `done`, `flagged` (fell short, marked for a later retry).
- Items that start with **Report** or **Proposal** produce something for Jon to read and decide on before anything is built.

## Where things stand

**Paused (owner, 15 Dec).** "I am pausing due to price changes in AI models that may impact cost of collecting data and recent developments in Spotify and other streaming platforms feature sets and algorithms to rethink what would be a competitive strategy. … I would like to finish this project but I don't want to soak up my time and money." The helper runs and the lead's check-ins are switched off. Release 14 put everything on `dev` live. Before any restart: a rethink of what the app offers that Spotify's own AI does not, and of what the data still to collect costs (the lead's estimate of 15 Dec: about 100,000 song entries, most of them chart year lists). What was in hand at the pause is listed under 0.16.

Release 1 is live: the explorer (tree, globe, tunnel, list, journeys, data), accounts with invites, travel history, a usage log for testers and for anonymous visitors, and an owner's Admin page. Song data covers a small part of the world properly; many genres have a name only. Album art is switched off.

Two facts found on 23 November shape everything below. Spotify's Prompted Playlist, which the app's main action depends on, is only available to Premium subscribers in seven countries, and Spotify does not let a small public app connect to it. So for most people the app's own song lists are the only playlist it can offer, and they have to be good in their own right.

## Order

Milestone 0 comes first because everything else depends on being able to see and review work. After it there are two tracks that can alternate, so that waiting for a review on one never stops the other.

| | Data track | Product track |
| :- | :- | :- |
| First | **0. Working system** (both tracks) | |
| Then | 2. Data design | 1. First visit and shuffle |
| | 3. Genre research | 5. One experience |
| | 4. Places and periods | 7. iOS redesign pass |
| | 11. Song database | 6. Playlist services |
| | | 8. Feedback loop |
| | | 9. Journeys |
| | | 10. Preferences and freshness |
| Later | Album art, visual polish of tree, globe and tunnel | |

---

## 0. Working system

**Goal:** Jon can open one place and see the whole scope, what is done, and what is waiting for him. Claude works from written plans and leaves a trail.
**Why:** "There's nothing I can point to and say keep working on this." Tests so far have no record of which prompt produced which result.

- 0.1 Create the GitHub milestones, issues and labels from this file (`review`, `approved`, `flagged`, `bug`, `data`, `ui`, `research`). After Jon approves this roadmap.
- 0.2 `done 23 Nov` Test registry: `tests/listener/README.md` lists each brief by id and version with its model and what changed; briefs are files that are never edited. Brief `place-time` version 1 registered.
- 0.3 `done 23 Nov` Test runner: `tests/listener/run.py prepare` generates the exact prompts from the built site and records the brief and data fingerprints; an agent on the registered model judges; `record` checks and stores the scores. The judging step cannot be a plain command because the script cannot call a model.
- 0.4 `done 23 Nov` Coverage table: `tests/listener/run.py coverage` writes [`COVERAGE.md`](COVERAGE.md) for every genre and every country-decade that has data.
- 0.5 `done 23 Nov` What survives of past listener prompts and results: all of it. Briefs, inputs and results are saved in `tests/listener/archive/`. Past scores are treated as provisional until rerun under the registry.
- 0.6 Proposal: the style guide. Type, colour, buttons, lists, toggles, sheets, icons in the iOS manner, studied against Shirabe Jisho, with one reference page showing every piece. Jon approves it once; all later screens are built from it.
- 0.7 `done 23 Nov` The weekly research task now works in this repository: each Sunday it completes a small batch of pending genres on a branch named `research/<date>`, pushes it once, and leaves it for review. It no longer touches the old artifact.
- 0.9 Bring in what the weekly task saved to the old artifact's database before it was moved (at least the run of 22 November).
- 0.10 `done 23 Nov` Requests: one playlist panel for genres and for place and time, each with a Research row and a Synthetic listener test row (done, requested, or a button). Research is asked for by country and decade, a wide time filter sharing one request between its decades; listener tests log the filters as they are; the owner can ask for a rerun and sees the list on the Admin page. Released to the live site after three review rounds.
- 0.11 `done 23 Nov` [`ARCHITECTURE.md`](ARCHITECTURE.md): how the site is built, the data model as it is, what is in the database, what each test proves and does not, and the main decisions with their reasons. Kept current with every change of shape.
- 0.8 `review` **(owner)** Housekeeping: delete the `accounts`, `seed` and `add-readme` branches and close pull request 1; set Cloudflare build watch paths to exclude `db/*`, `tests/*`, `docs/*`, `*.md`; add `http://localhost:8000/**` to the dev sign-in redirect list.

- 0.12 `dev` (owner, 28 Nov) Helper reports: a run reads the current `dev`, never a stale copy; an abandoned claim is retaken; the report to the lead is a full comment on the run log, and the chat message tells the owner what was done, that it was reported, and what, if anything, he must do (`work/README.md`).

- 0.14 `dev` (owner, 2 Dec: check the statistics for bugs; "cloudflare numbers are basically just me") Usage page: the owner's own visits left out by default, days in his time zone, time per visit no longer inflated by a tab left open (`db/011`, on both databases). Requests that returned "not found" on every visit removed: the landing page's `earth.jpg`, `favicon.ico`, `apple-touch-icon-precomposed.png`.
- 0.15 `first part done` (owner, 2 Dec: first load "can take up to 2 seconds", shows "a dead page") Loading: a small page with an opening screen, the script and data in a separate file kept by the browser, start-up work postponed until needed, a charting library and three unused fonts removed (D50). Released 3 Dec. Still open: fetching the year lists after start-up to shorten a first visit on a slow connection; measuring on real phones.
- 0.13 `dev` (owner, 28 Nov) Release notes: `docs/releases/notes.json`, a round per push to the test site; Admin, Review on the test site shows them and takes the owner's mark and comment per item (`review_marks` in the dev database, `db/010`); the lead reads the marks at the start of each session. The chat is kept for questions.

**Done when:** the tracker is live, Jon has approved the style guide, and a listener test can be rerun from its recorded version.

- 0.16 `open` **State at the pause (15 Dec), for a restart.**
  - **Supabase:** the owner reports that Supabase will pause the project permanently in January because of plan changes. The dev database was already unreachable on 15 Dec; the live database still answered (3 accounts, 27 trips). Before January: decide whether to export the live database's user data (owner's approval needed; user data is immutable without it) and where accounts, trips and usage live after that. Until then the site's explorer needs no database; sign-in, trips, Review and Usage do.
  - **Unreviewed helper work:** H52 (the last genre gaps before the classifier; branch `helper/2026-12-09-h52`, five questions for the lead). H53 (is East Wind a year late) never ran. Both stay in `work/QUEUE.md`.
  - **Marked behind the scenes, not yet shown to visitors:** Made there answers are a model's judgement without sources (`made_basis` on `data/presence.json`, D63); presence spans are first estimates; 24 genres added from the classifier pilots have no playlist yet (their cards already say so); parents and starts a helper marked as its own judgement (`began_basis` estimate). Showing a short "estimate" mark where these drive what a visitor sees is item 2.22.
- 2.23 `open` (owner, 15 Dec: "Add to roadmap this issue, no build now") **Seeds from what people remember, not from award charts; and two bad rows.** Found comparing the app with two Spotify AI playlists for mainland China and a written-out ideal playlist for one listener (born 1995, grew up in the mainland, moved to Canada in 2023):
  - **Wrong seed songs for China.** The China year lists come from the East Wind award ceremonies and the China Pop Chart: industry picks that a listener of that generation would know perhaps one in three of. The app's China 2005 to 2020 playlist shared 1 song of 40 with the ideal list; the two Spotify playlists together shared about 18. Missing from our China lists: online songs of the 2000s, campus and indie folk, short-video hits, and Hong Kong and Taiwan songs as heard in the mainland (they sit in the Taiwan and Hong Kong lists only). Fix: seed sources that record memory, not industry choice: all-time most-played songs on QQ Music and NetEase Cloud Music, KTV rankings, year-in-review lists; and count Hong Kong and Taiwan chart songs as heard in the mainland where a source says so.
  - **Two placeholder rows went in as songs** from the China Pop Chart pages: "－休榜－" (chart on break, `s_ambtm89qar`) and "待补充" (to be added, `s_vk34y08wys`). They appear in the China playlist on the live site. The evidence check proved the strings were on the page, not that they were songs; `tests/data.py` should reject titles of that kind. Remove both at the next build.
  - **No listener in the playlist.** Without a birth year the app cannot weight the ages (about 10 to 22) when music sticks. The life journey (9.x) already holds the moves of a life; a birth year would let a playlist follow one person's years in time order.
  - **Time order.** The playlist is spread across the years rather than in the order they were lived; that order is something the Spotify AI playlists did not give either.
- 2.22 `open` (lead, 15 Dec; owner: partial data may go live if it is marked, to the visitor where a mechanism exists, else on the roadmap) Show visitors where a result rests on an estimate: Made there from a model's yes (D63), presence from a first estimate, a genre's start marked estimate. The data already carries the marks; the page does not show them yet.

## 1. First visit and shuffle

**Goal:** a newcomer understands the app and reaches music in about ten seconds; Random usually lands on something worth hearing.
**Why:** friends already have the link and there is no walkthrough. Random sends people "into the desert of sound" too often and takes three or four rounds of taps.
**Measure:** shuffles before a person settles. Target: first try most of the time, within two usually, almost never more than five.

- 1.1 `released 2026-11-23` Record the measure: each Random pick is logged with its kind, what it landed on, and its place in the run of shuffles (1, 2, 3...). Branch `reshuffle`. Whether the person stays with a pick is read from the events that follow (playlist opened, prompt copied); no separate signal yet.
- 1.2 `released 2026-11-23` One-tap reshuffle: after a pick, "Shuffle again" appears under the filter bar for half a minute and repeats the same kind of pick. Branch `reshuffle`. Still slow: the random genre pick plays a two-second dice roll before it lands. Owner's review 23 Nov: useful, include it; the button's position is not ideal and is revisited with the UI work.
- 1.3 Familiarity test, version 1: a blind synthetic test of how familiar each genre feels to a general listener. Run it under the registry; store the score per genre.
- 1.4 Weighted Random: mostly familiar-but-new, sometimes strange, with the weights in one adjustable place.
- 1.5 `review` **Next in line (owner, 23 Nov: users think the app "just creates a prompt").** Proposal: the first visit and a playlist panel that leads with the songs, not the prompt: [`proposals/2026-11-24-first-visit.md`](proposals/2026-11-24-first-visit.md). Vision: [`vision/2026-11-23-positioning.md`](vision/2026-11-23-positioning.md). Build after review. Owner reviewed 23 Nov with one change (do not hide the prompt). Panel and wording built on `review`; the first-visit start (section 2) is next. Later the same evening: the panel redesigned with the owner by screenshots (tabs, play per song, services, pop-out options; `DECISIONS.md` D17) and accepted "for now"; on `review` for his test. Late 23 Nov: landing page, guided start with three hints, and the rewritten information sheet built on `review` (`DECISIONS.md` D19). To do later: choose the suggested places from lists that pass the listener test.
- 1.5b Per-service track ids for songs (Apple first, by the free iTunes lookup; then YouTube video ids; Spotify needs the owner's developer app), so the play arrow opens the song itself and ready-made playlists and in-app YouTube playback become possible.
- 1.5c A mixed-place filter with no list of its own should not fall back to an unrelated list.
- 1.5a Ready-made playlists: a link to a real playlist on a service, stored per place and time or genre, offered first under "Get the playlist" where one exists.
- 1.8 `dev` (owner, 28 Nov) A shared link no longer skips the landing page for someone who is not signed in: the linked view waits behind it and opens on either button, and the link survives the trip to Google and back. Not yet tried with a real Google sign-in.
- 1.9 `dev` (owner, 28 Nov) The landing Earth is a true globe (orthographic projection), not a flat picture sliding past.
- 1.10 `dev` (owner, 28 Nov) The walkthrough is shown only to an account that is minutes old, not to a returning member on a new device.
- 1.11 **Top of the product track (owner, 28 Nov: everyone he has shown the app to is confused about what it is for).** The landing page and the walkthrough must show, not tell, what the app does and why to use it, and make a newcomer want to try it at once. No write-ups. Before-and-after screenshots to the owner first. `dev`, first version built 28 Nov: the landing page turns the globe to a real place and year and lists three of its songs, changing every five seconds; one tap goes there with the songs open; the headline is one line; the walkthrough is three hints. Waiting for the owner's reaction.
- 1.13 `dev` (owner, 28 Nov) Signing out returns to the landing page.
- 1.16 `dev` (owner, 28 Nov) A shared link opened by someone not signed in is kept and offered on Home after they are in; links name their view, with no special case for old links; leaving the landing page and signing in arrive at Home; the landing page fits the screen.
- 1.14 `dev` (owner, 28 Nov, second round) The landing page puts signing in first: one big button; the places on show are not a way in; going on without an account is a small link. Anyone not signed in sees the page on every fresh visit (new tab, reload, after signing out).
- 1.15 `dev` (owner, 28 Nov) Home: a calm front door for everyone, in place of opening on the tree. A greeting, four places to go with one tap, a surprise, the last places a signed-in person went, and the ways into the map, the course, the tree, the list and search. First version; to grow with what a returning person wants (continue a course chapter, new since last visit).
- 1.17 `first part done` (owner, 2 Dec) A promo video for sharing: portrait, 21 seconds, filmed from the real app (`work/2026-12-02-promo/`). Third cut with the owner.
- 1.12 `dev` (owner, 28 Nov) Song lists were capped at 16 because the list was built as seeds for a Spotify prompt. The list a visitor sees is now up to 40 songs; a list shorter than 30 is filled out from the hits of the years just before, the decade's list and the sounds alive there, below a dividing line (`DECISIONS.md` D42). A place with no home-grown data still shows a short or empty "Made there" list: that is data, roadmap 4.
- 1.6 Make choosing a from-to range of years easy to find. It exists but is buried.
- 1.7 Report: what the first weeks of the usage log show about Random and first visits, and what to change.

**Done when:** the measure is being recorded and meets its target for Jon's own use, and a first-time visitor's path is approved and live.

## 2. Data design

**Goal:** an agreed design for what we collect and why, and the current data moved into it, so research can scale without rework.
**Why:** "We can't just have one big flat list of songs." A second research round has to continue the first.

- 2.1 `review` Report: inventory of the data as it is: [`research/2026-11-23-data-inventory.md`](research/2026-11-23-data-inventory.md). Every file, what each field means and whether the page reads it, and 812 faults in 20 kinds. The three Hebrew chant dots in Israel are one chant genre grouped on the map with four Tel Aviv genres and fanned out, not duplicate data. Still open from this item: how prominence is calculated and why one chant dominates half of the tunnel (helper assignment H5).
- 2.2 `review` Report: open music data sources: [`research/2026-11-23-open-data-sources.md`](research/2026-11-23-open-data-sources.md). MusicBrainz, Wikidata, Discogs, ListenBrainz, Cover Art Archive, AcousticBrainz: what each holds, how it is obtained, licence wording, identifiers, limits. Main findings: only MusicBrainz gives a recording a stable identifier; its genre tags are in the non-commercial part; AcousticBrainz has ended; no open national chart archive was found. Four pages were not read (listed in the report).
- 2.3 `done 23 Nov, on dev` The schema: [`proposals/2026-11-23-schema.md`](proposals/2026-11-23-schema.md), accepted by the owner and built. Songs, artists, releases and evidence have standalone keys in central files; scopes hold research state; links say which songs belong to which genre or country-year; credits point at individual artists.
- 2.7 `done 23 Nov, on dev` The existing data moved into the schema; the built page is byte-identical before and after. Left for later steps: possible duplicate songs (809 listed), chart songs mapped to genres, compositions, weights, evidence strings.
- 2.13 `done 24 Nov` The tree layout method runs on today's data: `tools/layout/optimise.py` (check, place, optimise) and `tests/layout.py`. The stored layout is valid by the method's own rule; its cost is reproduced to within 0.24%, and the cause of that remainder was not found (the original's exact inputs are gone). `place` gives a new genre a row without moving any existing one. Not yet done: adding rways and Korean minyo (their records need sources first: helper assignment H14), a new tradition as a new lane, and running the layout inside the build.
- 2.14 Tiers in the data: each scope stores its size estimate (how many songs exist that fit, with its basis and confidence), its own target per tier, the tier reached and the tier accepted by test, as the research tiers proposal describes. The scope files have the place for it; nothing fills it yet. The size estimates from the genre batches are the first input.
- 2.15 Evidence for the data already in the site. The 10,700 songs moved from the old files have no recorded evidence string: year lists carry a source address only, genre playlists and decade lists carry nothing. By the rule "no made-up data" they are unverified, and the site should say so until they are checked. Plan the backfill by scope in the weighted order, and show the checked share on the status card.
- 2.4 Proposal: regions. Which ones, how fine-grained, and how a place with no music data looks and behaves on the globe and in lists.
- 2.5 Proposal: feel. A first vocabulary of moods, whether tempo or key are worth storing, how tags are assigned and how they are checked. Spotify's tempo, key and mood measures are closed to new apps, so the source has to be something else.
- 2.6 Proposal: weights. The current prominence formula written out, and a stated, adjustable replacement that separates audience size, historical influence and taste. Groundwork done 23 Nov: every formula that sets a genre's size, brightness, order or chance of being picked is written out with file and line, with 18 unstated judgements listed, in [`research/2026-11-23-prominence.md`](research/2026-11-23-prominence.md). **The owner's test for it (23 Nov):** the present result is wrong. Qur'anic recitation leads the tunnel through the modern era although it is not that large a part of day-to-day listening now. What is prominent at a moment must match how much of ordinary listening it was at that moment, not how significant it is in history or how long it has existed. A new formula is checked against that case first.
- 2.8 Completeness reviewer, version 1: a synthetic test that asks whether a period's data feels complete (are the artists a listener of that time would expect present, and filed correctly). First fixture: the artists Jon named.
- 2.9 Fix the data faults found in 2.1.
- 2.10 Proposal: how the data is stored and delivered as it grows. Today everything sits inside one page of about 2.5 MB, which cannot grow tenfold. The free database is for user data (500 MB), not for a catalogue. Likely answer: data split into files that the page loads when needed, served by Cloudflare (free, up to 20,000 files of 25 MiB). To be decided before large-scale collection.
- 2.11 Proposal: what "a database of all music" means in practice: our own records for what we have researched, plus MusicBrainz identifiers that point at everything else, not a copy of the world's catalogue. Each song and album carries its MusicBrainz identifier where one exists, which also unlocks album art (see milestone 7).
- 2.12 `review` Proposal: research in tiers, with weights and acceptance tests: [`proposals/2026-11-23-research-tiers.md`](proposals/2026-11-23-research-tiers.md). Depth tiers for genres (to 25 and 50 songs) and for country-years (6, 20, 50, 100), a weighted breadth-first order, weights on songs, and an acceptance test for each scope and pass. Shapes 2.3, 2.6, 2.8 and milestones 3 and 4.
- 2.16 Validation per field (`DECISIONS.md` D13, D14; [`proposals/2026-11-24-validation.md`](proposals/2026-11-24-validation.md)): merge duplicate songs and show each song once in the Data tab; release year and artist country checked against MusicBrainz; chart sources validated once, with chart position; kind of genre tie; state of each fact shown in the app. `review` 23 Nov: first step built (182 duplicates merged, test added, Data tab shows each song once). The rest not started.
- 2.17 `done 24 Nov` Charts from Wikipedia's list pages (`DECISIONS.md` D16): read about 1,170 pages by script into candidates; ingest step for place-and-time lists with chart position; then the release-year check over the new songs.
- 2.17a `live` Chart ingest (`DECISIONS.md` D22): rows checked against the live page enter as `charted` year lists. Remaining: the pages not yet read (United Kingdom top tens, Oricon, Billboard number ones), weeks at number one, decade pages whose rows carry no year.
- 2.17b `done 24 Nov` Where chart artists are from (helpers H16 to H19), then `charted` becomes `home` or `foreign` and "Made there" works for these lists.
- 2.17c `doing` Chart sources for the 185 countries without year lists, most populous first (helper H23; `docs/research/2026-11-24-data-quality.md`).
- 2.17d `live` Weeks at number one from the dates in the rows; 573 of 831 chart country-years ranked by them (`DECISIONS.md` D33). Remaining: peak position and weeks in the top ten for the United Kingdom pages; decade pages.
- 2.19 Combine step: a link records its source table; the master list for a country-year is built from all its tables by a stated rule (`DECISIONS.md` D30).
- 2.20 `done 24 Nov` Shape test for every text field in `tests/data.py` (debris from tables, sentences where a name should be).
- 2.21 `live` Chart credits split with the links the origin helpers read: 1,279 split, 138 duplicate songs merged. Remaining: 2,090 unsplit credits (no helper record, leftover words, or an article name that differs from the credit); spelling variants of titles.
- 2.18 Load a country's lists on demand instead of carrying every list in the page.
- 2.19 `doing` (owner, 2 Dec) A genre for every chart song, so a genre can show its hits and a year list can be filtered by genre. Pilot on 300 songs with Sonnet as the classifier and Opus settling what it leaves open (helper H43; the test behind the choice is `work/2026-12-03-model-eval/`).
- 2.20 `doing` (owner, 2 Dec) First-pass listener check of the "Made there" lists with Sonnet as the judge: wrong-year and wrong-country songs found and corrected (helper H44). Not a registered listener test.
- 2.21 `doing` Year lists by script for countries H29 found readable: Netherlands 1965 to 2026 and Norway 1959 to 2026 (but 1994) are in the data (H39, H47); Czech Republic, Hungary, Slovakia, Uruguay and Thailand (H40, 7 Dec; D66); India 1953 to 1983 and Israel 1969 to 2026 (H41, 8 Dec; D68); Czech Republic, Slovakia, Hungary, Uruguay, the Philippines, Thailand (H40); India and Israel with a new reader (H41).

**Done when:** the schema, regions and weights are approved, the data has moved, and both kinds of test run from the registry.

## 3. Genre research

**Goal:** every genre has a definition, characteristic songs and passing tests.
**Why:** Jon's first research priority. 132 genres currently have a name and nothing else.

- 3.1 `done 23 Nov` Plan: the 132 genres split into batches of one run each, ordered by how likely people are to look for them.
- 3.2 `doing` Onward: one item per batch. Each batch is researched into the schema, run through the listener and completeness tests, and either passes or is flagged with what fell short.

- 3.3 `done 28 Nov` Six new genres from the suggestions note: (H22; `DECISIONS.md` D38).
- 3.4 `doing` The 84 genres in the tree with no definition: helper batches of eight (H30 onward), tier 2 first.
- 3.5 `done 28 Nov` Other names in search (alias, part, umbrella, not in the tree yet) for MusicBrainz's 2,227 terms (D37). 159 unsure answers are held in `work/2026-11-28-terms/out/` for a second look.
- 3.6 Styles the tree does not hold, tier A: 40 new records in five batches of eight (A1 to A5), each researched, reviewed, integrated and rewired as set out in [`research/2026-11-28-styles-not-in-the-tree.md`](research/2026-11-28-styles-not-in-the-tree.md). Order: A1 (hard rock, blues rock, folk rock, country and southern rock, emo, nu metal, industrial, post-rock), A2 (hardcore techno, musical theatre, new age, easy listening, Hindu devotional song, nasheed, Cajun, minstrelsy), A3 (Chinese revolutionary song, marchinha, guarania, dimotiko, chanson québécoise, Bhojpuri pop, lambada, gwo ka), A4, A5. Helper assignments H33 to H37, interleaved with 3.4.
- 3.7 After each A batch is integrated: move its terms from "not in the tree yet" to the new record, and narrow the neighbours' definitions it takes from.
- 3.8 Tier B: 79 further records, after 3.4 and 3.6. Not yet ordered among themselves.
- 3.9 `doing` Tier C (516 search pointers): the search (on the test site) now records which row is chosen and which words find nothing. Admin, Usage, Places and music now lists the styles searched for that the tree does not hold, the searches that found nothing and the results chosen (built 28 Nov; needs `db/009` on the database). To do: promote from it once there is data.
- 3.11 `dev` (owner, 28 Nov) Known styles are shown, not hidden: the 666 styles that have no record are listed in the List as "Known, not placed yet" with their stage (known, research, on the tree and map, songs) and their place in the plan; the tree and the map say how many are waiting. When a style gets its record it leaves that list and appears on the tree and the map by itself. To do: the same stage ladder on the cards of genres that are placed but have no definition or no songs.
- 3.10 Terms outside MusicBrainz's list (other vocabularies, other languages) are not covered yet.

**Done when:** the coverage table shows every genre passed or flagged.

## 4. Places and periods

**Goal:** year-by-year lists for the places and periods people will ask for.
**Why:** second research priority. Today a small number of country-decades are properly covered.

- 4.1 Plan: the list of country-decades to research, in priority order, with an estimate per batch.
- 4.2 Onward: one item per batch, tested and passed or flagged as in milestone 3.
- Research already flagged (Nigeria 1970s, Malaysia 1960s, Quebec in French for the 1970s, Sweden before 1950) stays flagged. It is not retried before milestone 11.

- 4.9 `doing` (Hong Kong 1977 to 2026, mainland China 1983 to 2026 but 2015, Taiwan 1998 to 2025 in the data on `dev`, D59, D67; Taiwan before 1998 has nothing usable) **Chinese-language coverage, first on the data track (owner, 28 Nov).** Most people the owner will share the app with are ethnically Chinese; the app will not land without mainland China, Hong Kong and Taiwan. The data has no year lists for China (that is a gap in our data, not a lack of sources). Sources a script can read were checked on 28 Nov: Chinese Wikipedia has year pages for RTHK's Top Ten Chinese Gold Songs (Hong Kong, from 1978), the Ultimate Song Chart Awards (Hong Kong, from 1988), the China Music Chart 中国歌曲排行榜 and the Global Chinese Music Chart. To find: Jade Solid Gold, Hit FM's yearly hundred (Taiwan), Tencent/QQ Music year charts, CCTV-15's chart. Helper assignment H38, first in the queue. The owner also wants the hard non-English movements reviewed by a Chinese model (Qwen, Kimi); the lead cannot call one from here, so that review is his to run or to connect. **3 Dec:** H38 handed back 28 Nov and read by the lead: Hong Kong 1977 to 2026 has 40 to 150 songs a year from four weekly charts and four award lists; mainland China (from 1994) and Taiwan (from 1990, with gaps) are thin. Next: the lead reruns the check and ingests Hong Kong as heard there; artists' origins for Made there (H42); more sources for Taiwan and the mainland (H45).

**Done when:** the planned list is passed or flagged in the coverage table.

## 5. One experience

**Goal:** places, times and genres work as one thing, and any of them can be shared as a link.
**Why:** "We're treating teleportation to a time and place and genres as if they are inherently different things."

- 5.1 `released 2026-11-23` Shareable links: the address carries the view, place, year, stay, genre filter and open playlist, follows what the person does, and a "Copy link" button sits beside "Copy prompt". Branch `share-links`. Not tested on the hosted address or on iOS Safari. The branch also fixes a fault on the live site: a single genre chosen as the genre filter threw a script error. Owner's review 23 Nov: links work, but nothing told the user a filter or a genre could be shared. Added: a Share button in the top bar on every view (system share sheet on phones, copy elsewhere) and the selected genre in the address (`sel`). Second round 23 Nov: the tab title, the share sheet and the link preview now say what is shared ("Canada · 1980–2020 · Country"); preview image and site icon added; previews need one small Worker (`DECISIONS.md` D12).
- 5.1a Sub-genres (`DECISIONS.md` D10): a genre can list named sub-genres, shown on its card and found by search, researched and tested as one. Then apply the tree decisions in D9 and the verdicts in [`research/2026-11-24-genre-suggestions.md`](research/2026-11-24-genre-suggestions.md). `review` 23 Nov: sub-genres built and seeded for 18 genres; the tree decisions applied (two genres added, Jiangnan sizhu and guoyue re-parented, one tradition renamed). The twelve genres to add are not yet researched.
- 5.1b Chart position on place-and-time links and the stated ordering rule (`DECISIONS.md` D8).
- 5.2 Report: for genres with enough data, compare the characteristic "golden era" list with what the filters produce. Recommend whether a genre is simply a named filter, or whether "characteristic songs" should be a switch on the shared filter.
- 5.3 Build whichever 5.2 concludes, after review.
- 5.3a `review` Essential or Popular: with one genre as the genre filter, the playlist holds either the genre's own hand-picked songs (Essential) or what was most heard in the chosen place and time (Popular). Set in the genre filter; place and time chips are greyed while Essential is shown. This is the "switch on the shared filter" of 5.2, built ahead of the report at the owner's request.
- 5.3b `doing` Map chart songs to genres, so Popular with a genre filter shows that genre's hits and not every hit of the place and time. Needs a genre on each chart song (today they carry only a loose "scene" word). Depends on 2.16 and 2.17.
  Plan: `docs/research/2026-11-24-data-quality.md`, "Genres for chart songs"; first data from helper H25.
- 5.3c Essential songs follow the time filter: a year on every essential song (many have none, see 2.16), then Essential narrowed to the chosen years, with a clear state when the years leave nothing.
- 5.4 Proposal, then build: selecting a country, a city or a genre on the map without the current overlap.
- 5.5 List view arrives at the genre's heading, with the main actions at the top and the prompt text lower down.
- 5.6 Search answers "is this artist or song here, and where": results for songs and artists that lead to the place, time and genre they sit in.

**Done when:** a link to "Tokyo, 1985" or to a genre opens ready to play, and a genre and its equivalent filter no longer feel like separate features.

## 6. Playlist services

**Goal:** getting the playlist takes as few steps as the services permit; people who cannot use Spotify's feature still get music; and we can compare Spotify's playlists with ours.
**Why:** copy-and-paste is friction most people will not push through, and Spotify's result is currently the better one. But the check on 23 November found that Spotify does not let a small public app connect (five named users, owner needs Premium, no access to Prompted Playlist), and that Prompted Playlist is for Premium subscribers in seven countries, in English, and is personalised to each listener's history.

- 6.1 `done 23 Nov` Report on what Spotify allows: [`research/2026-11-23-feasibility-checks.md`](research/2026-11-23-feasibility-checks.md). Apple Music and YouTube still to check.
- 6.7 `dev` (owner, 2 Dec) Sound: a switch on the playlist prompt between Remastered (the default: the original artists' recordings in their best-sounding form) and As recorded (the original masters, surface noise included). The prompt tells Spotify which to choose. Switched off, with a note, for music older than recording. The sentence is in English in every prompt language; translating it is open. `DECISIONS.md` D48.
- 6.8 (owner, 2 Dec: "In the future I hope to extend live/recorded toggle to all functionality but until we have the machinery I want it on the playlist feature") The same choice everywhere songs are shown or played: our own song lists, links per song, journeys. Needs a record per song of which releases exist (original, remaster, re-recording), which the song data does not hold yet; follows 11.
- 6.9 `dev` (owner, 2 Dec) A place means Made there by default (songs by artists from the place), not Heard there, so a foreign hit such as We Are the World does not sit in Japan 1985. Where our data has nothing made in a place and time but has what was heard, the list falls back to Heard there and says so. Links write `pm=heard` for the other choice. `DECISIONS.md` D49.
- 6.10 `dev` (owner, 2 Dec) A shuffle on the map jumps to a place and no longer selects a genre there, so no genre pill appears over the map.
- 6.11 `dev` (owner, 2 Dec: "It should also dwell") After a shuffle to a place the playlist stays shut for the flight and opens half a second after arrival, so the place is seen first.
- 6.12 `on dev` (owner, 3 Dec; D51) Filters and genres untangled. Done on `dev`: curated songs in the Data view obey the chosen years and place; the popular/essential toggle is removed and essentials open as a preview from the genre card and the selection bar; the selection bar has "Filter to this genre" and "Essentials". Also on `dev` (D52): the picker's three states, the yellow and red genre chip, the playlist under a genre filter holding only that genre's songs, a prompt-only playlist with a research request where there are none. Left: chart songs carry no genre, so under a place filter nearly every genre is yellow until 6.15; the genre prompt is English only; the tree under made there still shows genres born in the place (goes with 6.13).
- 6.12b `live` (owner, 3 Dec; D53) Rigour switch Songs | Known | All; a place filter no longer means born there; a genre filter keeps its branch in view. Made there and Heard there now differ at Known (H50, D63; on `dev`).
- 6.13 `on dev, first version` (D55: slots, any-of and all-of, greying, links; left: views and Data follow the first slot only, artist countries beyond the home-grown rule, song counts per place) (owner, 3 Dec 04:15: do not wait for artist countries; heard in comes from the charts, made in from a rule on the artists, options with no songs greyed) (owner, 3 Dec; D51) Two place slots, Made in and Heard in, with any-of and all-of for Heard in; replaces the made here / heard here switch. **Depends on data we do not hold (lead, 3 Dec):** none of the 14,777 artists in `data/artists/` has a country (counted from the files); a chart row only says whether the song was home-grown. So "heard in Canada, made in Japan" cannot be answered for any song today. H42 (where the artists of the Hong Kong, Taiwan and mainland rows are from) is the pilot of the method; the slots are built after it shows the method works, or earlier as controls whose mixed cases all read "not collected".
- 6.14 `on dev` (D58: the prompt's years fit by the rigour; Fit to the songs button in the time sheet) (owner, 3 Dec; D51) The prompt's time range fitted to what is known, shown on the time chip, with a "fit to data" button.
- 6.16 `on dev` (D57) (owner, 3 Dec) The time control becomes a slider with two handles, a start and an end, in place of one handle plus a stay. Along it, the years that have songs under the other filters are coloured (for rock and roll in Canada: the years our data holds), with the genre's presence span in a second, fainter colour. This is the time side of the three states in D51, and 6.14's "fit to data" is the two handles snapping to the coloured part. Build with 6.14.
- 6.15 (owner, 3 Dec; D51) Genre filter by principal, alternate or any genre of a song: decide after the classifier pilot (2.19).
- 6.2 Shorten the hand-off: one tap copies the prompt and opens Spotify. Check whether any link opens Prompted Playlist with the text already in place.
- 6.3 Proposal, then build: the path for people who cannot use Prompted Playlist (not Premium, another country, another language). Our own song list as something they can play: links per song, and what Apple Music and YouTube allow.
- 6.4 Bring a playlist back: a pasted song list for anyone; for up to five named testers, reading their own Spotify playlist directly. The list is stored with the trip.
- 6.5 Proposal: the comparison. How playlists from our data and from Spotify are judged against each other by synthetic listeners, by Jon, and by testers' behaviour, allowing for the fact that Spotify's playlist is shaped by the listener's own history.
- 6.6 Report: the first comparison, with a recommendation on when our own list should be the default.

**Done when:** the hand-off is as short as the services permit, someone without Prompted Playlist can still listen, and the first comparison has been run.

## 7. iOS redesign pass

**Goal:** every screen follows the approved style guide.
**Why:** Jon has had to say "it doesn't feel iOS" about several screens. Depends on 0.6.

- 7.1 List view: full-screen detail card on tap, back returns to the same position, the duplicate text filter removed.
- 7.2 Data tab: filters that match the three main filter buttons and fit a phone.
- 7.3 Account: travel log and trip sheet.
- 7.4 Admin.
- 7.5 Journey screens (look only; behaviour is milestone 9).
- 7.6 `dropped 2026-11-23` The playlist panel sitting above the tab bar on phones (branch `panel-above-tabs`). The owner does not want it as built: the panel is the output, it covered the map or tree so reselecting behind it was of little use, and it took space from the playlist. The panel and the tabs are to be looked at again with the rest of the phone layout.
- 7.7 Album art back on, without lookups: where a song or its album has a MusicBrainz identifier (2.11), the browser loads the cover straight from the Cover Art Archive. No images are stored by us, because the archive gives no licence for copies.
- 7.8 `done 23 Nov, on dev` Region colours on the tree, the map and the tunnel now come from Apple's system colours, light and dark (Human Interface Guidelines, Color, Specifications, values as updated June 2025). Europe indigo, North America blue, Caribbean purple, Latin America green, Africa brown, Middle East and North Africa cyan, South Asia orange, Central Asia yellow, East Asia red, Southeast Asia and Oceania mint. Not yet on the live site.
- 7.9 `live` Status flags and explanation cards in the playlist panel: one coloured word per row, and a card saying what was tested, the standard, the result against it, and how it was run. Still to do before it is final: show the tier a scope has reached and that scope's own standard (needs 2.14), and a card for each new kind of test (recall, evidence, genre listener) as they are registered.
- 7.11 `released 2026-11-23` Research rows and cards carry an Unverified flag: every list on the site was collected before sources were checked claim by claim, and says so. Branch `unverified-flag`.
- 7.10 `released 2026-11-23` Light-mode versions of the globe and the tunnel, branch `light-space`. The tunnel is drawn as ink on a pale ground in the light theme (colour is multiplied instead of added, since light on a pale ground washes out); the area around the satellite globe and beyond the flat map takes the page's ground colour. The satellite globe in light mode could not be looked at in the workspace (the imagery does not load there). Owner's review 23 Nov: globe and tunnel work; the light tunnel now darkens toward the centre so it still reads as a tunnel.
- 7.12 `review` Tunnel lens (owner, 23 Nov): one finger, or the mouse, opens a lens that stretches the sky at that point and names the stars in it, whatever their strength; time moves with two fingers or the wheel. One-finger drag no longer scrubs time. Helps with prominence (issue 81) by making small genres readable, but does not change which genres lead by default.
- 7.13 `live` List and Data redone as inset lists with folded filters (`DECISIONS.md` D26).
- 7.15 `dev` (owner, 28 Nov) Desktop top bar: title, view tabs toward the left, actions and the account button at the far right.
- 7.14 `first part done 24 Nov` Switch-off list (`DECISIONS.md` D34). `main`: the five kinds of journey. To add, in this order: each view tab (Tunnel, Data, Journey), the landing page, the guided start, the trip feedback row, Where next, visitor requests, the Listen pane's "in development" rows, the admin Ideas part. Then: a switch the owner can flip on the admin page without a release (needs a small public settings file or function).

**Done when:** Jon has reviewed each screen on his phone against the style guide.

## 8. Feedback loop

**Goal:** the app learns from what people do, and from what they choose to tell us, with almost no effort on their part.
**Why:** testers are unpaid and will not write reviews; when they do speak it must be easy to act on.

- 8.1 Report: which behaviours the usage log already captures and which are missing (what is looked at against what is taken, prompt language, feature use). Add the missing events.
- 8.1b Listener-test requests (0.10) are run in batches under the test registry, and the result is shown to the person who asked, where today they are only told it was received.
- 8.2 One-tap report on a song or on the current filter, from a short list of claims: missing song, wrong family tree, wrong origin, genre not present here and then.
- 8.3 Human scores and synthetic scores stored separately for the same things.
- 8.4 A listener's control for the blend, from "memorable" to "archival and new".
- 8.5 Tester issues: submit and vote; principal testers can file to a priority list; nothing is workable until Jon approves it.
- 8.5a `live` Admin usage for signed-in and anonymous visits side by side (`DECISIONS.md` D24).
- 8.5b `live` Ideas list on the admin page, ordered by dragging (D24).
- 8.5c `live` Trip feedback row in the playlist panel; a trip is logged on play (D23).
- 8.5d Marks on single songs (needs song keys on the page, 10.3).
- 8.6 Admin view of reports and issues with their states.
- 8.7 Report, repeating: what the data says and what Claude proposes to change.

- 8.9 **Admin, Usage, second version (owner, 28 Nov).** The page is one long scroll and its numbers are unclear (is "played a song" people or plays?). Wanted: a summary of the most important things first; then tabs per kind of metric; people, actions in total, actions per visit and time per visit kept apart and labelled; a chart over time that can be switched to any metric, so a feature's use can be followed. Screenshots to the owner first. `dev`, first version built 28 Nov: Summary, Features, Places and music, People, Log; figures labelled as people, visits, actions, per visit and time; one chart switchable to any measure and, for a feature, between times done and visits; time on screen now recorded by the page. Needs `db/009_admin_usage_series.sql` (run on dev; prod waits for the owner's approval; without it the page still works, minus the day-by-day chart).

- 8.10 `dev` **Every signed-in person has a handle (owner, 28 Nov).** Future social features (a message board, sharing favourites) need a public name that is not their Google identity. A new account chooses a handle before anything else; an existing account without one is asked on its next visit. Built 28 Nov: an account with no handle is asked for one over the page and cannot go on without it (or signs out). Still to decide: which features are for signed-in people only; all social features will be.

- 8.11 **The roadmap visible in Admin, in place of Ideas (owner, 28 Nov).** The Ideas tab does not reflect how the work actually flows (the owner comments in chat, the lead puts it on the roadmap and does it). Wanted: (a) the roadmap itself as an ordered list of items with completion status, read from the same source the lead works from, showing what is scheduled before the next release; (b) an overview with progress bars refreshed by a script at each build: countries covered, genres covered, languages covered and the like, and one bar for the roadmap as a whole. `dev`, built 28 Nov (`DECISIONS.md` D43): Admin, Roadmap reads `roadmap.json`, which the build writes from this file and from `data/`.

**Done when:** a tester's report reaches Jon in a form he can approve or decline in one step, and the first findings report has led to a change.

## 9. Journeys

- 9.0 `live` The course, version 1: eleven chapters by era in the Journey tab (`DECISIONS.md` D25; proposal `docs/proposals/2026-11-24-journeys-and-course.md`).
- 9.0a `live` Course lectures: a thesis and a lecture per chapter, shown as not yet checked (`DECISIONS.md` D29). Source check: helper H24.
- 9.0b `review` **Next version of the course (owner, 24 Nov): every genre tells its own story.** A self-contained history per genre: what led up to it, where, who formed it, and why and how. Each movement is treated as a group of people with a story to tell, not as a definition. Shown on the course stop and on the genre's card. Sourced sentence by sentence (helpers H26 to H28 for the course's stops first; then every genre). The owner asked for this in the first brief for the course and the lead left it out of version 1.
- 9.0c Thread chapters; a check at the end of a chapter.

**Goal:** journeys people can set up without irritation and that deliver what they promise.
**Why:** entry is the first barrier; the course is a list, not a course; discovery has not earned its place.

- 9.1 Entry rebuilt on the app's own controls: the globe or place picker for where, the time slider for when. No typed place names, no arithmetic.
- 9.1b `on dev` (built 3 Dec: both buttons, with today's single place and years; the owner's one-minute test is not yet run) (owner, 3 Dec: "The life one so tedious to enter") A leg of a life is entered by pointing, not typing: in the life journey, "Add the current filters as a leg" takes the place and years the site is set to, and "Set the filters to this leg" does the reverse; a life is then a list of filter sets in order (D51). Works with today's place and years; gains "heard in one place, made in another" when the two place slots (6.13) exist. Serves this section's test: the owner enters his own Japan and Canada life in under a minute.
- 9.2 Life journey: a choice between most historically accurate and most nostalgic, each checked with synthetic listeners.
- 9.3 Traveller: say what your travelling looks like (regions, emphasis) before the route is made.
- 9.4 `live` Music history course: a narrative that ties the stops together, entries that open the genre's card, and selectable perspectives (for example a Western and a Chinese course).
- 9.5 Discovery: replace the fixed walk with sliders over reviewed scores giving a ranked list, or remove it. Decided after 2.5 and 2.6.

**Done when:** Jon can enter his own Japan and Canada life in under a minute and each journey type has passed its listener test.

## 10. Preferences and freshness

**Goal:** what a person rates and reacts to changes what they are offered, and repeat requests stay fresh.
**Why:** the reactions exist but nobody can say what they are for; a favourite genre goes stale without new songs.

- 10.1 Proposal: the preference model. What a rating, a reaction, or a liking for a genre or a mood changes about later recommendations, and by how much.
- 10.2 Trip review: a slider for the rating; reactions reduced to those the model uses, each with a visible purpose.
- 10.3 Each trip records the songs it offered.
- 10.4 "A new one": a playlist for the same request with none of the songs already offered to that person.

**Done when:** the model is approved and visible in the interface, and a repeated request returns different songs.

## 11. Song database

**Goal:** broad coverage of songs and artists, moving toward a database of all music.
**Why:** completeness is what makes the app feel true to someone's own era, and what keeps it fresh. Third research priority. Depends on 2.2 and 2.3.

- 11.1 Coverage check against Jon's liked songs on Spotify: how many are in the data, and where the missing ones could come from.
- 11.2 Bring in data from the sources approved in 2.2, in batches, each tested for completeness.
- 11.3 Retry the research flagged in milestones 3 and 4 with the wider data.

**Done when:** the coverage check passes a threshold agreed with Jon.

## Later, and what gates it

- **Tree, globe and tunnel polish.** Good enough for now. Done later as sit-down sessions where Jon tries things and says what works.
- **Visitor analytics.** Cloudflare Web Analytics is a toggle on Jon's side.
- **Optional, later:** the globe with the sun or stars behind it and a day and night shadow that follows the real time where the user is (owner, 23 Nov).

## Outside the app: the owner's way of working

Not part of the product and not on either track. Recorded so it is not lost.

- **Local development with Claude Code or a similar tool on Jon's laptop**, loading the in-progress version locally and using Cloudflare builds only before a release. `serve.py` and `CLAUDE.md` are a first step. Jon will raise this as its own conversation; nothing further is planned until then.
