# How the site is built

A high-level account for the owner: enough to judge whether the shape suits the goal, and to ask the next question. It is updated in the same change as any work that alters the shape (principle 26). Where something is not known, it says so.

Last checked against the code: 24 December 2026. The site was rebuilt that night; the first version is in the git branch `checkpoint/2026-12-23`.

## The shape in one paragraph

The site is a small app that runs in the visitor's browser, and a library of songs cut into about seven thousand small files that the app fetches as it needs them. Both are plain files that Cloudflare serves for nothing. A small program at Cloudflare, called the Worker, does what files cannot: it keeps playlists and lets an agent work on them, it keeps listening rooms and their time, it answers outside agents such as Claude, it finds sound for the songs a phone cannot look up, and it gives each shared link its own title and picture. A separate database at Supabase holds only what belongs to people: accounts, what they heard, their hearts, and the usage counts. The songs themselves are never stored or served by us; the sound comes from Apple, Deezer, YouTube or Spotify.

```
 visitor's browser                         Cloudflare                          elsewhere
 ┌──────────────────────┐   files    ┌─────────────────────────┐
 │ the app (src/app)    │ ─────────▶ │ dist/: page, library    │
 │ globe, lists, player │            ├─────────────────────────┤
 │                      │ live line  │ Worker (src/worker)     │  model   ┌───────────────┐
 │ a playlist           │ ◀────────▶ │  Room: one playlist     │ ───────▶ │ gpt-oss-120b  │ (at Cloudflare)
 │ a listening room     │ ◀────────▶ │  Party: one evening     │          │               │
 │                      │            │  Desk: library, agents  │ ◀─────── │ Claude, others│
 │                      │            └─────────────────────────┘   /mcp   └───────────────┘
 │ sound and pictures   │ ◀──────────────────────────────────────────────  Apple, Deezer, YouTube, Spotify
 │ account, passport    │ ◀──────────────────────────────────────────────  Supabase
 └──────────────────────┘
```

## The parts

| Part | Where | What it does |
| :- | :- | :- |
| The app | `src/app/` | Every screen. `core/` is what it knows (addresses, library, player, account, passport), `ui/` the pieces screens are built from, `views/` one file per screen, `styles/` the look |
| Shared rules | `src/shared/` | What the app and the Worker must agree on: how a song is packed, how names are compared, the playlist engine (`cook.js`), how a song feels and the order that follows from it (`flow.js`), the judgement of a room's DJ (`dj.js`), the rules of the game (`quiz.js`), the list that several people make out of what each said was theirs (`both.js`), the first round by ear (`ear.js`), what stands in a listening history (`plays.js`), the editor of a playlist (`editor.jsx`), the export and paste formats |
| The Worker | `src/worker/` | `index.js` the front door, `room.js` one playlist, `agent.js` the site's own agent, `party.js` one listening room, `evening.js` what its DJ understands, `game.js` "Guess the music" in it, `desk.js` search over all titles and `mcp.js` the outside agents, `connect.js` how an assistant signs in, `bell.js` the notification when a friend writes, `shelf.js` the library as both read it, `files.js` the helper that opens its files, `outside.js` the question to Apple and Deezer |
| The natural voice | `src/app/voice/`, `tools/voice/`, the branches `voice` and `told` | Lets the listener's own device speak between the songs: the thread that does it, and where its large files come from; and the recorded chapters of the history |
| The player in a chat | `src/widget/` | The same playlist inside Claude or another assistant |
| The music data | `data/` | Songs, artists, charts, genres and places, one record per line, so a change can be read |
| The build | `build.py`, `tools/site_data.py` | Turns `data/` into the small files, joins the app with esbuild, copies pictures and fonts. About a minute |
| Library tools | `tools/library/`, `tools/charts/` | Scripts that collect songs from open catalogues and charts from Wikipedia. Run by hand, twice a year. The order is in `tools/library/README.md` |
| Asking YouTube | `.github/workflows/videos.yml` | A job on GitHub, where the key for YouTube's official interface is kept. It asks which videos still play and looks for missing ones (`tools/library/45_videos.py`) |
| The pass for Apple Music | `tools/apple_pass.mjs` | Run by the build when it is told Apple's key: signs a pass for our own addresses that lasts 150 days and puts it into `dist/apple.json`. See "Sound" |
| Pictures of countries | `tools/earth.py` | Draws every country and its outline from one file, for the globe and for the countries' own pages |
| The accounts database | `db/NNN_name.sql` | Numbered files, run in order on both databases (one for the test site, one for the live site) |
| Tests | `tests/`, `db/test.sh` | `python3 tests/run.py` runs all of them |

