# Work log

One entry per working session, newest first: what was done, what was decided and why, what was left unfinished or untested. This is the project's journal. The plan is in [`ROADMAP.md`](ROADMAP.md).

## 2026-12-26, morning (the right singer)

**Built, 05:45 to 07:50**
- The library comes in parts (D223). The start file had been fetched twice in Safari.
- 850 videos by other singers are gone, and 13,000 songs more have one: 437,000 play whole (D224).
- How well known a song is, beside others (D225): the numbers of 221,000 songs moved, 6,700 of them by ten or more.
- A story for each of the 171 genres that had none (D226).
- Looked at in Safari's engine, fifteen screens in light and the player, the menus, the queue and a new playlist in dark: no errors, and the same as in Chrome.
- Read as lists: the first thirty of metal, grunge, bossa nova, disco, eurodance, afrobeats, K-pop, ska, blues rock and trip hop, and of the United States and Britain.

**Not tried:** the daily search for videos goes by the older rule until the next release, so a wrong video can come back into its answers; the check here refuses it again.

## 2026-12-26, morning (music that goes on)

**Built, 05:00 to 05:45**
- Songs like the last ones follow when a list has ended, with a switch in the queue and in the settings. A station for a song from its menu, and for an artist from theirs (D222).
- Read as lists: what follows Dreams, Zombie by Fela Kuti, Chega de Saudade, Satie, Miriam Makeba, Queen and Nirvana, and what follows lists of enka, Christmas, a party and the baroque.

**Not tried:** on a real iPhone with the phone locked.

## 2026-12-26, early morning (kinds of songs)

**Built, 03:50 to 05:00**
- Twenty-one kinds of songs that people ask for by name (D220): in the library, on the search page, on a song's page, in a request and for assistants.
- Songs by women, alone or with a style, a place or years: "jazz by women", "female singers from Mali".
- A list for given years keeps to them (D221).
- "Nothing sad" had been read as sad, and "songs that feel like Dreams by Fleetwood Mac" as a wish for the Japanese band Dreams Come True. Both were examples on our own page. All eleven are read rightly now.
- By hand: 65 songs whose first label was wrong, such as hip hop for Glass Tiger and reggae for Vanessa-Mae. Christmas songs are known by their titles in fifteen more languages.

**Not tried:** a request for one of these with the model, whose time on the test site is used up until tonight.

## 2026-12-26, night (never an empty page)

The first list made with the new library was an hour of quiet piano and chamber music. It held a song from Fujian and a furious quartet by Shostakovich, and when the day's time for the model was used up, most plain requests came out empty.

**Built, 23:45 to 03:50**
- Requests without the model (D214): nine more occasions, 22 instruments, what a piece is played on, and songs for anybody where nothing can be read, with a note that says so. Of 31 everyday requests one brings no songs now: a playlist for a grandmother of whom nothing is said, which asks back.
- Modern R&B (D215), genre 789, with 148 songs out of people's lists that were missing.
- The genre of a piece by its composer (D216).
- What a song is played on (D218): a filter in the library, a word in a request, a parameter for assistants.
- Music like somebody, and songs by somebody (D219).
- Titles that a list gets from its request: "Songs by women" had been called "By women".
- 140 carols such as I Saw Three Ships were marked as Christmas songs by nobody, and one had stood in a list for choir.
- Many people write "afrobeat" over lists of what Lagos dances to now. On the page of Afrobeat, Burna Boy and Rema had stood before Fela Kuti.
- 3,100 more years (D217).
- By hand: seven songs of the Swedish band Graveyard stood under Graveland of Poland, nine of a rapper named Damia under the chanson singer of 1911, and nine pieces such as Pachelbel's Canon under Erik Satie, whose name a piano label had put on them.
- The inbox of the test site is settled: what agents had missed is in the library, and a title that is not found brings the nearest ones.

## 2026-12-25, evening (Japan, and the right names for things)

**Built, 13:40 to 23:10**
- 45,900 more songs, 779,642 in all: 28,000 with an article of their own where they come from (D200), what is played today in 170 countries (D201), songs for Christmas and hymns (D205), and singers from Zimbabwe, South Africa and Switzerland out of the list of names. Measured against the four lists I had written down from memory: of 425 songs from Sweden 39 are missing (77 before), of 331 worship songs 34 (128), of 609 from Chile 142 (199), of 948 in Chinese 269 (369).
- Titles in another script are found by their reading or their English name, also those that came lately: 23,000 readings (`55_tidy.py`), and プラスティック・ラブ for "plastic love".
- Genres with a second witness (D208). I read the labels of the 380 best known artists by eye; what is left is small, such as country gospel on a few songs of Johnny Cash.
- The order of an artist's songs (D202), the nearest songs for one we do not have (D204), subjects in 31 languages (D206), "some" and "quiet" (D207), a list no longer than what there is (D209).
- Stories of 142 more genres, 617 in all, and of 102 more artists, 275 from 105 countries.
- 1,800 more pieces of the concert hall, by name, and six that stood under the wrong composer put right (D212). 490 songs that stood twice, in their own script and in Latin letters, are one (D213).
- 2,600 artists with 5,000 songs have a home who had none, and 94 songs went from one namesake to the other (D211).
- Two browser checks had relied on the order of the songs in a file. They now pick a song by what it is.
- The listens of ListenBrainz read once more, 115 gigabytes, for the new songs: videos and numbers at Spotify.

**Untested:** nobody but me has read the stories against their articles.

## 2026-12-25, evening (artists to follow)

At 19:28 he wrote that following an artist is missing on the artist's page.

**Built, 19:30 to 20:20**
- Follow on every artist's page, a page of faces to choose from, "Your artists" with their songs and what they put out lately, the same on the front page (D210). `db/020_artists.sql` is in the dev database; the live one needs it with the next release, after 018 and 019.
- An artist's page has a menu: a playlist of these songs, and the artist's own page at Apple Music, Spotify, YouTube and Deezer. `63_artist_numbers.py` brings the numbers for it with the next change of the library; until then some of these are searches.
- Hearts and followed artists go to the account by one piece of code. A heart that was given while the page was reading the account's hearts could get lost; it no longer can.
- The picture of an artist is no longer the sleeve of somebody they sang with.

- The first version asked Apple from our own server, which Apple turned away every time once it stood on the test site. Now the page asks, and the server only says which songs are old.

**Not tried:** a real account on two real devices. Apple's answers were read for some ninety artists, from Taylor Swift to aiko and J. Perry of Haiti, and what the page makes of them for ten.

## 2026-12-25, afternoon (a larger library)

**Built, 11:50 to 13:40**
- 118,000 more songs and 40,000 more artists, out of the lists that people make of their own country's music and of a genre (D188, D198): 733,742 songs by 111,894 artists. Measured against four lists of songs that I had written down from memory as those one would look for: of 425 from Sweden 77 are missing (97 before), of 331 worship songs 128 (197), of 609 from Chile 199 (212), of 948 in Chinese 369 (385). Chile and the Chinese-speaking countries gain least, because few people there use Deezer.
- A genre for songs that nobody had labelled, from what their artist plays (D199). 89 songs in 100 have one now; without it the new songs would have brought it down to 76. 40 artists who stood under the wrong one are put right by hand.
- Who stands beside whom (D197), on artists' pages and in the round by ear.
- Stories of 103 more genres, 475 in all, each out of the articles it names.
- Tidied: stray spaces in names, countries that are no more, "Various Artists" beside a singer (`55_tidy.py`).
- The last part of a list for two never names the same two songs twice.

**Untested:** nobody has read the 103 stories against their articles but me. The search with 25 megabytes more in memory was tried here and on the test site, with forty questions at once.

## 2026-12-25, afternoon (together)

At 11:14 he asked what we think of accounts of our own at the streaming services, with ready playlists that open with one touch. Yes for lists that are the same for everybody, no for personal ones; it is roadmap 8.7 and waits for a channel that belongs to the project.

**Built, 10:40 to 11:40**
- "Make one together" (D196): each says on their own phone which songs were theirs, and one list is made of that, without the model. The one thing from his message of the morning that had no page.
- The first page of Playlists has six doors. Whoever has made a list sees them small on a phone, so that the lists stand at the top; pasting a playlist moved there from the foot of "Ask for one".

## 2026-12-25, noon (Apple Music, prepared)

**Built, 09:47 to 10:15**
- Whole songs from Apple in our own player, for those who subscribe (D195). It waits for the owner's key, and nothing of it is to be seen before.
- `tools/apple_pass.mjs` signs the pass for it when the site is built.

**Not tried:** signing in at Apple, on a computer or from a Home Screen, and a song as Apple sends it. Both need the key. The first thing to do when it is there: connect in Settings on the test site, play a list, lock the phone.

## 2026-12-25, before noon (the people)

**Built, 08:30 to 09:45**
- Stories of 173 artists whom everybody has heard of, from Umm Kulthum and Fela Kuti to Violeta Parra, Teresa Teng and Evert Taube (D194). They stand on the artist's page, begin on a page of their own by place or by time, on the History tab some of them every day, and on the page of each country.
- In "Guess the music" the song tells a line of its singer's story once it has said what it is.
- When a song does not play in the game alone and another takes its place, the question starts anew. Before, an answer already given stayed with the new song.
- A rule and a list by hand for artists who stand twice (`33_twins.py`, `data/same_artist.json`): Puzić Meho is Meho Puzić, and Noriko Awaya is 淡谷のり子. It works with the next change of the library: some 190 of them.

**Not tried:** nobody but me has read the stories against their articles.

## 2026-12-25, later in the morning (the first round by ear)

**Built, 07:00 to 08:00**
- Before a list for a life is made, its page plays eight songs from every stage and asks which of them were theirs (D192). For somebody born in Chile in 1945 who says yes to Violeta Parra, Los Jaivas and Inti-Illimani and no to Elvis and the Beatles, the list has eleven of the songs that were tapped, the rest goes with them, and no more hits from abroad than a radio would have brought.
- What was asked at first was the world's best known songs everywhere. Somebody born in Taipei in 1970 got one Taiwanese song in eight, somebody from Lagos none. The songs now have the shares of home, neighbours and world that a list has: 橄欖樹, 童年 and 恰似你的溫柔 beside Stevie Wonder.
- "What you played" (D193): the file from Spotify, Apple Music, YouTube Music, ListenBrainz or Last.fm, opened on the device, with the songs of each year, a playlist of all of them, and those songs in the round by ear.
- A list that was made from a few written words offers the round by ear too, and is made again in its place. An outside assistant reads what was said.
- An artist's page shows them in their time and place (D194): a line from birth to death with the best known songs on it, their bands or who was in the band and when, their family as far as it makes music, and the countries on whose charts they were.
- "Your style": one picture of where and when somebody's music lives, to send or to keep. The country it names is not the one with the most songs, which would be America for nearly everybody, but the one that stands out most against the whole library.
- A timer in the playlist page had the name of something else, so a playlist opened again within three seconds of leaving it could stop following changes.
- The game on a big screen: a code that can be read across the room, the end of a game in large, two columns before it starts. "Ask for a playlist" is wide again on the first page of a computer.

**Not tried:** the round by ear with the model on the test site, because its allowance is used up until the afternoon; the list is made by rule until then. No real file from Spotify or Apple has been read yet, only ones made after their published formats.

## 2026-12-25, morning (Spotify off, the game)

He read the business plan and wrote back at 05:56. His words and what follows from them are in `vision/2026-12-25-people-first.md`; the present for CA$19 is dropped, and what brings people together comes first.

**Built, 06:00 to 07:15**
- Spotify's player is switched off (D190).
- "Guess the music" (D191): ten songs a day alone, and a game in a listening room in which everybody answers on their own phone. The songs can come from the years when the people in the room were young. I played it with three browsers side by side, on a phone, a small phone and a desktop, light and dark.
- A year limit read from the clock while a Worker starts is 1970 there, so every guess after 1970 was turned away; it comes from the build now.

**Beside it, in the library:** 17,000 songs with an article of their own and 46,000 that people keep in lists of their country's music are added on this computer; they come with one of the next pushes, once doubles and years are gone through.

**Not tried:** the game on a real iPhone. The first song may need a tap on the video there, as in a listening room.

## 2026-12-25, night (what a song is like, what a country loves)