The app is written with Preact, a 5 KB version of React. **Why:** it is the most widely known way of building an interface, so any developer or agent can continue the work, and it adds almost nothing to the download. **What it costs:** a build step and a handful of packages, all pinned to exact versions.

The screen has three shapes: wide (a computer, a tablet), tall (a phone) and flat (a phone on its side). `core/store.js` decides which, and `styles/flat.css` holds what differs on a phone laid flat.

## What happens on a visit

1. The page arrives with the app's script (132 KB) and one file about the library as a whole: countries, genres, how much there is to hear in each year (69 KB). That is enough to draw the first screen.
2. Opening a place loads one file per decade, for example `c/BR/1970.json`: every song made in Brazil or charted there in the 1970s. Nine in ten are under 45 KB.
3. Pressing play fetches half a minute of sound from Apple or Deezer. The next song is fetched while the present one plays.
4. The search field loads the artists and the best known songs (2 MB) when someone first types, and the other songs (8 MB) after that. Names are compared in any script: old and new Chinese characters, kana, Korean, Cyrillic and Arabic letters, and how they are written in Latin ones.

Sizes are as they travel, compressed.

The files of the library sit under an address that changes when the library does (`/d/<version>/`), so a browser may keep them for a year and never shows old data. A page that was open while the site changed notices that a file is missing, asks which version is current, and loads itself again.

| Files at `/d/<version>/` | Hold |
| :- | :- |
| `core.json` | Countries, genres, and how much there is to hear, by year |
| `c/<country>/<decade>.json` | A place in a decade |
| `y/<year>.json` | The 26 pictures on the globe in a year |
| `g/<genre>.json`, `more/<genre>.json` | A genre: where, when, its story, its songs; and for the agent, less played ones of every decade |
| `a/`, `s/` | All of an artist's songs; all about a song, with its number at each service |
| `w/<word>.json` | Songs filed under a plain word where no genre fits (pop, rock, holiday), for the agent |
| `lib.json`, `lib2.json` and on | All songs and artists in columns, best known first, for the library's lists and for search in the page. The first holds 50,000 songs; each of the others is fetched when a list needs it (D223) |
| `find1.txt` and on, `han.json` | The same as text, for the server's search |
| `towns.json`, `tree.json`, `course.json`, `course-china.json`, `course-africa.json`, `waiting.json` | Towns for a life, the family tree, the three courses, the styles that wait for a place |

**Why small files and not a database:** files cost nothing to serve however many people come, and are fast everywhere. **What it costs:** the library changes only with a new build, and Cloudflare allows 20,000 files; we use about 11,900.

## The library

Everything is in `data/`, one record per line, and records point at each other by key: songs `s_`, artists `a_`, sources `e_`, each followed by ten characters that never change.

| Files | Records | Hold |
| :- | -: | :- |
| `songs/` | 779,760 | A recording: title, credits, first year, genres |
| `artists/` | 117,727 | A person or group: name, other names, country, city, years, what they are known for playing, whether it is a woman, their numbers at the services |
| `media/` | 779,760 | Per song: its preview, artwork, addresses and numbers at the services, and how well known it is, 0 to 100 |
| `lists/`, `genre_lists/` | 98,733, 133,203 | How many of the lists that people make of a country's music, or of a genre, hold a song |
| `beside.json` | 46,698 | Whom people put into the same lists as an artist |
| `wiki/` | 71,718 | Facts out of a song's article on Wikipedia: its page, who wrote and who produced it, its key and tempo, what it is about, and what kind of song it is |
| `links/c/` | 383 files | Which song was on which chart: country, year, position, weeks at number one, and the page it was read from |
| `links/g/` | 658 files | Which songs define a genre |
| `evidence/` | 11,418 | The pages behind the charts |
| `genres.json`, `parentage.json`, `presence.json` | 789, 1,593, 5,655 | Genres, what came from what, and where each was heard |
| `stories.json`, `course.json`, `course_china.json`, `course_africa.json`, `moments.json` | 789, 11 chapters, 9 chapters, 9 chapters, 48 | The history: how genres came about, the course as usually told, from China and from Africa, moments for the globe. Each names what it rests on |
| `people/` | 62,944 | Artists' lives: days and towns, who was in a band and when, who is whose child or pupil |
| `artist_stories.json` | 275 | Who the best known artists were, a few sentences each, with the article they rest on |
| `groups.json` | 434 | Styles known by name: 371 wait for their place and year, the others are part of a genre |
| `countries.json`, `cities.json` | 226, 1,619 | Places |
| `home.json` | 124 | Artists filed under another country than their catalogue says, because they are known to come from there |

`tests/data.py` checks the rules on every run: every key points at something, no song is there twice, no title is a table's leftovers, no year is impossible, every story and course names its sources. No rebuild may lose songs: more than one in a hundred gone since the last commit, without a successor, is a failure. `tests/canon.txt` lists 600 songs that people everywhere would expect, and `tests/canon.mjs` looks each one up.

**Where it comes from.** MusicBrainz gives the artists, the titles and the first year of release; Discogs, Wikidata and the Internet Archive correct the years; Apple and Deezer say which songs of an artist are best known, and give the sound and the sleeve; ListenBrainz and Deezer say how many people listen; Discogs and MusicBrainz know the videos; the Internet Archive has the records from before 1926; AcousticBrainz says how a recording sounds; Wikipedia says who wrote and produced a song and what it is about. Which singers to ask for beyond that is partly written by hand, by name only. Scripts join them (`tools/library/`). No model writes a song, a year or a credit.

Five ideas carry the rest:

- **Made there, and on the charts there.** They are different questions. The first list comes from the artist's country and the year of release, ordered by how well known a song is. The second comes from published charts and year lists.
- **How well known** (0 to 100) mixes plays on Deezer, listeners on ListenBrainz and time on the charts. Outside the West, where ListenBrainz has few listeners, charts and Deezer count for more. It favours what is streamed today, so older music sits lower than it deserves; the page says so.
- **Loved at home.** A worldwide count hardly knows what every Austrian can sing. So the lists are read that people make of their own country's music and show to everybody, "svenska klassiker" or "música chilena", up to 160 for a country (`tools/library/50_lists.py`, D188). In how many of them a song stands orders the country's own pages, weighs in every playlist for somebody who lived there, and gives each country a page of its hundred most loved songs (`o/`).
- **How a song feels.** AcousticBrainz let machines listen to seven million recordings until 2022, and gives the results away. From them each song has an energy, from 1 (a lullaby) to 9 (a full dance floor), and its beats a minute (`tools/library/44_feel.py`). They are known for nine in ten of the well known songs; elsewhere the artist's other songs and the style give an estimate, marked as one. Playlists are made with them, and one that follows a mood shows them as a line over its songs, never as numbers. The key was measured too; it helps to lay songs side by side and is shown nowhere, because half the time it is the wrong one (D182). Whether anybody sings is worked out from what MusicBrainz knows (D184).
- **What is written about a song.** Wikipedia has articles on some hundred thousand songs. Out of their boxes and categories come the writers and producers, the key, the tempo and the subject (`tools/library/48_wikipedia.py`, D183). From these the site is cut four more kinds of files: a page for everybody behind two songs or more (`b/`), songs about a subject or of a kind (`t/`, D220) or about a place (`p/`), and the columns by which the library is filtered (`mood.json`). Songs in a language (`l/`) come from MusicBrainz, and what a song is played on (`i/`) from what its player is known for or, in the concert hall, from the title (D218).
- **Neighbours.** Countries that share a language or the same radio are grouped (`NEAR` in `tools/site_data.py`), so that Chile in 2001, which has no chart on record, can show what the Spanish-speaking world was playing. Where the neighbours sing in another language, as around the Philippines or Hungary, the country stands alone and the world's hits help out. In a playlist a neighbour's song in its own language counts only where it was heard across the border (`HEARS` in `src/shared/cook.js`, D189).