**Built, 01:30 to 05:00**
- Section 11 of the plan. Key, tempo, subject, writers and producers of 53,500 songs from the whole of English Wikipedia (27 GB read as they arrived, D183), whether anybody sings (D184), tempos counted double (D185), the key that was measured, for the order of lists only (D182). In the app: filters for mood, theme and language, pages for the people behind the songs, songs that sound alike, songs about a country.
- "Loved at home" (D188). A list for a Swedish or a Chilean listener had the right charts and missed what people there still sing. Deezer shows the lists its listeners make and name themselves; 187 countries have some about their own music, by 14,000 people. In lists for lives in Sweden, Finland, Austria, Portugal and Estonia, read side by side with the old ones, the songs everybody there knows are now in.
- Songs in Finnish no longer turn up in lists for Swedes (D189).
- Titles are recognised across scripts: by the code of the recording at MusicBrainz, and by how a title is read. Before that, half of what seemed to be missing from Hong Kong was there under its Chinese name.

**Found:** 47,000 songs stand in three lists or more of their country and are not in the library, and 24,700 songs by our artists have an article on Wikipedia and are not either. They are looked up now and come with the next push.

**Checks:** 60 unit, 193 of the Worker, 110 of a room, 903 in the browser, 275 of the accounts' rules.

**Not tried:** the filters on a real phone.

## 2026-12-24, late evening (the history told aloud, friends)

**Built, 22:55 to 00:40**
- Every chapter of the history can be listened to (D176): 127 pieces, 33 minutes in all. A speech recogniser wrote down the first two without a mistake; the others were not listened to by anybody. Names from China, Japan, West Africa and Brazil have sounds set by hand.
- Names are read more carefully by the natural voice: a whole sentence is worked out with a stand-in for each name, and the name put in afterwards in the language of its country.
- Friends, conversations and pages (D177, D178). `db/018` is in the dev database; `db/test.sh` tries it with 75 checks of its own. The live database has not got it: it has to be run there before the next release, because the list of playlists asks for a column it adds.
- A mistake of the evening before: the switch "The DJ speaks" on the page for a new room was not handed to the room, so new rooms stayed silent until a host switched it on in the menu. The check only covered a room opened without the page. It covers the page now.

**Built, 00:05 to 01:00**
- A notification when a friend writes (D179, `db/019` in the dev database). A stand-in for the push services shows the whole way: asked for, sent, sealed, opened, shown, tapped, and not sent to somebody who is reading. The browser that runs the other checks shows no notifications, so this one runs in the full Chromium.

**Built, 00:35 to 01:30**
- Somebody's own assistant as the DJ of a room (D180): three more tools for the connector, a row on the page for a new room and one in a host's menu. I played the assistant myself, through the tools, and read their answers.
- The push services were asked with the site's real signature, from a trial site: Apple and Google take it.
- The guide for assistants was too long since the evening before: Claude cuts it after 4,096 letters, so the lines on exports and on reporting a problem were lost on the test site (D181). It is shorter now, and a check watches it.
- The other three voices have told the history too. The four recordings of each piece are about as long as each other, so none was cut short.

**Checks:** all of them pass: 59 unit, 188 of the Worker, 108 of a room, 891 in the browser, 275 of the accounts' rules.

**Not tried:** friends on two real phones; the keyboard of a real iPhone in a conversation (it is fitted the same way as in a listening room); a real Claude or ChatGPT that stays with a room for an evening.

## 2026-12-24 (the listener's own assistant; whole songs)

He had made playlists with Claude through the connector the evening before and wrote down what got in the way. His words and what follows from them are in `vision/2026-12-24-whole-songs-and-own-assistant.md`; the choices are D131 to D137.

**Built, 23:45 to 01:10**
- The three faults his playlist agent had found: which recording a title means, a new song in the place of the one it replaces, the name of a recording in the export.
- Playlists have a key and are private until shared. The connector signs its person in, and playlists made in a chat are in the account by themselves. Both rest on `db/016`, which the owner allowed on the dev database at 00:33.
- The editor of the app is also in the chat's player, which was rewritten with the same parts.
- Asking one's own assistant from the app: a chat opened with the request in it, or a task at Claude that our server starts.
- Agents report what went wrong (`db/015`); Admin has an Inbox.
- The checks run against a throwaway accounts database with the real rules in it. They had never touched the live one, but a local copy of the site asked the live address until tonight.

**Built, 00:35 to 01:50, from his messages while testing**
- How songs are heard is chosen and said beforehand (D138), three dots (D139), "Open in…" on every list (D140), one menu for a song (D141), no more flicker in Safari (D143).
- 168,000 more videos and the numbers at Spotify (D142). A playlist takes over what the library has learned since it was made, the first time it is opened after a change.
- Nobody was asked to sign in any more. The question now comes where there is something to keep, and Admin counts how many were asked, how many did, and how many devices come back (D144, `db/017`).
- Safari's engine runs here now. It showed the flicker's cause in a minute: the page's height shrank from 1,867 to 1,755 points while it was scrolled.

**Built, 02:00 to 07:30: what the night's round had left**
- ListenBrainz' whole file of what people have shared, 1.8 TB unpacked, was read once as it arrived, in two hours and 34 minutes (D145). 357,000 songs have a video now, up from 223,000. Of 60 new ones looked up at YouTube 56 were right, three were refused and one was a whole album; a video that stands under several songs is dropped since.
- Two wrong years his agent had named turned out to be one song in forty (D147). Each song's year now has a witness or is gone: 4,900 changed. The 620 best known of them were read one by one: seven were still wrong and are set by hand.
- Songs under a namesake (D148), and originals the library only had as a later duet (D149), found while reading those lists.
- A page loads what is on the screen (D146): the globe reads 0.2 MB instead of 1.3, the front page 0.4 instead of 0.9.
- 90 more genre stories, eight songs that playlist agents had asked for, and Play, Shuffle and the line about whole songs on today's charts.
- A song without a preview but with a video is judged by thirty seconds of the video. The first version showed no picture every other time, because two parts of the page set its place; each has its own now.
- Spotify is gone from the control in Safari: its player plays thirty seconds there, whoever is signed in.

**Built, 08:00 to 14:10: who is missing, the first records, and lists that sound right**
- 13,900 singers and bands that people at home know were written down by name, for 190 countries. 58 in 100 were missing or had fewer than eight songs, among them the Clancy Brothers, Karády Katalin and La Bolduc. Deezer and Apple gave the songs (D151). For singers hardly anybody plays today, Deezer's list of best known songs is empty although their albums are there; the tool reads the albums then.
- 1,780 records from before 1926 play whole from the Internet Archive (D152). The photograph of the label is their sleeve. The Archive's dates are sometimes mistyped; whoever was a child then, or a song nobody else recorded until ten years later, is left out.
- A year for 7,300 songs without one, from Discogs' releases (D153). 15,000 of the rest stand in the time their artist was recording, without a year (D156): the songs of singers of old were on no page of the globe.
- Doubles where a leader and his band stood as two (D150), and 1,100 songs in English that stood under chanson and the Quebec song, because an artist's tags go to everything he sang.
- The site's agent was tried against its model again, line by line. At low effort it put ballads on the dance floor; at medium effort it cost twice as much and sometimes gave nothing. So the songs were measured instead (D154): energy and tempo from AcousticBrainz. The agent now chooses by them, the order is worked out by rule, and a list made without the model is one that can be played.
- A playlist for a mood shows a line over its songs, from calm to lively.
- Looked at again on a light page: the heart and the menu of the playing screen were dark on dark, and on a computer the small player lay half under the large one.
- It said "starred tracks" and "the one-third limit" to a listener. What it was told stays with it now, and "nothing older than 2010" is 2010 to today and no longer the year 2010.
- The release was rehearsed on a database made for it: 012 to 017 apply one after the other on the state the live one is in, and no row changes.

**Built, 14:20 to 18:00: the agent's ear for the world, and YouTube asked itself**
- Lists for a theme were read line by line on the test site. The dance floor had loud rock on it (D157), and four songs in five were British or American hits (D160). An aunt from Manila who loves the Carpenters got none of their songs, because the library writes them without a The (D161).
- R&B out of hip hop, originals with their own genres, one recording once (D158).
- The owner made a key for YouTube at 15:02, and three minutes later the job ran: 431,000 videos asked about in five minutes (D159). One in nine was no good. 355,000 songs have one that was seen to play.
- A review sent back to the site's agent brought nothing it had asked for. Wishes are read by rule and looked for first now (D162).
- Four styles that had become shelves for something else: new jack swing, Y2K R&B, British beat, game music (D163). Energies for 8,000 more songs from the second reading of AcousticBrainz.
- One review with the model on the test site brought what was asked for, and also three songs from around the eighties that "nothing more from the eighties" had asked for by mistake. Read as a no now. 75 names people use for styles, from "drum and bass" to "oldies", are understood by rule. The checks have a stand-in for the model (D164).
- YouTube's own pages for artists' records cannot be read through its interface, only searched, a hundred times a day. The job was written anew for that: searches for whoever lacks most, and the uploads of the 59,000 other channels our videos come from. It goes on after midnight in California.

**The release, 18:30 to 18:50**
- The owner approved it. `db/012` to `db/017` went into the live database one by one with no row changed, `main` moved, and the live site was looked at from outside on a phone and a desktop (D166). All old issues are closed. Later in the evening his four playlists were made again on the live site and entered in his account.

**Built, 18:00 to 20:15: occasions, and listening rooms**
- "Jazz for a dinner" and "Italian songs for a dinner" are understood (D165).
- At 18:41 he described listening rooms with a DJ, at 18:49 profiles, a queue and a host between the songs. His words and what follows from them are in `vision/2026-12-24-together.md`.
- The room: its rules (`dj.js`), what it understands (`evening.js`), the object that keeps the time (`party.js`), and its screens on a phone, a phone on its side, a desktop and a television (D167 to D169). Ninety lines that people might type were read one by one with the songs they bring.
- What was asked by name, "(1981 Version)", could bring the recording of 1955 when an album holds both. The title decides now.

**Built, 20:05 to 20:50: the room on the test site, and what the first look at it showed**
- The room went to the test site at 20:04. Opened from outside with a real occasion, it showed three faults that no check had: the mark at the door was one black line (it borrowed its colours from the hidden bar), the DJ had forgotten where the family comes from, and Christmas ended after the first eight songs. All three are mended (D171), and 14 occasions were read song by song on this computer.
- A connection that leads nowhere, such as a phone's after a sleep, is noticed within seconds and made anew. The page itself had always tried again when a connection did not come about; now it also notices one that stands and carries nothing.
- Families from two countries are read in playlists too ("her mom is Swedish and her dad came from Newfoundland"), and fifty regions such as Punjab, Sicily and Nova Scotia.

**Built, 20:50 to 22:45: a queue, and a host between the songs**
- The business plan he asked for at 19:28 is a document of its own; what follows from it is in the roadmap, sections 10 to 12, and his words are in `vision/2026-12-24-earning.md`.
- The queue (D172), the host in playlists (D173) and the DJ who speaks in a room (D174). The free voice this was planned with no longer exists: its provider had withdrawn it in November, which showed only when the first real recording was asked for. The device speaks, or a natural voice that runs in the browser (D175), which was built in the hour after. Four lists were read with their host's words, and the screens looked at on two phones, a phone on its side, a desktop and a television.

**Untested**
- A listening room with real people, with YouTube's own player on two phones, and with an advertisement in between. The checks use a stand-in for the player.
- The natural voice on a real phone: how long it takes, and whether a phone with little memory bears it. It ran here in Chrome's and in Safari's engine.
- The sign-in from a real chat, and a run started at Claude: both need the owner's account.
- The chat's player inside Claude itself; it was tried in a stand-in for a chat, on a phone and a desktop.
- `music://` links into the Mac's Music app, YouTube's address for a whole list, and the first tap on a video on an iPhone.
- The new way of a review with the model on more than one list: the day's allowance of the test site was used up (D129).

## 2026-12-23 (the second version)

The owner asked at 00:06 for the whole roadmap to be finished in one go, with a free hand in code and data and a checkpoint in git, and wrote to the lead through the day while using the test site on his phone. His words are in `vision/2026-12-23-listen-and-agent.md` and, item by item, in Admin, Review. The first version is the branch `checkpoint/2026-12-23`; the live site still shows it.