## Playlists and the agent

A playlist is a *room*: a small object at Cloudflare that holds the brief, the chapters, the songs, the verdicts and the conversation, and tells everyone who has it open when something changes. Its maker holds a key: on the device, in the account, and behind the `#` of the link an assistant gives. Others who have the address may listen, or work on it, or nothing at all, as the maker has set, and the room never sends them the request or the conversation (`ask` and `view` in `room.js`; D132).

**How the site's own agent works.** A language model is good at reading a request and at judging, and bad at remembering facts. So it never writes a song into a list: every title, artist and year comes from the library or from a service's catalogue. A request is one of two kinds.

*For a person, following a life.*

1. *Read.* The model turns "my dad, born 1973, Vancouver, worked in Antofagasta" into places and years.
2. *Gather.* The engine (`cook.js`, ordinary code) collects candidates for each chapter from the library: made there, charted there, the neighbours, the world, and home for someone who moved as an adult. Each is weighed by the listener's age that year, since songs from about 10 to 22 stay longest.
3. *Choose.* The model picks from a numbered list of about three times as many songs as needed.
4. *Look again.* The model reads the whole list once more and may swap a few songs for spares.

*For a mood, an occasion or a subject.*

1. *Read.* The model plans two to five sections in the order they play, each with its own feel and an energy from its first song to its last, and names songs it would think of.
2. *Look up.* Each named song is looked for in the library, then at Deezer. What does not exist is dropped. For a subject such as Christmas or rain, the songs come from what the library has on it.
3. *Gather.* The engine adds the best of the styles from the library, those whose energy suits the section first, spread over countries, decades and artists.
4. *Choose.* The model fills all sections at once from the numbered candidates. It sees the energy and the tempo of each.
5. *Put in order.* Ordinary code (`flow.js`) lays the songs of a section along its line of energy, with small steps between tempos and nobody twice in a row. The first and the last song stay where the model put them, unless they do not fit.

Without the model the words of the request say which styles and what energy are meant, and steps 3 and 5 make the list.

*Revise.* When a playlist comes back, the model reads what was kept, what was turned down and why, and says what to look for; the engine finds it. The order the listener made is left alone, unless they ask for the best flow, which is step 5 again.

The model is `gpt-oss-120b`, run by Cloudflare inside a free daily allowance that **the whole site shares**: 10,000 units a day, and a playlist costs 200 to 500: a theme about 240, a life with many chapters the most. The site counts what it used in the last 24 hours (`budget.js`) and stops short of the limit, because an account that goes over it is locked out for about a day: 7,000 units for the live site, about 20 playlists, and 2,500 for each test site. When they are used up or the model fails, the engine does the whole job by rule and says so. It reads 23 occasions and moods, 22 instruments, places, years, styles, languages and subjects; what it cannot read gets songs for anybody, and the note says that too (D214).

**How an outside agent works.** `/mcp` speaks the Model Context Protocol, the standard Claude and others use for connectors. It offers sixteen tools. Thirteen are for the library and playlists: search, songs from a place, time or genre, about a genre or place, a first draft by the engine, start a playlist, read it, wait for the listener's review, edit or put in order, export, keep it in the listener's account, find the listener's playlists, ask for a missing song, and report a problem. Three are for a listening room. It uses none of the site's own allowance: the assistant does the thinking. The agent and the listener work on the same room. An assistant that can show small apps in its chat gets the player as well (`src/widget/`).

**Three ways a person and their assistant meet.**

| Where it begins | What happens | How the assistant hears of a playlist sent back |
| :- | :- | :- |
| In a chat | The assistant starts the playlist and gives the link; the player appears in the chat. Signed in once, it is in the person's list here by itself | In the same chat: from the player's button, or because the assistant waits for it |
| Here, with a chat | The playlist exists at once and waits. A new chat opens with the message filled in | The page offers the same again |
| Here, without a chat | A task kept at Claude is started by our server, and writes into the waiting playlist | The next run starts by itself |