**Built, in this order**
- 00:30 to 04:40: a new app in place of the old one: songs that play in the page, playlists as rooms with an agent of the site's own and a connector for others, a new globe, passport, history, admin, tests. The old front end, the helper runs and their files are removed (D71 to D86).
- 04:30 to 10:10: his first notes from the phone. A song being judged waits for its verdict; songs without a stored preview get their sound through our own server, because an iPhone cannot use Apple's search (D95). The library grew from 167,000 songs to 350,000 by taking the best known songs of every artist from Apple, Deezer and MusicBrainz.
- 10:26 to 11:20: his screenshots. The globe is drawn anew from one source (D102), a phone on its side has a layout of its own (D101), one player lasts the whole visit (D94), loved songs can be filtered and kept as smart playlists, the owner's pages open from everywhere.
- 11:26 to 12:55: a playlist from any request, not just a life (D96); order and sections by hand (D97); TuneMyMusic back (D98); long lists fold (D100); artists have the filters songs have; the count of styles that wait is in Admin (D99).
- 13:00 on: the library built again with Discogs for years, videos and styles (D103), artists filed where they were born (D104), 143 artists who stood twice joined; the history told from China (D106); 121 genre stories, up from 55, each naming its articles.

- 13:54 to 14:43: his agent's report. Forty searches at once are all answered (D107), two J. Cole years, the Oscar Peterson Trio (D108, D109).
- 14:45 to 23:30: the library made whole. Songs by several belong to all of them (D113); famous songs, famous artists, live-only songs, the concert hall and the thin countries by scripts of their own (D116, D117, D121 to D123); doubles joined (D125); 101 more styles placed (D120); 282 stories; the history told from Africa; videos checked with YouTube.

**Went wrong, and what was learned**
- The model invented a dozen Christmas songs on the first try. It now sees what the library has on a subject, and only what a catalogue knows is offered.
- The lead's own tests used up the agent's allowance for the day at 12:35. It is shared by the test site and the live site. CLAUDE.md now says to count the units.
- The largest library step was killed for want of memory beside a running test server. It now frees what it no longer needs, and nothing else large runs beside it.
- A list of songs everyone would expect (`tests/canon.txt`) found more faults in an hour than reading lists had in a night.

- The last large rebuild lost 20,451 songs, and it was seen only because a person looked at My Chemical Romance. They are back, and a test now compares every rebuild with the last commit (D126).
- The site's agent has had no allowance since 12:35, although it should have come back at 17:00. It is a fault at the provider that many report: whoever goes over the limit stays locked out for about 24 hours. The site now counts its own use and stops short of the limit (D129). Until the lock ends, lists are made by rule, so the changes to the agent's own work are tested by rule only.

**Untested**
- Whole songs from Apple and Spotify as a subscriber: only the owner can hear them.
- The connector in assistants other than Claude.
- Whether the lists please the people they are for. The verdicts are counted from today (3.14).

## 2026-12-15 (pause and release 14)

- The owner paused the project on 10 Dec (scheduled helper runs and lead check-ins switched off) to rethink strategy given model prices and Spotify's own AI features; on 15 Dec he asked for the 24 genres to go on the full site and the live site to be updated to the latest. Done: the genre branch fast-forwarded into `dev`, all five suites pass, `dev` pushed, `main` moved to `dev` (release 14). No database change.
- Not done at the pause: H52 unreviewed; H53 never ran; the dev database unreachable (Supabase, owner: pausing in January). State for a restart is roadmap 0.16; showing estimate marks to visitors is 2.22.
- Lead's estimate given to the owner: finishing needs about 100,000 more song entries (about 75,000 new songs): year lists about 63,000, decade lists about 10,000, essentials about 12,000 for genres on the tree and about 16,000 for the 532 future records.

## 2026-12-09 (check-in at 06:31: helper work)

- Helper runs since the last check: H51 (more missing genres) and H44 (Made there listener screening). Both reports read in full. Evidence reruns: H51 104 of 104; H44's 11 year quotes read one by one, 6 more rejected because the quote does not state the year.
- H44 (D70): the Made there fill now takes only genres born in the place; 11 release years fixed; 2 duplicates merged. H53 queued (East Wind's year).
- H51 accepted (D69); its records wait with H48's for the owner. H52 queued (the last gaps, noha's date).
- H48's and H51's records (24) built together on local branch `lead/genres-h48-h51` on today's `dev` (the 6 Dec branch could not be rebased over the later ingests, so it was redone); all five suites pass; new pictures to the owner. Not pushed.
- `review_marks` on dev: none. The owner has not answered on the tree pictures.

## 2026-12-08 (check-in at 06:31: helper work)

- Helper runs since the last check: H45 (Taiwan and mainland China) and H41 (India and Israel). Both reports read in full. Evidence reruns: H45 90 of 90, H41 60 of 60.
- Both accepted and ingested together (D67, D68): Taiwan 1998 to 2025, mainland China 1983 to 1993 (gala), India 1953 to 1983, Israel 1969 to 2026. `tools/ingest_charts.py` learned `performed` lists and lists from other sites. 8 duplicates merged; the data check now allows Hebrew acronyms.
- The 13 H48 genres still wait on local branch `lead/h48-genres` for the owner. `review_marks` on dev: none.

## 2026-12-07 (check-in at 06:31: helper work)