**Signing in an assistant.** The connector asks for nothing until a tool needs the person's own list. Then the call is refused in the way the standard sets out, the assistant opens our page `/authorize`, the person says yes, and the assistant gets a key for playlists only. The page is served so that no other site can show it inside its own (D133).

**Changing a list by hand.** Under Edit the listener drags songs and sections, adds and removes them, renames a section or puts everything in order by year. The page sends the whole list as it should stand, and the room checks it.

**Taking it elsewhere.** One song a line for TuneMyMusic, which builds the same list in Spotify, Apple Music or YouTube Music; a text for Spotify's own AI; or a CSV file.

**What it learns.** When a playlist is sent back, each verdict is counted by song and place, without a name, a playlist or a comment. Admin shows the totals. Nothing uses them yet (roadmap 3.14).

## Listening rooms

A listening room is an object of its own, like a playlist (`party.js`). People reach it by its address and speak to it over a live line: they come in with a name, ask, vote, and say whether their device plays. It answers each change with the part of the room that changed, and tells everybody how many voted and nobody how.

1. *The evening.* The host's words go to the model once, which plans two to five parts, each with an energy at its beginning and its end. Without the model the moments named in the words give the parts.
2. *Candidates.* For each part the engine that makes playlists (`cook.js`) gives 500 songs that can be played whole in a page.
3. *The list.* Eight songs are always ready. Wishes get their places by whose turn it is, how many want them, and how well they suit the moment. The DJ fills the rest: near the line of the evening, not the same artist, style, decade or country again and again, and more of what people liked.
4. *Wishes.* `evening.js` reads a line in this order: something chosen from the library while typing; less of something; livelier or calmer; a title with a name; a style, a country, years; a kind of song ("something slow"); a title or a name alone. What is left goes to the model, or is talk.
5. *The time.* The room says which song is on and since when. Devices that play compare their clock with the room's and follow it (`src/app/core/party.js`), so the same second is heard everywhere to within about a second.

*A game in between.* "Guess the music" (`game.js`, with the rules in `src/shared/quiz.js`) is a state of the room: people get ready, a song is asked about, its answer stands, the next one comes. The evening's list waits meanwhile. The song that plays is named to nobody but the devices that play it until the answer is out. Alone, the same rules run in the page (`src/app/views/guess.jsx`), and the date chooses the ten songs of the day, so they are the same for everybody. The songs for it stand in `guess.json`.

6. *The words.* When the DJ may speak, the room writes a sentence or two before the next song (`src/shared/host.js`), while the song before is still on, and lets the next song begin when it is said.

**An assistant as the DJ.** With the host's link somebody's own assistant can open a room (`open_room`), see what happens in it (`read_room`, which can wait for news) and act in it (`host_room`). Its songs come first and in its order, its words are said before them, and it may answer a wish with a better song or a line. The six steps above go on underneath, so the evening does not depend on it (D180).

A room sleeps between messages, and is deleted a month after the last visit.

## The host

What is said before a song is a line of text kept with that song in the playlist. Three write it: the site by rule, from the library (`src/shared/host.js`); a person's assistant, through the connector; or the person, from the song's menu. The page says it before the song and shows it meanwhile (`src/app/core/host.js`, `src/app/ui/host.jsx`), in one of three ways:

| Voice | Who makes it | When it is heard |
| :- | :- | :- |
| A recording | Somebody who works on the playlist, on their own device. It is kept with the playlist | Whenever there is one |
| A recording made once | The chapters of the history, by `tools/voice/tell.py` with the whole model. They lie on the branch `told` | When a chapter is listened to |
| A natural voice, made here | This device (`src/app/voice/speak.js`), once its 112 MB have been fetched | In one's own playlists, which it records on the way, and in a room |
| The device's own | The browser | Otherwise |

## Friends

Friends, messages and pages live in the accounts database and nowhere else. The page never reads those tables: it calls about fifteen functions (`db/018_friends.sql`), and each of them first looks who is asking. People are known to each other by the name they chose, never by an identifier.

1. *Becoming friends.* A link holds 16 signs, works once and for two weeks. Whoever opens it says yes, and both are friends. A page that is not closed can also be asked.
2. *Messages.* Words, or a song, a playlist or a room with words. A conversation that is open asks every four seconds whether something is new, less often when nothing comes; the rest of the site asks once a minute while it is looked at (`src/app/core/friends.js`).
3. *A page.* What it shows is worked out when it is asked for, by what its maker has switched on and who asks. A playlist put on a page is opened for listening at the same time.
4. *A notification.* Six seconds after a message the Worker asks the database whether it was read. If not, it sends a sign to the friend's devices through the push services of Apple, Google, Mozilla or Microsoft, sealed so that only the device can read it (`src/worker/bell.js`, `push.js`, `src/static/sw.js`). The addresses of the devices stay in one object at Cloudflare and the names in the database; neither knows the other's half.
5. *What is heard.* The last song only, written down only for those who have switched it on, and gone as soon as they switch it off.

## Sound

| Service | In our player | Whole songs in the page | What our buttons can do with it |
| :- | :- | :- | :- |
| Apple Music | Half a minute, to anyone. Whole songs to a subscriber who has connected it, once the site has Apple's key | In Apple's own player, for a signed-in subscriber | Everything, when it is connected, and it goes on when the phone is locked. Nothing in Apple's own player: it takes no orders and says nothing |
| Deezer | Half a minute, to anyone | No | |
| YouTube | No | Yes, in YouTube's player, to anyone | Play, pause, next, and it goes on by itself |
| Spotify | No | In Spotify's own player, for someone signed in, on a computer and not in Safari | The same as YouTube |
| Internet Archive | Whole songs, recorded before 1926, to anyone | They play in ours | Everything, and they go on when the phone is locked |

**Apple's key.** The site offers Apple Music only when it was built with three values, which the owner puts into the build settings of the hosting account himself: `APPLE_KEY` (the text of the .p8 file), `APPLE_KEY_ID` (its ten signs) and `APPLE_TEAM` (the ten signs of the membership). They come from Apple's developer pages: a Media ID with MusicKit first, then a key with Media Services for it. They never go into the repository or a chat. The pass that the build signs with them is public by nature and works for our addresses alone. The site has to be built again within 150 days, which any push does.

There is one player for the whole visit. A service's player is made once and moves between the playing screen and a small window, so music goes on while the page around it changes.

Each song's record says who has it (`sv` in `model.js`: 1 Spotify, 2 Apple Music, 4 YouTube, 8 the Internet Archive). From that and the listener's choice (`way` in `core/player.js`) one function, `plays`, tells of any song who would play it: a service, our own preview, or nobody. The queue, the counts under a list, the marks beside a title and the control all ask it, so they cannot disagree.

When two songs are left in the queue, songs like them follow (`core/station.js`, D222). They come from the files of a few artists that the page can load by itself: those of the singer and of the ten whom people put beside them. No server and no model take part. `shared/onward.js` chooses among them.

Of a hundred songs, 97 have half a minute at a known address: 83 at Apple, the others at Deezer. For the rest, and when an address has gone stale, the app looks the song up by its number at Apple, and otherwise asks our server (`/api/sound`), which looks in the library and at Deezer. An iPhone cannot use Apple's search, so the app never does. Browsers on phones do not allow sound before the first tap, so the first song always needs one. What was tried, and what each service allows, is in [`research/2026-12-23-playback.md`](research/2026-12-23-playback.md).

## People's data

| Table | Holds | Who can read it |
| :- | :- | :- |
| `profiles` | A handle, a role, a status | The person; the owner |
| `plays`, `loves`, `follows`, `playlists`, `smart_lists` | What a signed-in person heard, gave a heart, whom they follow, and what they made | The person alone, and friends as far as the person shows it (`pages`). The owner sees counts |
| `trips` | Playlists asked for with the first version | The person; never written to any more |
| `events`, `anon_events` | An action and a place, song or screen, for a visit, and how many times its device has been here; no name, no address | The owner, as totals |
| `pages`, `listening` | What somebody shows of themselves, and the song they heard last | Whoever the person has opened it for, through a function |
| `friends`, `friend_codes`, `blocks`, `messages` | Who knows whom, and what they wrote to each other | The two of them, through a function. Not the owner |
| `bells` | Numbers of the devices that want a notification | Nobody. Whoever writes to a friend has them rung |
| `flags` | Somebody, or a message, that was reported | The owner |
| `connections`, `connection_keys` | Which assistant may reach someone's playlists, and hashes of its keys | The person sees and ends their own; nobody reads the hashes |
| `suggestions`, `reports`, `problems`, `verdicts` | Songs asked for, mistakes found, what agents ran into, how songs fared | The owner |