- Helper runs since the last check: H49 (classifier pilot 2) and H40 (six countries' year lists). Both reports read in full. Evidence reruns: H49 40 of 40, H40 60 of 60.
- H40 accepted and ingested (D66): 76 year lists for the Czech Republic, Hungary, Slovakia, Uruguay and Thailand; the Philippines left out. Its year fix moved into `tools/wiki_charts.py`. 17 duplicates merged.
- H49 accepted as a pilot (D65); H51 queued (the remaining missing genres).
- The 13 H48 genres still wait on local branch `lead/h48-genres` for the owner's look at the tree. `review_marks` on dev: none.

## 2026-12-06 (check-in at 06:31: helper work)

- Helper runs since the last check: H48 (missing genres) and H50 (made there or not, every pair). Both reports read in full. H48 evidence rerun: 69 of 69. H50 has no sources (no web, as asked).
- H50 accepted and applied (D63): `made` on 3,593 presence records; Made in at Known now uses it. Six H46 rows aligned with D61 (2).
- H48 accepted (D64); the lead adds the 13 records to the tree next, pictures to the owner before any push.
- `review_marks` on dev: none.

## 2026-12-05 (check-in at 06:31: helper work)

- The checkout had been reset to `main` while the session slept; moved the work back to `dev` before anything was written.
- Helper runs since the last check: H46 (made, widely heard, following: pilot on 300 pairs) and H47 (Norway before 1994). Both reports read in full. Evidence reruns: H46 40 of 40, H47 60 of 60.
- H47 accepted and ingested (D62): Norway 1959 to 1993. 8 spelling duplicates merged. H46 accepted as a pilot; answers and the next step in D61: H50 queued (made there or not, every pair, no years).
- `review_marks` on dev: none.

## 2026-12-04 (check-in at 06:31: helper work, Hong Kong ingest)

- Helper runs since the last check: H42 (artists' places for the Chinese chart rows) and H43 (genre classifier pilot). Both reports read in full. Evidence reruns: H42 59 of 60 (the miss is 盧廣仲's page, edited since; birthplace unchanged, quote updated); H43 64 of 64. H46 had not run.
- Built the combine step for H38 (`work/2026-12-04-H38-combine/combine.py`) and taught `tools/ingest_charts.py` the `combined` kind; ingested Hong Kong 1977 to 2026 and mainland China, with H42's places (D59). 8 spelling duplicates merged; 5 stray quote marks removed from China Pop Chart titles. All five suites pass.
- H43 accepted as a pilot (D60); H48 (missing genres) and H49 (pilot 2 with an accuracy score) queued.
- `review_marks` on dev: none. Untested: the Hong Kong lists with someone from Hong Kong.

## 2026-12-03 (check-in at 12:17: helper work)

- One helper run since the restart: H39 (Netherlands, Norway), on issue #74 at 11:06 UTC. The 22:41 run of 2 Dec left nothing on the issue. Read the report and the comment in full; scanned all 1,367 rows for odd week totals, broken credits and duplicates (week totals over 53 are double A-sides counted once each; a song titled "1" is real); reran `tools/check_evidence.py` on every row of five pages: 500 of 500. Accepted and ingested: 94 year lists; 24 spelling duplicates merged. Decisions in D56. H47 queued for Norway before 1994.
- H38, owed since 28 Nov: second check, 30 rows from each of the 14 sources, 404 of 404. Accepted. Its ingest needs a combine step the tool does not have (several charts a year, votes and juries); the plan is in D56. Not built yet.
- Built: the two-handle time slider (D57) and the prompt's years fitted by the rigour (D58). Owner (22:19): prepare `dev` for a release to the live site.
- Release 13 (owner, 22:29: "Good enough now push it to prod please"): `main` moved to `dev` at f26e6bc. No database change. Live site checked: serves the new build, no script errors, Netherlands 1985 gives 40 songs.
- Untested: the new lists with a listener from either country. `db/test.sh` not run.

## 2026-12-03 (filters: the three states)

- Owner (03:26): "Essentials looks ok can you continue". Built the next step of D51 on `dev`: the genre filter's three states, the yellow and red chip, the playlist under a genre filter (only that genre's songs; prompt-only with a research request where there are none). Choices and what is not known are in D52.
- Found while building: the playlist had been ignoring the genre filter (heading named the genre, songs were the place's chart hits). Fixed as part of this.
- Counted on the page for Canada 1971: no movement has songs, 83 are yellow, 518 red. Cause: chart songs carry no genre; only hand-picked genre lists do, and they count for the genre's home country. Reported to the owner in release note g03.
- Tests: `tests/smoke.py` gained the three-state check; all five suites pass. `db/test.sh` not run (no local Postgres here). No database change.
- Roadmap 9.1b built on `dev`: in a life journey, "Add the filters as a leg" and, on each leg, "Set the filters to this leg". The owner's test (his own life in under a minute) is his to run.
- Owner (04:10 to 04:18): the yellow rows look broken; wants a rigour setting; born there is not what a place filter means; a genre filter keeps relations in view; made and heard must differ (K-pop in Canada). Built D53 locally with before-and-after pictures; H46 queued for made versus heard. Place slots and the time slider are next, at his word.
- Owner (04:36 to 04:58): agreed what heard and made mean (D54), H46 rewritten to pilot them; asked for iOS-style lists in the filter sheets and the rigour behind a settings button on the filter row. Both built and pushed.
- Owner (05:47): no redundant choices in Several, a bigger way back, go on. Built and pushed: both of those and the Made in / Heard in slots (D55). The two-handle time slider is next.
- Untested: a real phone; Spotify with a prompt that has no seed songs.

## 2026-12-03 (usage page; promo film)

- Owner asked for the statistics and sign-in pages to be checked. Read the live database (counts only): three accounts; the two others signed in once each on 24 and 27 Nov, before the handle step was live (2 Dec), and have not returned. Faults found and fixed on `dev`: time per visit, UTC days, the owner's own visits (`db/011`, run on dev; live waits for approval); three "not found" requests per visit removed.
- 2 Dec later: promo film through many cuts with the owner (`work/2026-12-02-promo/`), Made there default (D49), shuffle dwell, bubblegrunge.
- Release 11, at the owner's word: `db/011` run on the live database (functions only, no data changed), `main` moved to `dev`. It carries Made there as the default, the shuffle dwell, bubblegrunge and the usage fixes.
- Loading (owner, 2 Dec night): measured, then split the page from its script and data, added an opening screen, postponed tree, list, tunnel and map-outline work, removed the charting library and unused fonts (D50, roadmap 0.15). On `dev`, not released. Untested on a real phone.
- Release 12, at the owner's word: the loading changes moved to `main`. No database change.
- Helpers: Sonnet tested against Opus as classifier, judge and collector (`work/2026-12-03-model-eval/`); owner agreed to Sonnet for sorting and first-pass judging with Opus settling. Scheduled task switched back on, twice a day (22:41 and 03:41 Vancouver), stored instructions updated (`work/HELPER_PROMPT.md`). Fifteen assignments queued (H39 to H45 new). The task's settings still list both database connectors: the lead has no way to remove them; the instructions forbid their use. The last run before the pause (29 Nov) failed on the usage limit.
- H38 (Chinese-language charts) and H29 (chart sources) read by the lead; check rerun and Hong Kong ingest still owed.
- Filters and genres (owner, 3 Dec, 02:17 to 03:04): model agreed, D51. First step on `dev`: curated rows in the Data view obey years and place (842 stray rows under Canada 1981 to 1985 before, none after). Second step on `dev`: toggle removed, essentials as a preview, selection bar with two actions. Next: three-state picker (roadmap 6.12).
- Database connectors (owner, 3 Dec): the tools that run SQL or change the database now ask every time on the live database; the read-only tools do not. The owner lifted this on dev. The helper task keeps its connectors; with the setting it cannot read or change rows unattended.
- Untested: the Usage page's new switch on a real phone; `db/test.sh`.

## 2026-12-02 (sound switch; release 10)

- Owner: a switch on the playlist prompt between remastered and original recordings, remastered the default (D48, roadmap 6.7); the same choice across the whole app later (6.8). Built in `src/template.html`; the prompt's words about where hits were heard now follow the year.
- 29 Nov, by the owner: working records go in `work/`; screenshots are not kept; the helper's scheduled task is switched off; local side branches deleted, work is on local `dev`.
- Release 10: `main` moved to `dev` at the owner's word ("Push stable parts or whole to prod"); `db/009_admin_usage_series.sql` run on the live database (two owner-only functions, no data changed). `db/010` stays dev only.
- Promo video filmed from the app (`work/2026-12-02-promo/`). From the owner's comments on it: Made there is the default with a fallback (D49, roadmap 6.9), no genre pill after a map shuffle (6.10); on `dev`, not released.
- Review marks in the dev database: none. Helper branches h38 and h29 not yet read.
- Tests run: data, layout, smoke, links, account. Untested: whether Spotify obeys the sound sentence; Google sign-in; the new pages on a real phone; `db/test.sh`.

## 2026-11-28 (other names in search; six new genres; missing styles ranked; release 9)

- Owner: hold the stories as their own item; keep working without being asked; stage large runs. Stories parked in `paused/stories/`. Branch limit lifted by the owner; `CLAUDE.md` updated with his words.
- Search finds other names: 129 aliases, 730 narrower styles, 67 umbrella terms, 666 styles not in the tree with their nearest genres (D37). Ten sub-agent batches of 200, staged 1, 3, 3, 3; first four read in full, the rest sampled.
- Six new genres from H22 accepted with the lead's choices (D38). New tools: `tools/add_genres.py`, `tools/apply_terms.py`.
- 782 missing styles ranked into tiers with tasks (D40); roadmap 3.3 to 3.10; helper queue restocked (H29 to H37). H23 abandoned: claimed 25 Nov, never handed back.
- Cloudflare Web Analytics loader added for the live address.
- Evening, from the owner's comments (all on `dev`, not released): landing page that shows the app working, shared links pass through it, sign-out returns to it (D41); walkthrough for new accounts only; desktop bar order; song lists up to 40 and filled out to 30 (D42); Admin usage second version with `db/009` on dev; Admin Roadmap tab in place of Ideas, written at each build by `tools/roadmap.py` (D43); helper reporting rules; handle required for signed-in accounts (local).
- Workflow set by the owner and written into `CLAUDE.md`: comments go to the roadmap; the lead keeps working; releases in significant chunks after his review.
- Chinese-language charts are the first data priority (roadmap 4.9, H38): Chinese Wikipedia year pages are readable by our tool.
- Waiting on the owner: approval to run `db/009` on prod; release of this round.
- Untested: `db/test.sh` (not runnable here); Google sign-in from a shared link; the new pages on a real phone; analytics until the first live visit.

## 2026-11-25 (stories edited by the lead; pushed to dev)

- Owner's reaction to the first stories: too much text, and one hook shown with a hedge in place of a fix. Course stop made short (hook, two songs, playlist, the rest folded); the detailed story moved to the genre card in four beats (D35).
- All 553 story sentences compared with their quotes; 158 cut, about 70 reworded, 33 hooks rewritten (D36). The editor rule is in `CLAUDE.md`.
- Tests run: data, smoke, links, layout, account. `db/test.sh` not runnable in this environment.
- Untested: the stories on a real phone; whether the shorter stories read well to the owner.

## 2026-11-24 (20:40: scheduled check-back)

- H20 and H21 (release years from Wikipedia) applied with the new `tools/apply_years.py`: 1,149 songs now have a year checked against a Wikipedia article (975 confirmed, 70 added, 84 changed by one year, 20 by more; the old year is kept as `released.was`). 1,251 of the 2,400 songs tried had no usable article. The lead did not rerun the helpers' evidence checks.
- H26, H27, H28 (genre stories for the course's 55 named genres) handed back complete: every story has all four beats and every sentence a found quote. Held off `dev` until the owner has seen screenshots.
- Still open in the queue: H22 (six new genres), H23 (chart sources for countries without lists).

## 2026-11-24 (19:40: genre pilot scored; story slot)

- H25 scored (D31): 92% exact on the hidden songs, confirmed at 96% by an isolated rerun of 120 songs run by the lead with three sub-agents on Opus. The hidden key is too easy to stand for chart pop; no genres assigned.
- Slot for a genre's story added to the genre card and the course stop (empty until `data/stories.json` exists).
- Handed back and not yet reviewed: H20 (release years), H26 and H27 (genre stories). H21 claimed, still running.

## 2026-11-24 (19:10: chart credits split)

- 1,279 combined chart credits ("A featuring B") split into their artists and 129 confirmed as one act, using the artist links the origin helpers read from the chart pages. Rule: a credit is split only when the linked artists' names appear in it as written and nothing but joining words is left over. Decisions are added to `work/2026-11-23-credits/decisions.json` and applied with `tools/split_credits.py`.
- The split exposed 138 duplicate songs (the same song under two credit spellings); merged. Songs 30,041 to 29,903; artists 15,471 to 14,706; unsplit credits 3,324 to 2,090.
- Not split: 1,446 credits no helper has read yet (United Kingdom top tens and others outside the four batches), 392 with words left over, 234 where the article's name differs from the credit (2Pac / Tupac Shakur).
- On `dev`, not on the live site.

## 2026-11-24 (18:47: release 8)

- Owner: the address copied from the course's front page opened the old history journey. Cause: the link named the tab only, and the tab opened on whatever kind the visitor last used. Fixed: links carry the kind and the chapter (D34).
- The old history journey is switched off on prod through the new switch-off list (D34); it remains on the test copy.
- Release 8: `main` moved to `dev`, with weeks at number one (D33). Tested by the suites; not on a phone.

## 2026-11-24 (18:37: weeks at number one)

- Number-one lists ranked by weeks at number one where the dates allow (D33): 573 of 831 country-years. The chart ingest was redone a fourth time for this (same totals; song keys changed again, which nothing saved depends on).
- A comment added on a one-line statement cut the page's script short; caught by the smoke test before any push.
- Reporting rule added to `CLAUDE.md`: next steps split into can-do-now and blocked, with a check-back time, and the check is scheduled.
- Helper hand-backs awaited: H20, H21 (release years), H25 (genre test), H26, H27 (genre stories).

## 2026-11-24 (18:24: release 7)

- Owner approved the course ("excellent first version") and asked to publish. Release 7: `main` moved to `dev` (lectures, origins from four helper batches). No database change.
- Owner's correction: version 1 left out the per-genre story he asked for (each genre's history as a self-contained story of the people who made it). Recorded as D32 and roadmap 9.0b; helper assignments H26 to H28 written for the course's stops.

## 2026-11-24 (17:53: helper hand-backs applied)

- H24 (lecture check): of 124 sentences, 49 supported, 54 opinion, 3 wrong, 12 too strong, 6 not found. All 21 corrected or softened in `data/course.json`; the notice on the lectures now says what was checked. The wrong ones: gagaku has harmony and drums (the lecture said neither); the first international recording star was Caruso, not a Black American artist.
- H18 and H19 (artist origins: Americas, Oceania, Asia, Africa; United States) applied: chart entries with an origin went from 14,328 to 20,725 of 28,225 (9,773 home, 10,952 foreign); 7,500 still have none.
- Helper runs wasted: of the five started by hand overnight, two produced new work (H19, H24), H18 was done three times and H19 twice, and H20, H23 and H25 were not done. A run only shows it has an assignment when it pushes at the end, so runs started together collide. `work/README.md` now makes a run claim its assignment by pushing an empty branch first.
- The helpers found a limit of the evidence check: an infobox line split by `<br>` or wrapped in `<small>` reads as "near", not "found". Not fixed.
- Not tested: nothing new on a phone. The lecture corrections are on `dev` only.

## 2026-11-24 (02:22: lectures, data-quality review, more helper work)

- Course lectures written and shown (D29), on `dev`, marked as not checked; H24 queued to check them.
- `docs/research/2026-11-24-data-quality.md`: where the data is weak, targets, the plan for genres on chart songs, and how source tables relate to the master list (D30).
- Queue: H23 (chart sources for countries without lists: 41 of 226 have year lists), H24 (lecture check), H25 (genre fields for 1,500 chart songs). Owner's own tasks are issue #85.
- Not done: data split per country (owner: load time is acceptable for now); credit splitting; weeks at number one; the shape test.

## 2026-11-24 (01:54, owner back: release 6)

- Owner: push to prod if safe. Released as release 6: `main` moved to `dev`; db 007 and 008 run on prod (a function and a new table; no existing row touched).
- H17 (artist origins, rest of Europe) accepted and applied with the new `tools/apply_origins.py`: 995 more entries home, 933 foreign; 13,897 chart entries still have no origin.
- Of the four helper runs started by hand, two ran (H16, H17): a run takes the first open assignment whatever the starting message says. `work/README.md` now lets the starting message name one.
- Not tested before release: a real phone; `db/test.sh`; the page's load time at 5.6 MB on a phone connection.

## 2026-11-24 (overnight, owner away: branches, admin, trip log, course, List and Data, genre and chart data)

- **Branches:** two only, `main` and `dev` (D21). `review` could not be deleted from this session (the connection refuses branch deletion); it is unused and the owner can delete it on GitHub. Old feature branches on GitHub are also unused.
- **Fixed:** opening the site directly on the Journey tab stopped the whole page (a genre with no definition). Live since the new genres went in; fixed on `dev`.
- **Built on `dev`:** admin Usage for signed-in and anonymous visits, and the Ideas list (D24; db 007 and 008, **dev database only**); trip logged on play and the feedback row in the panel (D23); the course, version 1 (D25); List and Data redone (D26); onward stops under every playlist (D27).
- **Proposal written:** `docs/proposals/2026-11-24-journeys-and-course.md` (algorithms for the four journeys; only the course is built).
- **Data in:** four accepted genre batches (H8, H11, H12, H13): 40 genres, 847 songs. `tools/ingest.py` failed on H11 (a list of years with gaps); fixed. Nurthi kept thin.
- **Charts:** the reader's rows from the pages cached so far became candidates (`tools/chart_rows.py`), are checked against the live pages (`tools/check_chart_rows.py`) and ingested as `charted` year lists (`tools/ingest_charts.py`, D22). Numbers are in the entry's last line.
- **Helpers:** queue H16 to H22 written; H16, H19, H20 and H22 started by hand, the rest wait for the daily run. H16 came back complete (all 2,371 credits; 1,987 of 1,987 quotes found by its own run of the check; the lead did not rerun the check) and is applied. H19, H20 and H22 had not handed back when this was written.
- **Not tested:** `db/test.sh` (no Postgres here); anything on a real phone; dragging ideas with a finger (tested with a mouse pointer); the course and feedback row signed in against the real database.
- **Awaiting the owner:** everything above is on `dev` for his review; db 007 and 008 go to prod only on his word.
- **Chart numbers (third and standing ingest; two earlier ones were pulled back):** all 1,166 pages read, 44,718 rows; 31,343 candidates in 41 countries. Left out before ingest: 2,437 by-artist summary rows on the United Kingdom pages, about 4,700 rows on decade pages that carry no year, 451 rows from R&B and country charts, about 1,100 rows from pages whose country could not be read, 86 remark or placeholder rows. The check found all but 4 on their live pages. Ingested: 831 country-years in 38 countries, 28,225 list entries, of which 4,778 are marked home and 7,622 foreign from the H16 origins, and 15,825 have no origin yet. Songs 11,580 to 30,041 (188 duplicates merged); artists 7,417 to 15,471 (3,324 new credits unsplit). Not ingested: 2,574 rows whose country-year already had a list, 159 rows in country-years with fewer than six rows, 6 titles the cleaning could not fix.
- **What went wrong in the first ingest:** about 100 titles carried stray text from the tables (double A-sides as one title, translations, footnote marks). The check passed them because it ignores punctuation. Fixed in `tools/chart_rows.py`: marks stripped, double A-sides split into two songs, notes after a title cut. The check still cannot see a malformed title; the cleaning rules are the only guard.
- **Page size:** 2.9 MB before the charts, 5.7 MB after (1.4 MB as sent, compressed). Loading a country's lists on demand (roadmap 2.18) is now worth doing soon.
- **Known weak points of the chart lists:** United Kingdom lists are top-ten entries and Japan's, Germany's and most others are number ones, shown as an even spread across the year, not by size; credits are stored as written ("A featuring B" is one artist until split); the same song under two spellings is two songs; no release years; "Made there" works where the first-named artist has a recorded origin (D28; one helper batch of four is in); the tests' request scenario now uses India and the Netherlands because Japan and the United Kingdom have year lists.

## 2026-11-23 (night: capsule, tour, open accounts)

- On `review`: filter capsule at top centre, list entry marked, map controls bottom right, tour with Next/Done and held play (D20). Owner saw screenshots: "closer to what I want", not flawless; pushed for his phone test.
- Accounts open (`db/006_open_signups.sql`): applied to dev and, with release 5, to prod (no one was waiting there, so only the default changed). `db/test.sh` has checks for it but was not run: no local Postgres in this session.
- Open questions moved to one GitHub issue assigned to the owner (label `owner`), kept open across sessions (#84).
- Wikipedia chart reader stopped at its time limit again with 854 of 1,166 pages cached. Not restarted; nothing ingested; the ingest step is not built.
- Not tested: signed-in tour path; capsule on the tunnel; anything on a real phone.

## 2026-11-23 (late: one sheet, landing page, walkthrough, list filter)

- Built on `review` from the owner's review by screenshots: one bottom sheet at a time on a phone; fixed and draggable playlist sheet height; Essential or Popular in the genre filter with greyed chips; landing page; guided start with three hints; rewritten information sheet; random genre opens its sheet in place; "Filter to this genre" in the list. Reasons in `DECISIONS.md` D19.
- Tests updated for the new behaviour (random genre in place; genre sheet over the map); data, layout, links, smoke, account pass.
- Not tested: dragging the sheet with a finger; the landing page's sign-in button against the real Google sign-in; the Earth image on the hosted site (it comes from a public CDN copy of NASA's Blue Marble, as the map's does).
- The owner approved the landing page and walkthrough from screenshots. Awaiting his test of the whole on a phone before release.

## 2026-11-23 (panel redesign by screenshots; release-year pass; chart reader)

- Owner: show layouts as before-and-after screenshots before any push (now in `CLAUDE.md`); the interface follows the vision, not the present functionality (principle 28).
- The playlist panel was redesigned over about a dozen screenshot rounds with the owner and accepted "for now": `DECISIONS.md` D17. One build had been spent on the first version before the screenshots rule; none since.
- Tests: the account scenarios lay out every tab at once and check the contents; a new scenario in `tests/links.py` checks the tabs, the song rows, the pop-out and the services. Data, layout, links, smoke and account pass.
- MusicBrainz release-year pass stopped at its time limit after 1,821 of 6,022 songs; results stored; not continued (D18). Coverage table added to the validation proposal.
- Wikipedia chart reader: 483 of 1,166 pages read when last looked; still running; nothing ingested.
- Not tested: anything on a real phone (lens with a finger, share sheet, play links opening the apps).

## 2026-11-23 (positioning; the playlist panel)

- Owner: users think the app "just creates a prompt" and do not know Spotify is one service of several; the app is for exploring the world's music. Recorded in `vision/2026-11-23-positioning.md`; proposal `proposals/2026-11-24-first-visit.md`, reviewed by the owner with one change (do not hide the prompt).
- Built on `review`: the panel leads with the songs, then "Get the playlist" with a choice of service; new one-line description and preview image wording.
- Tests: smoke, links, account pass. Not checked: Apple Music link on a phone. Not built: the first-visit start; ready-made playlists.

## 2026-11-23 (third review round, continued)

- Added to `review`, not yet pushed: chart position with the ordering rule for Japan's 1980s (D8); release-year check script against MusicBrainz, running; reader for Wikipedia's chart list pages, running (D16); share sheet passes the address without a text (owner's Signal test, D12); tunnel lens (roadmap 7.12).
- Owner on release years: MusicBrainz often holds reissues. Order of sources is now the song's Wikipedia article, the artist's discography table, the album article, the chart year as an upper bound, and MusicBrainz as confirmation only. The Wikipedia lookups are not built.
- Not tested on a phone: the lens with a finger, the share sheet change.

## 2026-11-23 (third review round: duplicates, sub-genres, tree, logging)

- Built on `review` after the owner's "go ahead":
  - Duplicates: 182 song records merged by rule; the data test forbids new ones; the Data tab shows each song once (D14).
  - Sub-genres (D10) and the tree decisions (D9): `rways` and `koreanminyo` added and placed, `pungmul` renamed, Jiangnan sizhu a root and principal parent of guoyue, tradition renamed.
  - Usage logging for every visitor, at the owner's request, with the About text corrected (D15).
- Tests: data, layout, links, smoke, account pass.
- Not built from the agreed list: chart position with the ordering rule (D8); release year and artist country against MusicBrainz (D13). Next.
- Not tested: nothing in this round was seen on a real phone.

## 2026-11-23 (after release 4: usage check, duplicates, validation plan)

- Release 4 confirmed serving on the live address (link title rewritten by the Worker, preview image present).
- Owner asked whether usage reporting in prod is broken or the app is unused. Checked the prod database (read only) and made one anonymous test visit to the live site: the usage request was accepted (201) and the row count rose. Reporting works. The prod numbers are real: 10 anonymous visits in two days (9 on 22 Nov, 1 on 23 Nov; arrivals from Facebook and Instagram), one account (the owner, about 200 rows), no other testers, no requests. One known blind spot: visitors whose browser sends "do not track" or Global Privacy Control are not logged, by design. The lead's test visit added 2 or 3 anonymous rows on 23 Nov.
- Duplicates in the Data tab: `DECISIONS.md` D14. Validation per field: D13 and the proposal. Neither built.

## 2026-11-23 (release 4)

- Owner approved the `review` demo for publishing and accepted the Worker (100,000 page visits a day is enough). Squashed into `dev`, `main` moved to `dev`.
- Released: share button and links that say what they show, link previews, icon, reshuffle, light globe and tunnel, source-check status on playlists, the eight ingested genres, the fix for a single genre as genre filter. No database change.
- Tests before the push: data, layout, links, smoke, account pass. `db/test.sh` not rerun (no database change).

## 2026-11-23 (second review round: titles, preview, icon, decisions)

- Owner's second round on `review`. Built:
  - A link now says what it shows ("Canada · 1980–2020 · Country") in the tab title, the share sheet and the link preview. The preview needs a Worker, the first code to run on Cloudflare (`DECISIONS.md` D12). Site icon and preview image added.
  - Light tunnel: shading fitted inside the frame; the dark line around the frame was the browser's focus outline on the canvas and is removed for touch.
  - Status wording: "Sources checked / partly checked / not checked", since that is all the check shows (D6).
- Owner: the lead forgot its own earlier choices (tree build logic, why Japan 1980s is ordered as it is) because they were never written down with their uncertainty. New file `docs/DECISIONS.md`, twelve entries, and a rule in `CLAUDE.md` to keep it. For the Japan order the honest record is that the selection rule is not known.
- Owner's decisions recorded there: tree by feel and by the lead (rways, Korean minyo, Jiangnan sizhu, the North Indian tradition), sub-genres, "heard there", chart position as a stored factor with a stated rule, unverified facts marked not chased, live-site filter fix ships with this set.
- Lead's verdicts on about 80 genres the helpers named: `docs/research/2026-11-24-genre-suggestions.md` (12 to add in order, the rest folded in as sub-genres or set aside, one not recognised).
- Tests: links (new title scenario), smoke, account, data, layout pass. Not tested: the Worker (no Cloudflare runtime here; checked on the preview address after the push), the share sheet on a real phone, how chat apps cache previews.
- Not built yet: sub-genres, the tree changes in D9, chart position and the ordering rule (roadmap 5.1a, 5.1b).

## 2026-11-23 (owner's review; one review branch)

- Owner's review of the feature branches: share links work but need a visible Share control; light globe and tunnel work but the tunnel needs a darker centre; panel above tabs is not wanted as built; reshuffle is useful and goes in, position to be revisited.
- Owner's corrections to how the lead works, now in `CLAUDE.md`:
  - Six feature branches meant six Cloudflare builds for one review. From now on one branch `review` per round, one push.
  - The lead reran every helper evidence check in full although the results agreed each time, and reported each run in detail. That was poor use of the day while the app has larger gaps. Reruns are now a judgement (a sample, or only when something looks wrong), and reports to the owner are the outcome and the decisions needed.
- Built on `review` (from `dev`, with `reshuffle`, `share-links`, `light-space`, `unverified-flag` and `ingest` merged; `panel-above-tabs` left out):
  - Share button in the top bar on every view: system share sheet on phones, copy with a confirmation elsewhere. The address now also carries the selected genre (`sel`).
  - Light tunnel: the ground darkens toward the vanishing point.
- Tests: links (with a new share scenario), smoke, account, data, layout pass. Not tested: the share sheet on a real phone (the workspace browser has none).
- Helper genre research is on hold, including batch 7 that was queued for tonight (H15): 56 genres wait for ingest, and more candidates add nothing until that is reviewed.

## 2026-11-23 (end of the day's helper runs)

- Helper runs since 08:40 Pacific: H9, H10, H8, H11, H12, H13, H14 = 7. The eighth manual run was not used. One assignment was added for the scheduled 22:41 Vancouver run: H15, genre batch 7, with a new ask to look for a second source for songs tied to a genre by a title alone.
- State of `dev`: clean, pushed. Work folders H1 to H14 hold candidates only. Nothing from H8, H11, H12, H13 or H14 is in `data/`; H7 is ingested only on the unmerged branch `ingest`.
- Waiting for the owner, in order of what unblocks most:
  1. Review of branch `ingest` (with `unverified-flag`): without it 56 researched genres cannot reach the site.
  2. Tree decisions: rways parent (below), Jiangnan sizhu parents, tradition "North Indian and Punjabi folk", the lists of neighbours with no genre id in the H12, H13 and H14 reports.
  3. Review of branches `light-space`, `panel-above-tabs`, `reshuffle`, `share-links` (the last carries a fix for a fault on the live site: a single genre as genre filter throws).
  4. Folkways pages (they refuse scripts): 31 songs from earlier batches and 2 here need a look from his computer.
- Untested: nothing new on the site today after release 3. The checker change below was tested only with the owner-seen controls and by rerunning H13 (626 of 626 unchanged) and H14.

## 2026-11-23 (records for rways and Korean minyo)

- Helper hand-back H14 reviewed and taken into `work/2026-11-23-H14/` as proposals: genre records for `rways` and `koreanminyo`, parentage, nine presence records (all first estimates), and the list of `pungmul` songs that are folk song, not percussion (11 tracks, 3 albums move; 5 tracks stay). Run configured as `claude-opus-5-5`, no sub-agents.
- Checker fault found by the helper and fixed by the lead: on Korean Wikipedia a linked word is followed directly by its particle (`<a>신불출</a>이`), and the script read every tag as a gap, so the word was split and a true quote came back "not found". `tools/check_evidence.py` now also reads the page with inline tags (links, emphasis, ruby) as no gap. This can only turn a wrong "not found" into "found": the string must still be on the page. `tests/evidence.py` passes; H13 rerun unchanged at 626 of 626; H14 now 66 found, 2 no page (Folkways). No owner-seen control exists for this case; one Korean page should be added to the controls when the owner next checks pages.
- Lead review of the records against the tree rule and principle 27:
  - `koreanminyo` as a root with `koreanminyo` → `pansori` as an other parent: accepted as proposed. Nothing read supports court music as an ancestor of folk song; the tree has 25 roots already. Pansori would have two parents, within the rule.
  - `rways` with `amazighahwashandah` as principal parent: **not accepted yet.** No source states descent; the helper calls it a judgement. Under "no made-up data" a line of descent with no source is either left out (rways as a root) or stored marked as a judgement. For the owner.
  - Start dates: Korean minyo 1756 is a first written mention (marked attested). Rways c. 1750 rests on one hedged interview remark: to be stored as an estimate, not as sourced.
  - Peaks (rways 1930 to 1990, Korean minyo 1910 to 1945) are judgements from dated recordings; no source states a peak. Kept as first estimates, which is what the schema field is for.
  - After the move `pungmul` keeps five tracks and its name still says "and Korean folk song (minyo)". It is to be renamed "Pungmul (nongak)" and its definition rewritten in the same change that adds `koreanminyo`.
  - *Nodeul Gangbyeon* (a composed 1930s sinminyo): kept in Korean minyo for now by principle 27 (same language, place and repertoire as heard by listeners; sinminyo alone is too small a category). Open to the owner's view.
- Not done: the two genres are not in `data/` and not placed on the tree (`tools/layout/optimise.py place`). That goes on a feature branch after the owner settles the rways parent.

## 2026-11-23 (genre batch 6)

- Helper hand-back H13 reviewed and taken into `work/2026-11-23-H13/` as candidates: gambang kromong, shōka and gunka, nurthi, funaná, porro, changga, Sudanese haqiba, twoubadou. Seven full and changga thin (13 songs); 189 songs. Run configured as `claude-opus-5-5`, sub-agents Opus.
- Lead reran `tools/check_evidence.py`: 626 of 626 claims found, agreeing with the helper (`evidence-check.lead.json`).
- Decided (lead): nurthi is treated as thin at ingest, not full. 21 of its 24 songs are one rights-holder's 2023 reissue series with no singers or dates, which is one source, not a playlist a local would recognise. Changga stays thin; period 78s (Korean Sound Archive) are the missing layer.
- Weak points to weigh at the master-table step: gambang kromong 24 of 29 songs tied by title only; 73 of 189 songs have no release year; almost nothing recorded before the 1970s except gunka (1937 to 1943) and one haqiba 78.
- For the owner (tree): more named neighbours with no genre id (REPORT.md, question 6), among them tanjidor, dōyō, batuku, finaçon, Korean art song, Sudanese madeeh.
- 56 of 132 pending genres now researched as candidates. Nothing ingested.
- Helper fired for H14 (records for rways and Korean minyo) at 21:59 UTC: run 7 of 8 since 08:40 Pacific. The queue has nothing open after it.

## 2026-11-23 (genre batch 5)

- Helper hand-back H12 reviewed and taken into `work/2026-11-23-H12/` as candidates: dohori, Tamang selo, pasillo, Haitian méringue, gaita zuliana, pasodoble, harana, Jiangnan sizhu. All eight full, 211 songs. Run configured as `claude-opus-5-5`, sub-agents Opus.
- Lead reran `tools/check_evidence.py`: 649 of 649 claims found, agreeing with the helper (`evidence-check.lead.json`).
- The check proves the strings are on the pages, not that the genre tie is sound. Weak ties: dohori 16 of 26 and Tamang selo 20 of 26 songs rest on a track or album title naming the genre; harana and Jiangnan sizhu rest mostly on album titles. 33 of 211 songs have no release year; many years are reissue years. Sizes are all low confidence. These must be weighed at the master-table step, not ingested blind.
- For the owner (tree): Jiangnan sizhu's parents (kunqu principal, guqin other) are not supported by the pages read; a line Jiangnan sizhu → guoyue is. About 40 named neighbours have no genre id (REPORT.md, question 5). One title character standardised by the helper (梵王工 on the page, 梵王宫 in the playlist): keep the page form until a second source is found.
- 48 of 132 pending genres now researched as candidates. Nothing ingested: `ingest` branch still waits for review.
- Helper fired for H13 (genre batch 6) at 21:12 UTC: run 6 of 8 since 08:40 Pacific.

## 2026-11-23 (batches 1 and 2 redone under the evidence rule)

- H11 accepted as candidates. Of 207 songs in the 16 genres, 175 are kept, each with a claim the check finds that names it. Lead's rerun: 444 of 576 claims found, the helper's 447; the three that differ are sites the lead's run could not reach at that moment.
- Per genre after the redo: full: ca trù 14, Bihu songs 17, pungmul 13, kulintang 17, garba 13, mahagita 20, kobzar dumy 17, tarantella 13, Iraqi maqam 18. Thin: Kalevala runosong 12, ngoma 6, Amazigh ahwash 9, quan họ 1. None: chèo 0, hua'er (5 weakly tied songs), malhun 0.
- 31 songs were dropped only because their one source is a Smithsonian Folkways page that refuses scripts; chèo and quan họ are emptied by this. They wait on the owner's decision about running the check from his own computer.
- Three definition start dates rest on claims the check does not find (Bihu songs 1300, kobzar dumy 16th century, chèo 1000). They must not be ingested as sourced.
- Helper fired for H12 (genre batch 5).

## 2026-11-23 (genre batch 4)

- H8 accepted as candidates: eight genres (Sa'idi music, lavani, maloya, rara, huapango, verbunkos, morenada and diablada, sevillanas), all full, 197 songs, 594 claims all found by the check, by the helper and again by the lead. Not yet in the data: the ingest step is on a branch waiting for the owner.
- Weak points the helper named: verbunkos and morenada are tied to their genre only by track or album titles; 11 lavani songs rest on one fan-run lyrics archive; many years are missing or are reissue years.
- Found by the helper, for a later tree review: lavani (Marathi), garba (Gujarati) and Bihu songs (Assamese) all sit in the tradition "North Indian and Punjabi folk". Under principle 27 these are different languages and places.
- Helper fired for H11 (batches 1 and 2 redone under the evidence rule).

## 2026-11-23 (first measured quality of data already on the site)

- H10 accepted; the lead reran the check on its 159 claims: all found, agreeing with the helper.
- **Japan 1980 to 1989, 158 links.** 127 (80%) are rows of the Oricon year-end top 50 on the page they cite, including all 120 home-grown songs that cite a source. 6 foreign songs are on the cited page but not in the chart (an unranked list of foreign singles, a television award, a British award, a Japanese release title). 1 is on the page only as an album. 4 are not on the page at all. 20 decade-list links cite no source, and 12 of those are the same songs as year-list entries under different keys.
- **The site's rank is not the chart position**: it matches in 62 of 127 cases. It is the order within the site's own selection (a chart entry skipped moves everything below it up). 10 titles and 2 artist credits differ from the page.
- **Swing, 23 links, which had no source at all.** 22 now have one (Wikipedia song articles, one library record) and every recording year agrees. One has no readable source.
- So for the one country-decade measured, the home-grown chart songs are real and sourced; the faults are in the foreign songs, the ranks and the unsourced decade list. This is one decade of one well-documented country and says nothing yet about the weaker ones.
- For the owner: whether a foreign song named only in an unranked list or an award counts as "heard there"; whether to store the chart position beside or in place of the site's rank.
- Helper fired for H8 (genre batch 4).
## 2026-11-23 (researched genres can enter the data; the page says what is verified)

- Branch `ingest` (built on `unverified-flag`), by an Opus sub-agent to a written specification, tests rerun by the lead: `tools/ingest.py` puts a helper's hand-back into the data, taking only songs whose claim the check script found. Run on genre batch 3: eight genres that had a name only now have a definition and a full playlist (18 to 27 songs each); 215 new songs, 114 new artists, 57 releases, 392 evidence records with their exact strings. Pending genres go from 132 to 124.
- Left out, all in Hardanger fiddle: one song whose source refuses scripts, and three entries whose spelling in the hand-back differs from the spelling in its own claims (probably the same recordings; not guessed). The playlist note mentioned the left-out 1928 recording; the lead removed that sentence so the note does not describe a song that is not in the list.
- The page now reads how many of a list's songs were found on their cited page: Verified, Partly verified (with the count), or Unverified. The eight new genres show Verified; everything collected earlier shows Unverified.
- Not merged: waits for the owner's review together with `unverified-flag`.

## 2026-11-23 (evidence triage; shareable links)

- H9 accepted. Of 161 unconfirmed claims from batches 1 and 2: 10 confirmed, 6 reworded, 30 source gone, 1 wrong source, 114 cannot tell (the sites refuse scripts, and the page-reading tool needs a permission nobody was there to give). The 17 claims on `download.osmand.net` cite a dead copy of a Wikimedia Commons page and are all on the original. 66 of 207 playlist songs in those batches have no supporting claim at present.
- The 10 confirmed were all faults in the check script, the third round of faults found in it today. Fixed: compressed replies, text in meta, title and alt attributes, both PDF readings, retry after a passing network fault. Rerun: batches 1 and 2 are 362 found, 7 near, 12 not found, 145 unreadable; batch 3 unchanged at 467 of 469. Controls pass.
- Open for the owner: whether to run the check for the 60 Smithsonian Folkways claims from his own computer.
- Shareable links (5.1) built by an Opus sub-agent on branch `share-links`, tests rerun by the lead, pushed for review. It found and fixed a fault that is on the live site: choosing a single genre as the genre filter throws a script error (a Set was read as a list).
- Helper fired for H10 (pilot on data already on the site).

## 2026-11-23 (tree layout method runs again)

- Roadmap 2.13, first part, by an Opus sub-agent to a written specification, checked by the lead (tests rerun): `tools/layout/optimise.py` reads today's data. The stored layout is valid by the method's own rule. Its cost comes out 0.2354% above the stored figure; the sub-agent ruled out end years, pending genres and layout changes as the cause and did not find it, and rejected near-matches found by trying combinations as chance. The test tolerance is set at 0.25% and the README says which small errors that would miss.
- `place` gives a new genre a valid row without moving any existing genre; shown on two test genres. A full new search at two million steps is still 2.2% worse than the stored layout, so the stored layout is kept.
- Merged to `dev` (tools, tests and documents only; nothing the site reads). Queue: H14 added, to source the records for rways and Korean minyo before they are placed.

## 2026-11-23 (feature work while the owner sleeps)

- Owner: hold the verification that needs him; focus on feature development and do as much as possible. He will comment on the triage when he wakes.
- Built by the lead, each on its own branch, pushed once, waiting for review: `light-space` (7.10: light-theme tunnel and space around the globe), `panel-above-tabs` (7.6), `reshuffle` (1.1 and 1.2). `unverified-flag` (7.11) was built earlier and also waits.
- Given to Opus sub-agents in separate working folders, with written specifications and objective checks: the tree layout method rewritten to read today's data (2.13; the check is reproducing the stored layout's cost), and shareable links (5.1).
- Looked at by screenshot: the tunnel in light theme on phone and desktop, the panel above the tab bar on a phone, Shuffle again on a phone. Not looked at: the satellite globe in light theme (imagery does not load in the workspace), dark theme for the three branches beyond the automated tests.

## 2026-11-23 (genre batch 3: the evidence rule works when followed)

- H7 accepted as candidates: eight genres (Pashto folk song, bhawaiya and bhatiali, hsaing waing, zapin and joget, maracatu, currulao, jota, Hardanger fiddle), all full, 18 to 27 songs each. This run copied its strings from raw page text and ran the check itself: 469 claims, 467 found, 2 on a page that refuses scripts. Compare 63% for batches 1 and 2, which quoted through the page-reading tool.
- The lead's rerun first disagreed (373 found): the lead's own change an hour earlier, reading data-interface pages as decoded values only, lost claims quoted with their field name. Fixed (raw text and decoded values are both searched) and added as a control case. Second fault in the checker found in one day, both by comparing against an independent result.
- Helper fired for H9 (evidence triage).

## 2026-11-23 (the owner's check found a fault in the checker)

- Owner looked at five pages himself. Results: the ca trù sentence reads "In 1997, for the first time" (the tool's "1997 year" is a rewording); the Bihu sentence is not on the page (no source); the Folkways track title is on the page as a link (the script cannot read that site); the MusicBrainz track title is on the page as a link; the control string is on its page.
- The fourth contradicted the script, which had said "not found". Cause: MusicBrainz and last.fm give scripts a browser-check page with a normal status, and the script took it for the real page. So 27 of the 42 "not found" in the first report were false. Fixed in `tools/check_evidence.py`: bot-check pages are reported as unreadable, MusicBrainz is read through its open data interface, busy sites are retried slowly. Corrected figures: 63% found, 6% near, 3% not found, 28% unreadable; of readable pages 96% confirmed. Report corrected with a dated note.
- The owner's five observations are now control cases (`tests/evidence_controls.json`, run with `python3 tests/evidence.py`); the script passes all six. Lesson recorded: a checker needs control cases seen by a person before its numbers are trusted.

## 2026-11-23 (two interface items from the owner)

- Roadmap 7.10 added: light-mode versions of the globe and the tunnel, with no black background. Optional later feature recorded: the globe with sun or stars behind it and a shadow that follows the user's real time.

## 2026-11-23 (old data marked unverified; third check by the owner)

- Owner: two checks are not a quorum; he will look at some pages himself. Old collected data needs verification and must be marked as such to the user, by the rule that incorrect information is not left standing uncorrected; a simple status is enough. Usage is back to 16%: about eight more helper runs today.
- Built on branch `unverified-flag`: every research row that has a list now shows a second flag, Unverified, and its card says in plain words that the songs were collected before each was checked and may be wrong. "Researched" is no longer shown in green.
- Queue: H10 added and placed next after the triage: a pilot that measures the data already on the site against its sources on two scopes (Japan 1980s year lists, the swing genre). Then genre batch 4, H11 (batches 1 and 2 redone under the evidence rule), and batches 5 and 6.

## 2026-11-23 (release 3; the evidence rule)

- Owner approved release of `dev` to the live site, provided `dev` is in a consistent state. Checked: all tests pass, the helper candidates are in `work/` only and not in the site's data, no database change is pending. `main` moved to `dev`.
- Owner on the evidence results: they are poor, and made-up data cannot be in the database. He suggested comparing what the agent's default tool returns for a known page with the page itself. Done by the lead on one failing claim: the Wikipedia article on ca trù reads "In 1997, for the first time ...", and the page-reading tool, asked for that sentence character for character, returned "In 1997 year, for the first time ...". So the tool rewords, and a quote taken through it is not evidence. A second failing claim (a sentence about a 14th-century inscription, cited to the article "Bihu dance") is on neither that article nor "Bihu": it has no source.
- Rule written into `CLAUDE.md` and `work/README.md`: nothing enters the data as sourced unless the check script finds its string on its page; researchers copy strings from raw page text fetched from the shell, run the script themselves, and hand back only what it finds. Sites that refuse scripts are not worked around (Smithsonian Folkways answers with a bot check even to a real browser); the same fact is looked for on a readable page.
- Stated plainly for the record: the data already on the site predates this rule and has no evidence strings, so by the rule it is unverified. Roadmap 2.15.

## 2026-11-23 (cards provisionally accepted; prominence is still wrong)

- Owner: the status cards look good provisionally, no faults in a brief check; "provisionally" means the tiers must reach the schema and the cards, and both must be on the roadmap and the tracker. Squash-merged to `dev`. Added as roadmap 2.14 (tiers and size estimates stored on scopes) and 7.9 (cards show the tier reached and each scope's own standard).
- Owner on the prominence report: knowing what causes the prominence does not make the mechanism right. The result is wrong: Qur'anic recitation is not that large a part of day-to-day listening in the modern era, yet it leads the tunnel. Recorded as the test any new formula must pass (roadmap 2.6): what is prominent at a moment must match how much of ordinary listening it was at that moment, not how significant it is in history or how long it has existed.

## 2026-11-23 (population figures)

- H6 accepted: `work/2026-11-23-H6/population.json`, 226 countries by decade from the 1950s to the 2020s, from the United Nations World Population Prospects 2024, each figure with the exact row of the UN file it came from, cross-checked against the UN's Excel file with no differences. The 1940s are empty: the UN series starts in 1950. This is the "people" part of the weight table.
- The helper read the UN data file directly with a script, so helper runs do have web access from their shell and can copy exact page text.
- Helper fired for H7 (genre batch 3). Seven of today's eight runs used.

## 2026-11-23 (evidence check built and run)

- `tools/check_evidence.py` written by the lead: fetches each recorded address once (kept in a local cache), reads web pages and PDFs, and looks for the recorded string after normalising case, accents, spacing and punctuation; falls back to "all distinctive words close together". No model involved.
- First run over genre batches 1 and 2 (526 claims): 60% found, 7% near, 8% not found, 25% page not readable by the script. Among readable pages 89% confirmed, 11% not. Details in `work/2026-11-23-evidence/REPORT.md`.
- Findings about the method: a quarter of sources refuse scripts (Smithsonian Folkways alone is 60 claims); helpers' quotes are reworded by the fetch tool they read through, so they are not exact strings yet; one source address (`download.osmand.net`, 17 claims) looks wrong and is first in the triage.
- Queue: H9 added (triage of the 174 unconfirmed claims), placed before genre batch 4.

## 2026-11-23 (prominence report; more helper runs)

- H5 accepted: `docs/research/2026-11-23-prominence.md`. The genre that seems to fill the tunnel is Qur'anic recitation, and it dominates by its name, not by drawn light: its peak is recorded as 700 to 2026 so it never leaves the front, its significance is 5 which gives its name top priority, its region is anchored nearest the centre, and names are drawn toward the centre. Its name is the largest drawn in 121 of 201 sampled moments. This was inferred from measurement, not from the owner's screen.
- Owner: usage at 64%, two more helper runs allowed today (eight in all); the lead should work on its own task while helpers run and review hand-backs when convenient, not immediately.
- Queue: H7 and H8 added (genre batches 3 and 4). Helper fired for H6 (population).
## 2026-11-23 (status flags and explanation cards)

- Owner tested `dev`: works. His comment on the Japan 1990s row: a typical user has no idea what "scores 9, 6, 6" means; show a coloured status with a detail card that explains, without prior context and briefly, the result and the standard it was measured against, especially now that tests come in tiers.
- Built on branch `status-cards`: each row in the playlist panel shows one coloured word (Researched, Thin, Decade list only, Not researched, Passed, Below standard, Not tested, Requested). Tapping the row opens a card: what the test asks, the standard, the result per year as bars against the standard, what fell short, and how it was run (a simulated listener, not a real person; provisional where the inputs were not recorded). The research card says what research means for that scope, the standard, and what exists per decade.
- Test records now carry the years tested where the rounds recorded them (12 of 18).
- The card's "standard" section is where a tier's target will go once scopes have their own targets.

## 2026-11-23 (layout method recovered; web access; batch 2)

- Owner reminded the lead that the tree layout was computed in this workspace. Found: the optimiser scripts were still in the workspace's scratch folder, which can be cleared at any time. Saved unchanged to `tools/layout/original/` with a description of the method. They cannot run as they are (they read a file of the old artifact); rewriting them is roadmap 2.13.
- Owner switched on web access. Checked: a script in the workspace can now fetch a web page (one request to Wikipedia returned 200). The evidence-check script can be built. Whether helper runs have the same access is not yet known.
- H4 (genre batch 2) accepted as candidates: six full, two with no playable list. With H3 that is 16 of the 132 pending genres researched and waiting to enter the data.
- Helper fired for H5 (prominence).

## 2026-11-23 (data model on dev; when something is its own genre)

- Owner: confident the schema work is correct without reviewing it. `schema` squash-merged to `dev`. Not released to `main`.
- Owner's guidance on the tree, recorded as principle 27: use judgement, asking two questions. Does it feel distinct? Is the category too big or too small for the data? Too big is likely right to split if its members sound like they could be distinct; too small is likely right to merge if another genre sounds too similar to tell apart. A different language and a different place of origin, before globalisation, is probably a separate thing whatever its size. Decide on the specific evidence.
- Lead's determinations from the evidence in the first genre batch: rways (Tashelhit professional troubadours) is its own genre, separate from the communal ahwash and ahidus dances; Korean minyo (folk song) is its own genre, separate from pungmul (percussion bands) and from Japanese min'yō. Both are to be added as named genres and the `pungmul` candidates divided between the two.
- Found while preparing to add them: the tree's row layout is stored in `data/layout.json` and the method that produced it is not in the repository. A genre cannot be added to the tree until that method is rebuilt. Recorded as a gap in `ARCHITECTURE.md`.

## 2026-11-23 (third helper hand-back: first genre batch)

- H3 accepted as candidates: eight genres (Kalevala runosong, ngoma, Amazigh ahwash and ahidus, chèo, ca trù, quan họ, Bihu songs, pungmul), 98 songs, each with a size estimate, sources with quoted lines, and a list of what could not be verified. Three came out full, five thin. They are not in the site's data: they wait for the data model to reach `dev`, the evidence check and a genre acceptance test.
- The size estimates work as intended: for example ngoma is estimated at 300 to 2,000 recordings, almost all in archives, with a core of 20, so a small commercial list is honest and not a failure.
- For the owner (tree questions the lead will not decide): the Amazigh genre's natural neighbour, rways (Tashelhit troubadours), has no genre in the tree; `pungmul` was scoped to cover Korean percussion and Korean minyo because `minyo` is the Japanese genre: should Korean minyo be its own genre?
- Helper fired for batch 2.

## 2026-11-23 (second helper hand-back)

- H2 (open data sources) reviewed and accepted with its shortfalls noted; copied to `docs/research/2026-11-23-open-data-sources.md`. Findings that matter for the model: only MusicBrainz gives a recording a stable identifier, and it publishes a CC0 mapping of every recording to one canonical version; MusicBrainz genre tags sit in its non-commercial part, so they cannot be copied in; AcousticBrainz has ended and its makers call the data not useful, so it is not a source for tempo or mood.
- Seen in the helper's run: an unattended run cannot answer the fetch tool's permission requests, so some pages go unread; and the shell cannot download pages, which confirms the evidence-check script cannot run until web access for scripts is allowed.
- Helper fired again for the next open assignment (genre batch 1).
## 2026-11-23 (artist credits split)

- Owner: a song with several credited artists must point at each artist in the master list; a version with a featured artist and one without are different songs.
- Done on `schema` by an Opus sub-agent to a written specification, reviewed by the lead: 1,041 credits contained a joiner; 338 decided as one act, 685 as several acts with roles (main, featured, with), 18 left as unsure and still marked unsplit. 731 songs and 18 releases now point at individual artists and keep the credit as listed in `credit_text`. Artists 6,889 to 6,852.
- Rule used, written into the schema: a duo or group performing under one name, and a leader with their own named band, is one artist; separately established acts credited together are several.
- The page is still byte-identical (sha256 94940c40...), re-checked by the lead.
- Limits: decisions came from the model's own knowledge, with no lookup, and each carries only a category as its basis. 30 artist pairs differ only in capitals (ROSALÍA and Rosalía) and are still separate records. The 18 unsure ones are listed in `work/2026-11-23-credits/decisions.json`.

## 2026-11-23 (data moved to the new model)

- Owner accepted the schema as the model to build and asked for work to continue without him until his review is needed.
- Branch `schema`: today's 29 data files converted into the new model by `tools/migrate_2026_11_23.py` (written by an Opus sub-agent to a written specification, reviewed by the lead). `build.py` now reads only the new files and rebuilds the shape the page reads through `tools/legacy_data.py`. The page was not changed.
- Proof: `dist/index.html` built from the old files on `dev` and from the new files on `schema` have the same sha256 (94940c40...). Checked by the lead independently of the sub-agent, by stashing the change and rebuilding.
- New test `tests/data.py` enforces the model's rules, including the owner's tree rule (one principal parent, at most two others).
- Counts: 10,700 songs, 6,889 artist credits (not yet split into individual artists), 310 releases, 1,205 evidence records, 14,495 links.
- Lead's correction to its own specification: it asked for central files split by two key characters, which made 4,330 tiny files; regrouped by one character (32 files per folder).
- Lists for decision in `work/2026-11-23-schema/`, nothing merged: 809 possible duplicate songs, 71 songs chosen for more than one genre's playlist, 165 songs whose lists disagree on the release year, 35 genres whose family differs from their tradition's family.
- Not done in this step, by design: splitting artist credits, mapping chart songs to genres, compositions, weights, evidence strings. Three cities still point at countries that have no record (Gibraltar, Tuvalu, Nauru): adding them needs names and regions the lead will not invent.

## 2026-11-23 (schema: cities over time, tree rule, a song's genres)

- Owner: cities should carry their country over time, formation and name changes, as groundwork for a later map feature, not for the music data. Added as a dated country link on the city; founding, ending and dated names already exist.
- Owner's tree rule recorded and to be enforced by the build: one principal parent and at most two others. Checked: the data already obeys it (25 roots, 111 with one parent, 306 with two, 151 with three, exactly one principal each), and the parent lists and the weighted edges are the same 1,176 lines stored twice.
- Owner's suggestion adopted for mapping a song to genres: one principal and at most two other fingerprints. Claude added: most specific genre only, none allowed, a genre's own playlist limited to songs whose principal it is, and a recorded basis for each assignment.
- Found while checking: year-list songs carry a free-text scene label (80 labels over 2,359 songs; 447 match a genre in the tree, 946 say "pop"), so chart songs are not mapped to genres today.

## 2026-11-23 (schema revised; tests and colours approved)

- Owner approved the test registry and the iOS colours: both squash-merged to `dev`. Not on `main`; he has not said to release them.
- Owner's decisions on the schema: a song is a recording; add a composition table to follow a piece through its covers, and sampling links, now, recorded when research happens to find them; keys are standalone values because artist, title and year are not unique; songs are stored centrally and a scope only defines research; uniqueness is checked when the master table is put together. The site may keep running on today's files until there is time to move.
- Owner's questions answered in the proposal: country means the artist's scene (the definition MusicBrainz also uses for its artist area), kept on the artist and dated where it changed, with birthplace beside it and recording location not tracked; three years are kept apart (release on the song, written on the composition, heard-there on the link); a remaster is the same song and keeps the original year, with its listed title as an alias; remixes, live and re-recordings are separate songs with a relation. MusicBrainz's style pages read today for both definitions.
- He asked whether artists, countries, cities, genres and the tree had a schema. They did not: the first draft said "as today". Now written out, including influence lines, presence by place, and layout and tier treated as computed.

## 2026-11-23 (schema proposal)

- Roadmap 2.3 written as a proposal: `docs/proposals/2026-11-23-schema.md`. Four decisions in it are the owner's: a song is a recording; keys derived from artist, title and year and then frozen; one file per scope with songs joined at build; three weight parts stored.
- Queue: H6 added (population by country and decade, figures only, for the weight table).

## 2026-11-23 (evidence check redesigned by the owner)

- Owner's design replaces the sampled audit by a second agent: the researcher records the exact string and where it was found; a script checks every data point once, when collected, by fetching the page and matching the string; only failures go to an agent, which finds out why and reports the source as erroneous. The string is kept because sites die.
- Blocker recorded: scripts in the workspace cannot fetch web pages on this account today. The owner would have to allow it.

## 2026-11-23 (research tiers accepted as the initial method)

- Owner accepted the method as a starting point, weights to be adjusted after a few runs. Two changes at his direction: tier numbers are rough intent and every scope sets its own targets from an estimate of how many songs exist for it, the estimate being part of the research; and the evidence audit's purpose was unclear, so it is now stated, the researcher records the supporting line from each source, small scopes are checked in full and large ones by sample with a full check on failure. The "10%, pass at 90%" figure was arbitrary and is withdrawn.
- Helper rules and the genre batch assignments updated to ask for a size estimate and a quoted line per song.

## 2026-11-23 (research tiers proposal)

- Owner: the colour palette is better. More seed songs are needed; data and tests should come in tiers (about 25 songs for a good genre list, 50 for a deep one, by duration; years from 6 up to 50 to 100 for big markets); research breadth first with weights by importance to the listener; songs ranked and weighted, not all equal; a synthetic test that measures each research scope directly, like a factory acceptance test, with cross-scope tests after.
- Written as a proposal, not built: `docs/proposals/2026-11-23-research-tiers.md`, roadmap 2.12. Four decisions in it are the owner's: tier sizes, the weight blend, the breadth-against-depth table, pass thresholds.

## 2026-11-23 (iOS colours)

- Owner asked for the region and tradition colours on the tree, map and tunnel to come from an iOS palette. Built on branch `ios-colours`: the ten region colours replaced with Apple's system colours, light and dark, values read from the Human Interface Guidelines Color page today (updated June 2025; they differ from the older, commonly quoted ones). Only the ten tokens in `src/template.html` changed. Europe indigo, North America blue, Caribbean purple, Latin America green, Africa brown, Middle East and North Africa cyan, South Asia orange, Central Asia yellow, East Asia red, Southeast Asia and Oceania mint. Pink and teal left out: too close to red and to cyan.
- Judged by screenshot on phone light and desktop dark, tree and tunnel. The map was not looked at.
- Waiting for review: branches `test-registry` (roadmap 0.2 to 0.4; its own work log entry and roadmap item 7.8 are on that branch) and `ios-colours`.

## 2026-11-23 (first helper hand-back)

- Owner set Cloudflare build watch paths for both sites. Weekly research task deleted at his instruction; the daily helper queue replaces it.
- Daily helper: "Time Machine daily helper", every day at 22:41 Vancouver, on Opus. Rules, roles and the model table are in `work/README.md`; assignments in `work/QUEUE.md`; reports on issue 74.
- Helper verification: the run reported `claude-opus-5-5` for itself, and `claude-sonnet-5-5` and `claude-opus-5-5` for sub-agents started with those models. A manual firing with an extra message does both the normal assignment and the extra request: it took H1 as well.
- H1 (data inventory) reviewed and accepted: five of its claims spot-checked against code and data, all held. Copied to `docs/research/2026-11-23-data-inventory.md`; `ARCHITECTURE.md` updated with the field meanings it established. Its work folder and the queue update were committed to `dev` directly: they change nothing the site reads.
- Lead's answers to the helper's questions: `none` playlists that still list songs and the dead `indoc.json` go to 2.9; the map's grouping radius is its own interface issue (76); spelling waits for song identities (2.7).
- Queue: H5 added (how prominence is computed and the tunnel dominance case).
## 2026-11-23 (helpers, test registry)

- Daily helper set up: "Time Machine daily helper", every day at 22:41 Vancouver, on Opus. It takes one assignment from `work/QUEUE.md`, writes only in `work/`, pushes one `helper/<date>-<id>` branch and comments on issue 74. Rules and the model table are in `work/README.md`. First queue: data inventory (2.1), open data sources (2.2), two genre batches of eight.
- Checked first-party (Cloudflare Workers Builds documentation): builds can be limited by path but not by branch name. "If any matching path is found, a build is triggered. Otherwise the build is skipped." A push of 20 or more commits builds regardless. The owner has to set the include paths in the dashboard; until then every push builds.
- Model control confirmed: a scheduled task's model can be set (the helper was created on Fable by default and changed to `claude-opus-5-5`); a sub-agent started with model "opus" reported itself as `claude-opus-5-5`.
- Tried to pause the weekly research task, since the daily queue now covers its work and it writes into `data/` (which builds). The action was refused by the permission system. It is still enabled.
- Roadmap 0.2 to 0.4 built on branch `test-registry`: brief `place-time` version 1 registered with its model; `tests/listener/run.py` prepares a run from the built site, records results, and writes `docs/COVERAGE.md`.
- First run under the registry: Japan 1991, 1995, 1998 on Opus scored 9, 6, 6: below the bar. The 1990s have a decade list only, and the listener's complaint is exactly that: songs from neighbouring years, the year's own scene missing. This is the registry doing its job, not a new fault.
- Owner, 23 Nov: the region and tradition colours on the tree, map and tunnel should come from an iOS palette. Added as roadmap 7.8, to be proposed in the style guide.
- Not verified at the time of writing: the helper's own verification run had not yet posted to issue 74.

## 2026-11-23 (release 2)

- Jon approved `requests` for `dev` and for the live site. `db/005_requests.sql` run in prod (checked as the visitor role: can call `request_add` and `request_many`, cannot read or insert, cannot call the shared step; the check was rolled back, the table is empty). Squash-merged to `dev`, then `main`.
- GitHub tracker created from the roadmap: 12 milestones, 72 issues.
- Jon's instruction on scheduled work: daily scheduled runs are helpers without responsibility for the project. The session with the most context sets their work and reviews what they hand back, as Jon does with that session. Models must be chosen deliberately and each run must report the model it ran on.
- Not confirmed from a real browser: a request made on the live site.

## 2026-11-23 (roadmap accepted, requests rounds 2 and 3)

- Jon reviewed the planning documents and accepted them as ready to work from. His addition: build so that design decisions can be presented to him from a high level (data model, test suite, listener tests, architecture). Recorded as principle 26; first version of [`ARCHITECTURE.md`](ARCHITECTURE.md) written; roadmap item 0.11.
- Jon asked Claude to work proactively each day, stopping only where going on without approval would be counterproductive. Claude cannot see the usage allowance, so "about 80% a day" cannot be measured from inside a session.
- Branch `requests`, round 2 (Jon: genre and place-and-time playlists behaved differently; pending genres had no buttons): one playlist panel for both; the list has one Playlist button per genre; two rows everywhere, Research and Synthetic listener test, showing done, requested or a button; owner-only rerun; `data/tests.json` records the 17 country-decades tested so far.
- Round 3 (Jon: "United Kingdom, all of history" offered research for the 2020s only): research is requested in the pieces it is done in, one country decade by decade from the 1940s. A wide filter lists its decades and one button asks for the unresearched ones, the ask counting as one request shared equally (`request_many`, column `w`). Narrowing to a decade already asked for shows it as requested. Listener tests log the full filter as it is. `db/005_requests.sql` was revised in place because it has not been run in prod; dev was brought in line by a migration.
- Decided without asking, for Jon to overrule: with no country selected, or only years before 1940, the Research row explains what research covers and has no button, because there is no country-decade to attach the request to. A rerun is offered to the owner for a single decade or genre only, not for a multi-decade selection.
- Confirmed in the dev database: two real requests made from a browser on the preview site are in the table, so the round trip works outside the test stand-in.
- Not tested: `request_many` from a real browser (checked in the dev database by SQL as the visitor role, and in the local database tests).

## 2026-11-23 (checks, requests, weekly task)

- Jon asked for the unverified statements that could change the roadmap to be checked. Done from first-party sources: [`research/2026-11-23-feasibility-checks.md`](research/2026-11-23-feasibility-checks.md). Findings that matter: Spotify is closed to a small public app; Prompted Playlist is Premium-only in seven countries and personalised; open data (MusicBrainz core, Wikidata, Discogs) is CC0; cover images have no licence for copying; the free database cannot hold a catalogue.
- Roadmap revised: milestone 6 reshaped, items 2.10 and 2.11 added, album art moved to 7.7 as "store the identifier, load the image". Order unchanged.
- Rule changed at Jon's instruction: errors in a record are not left standing. Records are still not rewritten, but a dated correction is added inline where something proved wrong. Six corrections added to the direction record.
- Past listener briefs, inputs and results found in Claude's working files and saved to `tests/listener/archive/`.
- Weekly research task moved from the old artifact to this repository (genres first, one `research/<date>` branch a week, one push, no merge). It runs without asking for approval.
- Built on branch `requests`: visitors can request a listener test or research and are told it was received; Admin lists the requests. Table and function are in the dev database only (`db/005_requests.sql`). 90 database checks and the browser scenarios pass. Not released; prod untouched.
- Not done: the old task's run of 22 November wrote to the artifact's database; bringing that in is item 0.9.

## 2026-11-23 (planning)

- Jon and Claude talked through the direction of the project by voice. Recorded in [`vision/2026-11-23-direction.md`](vision/2026-11-23-direction.md).
- Wrote the design principles, the roadmap and this log from that conversation. No change to the site or to either database.
- At Jon's request, added a second record, [`vision/2026-11-23-origins.md`](vision/2026-11-23-origins.md): the original intent from July to November 2026 and Claude's understanding of what the app is. Built from saved notes and a partial re-reading of the first conversation, not a full one. Three principles added from it (local first, out and back, genres are alive and continuous).
- Noted as outside the app: Jon's goal of developing locally on his laptop with Claude Code. To be discussed separately.
- Corrected `db/README.md`: files 001 to 004 were run in prod on 22 November.
- Checked: Claude's GitHub connection has permission to create issues and milestones. The time filter does offer a from-to range ("From a year of my choosing"), so the finding is that it is hard to find, not missing.
- Waiting on Jon: review of the roadmap. Milestones and issues are created on GitHub once he approves it.

## 2026-11-22 (release 1)

- Imported version 22 of the artifact into the repository as source, data and a build script; output identical to the published version.
- Site set up on Cloudflare (a Worker serving static files) with `main` as the live site and a preview address per branch. Two Supabase projects, dev and prod.
- Built and released accounts: Google sign-in, profiles, invite codes and links with expiry, travel history for active testers, usage events, an anonymous usage log with a size limit and export, an owner's Admin page, one Account page in place of the Me tab.
- Fixes: tree no longer scrolls far past the present; map opens as a globe; journey type buttons visible again.
- Album art switched off site-wide: lookups were about one a second.
- Decisions: Jon instructs and Claude works freely in dev; prod changes only on approval; user data is not altered without approval; build locally and push once per review round.
- Mistakes worth remembering: six pushes in one evening for small steps; one push went out with a failing test because the test output was misread.
- Not confirmed from a real browser at the end of the session: the Admin totals on the live site. Saving a trip on the live site was confirmed by Jon the next day.