Hearts and followed artists live on the device first and go along with the account by one piece of code (`mirror` in `core/passport.js`): what was added while signed out is added there, and what was taken away on one device is taken away on the others.

**What followed artists put out.** The page asks Apple itself (`src/shared/releases.js`), because Apple answers our server next to never and a phone every time: the newest records of up to twelve artists in one question, and the songs on them in a second. Before that the Worker tells it their numbers at Apple (`GET /api/new`), and afterwards which of the songs the library knows from earlier years (`POST /api/new`), so that old ones are left out. Nothing of it is written down on the server. The page keeps the answer for half a day.

The access rules live in the database itself, so a mistake in the page cannot open what they close. `db/test.sh` tries every rule as a visitor, a member, another member and the owner. The keys in the source are the public kind and can do only what the rules allow.

Someone who does not sign in has all of this on their own device instead. The app asks them once in each place where there is something to lose (`src/app/ui/keep.jsx`): a playlist they have judged, their third loved song, the page of loved songs, and the front page on coming back. A no is kept on the device and not asked again.

## Hosting, and what happens at the limits

`main` is the live site; every other branch gets its own test address and its own playlists. Everything is on free plans without a payment card.

| Limit | Allowance | What happens at the limit |
| :- | :- | :- |
| Page openings and playlist actions | 100,000 a day | New visits fail until midnight UTC. Files that are already loaded keep working |
| Library files, pictures, script | None | |
| Model time | 10,000 units a day for the test site and the live site together. We stop at 7,000 and 2,500 | The agent works by rule until the units of 24 hours before are free again, and says so. Going over the 10,000 would lock every copy out for about 24 hours |
| Files and outside questions in one piece of work | 50, for everything a Desk is answering at that moment | A helper (`files.js`) opens them, up to 40 a call, and each of its calls has 50 of its own. A question that fails is asked again, and is never reported as "not found" |
| Builds | 3,000 minutes a month; one takes about two | No new version until the month ends |
| The accounts databases | 500 MB each; the live one holds 12 MB | Signing in fails; the rest works |
| A free database sleeps after a week without use | | The Worker asks each one a small question once a day |

## What the tests prove, and what they do not

| Test | Proves | Does not prove |
| :- | :- | :- |
| `data.py` | The library keeps its own rules | That a year or a country is right |
| `canon.mjs` | 600 songs that people everywhere would expect are there, or how many are missing | That the rest is well chosen |
| `layout.py` | The tree's rows do not cross where they need not | That it is pleasant to read |
| `unit.mjs` | The engine keeps to the years, the length and the taste asked for | That the playlist is good |
| `party.mjs` | A room is opened, people come in, ask, vote and are shown out; the list, the time and the end are the same for all; nobody learns another's vote or secret | That the DJ has good taste |
| `worker.py` | A playlist is made, judged, sent back and changed; nobody opens one that is closed to them; outside agents are answered by the standard and signed in by it; links show their titles | That a particular assistant's app behaves |
| `app.py` | Every screen opens on a phone and a desktop, fits the width, raises no error; songs play one after another; a list is changed by hand in the app and in a stand-in for a chat; three devices share a room and two of them play in step; a host speaks before a song, is stopped, passed over and sent away; two people become friends, write to each other and part | How it feels, and how the voice sounds |
| `db/test.sh` | Nobody reads or writes what they should not | |

The checks run against a throwaway accounts database with the real rules in it (`tests/stand/accounts.py`), so none of them writes into the dev or the live one. In the model's place something answers that always gives the same lists, with a model's mistakes in them (`tests/stand/model.py`), and in the place of the push services one that shows what it was given (`tests/stand/push.py`).

Whether a playlist is good is judged by the person it is for. That is what the two buttons are for.

## Main decisions

They are in [`DECISIONS.md`](DECISIONS.md), newest first, each with its reason. The ones that shaped this version are D71 to D175.
