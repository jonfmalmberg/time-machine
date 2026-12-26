# Decisions

The lead's standing choices: what was decided, why, and what is not known. Newest first. An entry is changed by adding a dated line to it, not by rewriting it. Day-to-day events are in [`WORKLOG.md`](WORKLOG.md); this file is for choices that later work depends on, so that any of them can be defended from its reasoning.

## 24 December 2026: the listener's own assistant

The owner made playlists with Claude through the connector and wrote down what got in the way (23 December, 23:38). His words are in `releases/notes.json`, round 2026-12-24.

### D131. Which recording is meant
- **Choice:** a title may name a recording: "(1981 Version)", "(Live)", "- Acoustic". The library's song is taken when it says the same, else a catalogue is asked for that very recording. When nobody has it, an outside agent is told so, with the id of the one that is here, and nothing is put in. A listener or the site's own agent gets the other recording, and is told. What every issue of one recording may say (a remaster, a guest, mono, "album version") does not count.
- **Why (owner's agent):** Gould's Aria of 1981, asked for by name, became the one of the 1950s without a word. The text to take elsewhere dropped "(1981 Version)" as well, so the mistake would have been made a second time there.
- **And:** a song put "after" one that the same edit takes out stands in its place, songs named by an agent are read back to it, and everything is looked up before anything is changed.

### D132. A playlist has a key, and is private until it is shared
- **Choice:** whoever makes a playlist gets its key, 16 characters nobody can guess. It is kept on the device and in the account, and travels behind the `#` of the link an assistant gives, which no server sees in an address. Without the key a playlist is closed, or open to listen, or open to work on, as the maker has set under Share. What was asked for and what was said is never shown to anyone else.
- **Why a key and not the account:** it works for people without an account, it lets an assistant in without giving it more than this one playlist, and a link opened in another browser on the same phone still opens (the app on the Home Screen and the browser do not share a sign-in).
- **Why private at first (owner):** people and their agents write private things into descriptions.
- **Playlists from before** have no key: whoever has the address can do everything, as when they were made. Their maker can close them under Share, which gives them a key.

### D133. An assistant signs in, once, and only for playlists
- **Choice:** the connector works without an account. Two of its tools need one, `keep_playlist` and `my_playlists`, and calling them makes the assistant ask its person to sign in. From then on every playlist the assistant starts or changes is in the person's list by itself. The sign-in is a small one of our own (`worker/connect.js`, OAuth 2.1 as the protocol asks for it), and the database keeps only hashes of its keys (`db/016`).
- **Why our own and not the accounts service's:** that one hands out a key that can do whatever the person can, their e-mail address inside, and in the owner's case the keys to Admin. Ours can find, open and keep playlists and nothing else. It also needs no switch in the dashboard of either project.
- **Why not sign in at the start:** the playlist comes first. Nobody has to have an account to try it.
- **How long:** a key lasts a day and is renewed by itself; a connection that is not used for 180 days ends. The person can end it in Settings.

### D134. Asking Claude from the app
- **Choice:** under "New playlist" the person says who makes it, this site or their own assistant. The playlist exists here from the first moment and waits. Either a new chat opens with the message filled in, or, once a task has been set up at Claude, its run starts by itself, for a new list and each time one is sent back.
- **Why not events:** the protocol has had a way for a server to push news to an assistant since autumn 2026 ("MCP events"). Claude's apps do not take events from connectors yet; only ChatGPT's work chats and a test version of Claude Code do. When they do, this is the way to reach the very chat a playlist was made in (roadmap 3.23).
- **The task's address and token** stay on the person's device. A page may not call Claude's address itself, so our server passes the call on; it can reach only that kind of address and writes nothing down.
- **Not known:** how long a run takes to start. The owner sets his up himself, because the token is shown only to him.

### D135. One editor, in the app and in the chat
- **Choice:** the list is changed by hand with the same piece of code in both places (`shared/editor.jsx`), given each place's own signs, menus and player. In a chat it asks for the whole screen, because on a phone the chat keeps every upward stroke of the finger for itself.
- **Why (owner):** what he could do in the app he could not do in the chat.

### D136. Agents say what went wrong
- **Choice:** a tool `report_problem`, and a line in the guide that asks for it. The reports are in Admin, Inbox, beside songs asked for and mistakes found; the lead reads the open ones at the start of a session and settles them. Addresses of playlists and of people are taken out before anything is stored, and agents are told not to write about the listener.
- **Why (owner):** his agents found faults nobody else had seen, and he had to carry them over by hand.

### D137. No dictation of our own
- **Choice (owner):** the keyboard of a phone has a microphone, which works in every field here.

### D138. How songs are heard is chosen, and said before the first note
- **Choice (the owner's idea):** one control with Auto, each service that plays here, and Preview. It stands in the playing card and behind the line under every list's buttons, and shows how many songs of that list each way plays. Auto plays the whole song where the device can and marks the rest "Preview". A single service plays only what it has: the others stand back in the list and are passed over, and one that is tapped says so and offers its preview.
- **Why:** whole songs fell back to previews almost without a word, and the only way to learn what a list could do was to play it through (owner, 24 December).
- **Which services:** on a phone YouTube alone. Spotify gives phones thirty seconds, members included, and Apple's player ninety, and neither goes on by itself in a way the page can steer. In Safari on a computer Spotify is left out as well: its player chooses thirty seconds whenever the browser is Safari or the device a phone (read in its own script on 24 December 2026), and elsewhere whenever nobody is signed in, which the page then says. The app looks at the device and offers only what works there; the others are one tap away under "Open in…".
- **Before anyone has chosen:** the globe plays previews, which start at once and without a window, and the first list that is played turns the setting to Auto. Auto counts on Spotify only after Spotify has played a whole song in that browser.
- **Closing the service's window** stops the music and leaves the choice as it was.
- **"Preview" and not "30 s":** it is the word on the control, and thirty seconds beside a title could be the length of the song.

### D139. Three dots, for those who want them
- **Choice (owner):** a setting, off at first, shows beside every song which services have it: YouTube red, Spotify green, Apple Music white, or black on a light page. Each has its own place in the row.
- **Why not Apple's own red:** at this size it cannot be told from YouTube's. The fixed places are for people who do not see red and green apart.

### D140. Every list can be taken along
- **Choice:** "Open in…" stands under the buttons of every list: genres, chapters of the history, places, artists, loved songs, the library under a filter, playlists. YouTube takes up to fifty videos in one address (`watch_videos`), without an account; Apple Music and Spotify go through TuneMyMusic (D98).
- **Why (owner):** the first version could do this for a genre, the second only for playlists.
- **Not documented by YouTube:** the address has worked for more than ten years and is on no page of theirs. If it stops, TuneMyMusic is the other way there.

### D141. A song has one menu
- **Choice:** the same menu wherever a song stands; a playlist adds "Comment" on top. "Open in…" lists every service, and says where it would only be a search. The menu had been written twice, and the rows of a playlist on a phone had none.
- **Apple's links lead into the listener's own store.** The page asks our server which country it is in (`/api/where`, answered and forgotten), because a link without a country goes to the American store, where a song may have another number or none. On a Mac a web address of Apple Music stays in the browser, so the app has a line of its own (`music://`).

### D142. Videos nobody has asked YouTube about
- **Found:** of the first fifty songs of each genre 28% had a video, in the typical genre 4%. Open catalogues knew videos for 168,000 more songs, held back because only 43,000 had been checked with YouTube when that check ran out of time.
- **Choice:** they are shown. Of 45 taken at random YouTube had all 45. When it refuses one, the player tries the next best video of the same song, then the preview, remembers it on the device, and counts it (`refused` in the usage log), so that the library can drop it.
- **And taken out:** 205 confirmed videos on YouTube's page of another artist ("Somebody - Topic"), which were covers.
- **Spotify's numbers** come from ListenBrainz, which matches recordings to services in the open.

### D143. No row is guessed at
- **Found (owner, in Safari on a Mac):** the foot of a genre page flickered. Rows out of sight were not drawn and counted 14 points too tall, so the page changed its height while it was scrolled, and a list in two columns moved songs from one to the other.
- **Choice:** all rows of a list are drawn. Lists of thousands draw only what is near the screen, at a height that is known. The checks on a new layout are also run in Safari's engine (`python3 -m playwright install webkit`).

### D144. A welcome is not a door
- **Choice:** no page stands before the music. Signing in is asked for where somebody has something that would be lost with the phone: a playlist they have judged, the third loved song, the page of loved songs, and the front page on coming back, in one line that says what would be lost. A no counts for that place for good.
- **Why:** see the vision of 24 December. The owner agreed to do without the page and worries about the number of sign-ins, so the numbers decide: Admin shows how many were asked, where, and how many signed in. If that stays low with real visitors, the page is the next thing to try.
- **Coming back is counted by device, without a name:** the device keeps a number, the visit says it, and nothing says whose it is. First visits are the devices, second visits the ones that came back (`db/017`).
- **Open question:** what share is good. There were 49 visits without an account in the first weeks, too few to measure anything against.

### D145. What people played tells which video is the song
- **Found:** after D142 still only half of the first songs of a genre played whole, and "Us and Them" was among those without a video. Catalogues list what somebody wrote down; nobody writes down everything.
- **Choice:** ListenBrainz publishes every listen people have shared (CC0). Those from YouTube Music and Spotify name the video or the number beside artist, title and length. The whole file, 115 GB, is read once as it arrives (`tools/library/38_listens.py`, `listens.c`), and what is kept is which video and which number our songs were played under, and how often. Who listened, and when, is neither read nor kept.
- **Which one is taken:** what YouTube has confirmed stays. For the rest a video that many people played as this song beats one that somebody linked to a record, and a live take, a remix or a wrong length falls behind.
- **What came of it:** 357,000 songs with a video, up from 223,000 (64 in 100), and 483,000 with a number at Spotify, up from 312,000 (86 in 100). Of the fifty songs a genre opens with, 36 play whole in the middle genre, up from 18. Nearly every song many people know has a video; among the least known it is one in ten.
- **Where it is still thin:** the charts of India (16 in 100), mainland China (23), Hong Kong and Israel (28), Japan (44) and Taiwan (54). Few people there share what they play with ListenBrainz.
- **What it costs:** two hours and a half of one computer, twice a year with the rest (4.8).

### D146. A page loads what is on the screen
- **Found:** the globe read a decade of 26 countries, 1.3 MB, to show 26 small pictures, and again at every new decade. The front page read fourteen such files for a row of which two cards can be seen, and showed no year until its own songs had come.
- **Choice:** the build writes one file a year with those 26 songs (`y/<year>.json`, about 6 KB) and puts the picture of each moment into the first file. Cards further along a row, and rows further down, load when they come near. The year and the place stand there at once.

### D147. A year counts only with a witness
- **Found (the owner's playlist agent, 23 December):** "Work Out" of 2011 stood in 2001. Looking for its kind: about one song in forty had a year that nobody had given it. A label dates an old record by the start of a career or by 1 January 1950; a duet took the year in which one of the two sang alone; a cover took the year the song was written; and a tape that three people had in 1998 counted before the album everybody knows.
- **Choice:** Apple's date alone no longer makes a song older. It has to agree with a chart, a recording session, Discogs, Wikidata or a release at MusicBrainz, and falls when two others agree on a later year (`tools/library/40_right_years.py`). A song everybody knows from 2000 stands there, although a demo of 1998 exists.
- **Where nobody knows the year the song has none.** It is found by name and by artist, and stands in no year.
- **By hand:** `data/right_year.json`, with who says so.
- **Left alone:** where only MusicBrainz speaks for a later year, and that may be a reissue. About 5,000 songs, most of them from before 1980.

### D148. A name is not a person
- **Found:** the rapper Dave, born in 1998, had a hit in France in 1975. Charts name an artist and no number, and the library had one Dave.
- **Choice:** a song whose title no catalogue has under its artist, and MusicBrainz has under another of exactly that name, moves there, and the artist is added if need be (`39_namesakes.py`). What no catalogue settles is in `data/same_name.json`.

## 23 December 2026, later the same day: finishing it with the owner

He used the test site on his phone all day and wrote what he met. The rounds are in `releases/notes.json`, his words in the vision file and in Admin, Review.

### D94. One player for the whole visit
- **Choice:** YouTube's or Spotify's player is made once and kept (`core/whole.js`). It moves between the playing screen and a small window, and every play button on the site steers it and shows what it is doing. A song the service lacks, or whose owner allows it nowhere else, plays its preview, and the list goes on.
- **Why (owner):** opening the list stopped the music, a song without a link stopped the list, and the buttons could not tell whether anything played.
- **What the services demand:** YouTube wants its picture at least 200 by 200 points and in sight, so the window never disappears while a video plays.
- **Apple Music:** its embedded player takes no orders and says nothing, so the site no longer pretends to steer it. Whole Apple songs one after another need Apple's developer programme (roadmap 8.5).

### D95. An iPhone looks songs up by number
- **Choice:** the app never uses Apple's search. It looks up an artist's or a song's number, and the server answers searches from the library and Deezer.
- **Why:** Apple answers a search from an iPhone with an address only its own app can open, and refuses most searches that come from a server. Lookups work from both. This was why songs had no sound on the owner's phone and played on a computer.

### D96. A list need not follow a life
- **Choice:** a request is a life or a theme. A theme (a mood, an occasion, a subject) becomes two to five sections in the order they play. The model may think of songs by name; each is looked up, and only what exists is offered. The library adds its own candidates from many countries, and the model then puts the sections together from numbers.
- **What it changes:** D82 said the model never names a song. It may now propose one, and it still never writes one into a list: title, artist and year always come from a catalogue.
- **A subject is the library's word:** for Christmas or trains the songs come from what the library has on them, and a song whose title does not say so is marked for the model as doubtful. On the first try the model invented a dozen Christmas songs, and the rest of the list was the hits of the year.

### D97. The order is the listener's
- **Choice:** under Edit the whole playlist is sent as it should stand (`layout`): sections, and songs in them. The agent may order for the best flow when asked, and changes no songs then. In a review it leaves the order alone.
- **Why (owner):** by year is one order among several, and a list for an evening wants another.

### D98. TuneMyMusic first, Spotify's AI second
- **Choice:** taking a list to a service copies one song a line and opens TuneMyMusic, which builds exactly that. The prompt for Spotify's own AI stays as the second way.
- **Why (owner):** Spotify's AI writes remarks of its own under every song. The first version had this export and the rebuild had dropped it by mistake.

### D99. What is not placed is counted in Admin
- **Choice:** 497 styles are known by name and wait for their place and year. The count and the list are in Admin, Songs. The public pages show the 687 that are placed.
- **Why (owner):** the pages stay uncluttered; he wants to see the count.

### D100. Long lists fold
- **Choice:** genres by style or by area, places by part of the world, closed until tapped, with the open ones in the address so that going back finds them. A filter shows its matches without groups.

### D101. Three shapes of screen
- **Choice:** wide (a computer, a tablet), tall (a phone) and flat (a phone on its side). A flat screen keeps the phone's layout and sets things beside each other.
- **Why (owner):** a phone on its side was given the desktop site.

### D102. Countries drawn from one source
- **Choice:** the colour of a country and its outline come from the same file (`tools/earth.py`, Natural Earth), and long straight borders get a point every two degrees.
- **Why (owner):** Russia ran round the pole, Antarctica had a hole, and the 49th parallel was straight for one and curved for the other.

### D103. Discogs for years and videos
- **Choice:** Discogs' monthly file (CC0) is read beside MusicBrainz, and artists are matched by the links MusicBrainz keeps, not by name. Its year is taken when it is earlier than a chart's or a reissue's, or when it agrees with the charts and Apple against a demo; not when MusicBrainz and Apple agree on ours.
- **Why:** the two give the same year for three songs in four. Where Discogs is five years earlier or more it is nearly always right (Another One Bites the Dust stood in 1998). Where it is later it is mostly wrong.
- **Left:** an album can bear a song's name before the song is out, so a few years are now too early.

### D104. An artist is from where they were born, when they live in a haven
- **Choice:** for artists MusicBrainz files under Switzerland, Monaco and a dozen like them, the place of birth counts.
- **Why:** Tina Turner was a Swiss singer and Shirley Bassey a Monegasque one.

### D105. A Christmas song is a style of its own
- **Choice:** songs that Apple files under Holiday, or whose title says Christmas in one of a dozen languages, carry that mark whatever else they are. No list gets one unasked. The ones that Apple files wrongly are named in `data/not_holiday.json`.
- **Santa:** the word means Christmas in English and a saint in Spanish, Portuguese and Italian, so a title with it counts only when the artist is not from where those are spoken.

### D106. The course is told three times
- **Choice:** beside the usual account there is one told from China and one told from Africa, in nine chapters each, every chapter naming the articles it rests on. All are at the same address, one tap apart.
- **Why:** the usual account runs from the European court to the American studio. Seen from Shanghai the century has another middle, and seen from Kinshasa the records from Cuba were music coming home.

### D107. Files are read by a helper with an allowance of its own
- **Choice:** the library's files, and the questions to Apple and Deezer, go through `files.js`. Each call to it is a piece of work of its own. Questions of the same moment are put together, one that fails is asked again up to three times, and one that keeps failing is an error in words.
- **Why (owner):** his agent sent about 40 searches at once and most came back "Nothing found", The Weeknd among them. One piece of work may open 50 files, and a Desk that answers many callers at the same moment does it all on one allowance. The old code took the refusal for an empty answer.
- **Measured:** 40 searches at once on the test site answered 5; through the helper all 40, in about two seconds.
- **The rule behind it:** "not there" and "could not look" are different things to say. An agent acts on the first.

### D108. Where an artist is from, when the catalogue is wrong
- **Choice:** `data/home.json` names artists whose place of birth counts instead of the country MusicBrainz gives (Rihanna, Thomas Mapfumo), and a few whose country we state ourselves. A band named after a person takes that person's country, so the Oscar Peterson Trio is Canadian.
- **Not done:** birthplace for everybody. Many artists belong to where they grew up or worked, and MusicBrainz is right for them.

### D109. The first year is the year one could first hear it
- **Choice:** a song first out on an album has the album's year, not that of the single taken from it later. A year from 1985 on that stands alone years before anything else of the artist's gives way when Discogs and Apple agree on a later one.
- **Why (owner):** J. Cole's "Love Yourz" stood at 2016 and "Work Out" at 2001. Both came from rules, so 58 and 8 other songs were wrong with them.

### D110. A song nobody has labelled takes its artist's style
- **Choice:** when four in five of an artist's labelled songs carry one genre, the unlabelled ones get it too.
- **What it costs:** a rare song in another style is filed under the usual one.

### D111. A story names what it rests on
- **Choice:** each genre story lists the Wikipedia articles it was written from, and the page links them.
- **Why:** 121 stories are more than anyone will check. A reader can.

### D112. Whom the library takes in
- **Choice:** the most listened to of every country, and whoever has more than 4,000 listeners on ListenBrainz in the West or 1,000 elsewhere (before: 9,000 and 2,500). Film composers, pianists of our time, dance bands and musical comedians are in. Orchestras, choirs, conductors and composers born before 1890 are not, because what they play is known by the work, not by the recording.
- **Why:** the site's own agent asked for Yiruma, Vulfpeck and Jacob Collier and the library had none of them. The old rule left out everyone filed under "classical" or "composer", Joe Hisaishi among them.

### D113. A song by several belongs to all of them
- **Choice:** the credit on the record decides (MusicBrainz), in its order, and tells guests from main artists. "Fairytale of New York" is found under Kirsty MacColl too. Whoever sings beside someone we have gets an entry of their own.
- **And the reverse:** an artist's list at Apple or Deezer also has other people's songs with the artist as a guest. Such a song no longer counts as the artist's own. Lil Wayne's "Mirror" had been taken for Bobby V's and was lost with it.

### D114. Genres of one country, from Wikidata
- **Choice:** who plays bikutsi, klapa or tecnobrega comes from Wikidata, and from the artists that the genre's own Wikipedia article links to, if they are from where it is at home. It is used for genres of one country or region only.
- **Why:** no listener tags them, so 48 genres in the tree had no song.

### D115. The library in parts
- **Choice:** the page gets the 50,000 best known songs with their artists first, and the others in files of 150,000. Search in the page starts with a third less to load. The agent has a second file for each large genre, with less played songs of every decade.

### D116. Completeness is measured from outside
- **Choice:** besides our own list of expected songs, the library is held against every song that has an article in eight Wikipedias or more (`tools/library/27_famous_songs.py`). What is missing is added by name.
- **Why:** a list we write ourselves has our own gaps in it.

### D117. A song the world writes about is always in
- **Choice:** a song with an article in eight Wikipedias or more is taken whatever its listener count, when singer, title and year agree with ours.
- **Why:** 1,287 of the 1,613 famous songs we lacked had been read and then left out, because their artists have forty better known ones. Pink Floyd's "Echoes" was one.

### D118. What a title says about the recording is not part of the song's name
- **Choice:** "(single version)", "(2004 remaster)" and "(12″ mix)" are cut from a title. A live take, a remix or an instrumental is another recording and is not taken, unless the words belong to the name.
- **Why:** the old rule threw out every title with "live" in it, "Live Forever" and "Who Wants to Live Forever" among them, and "Enjoy the Silence" for its silence.

### D119. An artist goes by many names
- **Choice:** a name that charts write in their own way (瑪丹娜 for Madonna, Mari Amachi for 天地真理) is looked up among the other names MusicBrainz and Wikidata know, and counts as that artist when at least one song agrees (`tools/library/28_other_names.py`). Where MusicBrainz does not say where an artist is from, Wikidata is asked (`29_homes.py`).
- **Why:** 3,045 artists stood apart from the catalogue, without a country, and some of them were Madonna, Eminem and Britney Spears.

### D120. What gets a place in the tree
- **Choice:** a style gets a place when an article says where and when it began and what it came from, and when it is an ancestor or a turning point (minstrel songs, guaracha, spiritual jazz) or many of our artists play it (instrumental hip hop: 339 of them). 101 were placed that way on 23 December, each with the page and the words it rests on. A start year that the page does not name is marked as an estimate.
- **Left:** 371 names, small branches of genres that have a place. They are listed in Admin, Songs.
- **Why:** tags such as "art pop" and "experimental rock" had nowhere to go, and the stories of samba, son and ragtime lacked a parent.

### D121. Listener counts are not the whole world
- **Choice:** three sources besides them say who belongs in the library. Singers and bands with an article in twelve Wikipedias or more get twelve songs at least (`31_famous_artists.py`). For 60 countries and 70 genres that stayed thin, artists were named by hand and looked up (`add_artists.py`). Every genre has the songs that show it, chosen by name (`tools/genre_songs.py`).
- **Why:** ListenBrainz's listeners live in Europe and North America. By their count Farid al-Atrash earned six songs and Layal Abboud none.
- **What a name in a list may do:** it only says whom to ask for. Title, sound and year come from the catalogue, and an artist is found by number or by name and country together. Lists read like a catalogue and are not one: a few names led to somebody else's songs and were struck after reading what came back.
- **Settled by hand, with a reason beside each:** `homes.json` (two artists whom no catalogue places right), `not_genre.json` (labels that mean somebody else), `not_holiday.json` (songs that only sound like Christmas), `same_song.json` (one song under two titles).

### D122. A song that exists only from a stage is a song
- **Choice:** where an artist's best known recording is a live one and no studio take exists, it is taken (`30_live_songs.py`), under its plain title. A live take beside a studio one is still left out (D118).
- **Why:** sertanejo and pagode are recorded on stage. By the rule against live takes, half of Brazil's hits of the last fifteen years were missing.

### D123. The concert hall, by the work
- **Choice:** works with an article in ten Wikipedias or more, and pieces anyone would ask for, each with the recording people play most (`32_classics.py`). The composer stands first and the players second. The year shown is the one it was written or first played, and never one after the composer's death.
- **What it changes:** D112 left composers of old out, because what they play is known by the work. Now the work is what is recorded: `work` is its number at Wikidata and `written` its year.
- **Found by its short name:** "Moonlight Sonata", "Para Elisa" and "Requiem Lacrimosa" lead to the long title on the record.
- **What it is not:** a guide to interpretations. There is one recording of each, chosen by how much it is played.
- **Not known:** the year of about one in eight. They stand without one.

### D124. A label has to go with the rest
- **Choice:** a genre that hardly ever goes with the way a song is filed as a whole is taken off it, and genres of the concert hall stay with the concert hall (`styles.py`: `drop_odd`, `concert_only`).
- **Why:** listeners' tags name a mood or a joke as often as a style. "Opera" stood on Savage Garden and "minimalism" on Mariah Carey, and the first songs shown under a genre are the best known ones, so one wrong tag on a famous song spoils its page.

- **23 December, evening:** two more rules of the kind. A single is filed by its remixes, so "Easy Lover" was house and "Beautiful Day" trance: such a label goes from a song that is not filed as dance music, when the artist hardly makes any (`remixed`, 1,228 songs). And Afrobeat had become the word for anything African with horns: it stays with Nigeria and its neighbours, and with bands overseas who play little else (`afrobeats`, 338 songs).

### D125. One song, one entry
- **Choice:** a song that stands under two titles or two names becomes one (`33_twins.py`): the short name and the full one, a new recording and the one everyone knows, a reading and its own script, a guest's copy and the singer's. What the one that goes had, the one that stays receives. Its old key leads to the new one.
- **Why:** every catalogue keeps each pressing, spelling and mix apart. About 3,460 songs stood twice, the famous ones most often, because they were issued most: "Sweet Dreams" beside "Sweet Dreams (Are Made of This)".
- **Left alone:** two that lie more than three years apart, unless one is far better known; they may be two songs. What a rule cannot tell is in `same_song.json`.
- **23 December, night:** two songs with one number at Deezer are one recording, and belong to everyone Deezer names on it. That joined 640 more, "Boulevard of Broken Dreams" and "Flashdance" among them. 103 artists who stood twice became one (`same_artist.json`): the band and its singer, two spellings, a former name.

### D130. Two artists of one name
- **Choice:** where two artists share a name, the number a recording has at Deezer says whose it is, if MusicBrainz lists the title under that one too, or if the year of the song lies outside the life of the one who has it. What neither settles is written down by hand (`same_name.json`).
- **Why:** songs found by name went to whoever came first. "Mercy" stood under another Duffy, "Some Nights" under a Finnish Fun, and "Bad Habit" under the saxophonist Steve Lacy, who died in 2004. 73 songs went to their owners.
- **What Deezer alone does not decide:** it mixes namesakes too. By its word "End Credits" would have gone to the Plan B of Puerto Rico.

### D126. A rebuild may not lose songs
- **Choice:** `tests/data.py` compares the library with the last commit, and fails when more than one song in a hundred is gone without a successor. `35_put_back.py` brings songs back from any commit, after asking MusicBrainz's tables whether the artist made them.
- **Why:** the rebuild of 23 December lost 20,451 songs, and no test said so. About a hundred artists had lost their number at Apple, and with it the list of their songs: My Chemical Romance went from 59 songs to 16.

### D127. Neighbours are those who hear the same
- **Choice:** countries are grouped only where they share a language or a radio. Poland, Hungary, Romania, Bulgaria, Vietnam, Cambodia, Myanmar and the Philippines stand alone. Where such a country has no chart, the world's hits help out, and never the songs next door.
- **Why:** a life in Manila was given songs from Bangkok and Phnom Penh, which nobody there could sing.

### D128. Wikidata's year gives way by one
- **Choice:** when Wikidata puts a song exactly one year before MusicBrainz, MusicBrainz's year stands.
- **Why:** Wikidata often gives the year of recording. "Killer Queen" stood at 1973 and "All Along the Watchtower" at 1967; 381 songs were moved.

### D129. The site stops before the allowance does
- **Choice:** the units of model time are counted over the last 24 hours, 600 are held for a list before it starts, and what it did not use goes back. The live site may use 7,000 in 24 hours and each test site 2,500, of the account's 10,000. After that lists are made by rule.
- **Why:** on 23 December testing went over the 10,000 at 12:35. The provider's pages say the allowance returns at 00:00 UTC, and the account's own page showed 0 used after it, yet every question was refused all evening. Many others report the same since the summer; the one who timed it was let in again about 24 hours after the last use.
- **Not known:** whether the lock runs from the first use or the last. Staying under the limit makes it no matter.

## 23 December 2026: the site rebuilt

The owner's request is in [`vision/2026-12-23-listen-and-agent.md`](vision/2026-12-23-listen-and-agent.md). He gave a free hand with the code and the database, with a checkpoint in git.

### D71. Rebuilt, not repaired
- **Choice:** a new app beside the old one, and the old one removed when the new one covered it. The old state is the branch `checkpoint/2026-12-23`.
- **Why:** the first version was one 2.5 MB page whose main act was to write a prompt for Spotify. Sound in the page, playlists that can be judged and sent back, and a library four times as large each needed a different foundation.
- **What it cost:** tests, tools and habits of the first version were rewritten or dropped (D88, D89).

### D72. Preact, one address per screen
- **Choice:** the app is written in Preact with JSX, and every screen, place, genre, song and playlist has an address of its own (`/place/BR/1972`). Old links with a `#` or `?` are sent on to the new ones.
- **Why:** Preact is 5 KB and reads like React, which most developers and agents know. Addresses make the back button, sharing and link previews work without special cases.

### D73. The library in small files
- **Choice:** `tools/site_data.py` cuts the library into about 6,500 files, loaded as a screen needs them, under an address that changes with the library.
- **Why:** 167,000 songs in one file would be 35 MB. Files cost nothing to serve and are kept by the browser.
- **Not known:** Cloudflare allows 20,000 files; the way songs and artists are grouped (2,048 groups each) leaves room for about a million songs before the files grow uncomfortable.

### D74. Songs come from open data by script
- **Choice:** the MusicBrainz dump for who, where and when; Apple and Deezer for artwork, previews and today's plays; ListenBrainz for listeners; Wikipedia's lists for charts. No model writes or reads a song.
- **Why:** in one night the library went from 42,000 to 167,000 songs with sound and pictures. Helpers reading pages had taken a month for the first part and the cost was the reason for the pause.
- **What it gives up:** a source quoted for each song. Chart entries still name the page they were read from. A song in "Made there" rests on MusicBrainz's word for its artist's country and first year.

### D75. How well known a song is
- **Choice:** a number from 0 to 100 mixing Deezer's plays, ListenBrainz's listeners, how often it was reissued, its place in Apple's list for the artist, and its time on charts. For artists from outside North America, Europe, Australia and New Zealand the first two count for less and Apple's order, the artist's following and the charts for more. Songs with Christmas in the title count for less than half their plays, because the counts were taken in December.
- **Why:** ListenBrainz's listeners are mostly Western and fond of metal; on its numbers alone, a Finnish band outranked every star of Cairo.
- **Its bias:** it says what is streamed today. Old music, and music from places that stream little, stands lower than it deserves. The About page says so.

### D76. Genres only where a tag names one plainly
- **Choice:** a song gets at most three genres, from listeners' tags on MusicBrainz that name one of ours outright, or a broad tag when the place and the year leave a single possibility. 102,000 songs have one; the rest have none.
- **Why:** a wrong genre is worse than none, since it puts a song in a list it spoils.

### D77. One song, one record
- **Choice:** songs by the same artists with the same title, spelling aside, are one record, and so are artists that MusicBrainz knows as one. Credits that name several acts are split between them.
- **Why:** duplicates hid famous songs and split their charts and plays. "Here Comes the Sun" was in the first library three times and could not be found.
- **An exception:** when two artists charted with the same song at the same time and a list names both, as with "This Is My Song" in 1967, their versions stay apart.

### D78. A name most visitors can read comes first
- **Choice:** an artist with a name in Latin letters on record is shown by it, with their own spelling as the second name. Search finds both. Titles stay as they were released.
- **Why:** a visitor who cannot read 鄧麗君 may well know Teresa Teng.

### D79. A year without a chart shows its neighbours
- **Choice:** countries that hear much the same music are grouped by language and region (25 groups). A place with no chart in a year gets a third list, "Heard around it": what the group was playing and what crossed most borders. The page says what it is.
- **Why:** made there is not the same as heard there. In Antofagasta in 1999 people heard Maná and Shakira as much as anything Chilean.
- **Not known:** how alike the groups really are. They are the lead's judgement.

### D80. China's year lists count as juries, not as charts
- **Choice:** the mainland's lists (awards, a radio jury, the Spring Festival Gala) weigh about a third of a sales chart when the agent chooses, and about half of a mainland listener's songs come from Taiwan and Hong Kong.
- **Why:** on 15 December the first version's list for a listener born in 1995 shared one song of forty with the list the owner and the lead worked out by hand.

### D81. A playlist is a room, and its link is its key
- **Choice:** each playlist is an object at Cloudflare with its own small store. Whoever has the address can open, mark, send back and delete it. Addresses are twelve random characters and search engines are told to leave them alone.
- **Why:** it needs no account, works for a father who is sent a link, and lets an agent and a listener look at the same thing at the same moment.
- **The risk:** someone who passes the link on passes on the right to change it. Accepted, as with any document shared by link.

### D82. The model never names a song
- **Choice:** the site's agent reads the request, picks from numbered candidates, and reads reviews. The engine finds the candidates. When the model is not available the engine finishes the job by rule.
- **Why:** asked to recall songs, models invent titles, years and pairings. Given a list, they choose well.
- **The model:** `gpt-oss-120b` at Cloudflare, with the smaller `gpt-oss-20b` behind it, inside the free allowance. It was the best of those offered there at reading a life from a paragraph and answering in the form asked for.
- **Later the same day:** for a list that follows no life the model may propose songs, and only what a catalogue has is offered (D96).

### D83. A note only when it answers the brief
- **Choice:** the line under a song is a fact from the library ("No. 1 in Hong Kong for 5 weeks, 1991 · age 31"). The model may add a few words only if they speak of something the request said, and a script drops the rest.
- **Why:** left free, it invented memories: a first dance, a summer.

### D84. Nothing newer than the years asked for
- **Choice:** a thin year is filled from earlier years, the neighbours and the world, never from later years. For someone who moved at fourteen or older, a third of the candidates after the move come from the country they left.
- **Why:** a list for Manila in 1965 had a song from 1974 in it. And people who move as adults keep up with the music of home.

### D85. Outside agents work through a connector
- **Choice:** `/mcp` speaks the Model Context Protocol in its 2026 form and the older ones, without sign-in, with ten tools. The playlist can also appear inside the chat as a small app.
- **Why:** it is what Claude, ChatGPT and others use for connectors, so one address serves all of them.
- **Limits:** twelve new playlists or reviews a minute from one address.

### D86. Where the sound comes from
- **Choice:** previews from Apple first, then Deezer, straight from their servers with a link back. Whole songs only in the services' own players, inside the page: YouTube, Apple Music, Spotify.
- **Why:** previews work for everyone at once, and half a minute is enough to judge a song by. Playing whole songs in our own player needs a paid developer account at Apple, or falls under Spotify's limit of five users for small apps.
- **The risk:** Apple allows previews to promote its store, not as entertainment in themselves, and a page that plays one after another is at the edge of that. If Apple objected, Deezer's previews would take over. What each service allows, with sources, is in [`research/2026-12-23-playback.md`](research/2026-12-23-playback.md).

### D87. What people tell us waits for the owner
- **Choice:** songs asked for and mistakes reported go to lists in Admin; nothing enters the library by itself. Verdicts are counted by song and place without a name or a comment.
- **Why:** anyone can send them, so anyone could spoil the library.

### D88. What was dropped from the app
- **The tunnel** (a flight through time): the globe and the tree do its work and people understand them.
- **The traveller and discovery journeys:** spinning, and asking the agent, do both better.
- **Remastered or as recorded:** the services have the versions they have.
- **The filter bar** with its slots, any-of and all-of, and three degrees of rigour: replaced by plain lists with a country, years and a genre.
- **Ideas, voting, trip feedback:** replaced by songs asked for, mistakes, and verdicts.

### D89. Helpers and synthetic listeners retired
- **Choice:** the daily helper, its queue, the listener tests and the research state per scope are gone. What they produced is in the library.
- **Why:** 263 flags raised by synthetic listeners held 85 real faults and 166 wrong ones (D70), and every playlist judged by a person now says more. Open data covers in a night what helpers covered in weeks.

### D90. One plan
- **Choice:** `ROADMAP.md` is the plan, drawn in Admin. The GitHub issues and milestones that mirrored it are closed. Issues are for people who find a fault in the code.
- **Why:** two copies of a plan disagree.

### D91. Builds are not scarce
- **Found:** Cloudflare's free plan gives 3,000 build minutes a month and a build takes about two. The rule of one push per review round came from a belief that they were few.
- **Choice:** push to the test site whenever something is worth seeing.

### D92. The site does not name its host
- **Choice (owner):** pages, the plan and the release notes that the site publishes do not name who hosts it or keeps its accounts. The build replaces the names and a test checks.
- **Not solved:** the site's address and the public repository both show it. A domain (roadmap 8.4) and a private repository would.

### D93. A missing file is never remembered
- **Found:** a file that did not exist was answered with "keep this for a year", so a browser that asked during an update could have been left with an empty library.
- **Choice:** missing files are answered by the Worker with "do not keep", and an open page that misses one asks whether the site has moved on, then loads itself again.

## Before 23 December 2026: the first version

These entries are kept as they were written. Many speak of code, tools and folders that no longer exist (`work/`, `tools/ingest.py`, the filter bar, the tunnel); they are in the branch `checkpoint/2026-12-23`. Those that still hold: D1 (no made-up data), D7 and D54 (what counts as heard), D9 and D10 (what is a genre, sub-genres), D36, D59, D66 to D68 (where the chart lists came from).

### D46. Release notes the owner can mark, in place of explanations in chat (owner, 28 Nov)
- **Owner:** repeated pushes each came with a full explanation in chat that he then had to read twice. He wants release notes in the repository and a place in the test site's Admin to review them: everything he asked for that a push addresses, part by part, with what to look for and test, and a way to set a status and comment on each. Chat is for important questions.
- **Choice:** `docs/releases/notes.json` holds rounds of items (asked, done, to check). The build writes it beside the page; Admin, Review (test site only) shows it. His mark (not looked at, OK, needs work, later) and comment per item are rows in `review_marks` in the dev database, owner only (`db/010`). The lead reads them by query at the start of a session and before a push.
- **Why the marks are in the database and the notes in a file:** the notes are the lead's and belong with the code; the marks are the owner's and must survive a rebuild.
- **Not known:** the write path has only been run against the test stub, not with the owner's real account.

### D70. The first Made there listener screening (lead, 9 Dec; H44)
- **What it is:** a screening by Sonnet listeners with Opus look-ups, not a registered listener test. Scores (China 4.6, United States 7.1, Indonesia 6.9, Nigeria 6.4, Brazil 5.6, Mexico 6.5 out of 10) are recorded, not used as results. Of 263 flags, 85 were right and 166 wrong: the listener mostly did not know documented hits.
- **Fixed:** in Made there, a short list was filled with songs of genres born elsewhere (China 1988: Teresa Teng, Lo Ta-yu, Li Xianglan). Only genres born in the place now fill a Made there list; their hand-picked songs are by artists of their home. 11 release years corrected or added where H44's checked quote states the year (`work/2026-12-09-H44-fixes/`); two duplicates this revealed were merged.
- **Not applied:** six year findings whose quote does not state the year (Kemarin, Mangu, Monolog, Barulho do Foguete, Leão, Lose Control); the credit fixes (Anitta on "No Chão Novinha", "Jacson Seran", "Muchacha bonita", the D'Alessio and Nada record); the dead sources. They stay in `work/2026-12-09-H44/flags.json` for a lead pass.
- **Answers to H44's questions:** (1) Not intended; fixed as above. (2) East Wind's year is checked first (H53) and, if the ceremony honours the previous year, the mainland lists are rebuilt one year earlier. (3) The United States 2026 list is 2026's weekly number ones; songs released in 2024 that led the chart in 2026 were heard in 2026, and that is what a year list says.
- **What the listeners agree on, unchecked:** China's lists lack Hong Kong and Taiwan pop, internet songs and short-video hits; every country lacks regional, religious and street scenes. These are leads for research, not findings.

### D69. The genres H51 proposed (lead, 9 Dec)
- **Accepted** (evidence check rerun by the lead: 104 of 104): Finnish, Polish and Dutch hip hop; contemporary laïko; new folk song (新民歌); pre-war Vietnamese song and nhạc trẻ; sierreño; easy listening; tropipop; dance-rock. They join H48's 13 on the lead's genre branch, shown to the owner before any push.
- **As built** (local branch `lead/genres-h48-h51`, together with H48's 13 records, redone on today's `dev` through `work/2026-12-06-H48-add/` and `work/2026-12-09-H51-add/`): 24 records, 625 genres. `hiphop` is now "Hip hop" with no end year. Left out to keep the tree's rule of two other parents: nhạc trẻ to V-pop and easy listening to exotica. "Tropipop" leaves Latin pop's subgenres and "Modern laïko" leaves laïko's, now that each has its own record; the near-style groups "Hip hop" and "Sierreño" are removed for the same reason.
- **Answers to its questions:** (1) No new `hiphopmain`: the literature treats hip hop as one genre with eras, so `hiphop` is widened to the whole genre (named "Hip hop", no end year), with old school as a named subgenre. (2) `dutchhiphop` is the scene of the Netherlands and Flanders, as the Finnish one is Finland's, so it starts in 1986, English-language rap included. (3) `noha` is held back: no source dates the form, and 680 is the date of the event it mourns; H52 looks for a date. (4) The stand-ins `tienchien` and `easylistening` go in now, as `nasheed` did; H37 and H34 replace them. (5) The six other gaps go to H52.

### D68. India and Israel year lists (lead, 8 Dec; H41)
- **Ingested:** India's Binaca Geetmala year-end countdown, 1953 to 1983 (31 years, 12 to 41 songs a year, from hindigeetmala.net, which English Wikipedia cites for it); Israel's annual Hebrew song parade, one per year 1969 to 2026 (58 years).
- **Answers to H41's questions:** (1) The English table's 1994 to 2000 rows are not used: one song a year is not a year list, and three statements end the lists in 1993 or 1994. (2) 1979 follows the site's countdown, the full list; the top-song lists are not used. (3) The unattributed Israeli parades are used where no attributed one exists, without naming a station: for "heard there" it is enough that it is a national radio's year-end parade, which the pages make clear for 1988 to 1997 and do not contradict for the other years. Each year uses the public radio's parade where the page gives it, else the army radio's, else the unattributed one. (4) No `il-other` list is used: every year from 2017 has a radio parade. (5) The year is the year the parade was broadcast; the Hebrew year stays in the helper's rows.
- **Hebrew acronyms** written with a straight quote mark (נח"ל, ד"ר) are allowed by the data check's name rule.
- **Not known:** who compiled hindigeetmala.net's lists; why ranks skip numbers in 16 years; whether a parade from listener votes reflects the general public in every decade (D7 accepts it as a national radio's audience).

### D67. Taiwan and mainland China, more year lists (lead, 8 Dec; H45)
- **Ingested:** Taiwan, Hit FM's year-end hundred, 1998 to 2025 (28 years, 100 a year); mainland China, songs sung on the CCTV Spring Festival Gala for the years without a chart list: 1983 to 1993 (9 years with six songs or more).
- **Answers to H45's questions:** (1) The gala counts as heard there: it is the year's most watched broadcast, a national broadcaster's, which is one of D54's tests for widely heard. It fills only years with no chart list (the ingest leaves Dongfang's years as they are); the playlist says "songs sung on the year's most watched television broadcast", and the artist is who sang it on the night. (2) Medley rows are left out: one performer cell cannot be tied to a title. (3) Hit FM is a listener vote of a national pop station; with no general chart in Taiwan for those years it is accepted under D7, foreign songs included as heard in Taiwan. A vote is not used where a chart exists for the same place and year (as with 903's in Hong Kong, D56). (4) Tencent 由你榜 and Billboard Radio China are not collected now: they cover years Dongfang and the China Pop Chart already have. (5) `tools/check_evidence.py` is not changed for KKBOX's one current year.
- **Tools:** `tools/ingest_charts.py` learned the kind `performed` (a broadcast's songs in running order) and a list that names its own site (`site`, `note`).
- **Not known:** whether a gala year reads like that year to someone from the mainland; Taiwan before 1998 still has nothing usable.

### D66. Czech Republic, Hungary, Slovakia, Uruguay and Thailand year lists (lead, 7 Dec; H40)
- **Ingested** through `work/2026-12-07-H40-ingest/prepare.py`: the general chart of each country, number ones only: Czech and Slovak Rádio Top 100 and Hungarian Rádiós Top 40 (airplay), Uruguay's Monitor Latino (airplay), the Official Thailand Chart (streaming). 76 year lists: Czech Republic and Hungary 2002 to 2026, Slovakia 17 years from 2007, Uruguay 2017 to 2023, Thailand 2025. Years with fewer than six songs are left out (Slovakia 2006, Thailand 2026, Uruguay 2024 and others). 16 spelling duplicates merged; one credit with a stray quote mark on the page ("Alex Kenjj\"") joined to the right artist.
- **Answers to H40's questions:** (1) No Philippine chart is used yet. The general ones (Hot 100, Philippines Songs) give 58 rows over seven years, under six a year in most; the others admit only Filipino or Korean songs, one genre, or do not say what they measure, so none is a list of what was heard. (2) The checker is not changed now: the hidden template data around "feat." only touches the Philippine rows, which are left out; it is worth fixing when a source that matters needs it. (3) A run over New Year counts in its first year only, as the decade pages give no week dates; for weekly pages H39's split (D56) stands.
- **Tool:** H40's year rule (the row's date, else a year row in the table, else the title but never a decade) is moved into `tools/wiki_charts.py`. Old pages were not reread with it.
- **Not known:** whether Uruguay's Monitor Latino counts Uruguayan stations only (its sentence speaks of Latin America, its tables are Uruguay's); the measure of two marked week counts ("4+", "2*"), ordered by the number.

### D65. The genre classifier after its second pilot (lead, 7 Dec; H49)
- **Score:** of 89 high and medium answers that could be scored against a filed genre, 72% right, 17% near (a parent or child on our tree), 11% wrong. Lookups needed for 17% of songs (low or none fits).
- **Answers to H49's questions:** (1) Good enough for the site, where a song's genre is a model's judgement, marked so, used for filtering and never shown as sourced. The running check becomes an Opus lookup on a random tenth of high and medium answers, not a second Sonnet: 8 of 10 wrong answers were on songs Sonnet said it knew. (2) Near is not counted as right, but it does no harm on the site: a movement filter keeps its descendants, so a song under soft rock still shows under pop rock. (3) Scoring uses song and album pages only from now; an artist's page files a style, not a song. (4) Yes: the remaining gaps go to a proposal assignment first (H51). (5) Not intended: a general hip hop record after old school is a gap, in H51.
- **Before the full run:** H51 accepted and its genres added, and H48's 13 genres on the site (they wait for the owner's look at the tree). The full run is staged as before.
- **Cost, for planning:** about 25,000 chart songs; at H49's rates the Sonnet pass is a few hours, and the Opus lookups (17%, about 4,250 songs, 8 to 9 minutes per 25) some 24 hours of agent time, plus the running check.

### D64. The genres H48 proposed (lead, 6 Dec)
- **Accepted** (evidence check rerun by the lead: 69 of 69): pop rock and mainstream pop, Greek hip hop, former Yugoslav hip hop, Romanian hip hop, Swedish, Norwegian and Danish hip hop, children's pop, nasheed, Cuban conga, bubblegum pop, South African Afro-pop, and trap brasileiro as a subgenre inside Brazilian hip hop.
- **Answers to its questions:** (1) `softrock` runs past 1985: its own article says it "persisted in the 1990s", so its end moves to 1999, an estimate from that phrase. (2) One former Yugoslav record, as `yugopop` and `yugoslavrock` are. (3) Three national Nordic records, as the sources are written; a Nordic grouping would be ours, not theirs. (4) `nasheed` goes in now as a stand-in; H34 replaces it with full research. (5) Afro-pop starts in 1998 as its source says; Bayete's 1993 song is not moved to it. (6) Egyptian rap is a gap to add with H49's findings.
- **Parents and origins** that H48 marked as its own judgement stay marked so; they are not sourced descent.
- **Before it is pushed:** the tree with the new records goes to the owner as pictures (CLAUDE.md: a change to how something looks).

### D63. Made there, from H50 (lead, 6 Dec)
- **Applied:** every country-level presence record outside the genre's home has `made` (yes 2,081, no 410, unsure 1,102) and `made_basis` ("model judgement, no source", with who decided). Nothing about it is shown as sourced.
- **The page:** with a place in Made in, a genre counts there at Known only in its home country or where `made` is `yes`; `no` and `unsure` count as heard only (shown under Heard in, and at All). K-pop in Canada: heard, not made. Canada 2015: 113 genres heard, 78 made.
- **Answers to H50's questions:** (1) "Artists of that country" means musicians based and working there, communities from abroad included, touring acts not: the same reading as D59's `based`. (2) D61 (2) reaches genre names that carry a place (British beat, Egyptian tarab song, K-pop), not a sound sentence alone. Tarab stays `no` outside Egypt because its name carries Egypt. (3) Six H46 rows are brought into line: British beat in Canada, Japan and Sweden, Norwegian black metal in Sweden, K-pop in Japan and Kazakhstan are `no`. Britpop in Finland stays `yes`: its source names The Crash as Britpop. (4) `unsure` is hidden under Made in at Known, not looked up now; the 1,102 can go to a web lookup later if Made there feels too thin.
- **Not known:** how many of the 2,081 `yes` are wrong; H50 read about 600 of them only in sample.

### D62. Norway 1959 to 1994 (lead, 5 Dec; H47)
- **Ingested:** VG-lista weekly number ones from the Norwegian Wikipedia list, through `work/2026-12-05-H47-ingest/prepare.py`: 36 year lists, 382 songs-in-a-year. 1958 (two songs) is left out by the six-row rule. With H39, Norway has a list for every year from 1959 to 2026 except 1994, which falls between the two sources' halves and is short in both.
- **Answers to H47's questions:** (1) the "Top singles of <year>" tables of 1958 to 1963 are left out: their year is the year a song entered and their points include later years. (2) The ISO split of runs that cross New Year is kept, the rule of H39 (D56); 14 runs differ from the page by one or two weeks, which moves a song's place within a year only. (3) "og" and "med" in credits are written "&" and "feat." at the ingest step so that artists match the rest of the data; "og hans orkester" is kept.
- 8 spelling duplicates merged with `tools/merge_duplicates.py`.

### D61. Made, widely heard and following, after the pilot (lead, 5 Dec; H46)
- **The definitions, sharpened** (answers to H46's questions): (1) a following includes the widely heard years: wide lies inside following. (2) A genre named after a nation (Finnish metal, Norwegian black metal, Britpop) is made elsewhere only where a source names local acts as playing it by that name; otherwise `never`. (3) Territory counts as the country of today, as everywhere on the site (D59). (4) One chart entry is not "widely heard": it needs a number one, entries in two or more years, or another of D54's conditions; an estimate may run to the present only with evidence from the last ten years. (5) An answer before the genre's own start year is dropped; pairs 64 (Mesopotamian music) and 98 (Jewish music) are noted for the genre-date review.
- **What is done next:** H46 shows that estimated years are not worth their cost (two opinions within five years in 55% of answers; 45% of settled answers unsourced; about 150 Opus agents for all pairs), while the kind of answer is stable (115 of 120). So the full run asks only whether each genre was made in each country (H50), and the filter's Made there uses it, with the presence record's years. Widely heard years come later from our own charts once chart songs carry a genre (D54); estimated years stay only for pre-recording and liturgical genres, if they are ever needed.
- **Not used:** H46's 300 answers do not go into `data/`. The three thin quotes it named (sega in the Comoros, porro in Venezuela, gypsy jazz in Belgium) would be dropped under a strict reading; Rabiz in Turkey stays `unsure` (Armenpress blocks scripts).
- **Not known:** how often Sonnet's yes or no on made is wrong; H50's random second opinion measures agreement, not truth.

### D60. The genre classifier after its pilot (lead, 4 Dec; H43)
- **No second Sonnet opinion on low answers.** In H43 it agreed with the first 52 times in 73 and Opus still changed 21 of those 52 on looking them up: two guesses from a name agree because they make the same guess. Low and none-fits songs go straight to an Opus web lookup. A random tenth of high and medium answers keep a second opinion as a running check.
- **Missing genres come first.** Soft rock and modern trap swallowed mainstream pop and every national rap scene. H48 proposes the missing genres with evidence; they are added (the owner sees the tree change) before the classifier runs at scale.
- **Accuracy is measured, not assumed.** H49 scores 100 high and medium answers against genres filed by a source.
- **`bubblegum`** is already named "Bubblegum (township pop)"; the classifier's brief gives names with ids, so it is not renamed.
- **A spoken comedy record that charted stays in its year list** (Timm & Gordon, Denmark): it is what people heard. It gets no music genre.
- **Not known:** what share of high and medium answers is right (H49); how long a full run takes (about a quarter of songs would need an Opus lookup, some 6,000).

### D59. Hong Kong and mainland China year lists, and which place an artist counts for (lead, 4 Dec; H38, H42)
- **Ingested:** `work/2026-12-04-H38-combine/combine.py` makes one list per country and year from H38's rows by D56's rule; `tools/ingest_charts.py` learned the kind `combined` (each link keeps every chart the song was on, with its own page and quote). Hong Kong 1977 to 2026 (50 year lists, 4,997 songs-in-a-year), mainland China (33 year lists, 537). 2,156 entries were on two or more charts. Taiwan gets nothing from H38 (D56).
- **Which place counts for Made there:** the place the article's first sentence names the artist a singer or group of (`based`), where H42 recorded one apart from the birthplace; otherwise `country`. This is the same reading as H16 (D28: the first sentence), so 王菲 and 黎明, born in Beijing, count as Hong Kong singers. `tools/ingest_charts.py` and `tools/apply_origins.py` share it (`origin_of`).
- **Answers to H42's questions:** (1) as above. (2) The four "X籍" nationality phrases (陶喆, 王若琳 US; 吳亦凡 CA; 蔣卓嘉 AU) are kept: H16 also read nationality from the first sentence. 陶喆 therefore counts as American, which is wrong for where he made his music; it is a known case of D28's rule. (3) Republic-of-China-era mainland birthplaces map to CN, the place today, as everywhere on the site. (4) Kinmen maps to TW. (5) The 10 records reached through a disambiguation page are accepted: the rule followed only an entry the page itself describes as a singer or band.
- **Result:** of the 5,534 entries, 5,065 are home, 314 foreign, 155 with no recorded artist place.
- **Not known:** whether the order (most charts first, then weeks at number one) reads right to someone from Hong Kong; ceremony years (Dongfang) are used as the list's year, which may put a song a year late; "X人" in 23 records can mean an ancestral home.

### D58. The playlist's years follow the rigour (owner, 3 Dec 22:17)
- **Owner:** "Prompt years for now fit based on filter setting: fit data on strict, fit ranges, or allow manual"; made and heard point at what they will use; heard is the placeholder range until made spans are collected. The lead added, and the owner accepted ("Fair"): a fit only narrows the years chosen, never widens them.
- **Built:** `promptFit()` reads `timeData()` (moved to the page script; cached on place, genre and rigour). Songs: years with songs. Known: presence years, songs included. All: no fit. `stPrompt()` writes the prompt under the fitted years by swapping the year state for that one call; the years chosen, the slider and the views are untouched. A line under the songs says when the years are fitted or when nothing fell inside them.
- **Placeholder:** under Made in, presence is the heard-there records (`placeKnown`). When H46's spans are in, Made in reads the made span and Heard in the widely-heard and following spans.
- **Not known:** whether a fitted range wider than a few decades gives Spotify anything better than the unfitted one; the Known fit is only as good as the presence records, which are first estimates (Canada: from 1000).

### D57. The time slider as built (lead, 3 Dec; roadmap 6.16)
- One slider, two handles, written into the existing time state: both on one year is "just that year", the first handle at the far left is "everything up to", otherwise "from a year". The symmetric stays (a few years, a decade, a lifetime around a year) are no longer offered in the sheet; a link that carries one still opens, and the slider shows it as a span.
- **Strong colour:** with a genre filter, the recording years of the hand-picked songs of the genres inside it (home country under a place filter); with a place and no genre, the years that place's charts have a year list, plus the decades with a decade list; under Made there, only years with a home-grown song. **Faint colour:** years in which a genre inside the filters is alive and, with a place, recorded as present there.
- **Zoom:** to the years with songs and the years chosen; to the presence span only where there are no songs; all of history with no place and no genre.
- **Not done:** fitting the prompt's years automatically (6.14) and its setting. **Not known:** how the handles feel under a finger.

### D56. H39 accepted; how the Hong Kong rows will go in (lead, 3 Dec)
- **H39 (Netherlands, Norway):** accepted after the lead's own rerun of the evidence check (500 of 500 rows on five pages). Ingested with `tools/ingest_charts.py`: 94 year lists, 1,366 links (783 foreign, 475 charted, 108 home), 24 spelling duplicates merged with `tools/merge_duplicates.py`. **The Dutch pages for 1960 to 1964 stay out:** they claim the Dutch Top 40, which began on 2 January 1965, and their one reference does not cover those years, so the chart is not known. **A week 53 issued on 1 January counts in the new year**, following the date on the page. **The two Norwegian rows whose credit is not one string on the page stay out.** Norway 1994 has one song and is left out by the six-row rule. Norway before October 1994 became H47.
- **H38 (Hong Kong, Taiwan, mainland China):** accepted on a second check (30 rows from each of 14 sources, 404 of 404). It cannot go through `tools/ingest_charts.py` as it is: a year has rows from several charts, `weeks` is a list, and some sources are votes or juries. **Plan for the combine step:** one year list per country and year, role `charted` (heard there; home or foreign once H42 records where the artists are from). Hong Kong: the four weekly charts' number ones (RTHK, TVB, 903, Metro) and the two year-end awards drawn from charts (RTHK Top Ten, TVB Best Ten, 903 professional top ten, Metro). A song is one record however many charts it led; order is by the number of charts it led, then total weeks at number one, then earliest date. Every chart it was on is kept on the link with its own quote. Left out: 903 "my favourite song" (a listener vote) and Taiwan's Golden Melody rows (a jury; D7). Mainland China: Dongfang's ten a year and the China Pop Chart number ones, same rule. Taiwan: only Hit FM's one song a year, which the six-row rule leaves out, so Taiwan gets nothing from H38.
- **Not known:** whether ordering by charts led and weeks reads right to someone from Hong Kong (a listener test after ingest); what three of the Hong Kong charts measure (their pages do not say).

### D55. Two place slots as built (owner, 3 Dec: do not wait for artist countries)
- **Owner:** "Heard in is based on top charts. Made in does need artists but the rule is simple to add and made in options with no songs will be greyed anyways."
- **Built:** `STP` with `FPL` stays the first slot; `STP2` is the other slot, with the opposite role; `FALL` asks for all-of across several Heard in places. Link parts `p2`, `pa`. Songs (`crossSongs`): the charts of the Heard in countries in the years; under Made in a song is kept if that chart marks it home-grown and the chart country is a Made in country, or if its artist has a home-grown song on the charts of a Made in country (`artistHome`, built from the year and decade lists when first needed). The cross path is used when both slots are set or one slot holds several places with at least one chart; a single place alone keeps the older, tested path.
- **Why this rule for an artist's country:** it is the only record the data holds (no artist in `data/artists/` has a country). It never guesses: an artist who did not chart at home is left out.
- **Not done:** the tree, map, list and Data view follow the first slot only. Made in with a genre filter is not combined (a genre filter still takes the genre path). The place list does not yet count songs per place for a chosen genre.
- **Not known:** how many songs the rule misses (Canada heard, United States made, 1983 to 1987 gives 12 songs, which is plainly too few); wrong home-grown marks in the source lists carry through.

### D54. What "heard" and "made" mean for a genre in a country (owner and lead, 3 Dec)
- **Owner:** made-in and heard-in spans per country and genre are the same kind of span as presence, and should be researched or approximated if Known is offered. A stadium, a concert hall or public radio is certainly heard; there is a lower bar (a coffee shop, a niche station); globalisation, minority groups and the internet make the line hard; earlier in history a genre could be wholly out of reach.
- **Agreed (lead proposed, owner: "I seem to agree with you"):** the test is audience, not access. **Widely heard**: a song of the genre on the national chart, or regular play on a national broadcaster, or acts filling large halls there; before recording, public performance. **Had a following**: a lasting audience below that bar (specialist clubs, shops, niche stations, festivals, a community from abroad). **Made**: artists of that country released recordings in the genre, three acts or more or one that charted at home; before recording, composed or performed by local musicians. Both strengths of heard count at Known.
- **Where spans come from:** from our own charts once chart songs carry a genre (first and last year a genre appears on a country's chart is a widely-heard span we can compute); otherwise an estimate, stored as an estimate with what it rests on.
- **Not known:** whether the definitions can be applied consistently (H46 pilots them on 300 pairs); the thresholds (three acts, "regular" play) are the lead's and untested; the line between a following and nothing is a judgement.

### D53. One rigour switch; a place filter is what our data places there (owner, 3 Dec)
- **Owner:** yellow on every row looked broken; the filters should say what rigour they mean: genres we have songs for, genres we assume exist there, or everything. "Born there is self evident from the map location of the genre dot": a place filter shows the genres our data has as made or heard there. A genre filter must not strip the tree and map to one item and hide parents; it removes the unrelated.
- **Built:** `FR` = 1 Songs, 2 Known (default), 3 All, one setting behind the settings button on the filter row (owner, 3 Dec 04:58: it is a global setting on the relationship of country, genre and time, the same whichever filter is set first), link part `r`. It governs `stCompute` (tree, map, list, tunnel), the picker and so the playlist. `placeMade` (born there) is removed. Under a genre filter the branch that fails the place stays in view faded, with its ancestors. This replaces D52's row labels and Show all, and D52's "known mismatch".
- **Not known / not done:** at Known, Made there and Heard there show the same genres: `data/presence.json` records presence, not which of the two (owner: K-pop is heard in Canada, not made there). H46 pilots sorting the records. At Songs, most places are empty until chart songs carry a genre (6.15).

### D52. The three states as built (lead, 3 Dec; follows D51)
- **Has songs** counts a genre's hand-picked songs (`PL`) whose own recording year is in the years chosen; under a place filter they count for the genre's home country only, since those lists do not record where a song was made or heard. The Data view and the playlist use the same test (`gSongsOf`, `homeOK`, `gGate`), so the count in the picker is the number of songs the playlist can draw on. A movement's count includes its descendants, as its filter does.
- **Known, not collected** means the genre had begun, passes "born then" if that is set, is recorded as present in the place by the end of the years (`placeKnown`) and was alive in the window. It is the same whether the place filter says made there or heard there: music of a genre is made wherever it is played. **Not expected here** is everything else.
- **A playlist under a genre filter holds only that genre's songs** (`stPromptG`). Chart and decade lists are left out because their songs carry no genre; before this the genre was named in the heading and ignored in the songs. With no songs the prompt asks by description alone and the Research row offers a request (kind `research`, key `gp:<genre>|<place>|<years>|<made or heard>`); no database change was needed.
- **Why the scope files are not read yet:** they record research by country and decade, not by genre in a place; there is nothing in them to tell "researched and found nothing" from "not researched" for a genre.
- **Known mismatch, left for 6.13:** with a place set to made there, the tree, map and list still show only genres *born* in the place (D49), while the picker calls a genre present there "known". So Rock in Canada is yellow in the picker and absent from the tree. The two place slots replace that rule.
- **Not known:** how many reds are wrong (presence spans are mostly first estimates); whether a prompt with no seed songs gives a usable playlist on Spotify; whether yellow on nearly every genre under a place filter reads as honest or as broken. The genre prompt is English only.

### D51. Filters decide results; essentials are content; selection is a cursor (owner and lead, 3 Dec)
The owner found Dua Lipa in the Data view under Canada, heard here, 1981 to 1985, and said the genre handling was "half and half". Agreed in the chat that night:
- **Filters are the only thing that decides results.** Every chip must be satisfied; within a chip any listed value will do. Every view and playlist shows only what satisfies them.
- **Essentials are content of a genre, never a filter.** The popular/essential toggle goes. A genre's curated list opens as a preview from its card or from the selection bar, labelled as curated and as ignoring filters; it changes no filter.
- **Selection is a cursor.** Tapping a genre highlights it and sets nothing; a bar offers "Filter to this" and "Essentials".
- **Three states for any option the user could add**, worked out when the picker opens from the songs, `data/presence.json` (where and when a genre was present) and the scope files (what has been researched): *has songs* (offered with a count); *known, not collected* (offered, yellow chip, prompt-only playlist, request button); *not expected here* (behind "show all", red chip, same prompt-only playlist). Nobody is locked out (owner: "in the case we are wrong during development or become out of date"). No table of year by genre by country is stored: it would be about a billion cells.
- **Designed, to build after those:** two place slots, Made in and Heard in, each one or more places, Heard in with any-of or all-of (owner: "a song heard in CANADA and made in JAPAN"); a list of filter sets in order is the life journey, not more logic inside one filter. Genre matches the song's principal genre; principal, alternate or any is decided after the classifier pilot (H43). The prompt's time range is the user's range cut down to the genre's presence span widened by any song years outside it (not song years alone, which would shrink to what we happen to have collected); a typed range is never widened and the filter is never changed silently.
- **Not known:** how many "not expected here" cases are wrong because a presence span is missing; most spans are first estimates.

### D50. A small page first, the script and data beside it (lead, 3 Dec; owner asked for near-instant loading)
- **Choice:** `build.py` writes a small `index.html` (markup, styles, an opening screen) and one `app.<hash>.js` holding the data and the script. The page draws the opening screen, then runs the script. The file is named after its contents and may be kept by browsers for a year (`src/static/_headers`), so a return visit downloads nothing. Each part of the data is kept as text and read the first time it is asked for; year lists per country.
- **Choice:** work that a visit starting on Home does not need is not done at start-up: the tree and the list are built when first shown (or in a quiet moment, or at the first touch), the tunnel's sky map when the tunnel is first drawn, the map's outline file when the map is first shown. The charting library that was loaded only to hand over that outline file is gone, and so are three web fonts whose use ended when the system fonts came in.
- **Why not a rewrite or a framework:** measured on a mid-range phone setting (`tools/perf_measure.py`), the time went to running one 5.7 MB script before anything worked and to two outside files that held the page up, not to the language. The changes above took the time until the page works from 5.3 s to 2.3 s on a first visit and from 3.2 s to 0.65 s on a return visit.
- **Not done, and why:** on a first visit the 1.5 MB file is still the wait. Fetching the year lists (40% of it) after start-up would cut that, but the page reads them at once in many places and a half-loaded state risks wrong lists; it is roadmap 0.15.
- **Not known:** the times on real phones and real networks; whether the host honours the year-long keeping (if not, the browser asks and is told "unchanged", which is still quick).

### D49. Made there is the default (owner, 2 Dec)
- **Choice (owner):** choosing a place shows what was made there. Heard there is the other choice in the place filter.
- **Choice (lead):** where the data holds no song made in that place and time but does hold what was heard (Belgium, Switzerland, Guatemala and others: 41 of 287 country-years sampled), the song list falls back to Heard there and its subtitle says so, in place of an empty list. The journey's country stops no longer disappear when the place filter is on Made there, since that is now every place filter. The old per-device playlist switch (`setPmode`, link part `m`) had no control left on the page and is removed.
- **Not known:** how often a visitor wants the foreign hits; no usage data on the switch yet.

### D48. Sound: remastered by default (owner, 2 Dec)
- **Choice (owner):** the playlist prompt carries one of two instructions, chosen by a switch that is remembered on the device. Remastered, the default: the original artists' recordings in their best-sounding form, a remaster or restoration where one exists. As recorded: the original masters with the sound of their time. Both exclude covers, re-recordings and live versions unless that version was the hit. **Why (owner):** "most people myself included typically want to listen to 'remastered' or new versions of the songs rather than gramophone sound for old music."
- **Choice (lead):** the switch is off for music older than recording (those prompts already ask for modern performances). The older phrase "in the original recordings" is taken out of the prompt, since the new sentence says it. The words describing where hits were heard follow the year: radio and records before 1955, radio and TV to 2005, YouTube and streaming charts from 2006.
- **Not known:** whether Spotify's playlist feature obeys either instruction; it has not been tried on a real account. The sentence is English in every prompt language.

### D47. Old links follow today's rules; a shared link is kept through sign-in and offered on Home (owner, 28 Nov)
- **Owner:** no special behaviour kept alive for links shared earlier. Someone not signed in who opens a link sees the landing page; the app remembers where they were going and offers it once they are in. The person wants the link, the owner wants a signed-in person: both are respected.
- **Choice:** a link always names its view; one with a place or time and no view opens on the map with its songs. For someone not signed in, the link is kept for the tab, taken off the address, and shown on Home as "Sent to you" with "Take me there". Leaving the landing page and signing in both arrive at Home. A garbage link opens Home.
- **Not known:** whether the kept link survives the trip to Google in every browser (it is kept in the tab's session storage); not tried with a real sign-in.

### D45. A known style is shown at whatever stage it has reached (owner, 28 Nov)
- **Owner:** new features and known gaps get a visible place in the interface; the project does not hide rough edges it is working on. The styles found missing were findable by search but absent from the List. At minimum a known style is listed as pending; the tree and the map say how many are waiting; once researched it is placed by where it began and what it grew from; then it gets songs.
- **Stages of a genre, in order:** known (a name, one line, nearest genres) → research (queued or under way) → placed (it has a record: parents put it on the tree, its origin on the map) → songs (a first checked playlist). Tests of the playlist come after.
- **Built:** `data/groups.json` entries of kind `near` carry `plan` (A1 to A5, B, C) and the `record` they will belong to (`tools/plan_terms.py`, from the lead's ranking). The List ends with a group "Known, not placed yet" in three parts (next to be researched, planned, known), each style with its stage ladder; the List's text filter finds them; a genre scope or the place, time and genre filters hide them, since an unplaced style has none of those. The tree and the map carry a small count that opens that group.
- **No rework when a style is researched:** it gains a record through `tools/add_genres.py` and the layout step, its `near` entry is removed or turned into a part of the new record, and every view picks it up from the data.
- **Not known:** whether 666 pending rows are too many to browse; they are folded by default.

### D44. Signing in is the way in; Home is the front door (owner, 28 Nov, after seeing D41 on dev)
- **Owner:** the big "Go to Brazil, 1972" button invited people past the login, which defeats the page. The places on show are a good lure but must not be a way round signing in; signing in with Google is a couple of taps and should be the smoothest path. Anyone not signed in must see the landing page on every fresh visit: a new tab, a reload, after signing out. And there is no homepage: someone arriving should feel they have walked in the door, not be dropped onto the family tree or the map.
- **Landing page now:** one big button, "Sign in with Google"; the card of places and songs is display only; "Continue without an account" is a small link under it. Nothing is remembered about having continued, so the page returns on every load until the person signs in. Automated tests still skip it.
- **Home:** a new first tab and the default view for a bare address. A greeting (by handle when signed in), four places and years with two of their songs each (one tap goes there with the songs open), "Surprise me", the last three trips of a signed-in person, and rows into the map, the course, the tree, the list and search; a sign-in row for a visitor. No filters, no playlist button on it.
- **Links:** an address with a place, time or genre but no view still opens the tree, so links shared before today work as they did.
- **Walkthrough:** the "Where do you want to go?" sheet no longer opens by itself (Home does that job); the three hints appear once, on the first place someone goes to.
- **Not known:** whether Home is the right content for a returning member; it holds nothing personal yet beyond recent trips. Whether showing the landing page on every reload annoys people who chose not to sign in is the owner's call, and he made it.

### D43. The roadmap is shown in Admin, in place of Ideas; coverage is counted at every build (owner, 28 Nov)
- **Owner:** the Ideas tab does not reflect how work flows (he comments in chat, the lead puts it on the roadmap and does it). He wants the lead's roadmap itself on the site as an ordered list with completion status and what is scheduled before the next release, and progress bars refreshed by a script at each build: countries, genres, languages and the like, and one bar for the whole roadmap.
- **Choice:** `docs/ROADMAP.md` stays the one place the lead edits. `tools/roadmap.py` reads its items and their status tags and counts coverage from `data/`; `build.py` writes the result beside the page as `roadmap.json` at every build; Admin, Roadmap reads it. The Ideas tab is gone from the page; its table and rows stay in the database untouched.
- **Why a file and not the database:** the repository is public, so the roadmap is already public; a file needs no database change and refreshes with every build, as he asked. It refreshes only when the site is built, not when the roadmap alone changes.
- **Status tags:** `done`, `released`, `live` (done); `dev` (on the test site); `night` or `built` (built locally); `doing`; `review` (waiting for the owner); `blocked`; `dropped`; no tag is to do.
- **Not known:** many older items carry no tag though part of their work is done, so the overall bar understates progress until the lead has gone through them. The bar counts items equally, whatever their size.

### D42. A song list is up to 40 songs, and a short one is filled out to 30 (owner, 28 Nov)
- **Owner:** many playlists have 6 or 15 songs though the category has far more; Spotify's have about 30. A visitor must not get a tiny playlist in the Songs view.
- **Cause found:** the list was first built as seeds for a Spotify prompt: 16 songs at most, cut again to fit 2,000 characters, and the Songs tab showed that cut list. Genre fallbacks took at most 6 songs from the leading genre.
- **Choice:** the visitor's list holds up to 40 songs. The prompt text keeps a 16-song seed list. A list from a year or decade with fewer than 30 songs is filled out, after its own songs and below a line that says so: the top hits of the four years before, then the decade's researched list, then songs from the genres alive there. The source note above the list stays true for the songs above the line.
- **Checked:** ten places and times before and after (for example France 1965: 13 became 30; Nigeria 1978: 6 became 30; the United States 1969: 16 became 40).
- **Not known:** whether the filled-out tail feels right to a local; the synthetic listener tests on file were run on the short lists and have not been rerun.

### D41. The landing page shows the app working; a shared link does not skip it (owner, 28 Nov)
- **Owner:** people he shares the app with do not understand what it is for. The landing page and the walkthrough must show at once why to use it; no write-ups, users do not read. A shared link must not skip the landing page for someone not signed in (the page is the friction that encourages signing in). The Earth must be a real globe, not a flat picture. A returning member must not get the walkthrough again.
- **Built (first version, not yet reacted to):** the globe is drawn by orthographic projection and turns to a real place, marked with a pin; a card under it shows that place and year with three songs on file for it, changing every five seconds through up to eight examples; the headline is "Hear what any place was listening to, in any year."; the plain button reads "Go to Brazil, 1972" and lands there with the songs open. The walkthrough is three hints (play a song; change the place and year; take the whole playlist) and is shown to a signed-in person only when the account is minutes old.
- **Shared links:** the landing page shows, the linked view waits behind it, either button opens it; the link's words are kept in the browser across the trip to Google.
- **Also recorded:** search rows chosen and words that find nothing are now usage events (said in the About sheet).
- **Not known:** whether this makes a newcomer want to use it; the sign-in round trip with a shared link has not been tried with a real Google account; examples come from the 41 countries with year lists, so the page shows no place the data does not cover.

### D40. Each style the tree does not hold gets a tier and its tasks (owner, 28 Nov)
- **Owner:** of the real styles found missing, place each one's research and integration tasks on the roadmap; decide what each needs for the site's goal; most important first.
- **Choice:** 782 styles in three tiers, listed one by one in `docs/research/2026-11-28-styles-not-in-the-tree.md`. A: 40 new records first, in five batches (150 of the terms). B: 79 records later (116 terms). C: 516 stay search pointers until visitors' taps show which matter.
- **Why this order:** the site's goal is that a person exploring a place and time finds the music people there lived with. Missing mass-audience styles (hard rock, emo, musicals) are holes any visitor meets; then styles an older person from the place would look for; small scenes last.
- **Helper order:** tier A batches are interleaved with the 84 existing genres that have no definition, A first.
- **Not known:** the owner has not reviewed the ranking. Whether some A records should instead widen an existing genre (hard rock inside Heavy metal) is left to each batch's report and the lead's review.

### D39. Large runs are staged (owner, 28 Nov)
- **Owner:** running 1,300 sub-agent sessions at once is absurd at this stage. Run some, check the quality, adjust, run more. Parallel a little when quality is expected to be good, weighing delivery time against wasted compute. He also asked the lead to keep covering the roadmap and the issues without being coaxed.
- **How it is applied:** a pilot batch, read in full by the lead, the brief adjusted, then a few batches in parallel, checked before the next few. The genre-assignment run (D31) follows this when it happens.
- **Stories:** the owner will review the genre stories later as their own item. They are parked in `paused/stories/` on `dev`, which the build does not read (his choice of the two he offered).
- **Branches:** the owner lifted the two-branch limit the same day: as many branches as serve a good, lasting workflow, avoiding unnecessary Cloudflare builds. The rule in `CLAUDE.md` now says so.
- **Not known:** the right batch size for the genre run; it depends on what the pilot shows.

### D38. Six new genres accepted from H22, with the lead's choices (lead, 28 Nov)
- copla, dōyō, música guajira and punto cubano, nanguan, Amazigh band music, batuku are in the tree with definitions and first playlists (155 new songs; every claim found by the check script).
- **Choices:** judgements and tier are the lead's (all tier 3). Parents are the helper's proposals and are judgements, not sourced descent, except guajira's Iberian roots. Batuku's 1772 is an estimate: the 1772 ban names "zambunas", not batuku, and sure written records begin in the 19th century. Finaçon is a style inside batuku, not another name for it. Guajira is one record covering punto, guajira and guajira-son. The guajira to flamenco line is left out because flamenco already has two other parents.
- **Not decided:** whether `iberianpop` should be renamed so "copla" does not point at 1500 to 1800; whether the four sung coplas in pasodoble's list also belong to copla; new ids the researchers asked about (cuplé, tabanka, beiguan, Canary Islands folk, Rif Amazigh song, shin-min'yō).

### D37. Other names for genres: alias, part, umbrella, or not in the tree yet (owner, 28 Nov)
- **Owner:** he met "yacht rock" outside the app and it was not findable. Synonyms and related terms must appear in search; the lead decides for each whether it is another name for one of our genres, a narrower style inside one, or a group of several.
- **Model:** on a genre record, `aliases` (another name for the same thing) and `subgenres` (a narrower style folded in). In `data/groups.json`, an umbrella term with the genres it covers, and, marked `"kind":"near"`, a style the tree does not hold yet with its one or two nearest genres. Search shows which case it is: "Also called", "Includes", "Covers N genres", "Not in the tree yet, nearest: ...". The List filter finds a genre by any of these.
- **Where the terms come from:** MusicBrainz's public genre list (2,227 terms). 392 matched our names by script. The other 1,835 are placed by sub-agents in batches of 200 to one brief (`work/2026-11-28-terms/BRIEF.md`); the lead read the first batch in full before running more. Only confident answers are applied; unsure ones are kept in the work folder.
- **These are editorial judgements, not sourced facts.** They are navigation aids; nothing about them is shown as sourced.
- **Use of the "not in the tree yet" terms:** they are the list of candidate genres. Which of them deserve a record is not decided.
- **Not known:** how many placements a specialist would dispute. Terms outside MusicBrainz's list are not covered.

### D36. Every story sentence is read against its quote by the lead; a story is edited before it is shown (owner, 25 Nov)
- **Why:** the owner: "Make it right. Check first then push." and "You are the editor." A script proves a quote is on its page, not that the sentence says only what the quote says.
- **What was done to the 55 stories:** all 553 sentences were compared with their quotes (four sub-agent checkers, then the lead read every flag and the page text around the doubtful ones). 158 sentences were cut: lists of names, chart trivia and side facts that made the story long, and sentences that said more than their quote and were not needed. About 70 were reworded to what the quote supports: hedges restored ("is credited with", "is believed", "largely", "often"), added causes, sequences, agents and dates removed, one contradiction fixed (the koto story said "replaced" where the source says "extended"). 395 sentences remain; the middle story is about 140 words.
- **Hooks:** 33 of the 55 were rewritten so that each says only what the edited story says.
- **Kept on purpose:** a name or place that the quote fragment leaves out but the page states next to it (for example "Motorbass", "DJ Abrantee", "in New York").
- **Rule from now on:** a helper's story is not shown until the lead has read each sentence against its quote. The helper brief for the next stories says: one or two sentences per beat, no lists of names, keep the source's hedges, add nothing the quote does not say.
- **Not known:** whether the stories now read as engaging to the owner; whether the sources themselves (Wikipedia articles) are right. Some stories now have three beats, not four, where a beat had nothing worth keeping.

### D35. The course stop is short; the detailed story lives on the genre's card (owner, 25 Nov)
- **Owner's reaction to the first stories:** too much text; the course had felt curated and became a wall. The story must feel written for the reader: why this genre is interesting, important or surprising, and how it ties into the rest of music. Wikipedia is already linked, so do not repeat what it does. The course and the List should each be engaging and not repeat each other.
- **Course stop:** a two-sentence hook (28 to 42 words: the most striking fact in the story, then its tie to other music), two songs, the playlist button. One fold, "More about …", holds the sound, what to listen for, the tree links and the story.
- **List card:** the detailed story, in four labelled beats (what came before, the people, how it took shape, what it led to), after the one-sentence sound.
- **Where the hooks come from:** a sub-agent's first drafts were shown to the owner with a caveat and were not good enough ("requests logged by radio": which radio?). The owner: the lead is the editor and must make it right, not hedge. The lead then read all 55 stories in full and wrote every hook itself from them: what makes the genre matter, stated with who and where, then its tie to other music, using only what the story says.
- **Found while editing:** the Congolese rumba story said requests were "logged by radio"; its source says only that 30,000 requests were received. The sentence was corrected. A found quote does not prove the sentence says no more than the quote; the stories need that reading too (the lead has read all 55 once for sense, not sentence against quote).
- **Not yet shown to the owner as built:** local only at the time of writing.

### D34. Parts of the site can be switched off from one list (owner, 24 Nov)
- **Choice:** `src/mods/04_config.js` holds `OFF`, a list of names per copy of the site (prod, dev). Code asks `FLAG('name')` before showing a part. Switching a part off or on is a one-line edit and a release. On the test copy, `?off=name` in the address switches a part off for one visit, to see what prod will show.
- **In use now:** `journey.course`, `journey.life`, `journey.hist`, `journey.trav`, `journey.disc`. On prod `journey.hist` (the old history journey) is off while the owner decides whether it goes or becomes something else; a link to it opens the course.
- **Why a list in the code and not a switch on the admin page:** a switch the owner could flip without a release must be readable by every visitor before the page draws, and nothing in the database is readable by visitors who are not signed in. That is roadmap 7.14.
- **Also:** a link to the Journey tab now says which journey (`jk`) and which course chapter (`jc`); with neither it opens the course's front page, whatever the visitor last used. Everyone is shown the course once; after that their own choice of kind is kept.

### D33. Number-one lists are ordered by weeks at number one, where the page's dates allow (lead, 24 Nov)
- **Choice:** for a page of weekly number ones, the weeks each song led are worked out from the gap between its date and the next row's (the last row runs to the end of the year), summed when a song returns. Where every row of a year has a usable date (or week number) and the dates never run backwards, the year's list is ranked by weeks, longest first, and the scope is marked `order: weeks`. Otherwise it stays in date order and the page shows an even spread.
- **Why:** a one-week number one sat beside an eighteen-week one (data-quality review, point 3). The dates were already in the rows; no page was read again.
- **Result:** 573 of 831 chart country-years are ranked by weeks (11,278 of 13,611 number-one rows have weeks). Checked by eye: Ireland 1994 puts "Riverdance" first at 18 weeks, and the weeks of a year sum to 51 or 52.
- **Limits:** a month is taken as 30.44 days, so a reign can be a week out; decade pages are left out (dates restart each year); United Kingdom top-ten lists have no dates in the rows read; songs that peaked below number one are still absent.

### D32. A genre's story is told as the story of the people who made it (owner, 24 Nov)
- **Choice:** each genre gets a self-contained history of 120 to 200 words in four beats: what came before, who made it and where, why and how it took shape, what it led to. Named people and places, not adjectives. It appears on the course stop and on the genre's card; the one-sentence "sound" and "listen for" stay beside it.
- **Why (owner):** treat each movement as a group of people with a story to tell; without it the course feels incomplete. He asked for this when he first described the course; the lead built the connecting lectures and left the per-genre stories out.
- **How it stays true:** stories are researched by helpers with a quote for every factual sentence and the usual check, then edited by the lead. A story that cannot be sourced is not shown.
- **Order of work:** the 66 course stops first (H26 to H28), then the rest of the tree by significance.

### D31. Chart songs get their genre from a synthetic expert test, measured before it is used (owner, 24 Nov)
- **Choice:** a model acting as a music historian places each song in *our* genre set, from the genre definitions, in two independent runs. A source's own genre label (Wikipedia's infobox) is not mapped to our set: it uses other categories, lumps songs into "pop", "rock" and "folk", and is not applied consistently. It may be used later only to flag disagreement.
- **Why (owner):** we want songs mapped to where they really belong in our set; another catalogue's categories cannot give that.
- **Measured first:** the pilot (H25) hides 954 songs whose genre we already researched among 500 chart songs. The lead scores the expert against them: exact genre, same tradition, and how often the two runs agree.
- **Rule for use, to be set from the pilot's numbers and written here:** proposed: an assignment is kept only when the expert says it knows the recording, both runs give the same genre, and that class of answer scored well on the hidden songs. Everything else stays unassigned.
- **How it is stored and shown:** as `genre_basis: synthetic expert` with the test's id, apart from researched genres (roadmap 8.3). It is a judgement, not a sourced fact, and the site must be able to say so.
- **Pilot result (H25, scored by the lead 24 Nov):** on 953 hidden songs the expert gave the exact genre for 92% (run 1), the exact genre or its second choice for 96%, the same tradition for 96%. The two runs agreed on 95% of songs. By its own sureness: high 97% exact, medium 87%, low 60%. Because the helper's sub-agents had file access, the lead reran 120 of the hidden songs in a folder holding only the genre list and the songs: 96% exact, so the helper's score was not from looking up answers.
- **What the pilot does not show:** the hidden songs are too easy. They were chosen by our research as the defining examples of their genres, and the expert scored as well on songs it said it did not know (87% and 96%) as on those it knew: artist, title and year give the genre away. Ordinary chart pop, where the boundaries between our genres are a matter of judgement, is not measured by this key, and we have no key for it.
- **On the 500 chart songs:** 71 were answered "none of these" in run 1; 93 met the strictest rule (both runs agree, both know the recording, both sure: high).
- **Not decided:** the rule for use and the size of the full run. A run over all 21,700 chart songs twice, as the pilot was run, is about 1,100 sub-agent sessions; a cheaper design (a shortlist of genres per song by year and place, larger batches) is needed first, and the owner should see a sample of chart assignments before any are stored.
- **Known limits:** the hidden songs are in the repository, so blindness rests on the brief; a model's knowledge is weakest for the music we are thinnest in; `none` answers tell us which genres our set lacks, which is useful in itself.
- **Supersedes** the Wikipedia-mapping plan in `docs/research/2026-11-24-data-quality.md` as first written.

### D30. Source tables are kept; the master list for a country-year is a recorded choice (owner's rule, restated 24 Nov)
- **Rule:** each source's table stays as researched; the master table combines them; a conflict is re-researched, reconciled or decided, and the decision is written down.
- **State:** chart rows are kept whole in `work/2026-11-24-wikicharts/`. Where an older researched list existed for a country-year, it stands and the chart rows were not shown; the two were not compared. The combine step is not built. Details and targets: `docs/research/2026-11-24-data-quality.md`.

### D29. The course has lectures, written as prose and marked until checked (owner, 24 Nov)
- **Choice:** `data/course.json` holds a thesis for the course and one lecture per chapter: a title, the session's question, three or four paragraphs. The connecting idea is that four things move music (people, patrons, machines, other music) and the question "who could hear this, and how did it reach them". A lecture names the genres it discusses and those become the chapter's stops, in the order named; the significance ranking only fills the remaining places.
- **Why (owner):** teach it as a professor would in a sit-down course: the connecting perspective, not one story per genre.
- **How it squares with "no made-up data":** the lectures are the lead's writing from general knowledge, not sourced data, and are shown with a notice saying so. Helper assignment H24 classes every factual sentence against sources; wrong and too-strong sentences are corrected, and `status` becomes `checked` chapter by chapter. Statements were kept to dates and events that are widely documented.
- **Supersedes** D25's "no prose story".

### D28. "Made there" for a chart song follows the first-named artist (lead, 24 Nov)
- **Choice:** a chart link is `home` when the first-named artist of the credit is recorded as from that country, `foreign` when recorded as from elsewhere, `charted` when there is no record. A person with two recorded countries counts for both. Featured guests do not decide. A list taken from a chart keeps chart order for "Heard there" whatever the roles (the scope carries `basis: chart`); "Made there" shows its home songs in the same order.
- **Why:** one rule a visitor can predict; a collaboration belongs first to the act it is credited to.
- **Source:** helper hand-backs (`work/*/origins.json`): the artist's Wikipedia article, the nationality in its first sentence or the infobox origin, each quote checked. H16 (Ireland, France, Germany, Italy, Spain, United Kingdom) is applied; it found 1,986 artists and left 288 unresolved. Three more batches are queued.
- **Known wrong cases:** "from" is where a group was formed or what the article's first sentence calls a person, so Boney M. counts as German and an emigrant counts for the country the article names. A credit whose first record does not open the credit text is left `charted`.

### D27. Onward stops at the foot of every playlist (lead, 24 Nov)
- **Choice:** under the songs, "Where next": from a genre, the genres it follows and leads to on the tree; from a place and time, the same place ten years earlier and later. One tap changes the playlist in place.
- **Why:** the site is for exploring (positioning record); a list that ends with nothing to do next sends the visitor away. The links come from data already there.
- **Not known:** whether tree neighbours are the stops people want; the usage log records `next`.

### D26. List and Data redone once on iOS list principles (lead, 24 Nov, at the owner's request)
- **List:** a full-width search field; areas as inset cards with the count trailing and a chevron; each genre a two-line row (name, then years and place) with a chevron that turns when open; "Open all" and "Close all" removed on phones; the scope control hidden until a genre is selected (it was four disabled buttons). **Data:** tabs on one row; a search field with one "Filters" button that unfolds the six selects as labelled rows; results as an inset list.
- **Why:** both views were first-week layouts: controls before content, small tap targets, browser-default disclosure triangles. iOS lists put content first and fold options away.
- **Not done:** the genre card's contents (links, tracks) keep their old layout; the Data detail sheet is unchanged.

### D25. The music course, version 1 (lead, 24 Nov)
- **Choice:** the Journey tab opens on a course: eleven chapters by era, up to six stops each, picked by the significance score with at most two per region and one per tradition, among genres that have a sourced definition and a playable list. A stop shows only what is in that genre's record. Reasons and the next versions are in `docs/proposals/2026-11-24-journeys-and-course.md`.
- **Why no prose story:** a sentence about why music changed is a claim; the rule is no claims without a source. Sourced chapter paragraphs are version 2.
- **Not known:** whether the significance scores deserve this much weight (never tested; issue 81).
- **Also:** a genre's playlist sheet may now open over the Journey tab.

### D24. Admin shows what people did, for both kinds of visitor; ideas are a list the owner orders (owner, 24 Nov)
- **Choice:** the admin page has four parts. Usage reads `admin_usage(days)`: visits per day, how far visits get (chose something, used a playlist, played a song, took a playlist away, shared), places, decades, genres, views and services, each split into signed in and not; signed-in people are listed with their activity; the travel log's totals. Ideas is the table `ideas`, seeded with thirty by the lead, reordered by dragging.
- **Why (owner):** only the anonymous row count was shown. **Why counts by visit:** a visitor who is not signed in has no identity in the log, by design (D15).
- **Limit:** dev's numbers include the lead's own test visits.

### D23. A trip is logged when a playlist is used, and marked where the listening happens (lead, 24 Nov)
- **Choice:** for a signed-in person, playing a song, opening a service or copying a prompt logs a trip (once per destination per visit; the same destination within a day is one trip). The playlist panel then carries one row: Loved it, Good, Not for me; after a mark, a score slider from 1 to 10 and a way to the note. A visitor who is not signed in sees one line after their first play, once per visit: "Sign in to keep a log of where you have been."
- **Why:** trips were logged only when a prompt was copied, which the new panel made rare; and marks could only be given on the account page, away from the music. The marks feed `taste()`, which journeys already read.
- **Not built:** marks on single songs. The page knows a song only by its artist and title text; marks must point at a stable song key (roadmap 10.3).
- **Not known:** whether the row is welcome or in the way. The usage log records `trip_mark`, `trip_rate` and `nudge`.

### D22. Chart rows enter as "charted": heard there, origin not recorded (lead, 24 Nov)
- **Choice:** `tools/ingest_charts.py` writes one year list per country and year from Wikipedia chart rows, with link role `charted`. "Heard there" shows a charted list in chart order. "Made there" ignores charted songs until the artist's country is recorded (helper assignments H16 to H19), at which point the role becomes `home` or `foreign`.
- **Why:** the chart proves the song was heard in the country; it says nothing of where the artist is from. Guessing would be made-up data; waiting for every origin would hold back thousands of true rows.
- **Rules:** only rows whose title and artist `tools/check_chart_rows.py` finds on the live page; a country-year that already has a researched list is not touched; a year-end chart outranks number ones for the same year; pages covering a whole decade are used only where the row's date names its year; charts of a subset of the public (R&B, country) are left out (D7); no release year is written from a chart year (D18).
- **Order:** year-end position; for number ones, the order they first led the chart. A year of number ones is not a ranking of the year's biggest songs: a song that led for one week sits beside one that led for ten. Weeks at number one are on the pages and are not read yet.
- **Cost:** every chart row is carried in the page; see the work log for the size. Loading a country's lists on demand is the remedy and is not built.
- **Evidence:** one record per page; each link stores the checked string and the check's date.
- **Later the same night:** a first ingest was pulled back and redone after malformed titles, by-artist summary rows and remark rows ("No release", "Various Artists", a sentence about a strike) were found in it; `tools/chart_rows.py` now removes them. The check cannot see a malformed title, because it ignores punctuation.

### D21. Two branches: `main` and `dev` (owner, 24 Nov)
- **Choice:** `dev` is the test site; `main` is live. The `review` branch is gone. The lead's unfinished work stays on local branches that are never pushed.
- **Why (owner):** dev is where testing goes; three versions is excessive. `review` existed because an earlier rule kept `dev` for features already approved, so anything awaiting approval needed a third place. That rule bought nothing: the release of 23 Nov built three branches for one commit.
- **Cost accepted:** `dev` can hold something the owner then rejects. It is fixed forward or reverted on `dev`; `main` is not affected.

### D20. Accounts open; filter capsule; controls in one corner; the tour holds play (owner, 23 Nov, 23:16 and 23:38)
- **New accounts are let in at once** (`db/006_open_signups.sql`). Owner: signing in gives a person their travel log, which needs no approval. Approval is for filing issues and voting (roadmap 8.5), which are not built; that gate will be its own flag when they are. The invite functions and the admin "Let in" action remain but no longer have a use for new people. Not known: whether open sign-in draws abuse; the 1,000 cap is the only limit.
- **A named filter shows as a capsule (a small pill) at top centre** of every content view except its home view. A genre filter's home view is the list, where the genre's entry is marked instead. Reason (owner): the filter tracks across views, so the reminder should too, at the minimum size that reads. With no filter the capsule shows the selected genre (lead's choice, question open).
- **Content controls sit bottom right** in tree and map. Reason: the owner asked for one corner; top centre is taken by the capsule and the bottom right is nearest the thumb. The imagery credit moved above the map controls. Question open.
- **The tour steps by Next/Done**, so every hint, including the account hint, is reached with or without signing in. **A play tap during the tour is held**: the button pulses and a line says what it would open, then the tour moves on. Reason (owner): leaving the page breaks the tour, but the button must not seem dead.
- Known flaws, accepted by the owner for this round: the capsule covers part of the tree's year axis; the held-play line covers the first song for a few seconds.

### D19. First impression, one sheet, and the list (owner's review, late 23 Nov)
- **Landing page.** A visitor who is not signed in first sees a full-screen page: a turning Earth, the one-line purpose, a coloured "Sign in with Google" and a plain "Explore without an account". Why (owner): the first impression should be attractive, and a little friction at the door encourages signing in without annoying. Signed-in people never see it; a visitor who chose to go on without an account is not shown it again on that device; a shared link opens straight on its view. Caution: new accounts are still let in by hand, so the page says so.
- **Guided start.** "Explore without an account", or signing in, leads to one question ("Where do you want to go?") with three one-tap answers, then four hints in turn: play a song, where the whole playlist is (the Listen tab is marked), where to go next, and where the travel log is (the account button is ringed). The suggested places are the countries with the fullest year lists today, not ones chosen by a listener test; the owner accepts this until the data is better.
- **One bottom sheet at a time on a phone.** The filter chips and the playlist button behave like tabs of one sheet: a filter replaces the playlist and the playlist button brings it back. Why (owner): a phone has no room to watch a playlist update behind a filter sheet, so two sheets are only clutter.
- **Sheet height.** No sheet comes closer to the filter row than half that row's height. The playlist sheet keeps one height on all its tabs (they are navigation and must not move), is sized by dragging and stays where it is left, closes when left very low and snaps to the limit when left near it.
- **Essential or Popular.** With one genre as the genre filter, the playlist holds either the genre's own hand-picked songs or what was most heard in the chosen place and time. Chosen in the genre filter. While Essential is shown the place and time chips are greyed, because that list does not use them. Known gaps: Popular is not yet narrowed to the genre (chart songs carry no genre: roadmap 5.3b); Essential ignores the years (5.3c).
- **A random genre** opens its playlist sheet over the view the person is in. A genre's sheet can sit over the tree, map, tunnel or list.
- **The list** has no floating "selected" bar. An entry has "Filter to this genre", which sets the genre filter, so the tree, map and tunnel show the same choice. Why (owner): the filters are the one way the views stay in step.
- **Not decided:** other ways to encourage signing in (ideas given to the owner, none built); whether the "selected" bar should also go from the tree, map and tunnel.

### D18. Release years: Wikipedia first, MusicBrainz as confirmation only
- **Choice:** the order of sources for a song's release year is: the song's own Wikipedia article; the artist's discography table; the album article (stored as "from the album"); the chart year as an upper bound; MusicBrainz only to confirm.
- **Why:** the owner's point that MusicBrainz often holds reissues was borne out. In a pilot it confirmed 37 of 40 Canadian songs of the 2010s but only 28 of 40 Japanese songs of the 1980s; for the rest it had only 1990s CD reissues. A later MusicBrainz year therefore says nothing against an earlier one, and only an earlier official release is treated as a flag.
- **Done:** one two-hour MusicBrainz pass over the first 1,821 of 6,022 place-list songs (alphabetical by country, so not a fair sample): 1,302 years confirmed within one year, 32 flagged as possibly late, 459 no usable match, 28 with no year of ours. The confirmations and flags are stored on the songs and shown in the Data tab. Owner agreed (23 Nov) that further two-hour runs are better spent elsewhere, so the pass is not continued.
- **Not built:** every Wikipedia step. Coverage of each is not known.

### D17. The playlist panel
Worked out with the owner by screenshots on 23 Nov. The reasons matter more than the layout:
- **The interface follows the vision** (principle 28). The panel shows what the app is for: the songs the site holds, then ways to listen on any service. "Ready-made playlist" is the first option under every service, marked "In development", because it is where the app is going. The playlist prompt is one option, not the frame.
- **Sections are tabs:** Songs, Listen, Sounds (a place and time only), Research. One section at a time, so the panel stays short.
- **A song row:** tapping the row stays in the app and unfolds the song's details (today: look-up links). The play arrow is the one control that leaves the app, and opens the song on the service chosen with "Play on". Reason (owner): play is an outside link, so it should not be the row's default.
- **Services** are named with a colour dot, not logos: the lead may not draw trademarks; the companies' official files could replace the dots under their own rules.
- **What belongs to the filters stays in the filters:** how long you stay, and heard there or made there, are chosen in the filter bar, which is always visible. The panel states them (the year range in the title, heard or made as the subtitle) and has no controls for them, and no "edit filters" button.
- **Display options** (which script song names are shown in) apply to the whole panel and sit behind the "…" button as a pop-out. The prompt keeps its own two options, language and name script, because what is pasted into a service is a separate matter from what is read on screen.
- **Removed:** "Copy link" (Share in the top bar does it), "Get this playlist" (it only switched tabs), "Play the first song" (each song has its own play control).
- **Known gaps:** the play arrow opens the service's search for the song, not the song, until per-service track ids are collected; whether the search links open the installed apps on a phone is not tested; a filter of several places with no list of its own falls back to "the sounds alive here" and can give an odd list (four mixed places gave 16 heavy metal songs); a title longer than two lines is cut; a genre's note is cut at two lines with no way to read the rest in the panel.

### D16. Charts come first from Wikipedia's list pages, read by script
- **Why (owner):** chart positions for one country and decade is weak; collect from the easiest, most available sources first.
- **Found:** English Wikipedia has about 1,170 chart list pages in uniform families that a script can read as tables:
  - Year-end charts with positions: Billboard Year-End Hot 100, United States, 1946 to 2025 (89 pages).
  - Weekly number ones by year: Germany 1956 on, Italy 1960 on, Spain 1961 on, Ireland 1962 on, France 1955 on, Canada 1957 to 2007, United States 1940 on, Japan (Oricon) 1967 on, Mexico 1961 on, Austria, Denmark, Finland, Australia, New Zealand, Argentina, Portugal, Poland, Switzerland and about 25 more countries with shorter runs.
  - United Kingdom top-ten singles by year, 1952 to 2026 (75 pages).
- **Choice:** `tools/wiki_charts.py` reads these pages into rows (page, year, position or date, title, artist). A number one on a national chart counts as heard there (D7). The rows are candidates in `work/2026-11-24-wikicharts/`; they enter `data/` through an ingest step for place-and-time lists, with the page as evidence and the chart position stored (D8).
- **What the site holds today, for comparison:** 2,359 chart-list songs, of which the United States is covered only for the 2010s and 1940s.
- **Not known:** how many rows the reader gets wrong on pages with unusual tables (to be measured by the row count per page and a sample). A number-one list says a song was the top seller for a week, not how it ranked over the year. Wikipedia's own accuracy is taken as given; the release year still needs the MusicBrainz check.
- **Discographies:** MusicBrainz stays the source for release years (D13). Wikipedia song articles carry a "Released" date for well-known songs and are the fallback where MusicBrainz has only reissues; not built.

### D15. Usage is logged for every visitor
- **Choice (owner):** the anonymous usage log no longer skips browsers that send "do not track" or Global Privacy Control.
- **Why:** the log holds what was used in the site (views opened, places and years chosen, prompts copied, screen size, language, the site the visitor came from) and a random number for the visit. No name, address, account or device identifier, nothing stored on the device, nothing sold or passed on. The signals exist to stop tracking of people; this does not track a person.
- **What changed with it:** the About text no longer promises "not at all if your browser asks not to be tracked"; it now says what is recorded.
- **Not known / caution:** the lead is not a lawyer. "Do not track" has no legal force. Global Privacy Control is a legal opt-out of the sale or sharing of personal information in some US states; this log is neither, as far as the lead can tell. If the site ever adds anything that identifies a person or a device, this choice must be looked at again.

### D14. What a duplicate is, and what the Data tab shows
- **Found (owner's screenshot, Justin Bieber):** two different things look like duplicates. (1) The Data tab lists one row per appearance of a song in a list, and calls the rows "songs": "Sorry" is one song record that appears in six lists. (2) Real duplicates: "Baby" exists twice, once credited "feat. Ludacris". By exact title and main artists there are 242 surplus song records in 225 groups, out of 10,915.
- **Choice:** the Data tab shows each song once, with its appearances under it. Song records with the same title, the same main artists and the same release year are merged by a script, keeping the fuller credit and all links; `tests/data.py` then forbids them. A version with a different main or featured line-up that is a different recording stays separate (owner's rule: with and without Rihanna are two songs); "feat." written on one copy and missing on the other, same year, is the same recording.
- **Not known:** how many of the 809 looser match candidates (`work/2026-11-23-schema/`) are real duplicates.
- **State:** not built.
- **2026-11-23, later:** built on branch `review`: `tools/merge_duplicates.py` removed 182 duplicate records (10,915 to 10,733 songs), `tests/data.py` forbids new ones, and the Data tab shows each song once with its other lists folded under it.

### D13. Validation is per field, by importance
- **Choice:** each field has an importance and its own check; year, country, artist country, the genre tie and duplicates are high. Plan: `docs/proposals/2026-11-24-validation.md`. "Sources checked" today covers only that the song's name is on the cited page (D6).
- **Why (owner):** song exists is a low bar; a wrong year or country breaks the filters.
- **State:** proposal. Roadmap 2.16.

### D12. Link previews use one small Worker
- **Choice:** `src/worker/index.js` runs for the page address only and writes the shared view ("Canada · 1980–2020 · Country") into the title and preview tags. The page itself sets the same words as the tab title and in the share sheet, from the same function (`src/worker/title.js`).
- **Why:** chat apps build a preview without running the page's script, so the page cannot do this itself. On a phone the address is rarely shown in full; the title has to say what is offered.
- **Cost and risk:** free plan, 100,000 Worker requests a day, one per page visit; no card, so no bill. Past the limit the page answers "too many requests" until midnight UTC. Static files stay free and unlimited.
- **Not known:** how each chat app caches previews. The Worker was not run locally (no Cloudflare runtime in the workspace); it is checked on the preview address after a push.
- **2026-11-23, later (owner's test on iPhone):** iMessage shows the preview at once; Facebook shows text first and the preview after sending; pasting into Signal gave the title with no link. Cause as far as the lead can tell: the share sheet was given both a text and an address, and iOS "Copy" then copies only the text. The share now passes the address without a text. Not confirmed on a phone.

### D11. Genre suggestions from helpers are decided by the lead
- **Choice:** every genre a helper names that the tree lacks gets a verdict from the lead: add, fold into an existing genre as a sub-genre, not now, or not real. The list is `docs/research/2026-11-24-genre-suggestions.md`.
- **Why (owner):** handing the evaluation back is deferring responsibility. The lead must know what it is organising.
- **Not known:** the verdicts rest on the lead's general knowledge, not on sources. Anything added still needs sourced records.

### D10. Sub-genres
- **Choice:** closely related styles that share a place and an era and that few people would seek out alone are one genre with named sub-genres. The sub-genres are listed on the genre's card and found by search, but research, coverage and the listener test treat the genre as one, with one combined playlist. Applies across the site.
- **Why (owner):** splitting them clutters the app and makes the tests impossible to pass.
- **Test for splitting instead** (principle 27): different language and place before globalisation, or a large following of its own.
- **State:** not built. Needs a `subgenres` field on the genre record, search over it, and the card.
- **2026-11-23, later:** built on branch `review`: field `subgenres` on a genre record, shown on the genre's entry in the list as "Includes", found by the search. 18 genres seeded from the verdict list. Not done: research and listener tests treating sub-genres as coverage targets.

### D9. The tree is decided by feel, by the lead
- **Choice (owner):** there is no right or wrong in the tree, only what feels right. The lead decides parentage and grouping with common sense and records it here; sources inform, they do not decide.
- **Applied:**
  - `rways`: a root. No source says it descends from ahwash, and the sources set the two against each other.
  - `koreanminyo`: a root, with a line to `pansori` (other). `pungmul` is renamed "Pungmul (nongak)" and its folk songs move to `koreanminyo`. Composed 1930s new folk songs (sinminyo) are a sub-genre of it.
  - `jiangnansizhu`: a root; the lines from `kunqu` and `guqin` are removed (nothing read supports them). `jiangnansizhu` → `guoyue` becomes guoyue's principal parent (the modern Chinese orchestra grew out of the sizhu ensemble in the 1920s); `guqin` → `guoyue` becomes "other".
  - Tradition "North Indian and Punjabi folk": lavani (Marathi, Maharashtra), garba (Gujarati) and Bihu (Assamese) stay separate genres. Each has its own language, region and a large living following (garba at Navratri alone is a mass event). The fault is the tradition's name, which is wrong for three of its members: renamed "Indian regional folk and Punjabi music".
- **State:** decided, not yet in `data/`. They go in together in the next data change, with the layout placed by `tools/layout/optimise.py`.
- **2026-11-23, later:** applied to `data/` on branch `review`. `rways` and `koreanminyo` added from the helper's records (H14) without their evidence keys, so their facts count as unchecked; sources are in `work/2026-11-23-H14/`. The rways start date is marked an estimate. Both placed on the tree by the layout method.

### D8. Order of songs in a place-and-time list
- **Choice:** where a chart exists, each song's chart position is stored on its link (`chart_pos`, with the chart's name) and is the first factor in the order. Any departure from chart order is made by a stated rule in the code, never by hand. Rule, version 1: charted songs in chart order; then songs with no chart position, by evidence weight; a foreign song with no local chart position never sits above a charted one.
- **Why (owner):** the chart should be a factor; the assumption behind the order must be explicit and tested against user feedback.
- **What is known about the present order:** for Japan in the 1980s the order is the Oricon year-end order of a chosen subset, with a few foreign songs placed in between. It matches the chart position in 62 of 127 cases because skipped songs shift every later rank. The list was made in the artifact, before this repository. **Why those songs were chosen and others skipped was never written down and is not known.**
- **State:** not built. Version 1 is an assumption to be tested with the listener test and real feedback.

### D7. What counts as "heard there"
- **Choice:** a song counts as heard in a country when the source measures or reflects the general public there: a national sales or airplay chart, or an open, widely recognised award with no built-in slant. A list made by or for a subset of the population (one community's favourites, one critic's picks, a genre award) does not count. An award given in another country does not count.
- **Applied to Japan 1980s:** songs resting only on an unranked "foreign singles of the year" table, a TV special prize or a UK award are not evidence of being heard in Japan; they stay, marked unverified, until a chart row is found.

### D6. What "verified" means, and what it does not
- **Verified means one thing:** a script fetched the recorded page and found the recorded words on it. For a song, the words are its artist and title on a page that the researcher tied to the genre or the place and year (a chart row, a track list, an article naming it).
- **It therefore shows:** the song exists under that name, and the page mentions it.
- **It does not show:** that the year is the first release (many are reissue years), that the song is typical of the genre (many ties are an album title naming the genre), that it was popular, or that it can be played on a streaming service.
- **So:** "verified" is shown to the user as "source checked", per fact, not as a mark of quality. Whether a list is any good is the listener test's job, not this one's.
- **Old data** (everything from before 23 Nov) is unverified until checked and is marked so in the app.
- **Unverifiable sources** (a site that refuses scripts, such as Smithsonian Folkways; a dead page): the fact stays, marked unverified. The owner is not asked to check pages by hand.
- **Start dates and peaks with no source** are stored and shown as estimates.

### D5. How researched songs reach the site ("ingest")
- **Choice:** `tools/ingest.py` copies a helper's researched genre from `work/` into `data/`: the definition, and each song that has at least one source-checked claim matching its artist and title, with that evidence attached. Songs without one are left out. Under 12 songs the genre is marked thin.
- **What the user sees:** the genre gets a definition and a playlist; a status on the playlist says Verified, Partly verified or Unverified (D6).
- **Not done by ingest:** de-duplicating against songs already in the data beyond exact artist and title, checking years, ranking. Those are later steps and known gaps.

### D4. Verification effort
- **Choice:** the lead does not rerun a helper's full check as routine. A rerun is for a sample, or when something looks wrong. More genre research is on hold until the researched genres are on the site and a listener test says how good they are.
- **Why (owner):** every full rerun on 23 Nov agreed with the helper; the day went to an obscure corner while the app has larger gaps.

### D3. One demo per review round
- **Choice:** everything waiting for the owner goes on one branch, `review`, pushed once. **Why:** six feature branches cost six Cloudflare builds for one review.

### D2. Tree layout
- **Choice:** the stored layout (`data/layout.json`) is the artifact's; `tools/layout/optimise.py` reproduces its cost within 0.24% and places new genres without moving old ones.
- **Not known:** the cause of the 0.24% difference; the original optimiser's exact settings were recovered from saved files, not from a written record.

### D1. No made-up data
- **Choice (owner):** nothing is shown as sourced unless the script found its words on its page. Quotes come from raw page text, never from a model's reading. See `CLAUDE.md`.

### D149. A duet does not stand for the song sung alone
- **Found:** the library counted two records as one song when the first name and the title were the same. So One stood under U2 and Mary J. Blige in 2005, The Twist under Chubby Checker and the Fat Boys in 1988, and the originals were missing.
- **Choice:** where MusicBrainz has a recording by the first artist alone, older and much released, it is a song of its own (`41_originals.py`): 129 were added, and 22 places in charts and lists moved to them. A video or a preview belongs to the one it was played as.

### D150. A leader and his band are one performer
- **Found:** "Fire" of 1967 stood under Jimi Hendrix and once more under The Jimi Hendrix Experience, and "Hard" by Rihanna once more under Young Jeezy, who is a guest on it. A list showed the same song twice, and a playlist could take both.
- **Choice:** one entry, under the name more people know it by, with the first of the two years (`33_twins.py`). A song that stood under one of its singers alone belongs to everyone on it.
- **Left apart:** a remix that was a hit of its own ("Finesse" with Cardi B), a version in another language, and an evening that people know by name (the John Mayer Trio). They are named in the script.
- **What it costs:** where a band recorded a song twice, only the better known one is left, as with everybody else's songs.

### D151. Singers everybody at home knows are asked for by name
- **Found:** the library was built from charts, MusicBrainz and what people play today, and all three lean to English and to the last thirty years. Of 13,000 well known singers and bands of 190 countries, written down by name, 58 in 100 were missing or had fewer than eight songs.
- **Choice:** the names stand in `tools/library/artists_by_name.txt`, and `add_artists.py` asks Deezer and Apple for their best known songs, up to twelve each. The list says only who; every song, year and picture comes from a catalogue.
- **Whose songs they are:** a name alone is not enough, since many people share one. The artist's number from MusicBrainz or Wikidata decides, or two songs that MusicBrainz knows too, or a long name that nobody else bears.
- **Years:** for a singer of old, a service gives the year of the compact disc. Such a year is left out, and the song waits for a better one (D153).

### D152. The first records play whole, from the Internet Archive
- **Choice:** recordings from before 1926 are free of rights in the United States. The Internet Archive holds 69,000 sides of that age. The 1,780 that MusicBrainz knows under the same artist and title came in (`42_first_records.py`), and they play whole in our own player, so on a locked phone too.
- **Left out:** speeches and sketches, sides whose date cannot be right (the band leader was a child, or nobody else recorded the song until ten years later), whole collections, and songs that mock a people by the names of that time.
- **Every January:** the records of one more year become free. On 1 January 2027 set `LAST` to 1926 and run the step again.

### D153. A year from Discogs where MusicBrainz has none
- **Choice:** a song without a year gets the earliest one that Discogs gives for a record of that artist with that title, compilations aside (`43_missing_years.py`). It is not believed when the singer was a child or dead then, or when it lies more than thirty years after the first record.

### D154. How a song feels is measured, not guessed
- **Found:** the site's agent put ballads on the dance floor, because a title and a style do not say how a record sounds. Asked to think longer, the model needed two to three times the allowance and in one case of two gave no list at all.
- **Choice:** AcousticBrainz (free data, 2015 to 2022) holds what a machine heard in seven million recordings. 356,000 of our songs are among them, nine in ten of the well known ones. `44_feel.py` makes one number of it, the energy from 1 to 9, and keeps the beats a minute and whether anybody sings.
- **How sure it is:** 470 well known songs were rated by hand to set the scale. Left out one at a time, four in five are told within a point and a half. Beats a minute are right in three cases of four and double or half in most others. How cheerful a song is could not be told, so nothing is said about it.
- **Where nobody measured:** the artist's other songs and the style give an estimate, marked as one (`e~4`), which counts for less.
- **What uses it:** the agent plans each part of a list with an energy, chooses among songs that have it, and the order within a part is worked out by rule (`src/shared/flow.js`): energy follows a line, tempos move in small steps, nobody comes twice in a row. "Order for the best flow" no longer costs any allowance, a list made without the model holds together, and agents that connect see the same numbers.
- **What shows it:** a line over the songs of a playlist that was made for a mood or an occasion, low where it is calm and high where it is lively (`src/app/ui/rise.jsx`). Pressing for the best flow visibly smooths it. Numbers are not shown to anybody: they would claim more than a machine knows.

### D155. The site's agent thinks briefly, and asks again when nothing answers
- **Choice:** the model works at its lowest effort. A list of 20 to 24 songs costs 180 to 260 units, so the free allowance makes about 40 a day. At the next higher effort it was 470 to 680.
- **Hiccups:** the service sometimes refuses both models at once for a few seconds. The agent then waits four seconds and asks once more before it falls back to its rules.

### D156. A song without a year stands where its artist was recording
- **Found:** 30,000 songs have no year, half of them by the singers of D151: no catalogue dates their records before the compact disc. They were on the artist's page and in the search, and nowhere on the globe. Hungary in 1938 had three songs, although the library holds Karády Katalin.
- **Choice:** such a song stands in the years its artist was recording in: the bulk of the years his other songs have, or, if none has one, the years between 21 and 45 of a singer and the first twelve of a band (`recording` in `tools/site_data.py`). A page takes them only where fewer than sixteen songs with a year are at hand, puts them after those, and says "year not known" beside each. The site's agent and others that connect get them the same way.
- **Why those ages:** half of the singers here made half of their songs between 26 and 37, nine in ten between 21 and 49. Half of the bands did within five years of their beginning.
- **Not done:** no year is written into the library, and where neither an artist's years nor his age are known the song stays off the globe.

### D157. A part for dancing takes what people dance to
- **Found:** with energy alone, the agent's first dance floor had Complicated and Torn on it: loud and fast, and nobody dances to them. No machine had measured it either; AcousticBrainz calls Torn more danceable than Get Lucky.
- **Choice:** where the title or the feel of a section speaks of dancing, its songs come from about 240 styles that people dance to, from swing to amapiano (`DANCE` in `src/shared/cook.js`). Songs of other styles are neither offered nor taken there, unless the listener named them, or named a style of their own to dance to.

### D158. R&B is not hip hop, and an original has its own genres
- **Found:** Discogs keeps R&B on its shelf for hip hop, so All of Me and Un-Break My Heart stood under hip hop first. And the originals of D149 had come with the genres of the later remix: Forever Young by Alphaville was EDM.
- **Choice:** hip hop is taken from songs that the shops file elsewhere, when their singer is no rapper to the shops or to those who tag artists at MusicBrainz (2,440 songs). An original takes the genres its artist's other songs of the time have (75 songs). Both are in `styles.py` and run with step 34.
- **And:** one track at Apple or Deezer, or one recording at MusicBrainz, that stood under two singers in the same year is one song by both (128, such as Seven Spanish Angels).

### D159. YouTube is asked officially, by a job on GitHub
- **Why:** the videos come from what people played and linked to. Some are gone, may not be shown elsewhere or are another song, and 240,000 songs have none. Only YouTube knows, and its official interface answers 10,000 questions a day for free.
- **Choice:** the key belongs to the owner and is a secret of the repository on GitHub. Only the job `.github/workflows/videos.yml` can use it; the lead never sees it. The job runs `45_videos.py ask` and leaves the answers under the tag `videos-said`, a file for each day, from where they are read here.
- **What the first day said (24 December):** of 375,000 videos, one in nine was no good: 30,000 play in hardly any country, 8,400 are gone, 1,100 play only on YouTube itself or for adults, and 1,000 are another song, a cover or a whole album. 20,500 songs got their second choice, 20,000 lost their video. For 8,800 more, whose video did not play in Canada or the United States, one that does comes first now.
- **Which video stands first:** one that plays in Canada, the United States and most other places, then the recording that the song is, before a concert or a lyric video. The second is one for the countries where the first does not play.
- **Where missing ones are looked for:** YouTube's own page for an artist's records can only be searched, a hundred times a day, fifty songs each time. The uploads of record companies, archives and artists can be read, fifty titles a question. The job reads where the page before brought most.
- **Every month:** YouTube lets nobody keep its answers for more than 30 days without asking again. Once the job's file is on `main`, it runs once a day and asks again about whatever is older than 25 days.

### D160. A list draws on the whole world where the request leaves it open
- **Found:** for a dinner that turns into dancing the model named British and American hits for 20 of 24 songs, although it is told what this site is. Its instructions alone did not change that.
- **Choice:** where a request names no place, style, artist or language, each part of the list is also offered well known songs of styles from everywhere that suit its energy (`WORLD` in `src/shared/cook.js`), and `compose` in `src/worker/agent.js` holds the shares: at most 55 of 100 songs from the United States and Britain (70 for someone who wants what they know), and at most 40 of 100 that everybody knows (10 for someone who wants to discover).
- **Seen:** the next list for the same request had songs from ten countries, and a dance floor of disco, rumba, salsa and Turkish funk.

### D161. A name is found with its "The" or without it
- **Found:** a listener asked for the Carpenters. The library writes Carpenters, so the search found nobody, and the agent still said that it had put them in.
- **Choice:** "the" counts for the order of what is found and is never required, in the page's search, for the site's agent and for others that connect. And the agent says by name whom the library does not have.

### D162. What a review asks for is looked for by rule, before anything the model thinks of
- **Found:** a list for an aunt from Manila was sent back with "More Filipino love songs from the seventies please". The agent answered that it had understood, and put in seven songs, none of them Filipino. Without the model it was worse: "nothing from the eighties" brought songs from the eighties.
- **Choice:** `wishes` in `src/worker/agent.js` reads a country, a style or years out of "more …", "add …" and the like, and `wished` in `src/worker/room.js` looks for exactly that. The model only chooses among what is found. `called` does the same for names ("Where is ABBA?", "add Bella Ciao"), for whatever the model has not put in itself. A clause that says no asks for nothing ("nothing more from the eighties"). Songs the model adds that nobody asked for are at most as many as were rejected.
- **Time:** a review with the model took two minutes. What is asked for by kind is looked for while the model still reads the rest.
- **What is not wanted:** decades count now as styles did, in a request and in a review, with the model and without it. Countries named by their people ("French songs"), decades in words and either half of a style's double name ("soft rock", "Motown") are read by rule too.
- **In the place of a rejected song** comes one like those the part was made of: about the subject, or of its styles and its energy. Before, a Christmas list was filled up with any well known American song.

### D163. A style's name in the tree is often narrower than what people mean by it
- **Found:** listeners say "contemporary R&B" for forty years of music, and the tree's branches for it are new jack swing, 90s R&B, Y2K R&B and alternative R&B. "Hello" by Lionel Richie (1984) stood under new jack swing, "All of Me" (2013) under Y2K R&B. In the same way "classic rock" had become British beat ("Oye Como Va", Lou Reed), and what Michael Giacchino wrote for films was game music.
- **Choice:** the year decides about R&B, and for new jack swing and alternative R&B somebody must have said it, of the recording or of the singer (5,500 songs). R&B of today that nobody calls alternative has no branch and is filed as R&B. British beat is music of the sixties from outside North America (1,600 songs). Game music is what listeners at MusicBrainz know its composer for (750 songs). All three are in `styles.py` and run with step 34.
- **In a request:** the other names in the tree count as well ("drum and bass", "big band", "rockabilly"), and a short table in `cook.js` has what people say that no tree has ("oldies", "show tunes", "lo-fi"). Names that mean something else in a sentence are left out: a run in March, a house party, a drive through the country.

### D164. What the site does with a model's answer is checked against a stand-in
- **Why:** a list costs 200 to 500 units of a small daily allowance, so faults in the way the site used an answer were found one at a time, on the test site, hours apart.
- **Choice:** `tests/stand/model.py` answers in the model's place, always the same way and with a model's mistakes: a song that does not exist, a number twice, more songs than were asked for. The site takes an address for a model of one's own (`MODEL`), which only the checks set. What the stand-in cannot show is whether the model's taste is any good: for that, lists are still made and read on the test site.

### D165. An occasion says how lively, a style says what, a country says where from
- **Found:** "Jazz for a dinner" made a list of jazz without any thought of the dinner, and "Italian songs for a dinner" a list in which three songs of 24 were Italian.
- **Choice:** where a request names both, the occasion gives the energy of each part and the styles named are the ones it is made of; two moments with a "then" between them are two parts. A country named by its people, or "only music from …", means that every song comes from there (`only` in `src/shared/cook.js`). Where no country was named, each country gets as large a part as it has among the best candidates.

### D166. The release of 24 December
- **What:** the owner approved the second version at 18:30. `main` moved to 882256d, and `db/012` to `db/017` were applied to the live database one after the other. Before and after, the number and the contents of all rows were the same: 3 people, 38 trips, 1,468 events.
- **The old issues on GitHub:** all 72 are closed, each with a line on what became of it and a link to the plan.
- **His playlists:** on his word (19:03) the four he had made on the test site were made again on the live one, through what the site offers to anybody, and entered in his account there. Songs, order, reasons, marks and comments came along. The conversations did not.

### D167. A listening room is one object that keeps the time
- **Choice:** a room is an object of its own at Cloudflare (`src/worker/party.js`), beside those for playlists. It holds the evening, the list, the wishes and the votes, and it alone says which song is on and since when. A device that plays asks the room for its time a few times, takes the answer that was quickest there and back, and moves its player only when that is more than a second off. Two devices, one with a clock wrong by four seconds, stay within half a second in the checks.
- **Only YouTube and the Internet Archive.** A page may start, stop and move whole songs only there. Spotify forbids playing its songs in step for several people, and Apple's player takes no orders from a page.
- **Asleep between messages.** The object is only awake while something happens, so an evening costs a small part of the free allowance.
- **What it cannot do:** advertisements reach people without Premium at different moments. Whoever had one is moved back into step after it.

### D168. The DJ works by rule; the model reads what rules cannot
- **Why:** a room has a hundred small decisions an hour, and each has to be made at once. The model costs up to 100 units and several seconds a time, and an evening would use up the day's allowance.
- **Choice:** the model reads the occasion once, and those lines that the rules in `src/worker/evening.js` cannot read. Everything else is `src/shared/dj.js`: the evening is a line of energy; a wish goes where it suits that line, the sooner the more people want it; everybody's first wish comes before anybody's second; a vote moves a song by a place or so, and the very next song stands, so that the list can still be read; what half the room is against goes, unless those who want it are as many. Songs people liked teach the DJ their styles for the rest of the evening.
- **Seen:** ninety typical lines ("something Swedish", "ymca", "less loud please", "Bon Jovi living on a prayer") are answered in about a tenth of a second.

### D169. Whoever has the link is in, and the key makes a host
- **Choice:** a room has no accounts. The address lets people in, a name is enough, and each device makes up a secret of its own, by which it is known when it comes back. The one who opened the room holds its key, can pause, skip, change the evening and show somebody out. How somebody voted is told to nobody else, not to the host either: only the counts.
- **Why:** at a family evening nobody signs up to ask for a song.
- **Cleared away:** a room is deleted a month after the last visit.

### D170. A person's own agent hosts as freely as a person would
- **The owner's decision, 24 December, 19:03:** what somebody's own Claude or ChatGPT writes to be said between songs goes in as written. It is told once to keep to what it is fairly sure of, and nothing is checked against the library. A human host makes mistakes too, and nobody's safety hangs on it.
- **The site's own model is another matter.** It is small, and invents history where it does not know any. What it says comes from what the library holds on the song.

### D171. An evening tastes of its day and of its people
- **Found:** the first room on the test site was for "Christmas Eve at my parents' house … Swedish and Canadian family, from 8 to 80". It opened with Wicked Game and had two Christmas songs among eight, nothing Swedish, and by rule alone it would have been house music, for the parents' house. Later in the evening the Christmas songs stopped altogether, because their distance was counted in a list whose length no longer changed.
- **Choice:** the room knows flavours (`spices` in `src/worker/evening.js`): the day, and each country the people or the place have to do with. Each says how often it wants to turn up in each part: half of a Christmas dinner, a quarter of the dancing, a third of both from the families' own countries; one song in four from where they come from, one in two at "an Italian dinner". The DJ looks at his own last eleven songs and brings the flavour that is furthest behind (`due` in `src/shared/dj.js`), so the share holds all evening, whatever is asked for in between.
- **A country is a flavour, not a fence.** Only "Italian songs for a dinner" or "music from Brazil" means nothing else. A barbecue in Vancouver is not an evening of Canadian music.
- **With children or grandparents there** the DJ leaves out rap and alternative R&B of his own accord. Anybody may still ask for it.

### D172. What the listener adds comes next, and the list goes on after it
- **Choice:** the player still has one list. The songs right behind the one that is on are the listener's own, and `added` in `src/app/core/player.js` counts them. They are shown apart, under "Your queue", can be moved and taken out, and stay when another list is started. A song chosen by hand further down leaves them waiting; one step back puts the song that was on among them again.
- **In a room** "Add to queue" asks the DJ for the song.

### D173. The host's words belong to the playlist, and the player waits for them
- **Choice:** what is said is kept with the song or the section it comes before (`talk`, at most 600 letters, about forty seconds), so it is shared, moved and deleted with it. The player says it before the song (`src/app/core/host.js`), and a listener can switch the host off once for all playlists. "Next" goes past the words to the song.
- **The site's host** is written by rule (`src/shared/host.js`) from what the library holds: before the first song of each section and before every third or fourth of the others. It costs nothing and invents nothing. Whenever the songs change it is written anew, because "now thirty years back" has to stay true. As soon as a person or their assistant has written a word, the site's host changes nothing more (`host` in the playlist: `house` or `own`).
- **The first try** told, before a playlist for somebody's father, that Víctor Jara was tortured and killed. Sentences of that kind stay on the style's page and are not read out between two songs. A style's story is also left out before a song that is older than the style.
- **The voice** is the device's own (`speechSynthesis`) unless somebody has chosen a natural one (D175). Where a device has no voice, the words stay on the screen for as long as it takes to read them.

### D174. The DJ's words are ready before the song is over
- **Choice:** in the last minute of a song the room writes what is said before the next one, and tells the devices that play. A device with a natural voice records it then and tells the room how long it is. When the song is over the next one is set to begin when the words are done, so that devices in two cities say it and play it together.
- **When it speaks:** at the beginning, when a new part of the evening begins, before a song that somebody asked for, and otherwise when three songs went by without a word. Never twice in a row for a request. A song that was skipped or taken out leaves no time, and the next one simply begins.
- **Who decides:** whoever opens the room, and any host in the room's menu. Rooms opened before this stay quiet.

### D175. The natural voice is made on the listener's device
- **Found:** the small free model that was to record the words had been withdrawn by its provider on 20 November, which showed on 24 December, when the first real recording was asked for. The natural voices the provider still has cost 1,400 and 2,700 units for 1,000 letters, so one playlist would use up a third of a day's allowance, or most of it.
- **Choice:** Kokoro, an open model of 82 million numbers, runs in the browser itself, in a thread of its own (`src/app/voice/speak.js`). Rounded to eight bits it is 92 MB, with what it needs 112 MB, fetched once and kept on the device. eSpeak NG tells how words are read. It costs nothing, and nothing leaves the device but the finished recording.
- **Recorded once for all:** whoever may work on a playlist records its words while they look at it, and hands the recordings in (`record` in `src/worker/room.js`); everyone else just hears them. A recording carries a sign of the words it was made from, so one of older words is not taken.
- **Names** are read in the language of the country they come from, unless the title is English: `src/app/voice/words.js`, with a list of 5,000 words that tell an English title, worked out from the library. A title in other letters is not said at all; the host names the singer.
- **Speed:** on this computer, which is slow, ten seconds of speech take twenty. A phone of the last years should be three times as fast. A device that is shut down in the middle of it is not asked again by itself.
- **Seen:** a speech recogniser wrote down the English of nine introductions without a mistake and most of the Spanish names. French and Swedish names it only half understood, set for English as it was.
- **Where the files are:** on the branch `voice` of this repository, put together by `tools/voice/pack.py`; `build.py` fetches one fixed commit of it. Without it the site is built all the same and offers the device's voice alone. eSpeak NG is under the GPL, which asks that its source can be had: the branch and the page About say where.
- **Considered:** recording on GitHub's machines, which their terms do not allow for such a use; and the provider's voices with a payment card, at about 7 cents a playlist, which stays possible.

### D176. The history is told in recordings made once
- **Choice:** the text of the chapters is ours and seldom changes, so it was recorded once, with the whole model and with sounds set by hand for the names the rules miss (`tools/voice/tell.mjs`). Everybody hears it at once, on any phone, without fetching a voice. A paragraph is told before the first song that belongs to it (`src/shared/tell.js`), and what comes after the last songs before the last of them, so that a chapter ends with music.
- **Where:** on the branch `told`, apart from the voice itself, so that a new recording does not send anybody the voice again. A file is named after its text: a paragraph that is changed has no recording until `tell.py` has run, and the device reads it in the meantime.

### D177. Friends know each other by a link, and nothing is shown that was not switched on
- **Choice:** there is no search for people. A link or a code that works once makes two people friends; somebody who has opened a page can be asked as well. A page starts closed, and so does the song somebody hears. Blocking tells the other one nothing: no page, no name, no friendship. A report hands a message to the owner only because the one who received it does so.
- **Why a link:** friends far apart already write to each other somewhere, and a link goes there. A search by name would let strangers try names.
- **Why functions and not rules on the tables:** what may be seen depends on both sides (a friendship, a block, a page's setting). In one place it can be read and tried; `db/test.sh` does so as two friends, a stranger, the owner and a visitor.
- **What the owner sees:** counts, as before, and what was reported. Whoever keeps a database can always open it; the site shows messages to nobody but the two, and the page About says so.

### D178. A conversation asks for what is new; it is not told
- **Choice:** the page asks every four seconds while a conversation is open, and once a minute otherwise. A live line would need a library or an object at Cloudflare for every pair of friends, for a gain of two seconds.

### D179. A notification says what a friend wrote, and nobody on the way can read it
- **Choice:** Web Push, the standard way for a page to reach a phone, without a library and without a service of our own in between. The site makes its signing key for itself on the first day and keeps it in one object (`Bells`), so no secret stands in the repository or in anybody's hands. Messages are sealed for the device (RFC 8291); the check opens one with the standard's own example.
- **Two halves:** the database knows that a person has a device with a number, the object knows the address behind the number. A friend's page never sees either: it says "I have written to Bea", and the Worker asks the database with the writer's own sign-in.
- **Not too often:** a message is told of once, six seconds after it was sent, and not at all when it was read by then.
- **Asked for once,** after somebody has written and waits for an answer, and otherwise under Friends. Signing out takes it off the device.
- **Seen:** Apple and Google take the site's signature. Asked to reach a device that does not exist, they say so, and with a false signature they refuse. That a real phone rings is still to be tried.

### D180. An assistant is the DJ on top of the house, not in its place
- **Choice:** three tools. `open_room` plans the parts, names the songs of the first hour and what is said before them; `read_room` tells what people typed and voted, and can wait for it; `host_room` does what a DJ does. The room goes on with its own part all the while: it fills the list up, gives wishes a place, follows the votes and skips what nobody wants.
- **Why:** an assistant acts only while it answers in its chat. It can wait 45 seconds at a time and ask again, but sooner or later the chat stops, and an evening must not stop with it. How long Claude or ChatGPT stay is up to them.
- **It costs the site nothing:** the evening is planned by rule from the parts the assistant gives. Lines that the rules cannot read go to the site's model as in every room, and the assistant may put its own answer over it.
- **Whose words:** what the assistant says stands under its name, what the house says does not. An assistant that only looks at a room is not shown as its DJ. The key is the host's link, so the host decides who gets it.
- **Found while trying it:** a line under a wish may promise a song that cannot be played whole; such a line is held back and the assistant is told. And a Swedish family got a film score at dinner, because its composer is Swedish: scores, symphonies, metal and the like now come only where somebody asked for them.

### D181. What an assistant is told first has to fit in 4,096 letters
- **Found** in a session of Claude that had this connector: the guide ended in the middle of a sentence, after exactly 4,096 letters. The live site's was just short enough, the test site's was not.
- **Choice:** the guide says what matters for all tools together, and each tool's own description says the rest, in at most 1,024 letters. `tests/worker.py` measures both.

### D182. The key that was measured orders a list, and is shown to nobody
- **Found:** against the keys that Wikidata names for 630 popular songs, the machine's key is right for 41 in 100. Seven more have the relative key, sixteen are a fifth off. It hears which notes there are and takes the wrong one for the key note. In 77 of 100 cases its notes are the right ones, or all but one of them.
- **Choice:** where the recordings of a song agree, its key goes into the number that says how the song feels (`src/shared/flow.js`), and the order of a list prefers neighbours on the circle of fifths. On 420 lists of fourteen songs, 42 in 100 neighbours then go together, up from 28, and the steps in energy and tempo stay as small as they were.
- **What a page says of a key** comes from the song's article on Wikipedia, with a link. Where there is none, nothing is said.

### D183. What is written about songs comes from Wikipedia, and only facts are taken
- **Choice:** the whole file of articles is read once, and from the articles on songs come the writers, the producers, the key, the tempo, and the categories people have filed the song under ("Songs about loneliness", "Songs about New York City"). `themes.txt` gathers those into 34 themes.
- **Instead of a model:** the plan had been to let a language model say what the best known songs are about. People have done it already, for more songs, and each can be looked up.
- **The licence** (CC BY-SA) is for the text. Names, keys and subjects are facts; none of the text is copied, the page About names the source and every song links to its article. It allows uses that earn money, which the tags behind our styles do not.
- **A song and its article** belong together when the title is the same and the box, or the short description, names the artist. An article often tells of several versions: each version's key and tempo are only those that stand under its own box.

### D184. Whether anybody sings is worked out, not heard
- **Found:** the machine's word for it was right in one case of three: of 68,500 songs it called wordless, more than half are sung.
- **Choice:** MusicBrainz knows for 200,000 songs that they have words, or none. For the others the artist's other songs, the style, the title and the machine together decide, by what those 200,000 teach. Tried on songs it had not seen, nine in ten of those it calls wordless are.

### D185. A tempo that was counted double is halved
- **Found:** where Wikipedia names a tempo, the machine's is the same in 71 of 100 cases, and double in most of the others: a ballad of 70 beats is heard as 140.
- **Choice:** how fast it says a song is, how lively the recording is and the style tell when that has happened; learned from the songs with a tempo on Wikipedia. That makes 76 of 100 right. Where an article names the tempo, that one is taken.

### D186. The people behind the songs have pages
- **Choice:** who wrote and who produced a song stands on its page, and leads to everything else of theirs in the library. In the articles a name is taken from the page it links to and not from its label, so Timothy Mosley is Timbaland.
- **Left out:** a search for them. They are found from a song, from the page Search, and by asking for "songs written by Carole King".

### D187. "French songs" are first of all sung in French
- **Choice:** in a list that must come from one country, songs known to be in English come after the others. "Songs in Spanish" and "Spanish-language" mean the language and not the country, so Mexico and Colombia are in it.

### D188. What a country loves is read from people's own lists
- **The problem:** worldwide counts hardly know a song that every Austrian can sing, and a chart says what was sold in one week and not what stayed. Lists for a life had the right charts and missed the songs people still like.
- **Choice:** Deezer shows everybody the lists its listeners make and name themselves: "svenska klassiker", "música chilena". `lists_by_name.txt` holds how such lists are called in 220 countries, up to 160 lists of each are read, and a song counts once for every person who put it into one. Lists that are copies of each other count once, and so do the lists of one person. A list in which fewer than a quarter of the songs we know are from there, or from the neighbours, is about something else. What is loved is taken from lists named as one does at home, where twenty people have made some: "city pop" and "Thai songs" are names that listeners abroad give, and their favourites are others.
- **Use:** the first hundred of a country have a page (`/loved/SE`), the first of every country stand together (`/loved`). On a country's own pages and in lists for people who lived there a song is as well known as it is at home. Elsewhere the worldwide count goes on being used.
- **Kept:** how many lists hold a song, in `data/lists/`. Not whose they are: the reader keeps a number that tells two makers apart, and that stays outside the repository.
- **What they lack:** lists are made by people who use Deezer now, so what is loved leans to those under sixty and to countries where it is used. China, Korea and Iran have few.

### D189. A neighbour's song counts where it is understood
- **Found:** a list for a Swedish woman had three songs in Finnish that no Swede would know, because a year without charts borrows from the neighbours.
- **Choice:** `HEARS` in `src/shared/cook.js` says whose songs cross which border: Norwegian and Danish ones reach Sweden, Tanzanian ones Kenya, Russian ones Estonia and not the other way round. Songs in English cross everywhere. Where neighbours share a language, as in South America or the Arab world, all of them count as before.

### D190. Spotify's player is switched off
- **The owner's decision** of 25 December 2026: Spotify's rules allow its player neither in an app with an agent nor beside another service's songs, and in nothing that earns.
- **Choice:** one line in `src/app/core/player.js` (`SWITCH`) says which services' players the site offers. The code for Spotify's stays, because he asked for a switch and not for its removal; it is not covered by a check while it is off (the last version that checked it is commit 08736a1).
- **Stays:** opening a song in Spotify, the dot that says Spotify has it, and the text for its own AI. None of them plays anything here.

### D191. The game asks what the video does not give away
- **What may be heard:** Apple forbids its previews in games, so a game plays whole songs from YouTube, whose player has to stay in sight and shows the title. Records of before 1926 come from the Internet Archive as sound alone.
- **So the questions are** when a song came out, where it is from, and whose youth it belongs to. Who sings and what it is called are asked only when the one whose device plays runs the game and does not guess.
- **No points for speed.** The youngest would win every time, and connections differ. A year counts for less the further off it is.
- **Only years with a witness:** a chart of that time or an article on the song. `tools/site_data.py` writes 1,500 well known songs and the favourites of 85 countries into `guess.json`. Songs from somebody's youth come from the playlist engine, those whose year agrees with the chart they stood in.
- **What is told afterwards** is put together by rule from the library: charts, the singer's age and town, writers, the place a song is about, how its style began. No model writes it, so nothing is made up and a game costs nothing.
- **Before the answer is out** the room tells what song it is only to the devices that play it.

### D192. Before a list for a life is made, the person is asked by ear
25 December. The owner had lists made for himself and for his grandmother. The songs were from the right years, places and styles, and they "didn't feel like her or something she would choose or historically chose". Years, places and styles say what somebody could have heard. Only the person knows what was theirs, and most people cannot name it when asked, but know it at once when they see or hear it. So the page for a life asks before it makes anything (`src/shared/ear.js`, `/api/ear`, `src/app/views/ear.jsx`).
- **Seven stages at most.** A new one begins with every move, and in one place at twelve, eighteen, twenty-five and thirty-eight, because the songs that stay are mostly from between ten and twenty-five.
- **Eight songs a stage, each known to those who were there, and as unlike each other as possible** in style, language, country and energy. A yes to one of eight songs that differ says more than a yes to one of eight that are alike.
- **Home, neighbours and the world have the shares they have in a list.** Asked by fame alone, somebody from Taipei or Lagos would have been asked about eight hits from America.
- **A yes puts the song into the list and pulls its like up, a no pushes its like down,** the more so the nearer in life (a width of about nine years), since taste changes. What is left open counts for nothing. At most six tenths of a list are songs that were tapped, so there is something left to be surprised by.
- **It is asked in one go and can be left at any point.** Nothing has to be answered.
- The rules lean the engine, not only the model's prompt, so a list made by rule has it too.

### D193. A listening history is read on the device and stays there
25 December. What somebody played year by year is the best evidence of what was theirs, and the services hand it out when they are asked: Spotify the whole life of an account, Apple Music every day (`src/shared/plays.js` knows the formats, `src/app/core/past.js` opens the zip). It is also among the most private things a music site could be given, with times and places in it. So the file is opened in the browser, its songs are looked for in the copy of the library that the device has, and only the most played songs of each year are kept, on the device. The site learns the songs of a playlist when somebody makes one from them, and nothing before that.
- No sign-in to Spotify for it: that would give the last weeks and three lists of favourites, not the years, and needs Spotify's permission for a site with an agent.
- In the round by ear (D192) the songs somebody really played stand in the years their history covers, with a heart on them already. Years without it are asked about as for anybody.

### D194. An artist's page tells their time and place from records, not from a text
25 December. The owner wants the artists to become "more like a wiki". For 57,000 of them MusicBrainz knows days and towns of birth and death, who was in a band from when to when, and who is whose child or pupil, and it gives that away freely (`tools/library/52_artist_facts.py`, `data/people/`). A line shows it faster than a paragraph: from the first day to the last, the best known songs on it in their years, the bands under it (`src/app/ui/times.jsx`).
- **Of a family only those are named who make music themselves and are in the library.** The others are nobody's business.
- **A quarter gives way to its city:** John Lennon died in New York, not in "Upper West Side".
- **The countries on whose charts an artist was** come from the charts themselves, with how many songs and the best place.
- **A text only for those whom everybody has heard of,** 173 to begin with, from every part of the world (`data/artist_stories.json`). Claude wrote them out of the English article named under each: what is surprising first, how it came about, what it has to do with the rest of music, 45 to 80 words, no praise. `tools/library/54_artist_stories.py` names every name, year and number of a story that its article does not have; each of those was looked up or changed. What is left are ages that follow from two years, and Volare. No person has read all of them against their sources.
- **The page has no portraits.** There is no free picture of most of them, so the cover of the best known song stands in the round.
- **After a song in the game** the story's first sentence is told, or its second where that one can stand alone. None about death, drugs or violence: children play too.

### D195. Whole songs from Apple are built, and wait for the key
25 December. The owner will probably join Apple's developer programme for other projects and said that playing with the phone locked is worth it to him. The player that Apple gives away cannot do it: it takes no orders and does not say when a song is over. MusicKit, Apple's script for sites, can (`src/app/core/apple.js`).
- **Everything is there before the key is,** and nothing shows without it, so his part is three values in the build settings and no waiting. The pass is signed when the site is built, not by the Worker: one place for both sites, and no secret beside what answers the public.
- **Connected, "Auto" prefers Apple to YouTube:** no video that has to stay in sight, no advertisement, and it goes on with the phone locked. The next song is handed to MusicKit while one plays, and it goes on to it by itself; the page follows. When the queue changes, the song that was handed over is replaced.
- **Not in a room and not in the game.** There everybody has to hear the same recording at the same second, whether they subscribe or not.
- **It stays free in every plan.** Apple's rules for apps (App Review Guidelines, 4.5.2) forbid asking money for access to Apple Music, directly or indirectly.
- **On a Home Screen** a second window knows nothing of the first, so there Apple's page takes the place of ours and gives the listener back with the answer behind the address. Apple's script reads it, and it is taken out of the address at once.
- **What was tried** is the script Apple served that day (3.2646.0), with a made-up shop and sounds of our own behind it: songs follow each other, a song put in between is played, and two quick taps play the second. That is how it was found that it drops a second order to play within a quarter of a second. The stand-in for the checks (`tests/stand/musickit.js`) does the same now. Signing in, and a song as Apple sends it, need the key.

### D196. One list for several people is made of what each said was theirs
25 December. "Building a custom playlist for yourself or together", the owner wrote, and only the first was there: others could be let into a finished list, but it was one person's list. Now each of them goes through the round by ear (D192) on a phone of their own, and the list is worked out from their answers (`src/shared/both.js`, `src/app/views/both.jsx`).
- **Some of the songs one is asked about are those the others said yes to,** up to two in a stage, if they were known there too, and nobody is told which. That is how two people find out what they share without being asked to be polite.
- **Until the list is made nobody sees more of the others than their name, how many songs they have, and how many were chosen twice.** The link lets somebody take part, not look.
- **In three parts:** what more than one of them chose, or songs by an artist they share; the years side by side, as many songs from one as from the other, with a line under each that says whose it was, where and when; and five that nobody named, each of which goes with something of everybody's. The third part has to suit the one it suits least.
- **What one of them turned down is not in it,** even when another chose it, unless both parts agree afterwards: it is a list to hear together.
- **Without the model.** What was said by ear is better evidence than what a model would guess, the list is there in a second, and it costs nothing of the day's allowance.
- **When they were born and where they lived is deleted when the list is there.** The places and years of the songs stay, since they are what the list tells, and the page says so before anybody answers.
- Up to eight. After that the songs of one are lost among the others', and a listening room is the better place.

### D197. Who people put into the same playlists says who belongs together
25 December. Style, year and country do not know that whoever loves Los Jaivas loves Congreso. The lists that people name after their country's music or after a genre (D188) do: `tools/library/53_beside.py` counts how often two artists stand in one, against how often they would by chance, and keeps the eight nearest of each (`data/beside.json`).
- On an artist's page they are "Often in the same playlists". The words say what it is: not who influenced whom, and not who sounds alike.
- In the round by ear, and in a list for several people, a neighbour counts almost as much as another song by the same artist.
- Leaning to those who use Deezer, as D188 says of all these lists.

### D198. Songs come from people's lists of a genre, too
25 December. The charts and the best known artists of a country leave out what never was in a chart: gwoka, forró pé de serra, dubstep of the first years. `51_genre_lists.py` reads up to 160 lists for each genre that people made under its name, and a song that enough of them have and that was not here comes in, with the genre those lists are of.
- **Its year** is the first MusicBrainz knows, or for an artist of our time the year in the recording's code. A year more than fifteen after somebody on it had died is that of a reissue and is not taken. Where nothing is known the page says so.
- **Where a new artist is from** says MusicBrainz. Where it knows nothing, lists about a country's own music may say it, and no others: people call the songs of a holiday "Maldives", and a third of the unknown artists were from there for an hour.
- **A file that somebody uploaded into their own list is no source,** whatever its title says.

### D199. A song nobody labelled has the genre its artist plays
25 December. The songs of D188 and D198 brought no genre with them: of 100 songs only 76 had one, and those without it were on no genre's page and in no list for an evening. `56_their_genre.py` asks four witnesses about the artist, in this order: the lists that people name after a genre, his other songs, what listeners wrote beside his name, and two lists when nothing else is known.
- **The lists first, since they were tried on 8,200 artists whose genre is known.** They name the same one for 72 in 100 and one beside it for 15. Where they name another they are often right: Vicky Leandros sang schlager, whatever her tags say. That found 40 artists who stood under a genre only because its article links to them, Kumar Sanu under songs of Nazrul and Haris Džinović under Yugoslav new wave; they are put right by hand in `not_genre.json`, each with the reason.
- **What was worked out so is marked** (`g_by: artist` in `data/media/`) and never counts as a witness for the next.
- No genre before it began, and none for songs of Christmas and works of the concert hall.

### D200. A song with an article where it comes from belongs into the library
25 December. Measured against the charts and against people's lists at Deezer the library looked full, and it was not: of 26,000 songs with an article of their own in the Japanese Wikipedia it had one in six. Few people in Japan use Deezer or ListenBrainz, so nothing had said so. `57_home_articles.py` asks Wikidata which songs have an article in each of 84 languages by a singer from where that language is spoken, and brings in those that Apple or Deezer has.
- **The title is the article's, in its own script,** and the names it has in Latin letters stand beside it, so that Plastic Love finds プラスティック・ラブ.
- **Every title in another script has its reading,** so that "hatsukoi" finds 初恋 and "shi nian" 十年. 23,000 songs that came after the great rebuild had none, because only that step gave them; now `55_tidy.py` does, whenever songs are added.
- **The year is Wikidata's,** which for a song with an article is that of its first release.
- **Apple's shop of the country itself is asked for the sound,** a singer at a time and not a song at a time, because it answers twenty questions a minute.
- **Now 68 in 100 of the Japanese ones are here,** 85 of the Italian (30 before), 87 of the French (64), 83 of the Swedish (53) and Hebrew (47), 88 of the Turkish (43). What is missing has no sound at Apple or Deezer, or a singer whom neither names in a way that can be matched.
- English is left out: its articles are read by step 48.

### D201. What people play today comes in too
25 December. Apple publishes the hundred songs most played in each of 170 countries. Of 7,500 songs on those lists 3,400 were here. `58_most_played.py` adds the others when their singer is from the country whose list it is, or when three countries have them. For Bhutan, Tonga or Gabon it is the only list there is of what is loved now, and in China it is mostly songs of twenty years ago.
- It is run whenever the library is refreshed (4.8), so that "up to date" does not wait for the charts of a year.
- Recitations of the Quran and noise to fall asleep by are left out: they are no songs, and nobody wants them in a list of songs.

### D202. The order of an artist's songs rests on eight witnesses
25 December. Songs came in by many ways, and each way counted by its own measure how well known they are. In Asia and the Arab world that went wrong: 十年 stood twenty-second among the songs of Eason Chan, and Al Atlal sixty-fifth among those of Umm Kulthum. `59_best_known.py` asks for every artist alike: the order there was, Apple's in his own country, people's own lists, the charts, plays, on how many records a song is, listeners, and how many others sing it.
- **Only the order within an artist changes.** The numbers stay what they were and go to other songs of his, so nobody becomes more famous by it.
- Measured on the songs of `tests/canon.txt`: of 500, 210 stood first among their singer's songs before and 273 after it, and 421 instead of 377 among the first five. Al Atlal is fourth now. 十年 is eighteenth: no list of ours holds it, and Apple in Hong Kong puts it thirty-sixth.

### D203. A list about one kind of music stays with it
25 December. A list spreads over countries, decades and styles, so that it does not sound the same all evening. For "a summer evening with forró" that worked against the listener: every further song of forró counted as one too many, and in came a milonga and a children's song. Among the styles that were asked for a list now spreads evenly, and it leaves them only when they have nothing more to give.

### D204. Whoever asks for a song we do not have is told what comes closest
25 December, reported by an assistant that was looking for Corelli's Christmas Concerto. A name that is not found gets up to three songs beside it: by the same artist or composer, with words in common. An assistant then takes one by its key or says that there is none. For "Bach, Sinfonia from the Christmas Oratorio" the first of them is the Shepherds' Music, which is that piece. Nothing is put into a list by likeness alone; that would be a wrong song.

### D205. A hymn is known by its name, and a song for Christmas by the lists it stands in
25 December. "Worship songs and old hymns for Christmas morning" brought pop songs, because a shop files "O Come, All Ye Faithful" under whoever sings it. `60_hymns.py` reads the names of twelve thousand hymns and carols from Wikidata, in every language they have there, and 2,000 lists that people name after Christmas in forty languages.
- **A list says more than a shelf.** "Stop the Cavalry" and the songs of Danish television's Advent series are for Christmas because hundreds of people play them then; no catalogue said so. A song that people put into other lists as well is none: "It Must Have Been Love" was written for Christmas and belongs to all the year.
- What such a song is matters both ways: it comes when somebody asks for Christmas, and it stays out of every other list.
- Twenty-eight that stand in these lists and are no songs for Christmas ("We Are the World") are named in `data/not_holiday.json`, by hand.
- 3,200 songs that at least four people had in such a list and we had not came in with it, "White Christmas" by Frank Sinatra among them.

### D206. A subject has its word in every language
25 December. Songs about something were found by Wikipedia's categories and by English words in the title, so a list about rain was American and English, and "songs about rain from Brazil" had none from Brazil. `tools/library/subjects.txt` names 36 subjects in 31 languages, and the library is cut so that a song counts for a subject when its title has the word for it in the language of the singer's country.
- **A word counts only at home:** "more" is the sea in Croatia. Words that mean two things there are left out: "vår" is spring in Swedish, and also "our".
- The wider theme helps out only where a subject has few songs of its own. A list about trains needs no song about cars.
- A place beside a subject says where the songs come from only when the request says "from": the father who sailed out of Bergen does not make it a Norwegian list.

### D207. "Some" and "quiet" are kept to
25 December, found by asking for quiet songs about the sea, some in Norwegian: one list had none in Norwegian, and Black Sabbath at the end.
- **"Some in", "half in", "mostly in" and "in Spanish and English" ask for a part.** So many are offered to the model, marked with the language, and what it leaves out is put in afterwards. "Songs in Norwegian" still means all of them.
- **A list that is to be quiet has nothing loud in it.** What was measured in the recording decides. It does not hold where the request says that it gets livelier later.
- What somebody does not want says nothing about the years they do want: "no modern pop" is not a wish for new songs.


### D208. A genre needs somebody else who says so
25 December. Scorpions stood under the rock of East Germany, Buena Vista Social Club under reggaeton, and Johnny Cash first of all under gospel. Each label came from one reading that nothing else bore out, so `61_witnesses.py` asks for a second witness, and `62_missing_labels.py` gives what the witnesses say and we did not have. The witnesses are people's lists named after a genre (90,000 of them), listeners' tags, the shelves at Discogs, and our own stories of the genres, which were written from their articles.
- **The article on a genre is no witness for whoever it links to.** It names those who came after, and those who only live there. What Wikidata says of an artist counts, unless all else he plays is far from it on the tree.
- **A word that means a hundred genres means none.** "Latin" was read as the one Latin genre alive in Cuba in 2000, "folk" as bluegrass for a singer from Prague. Such words now count only where they do mean one thing, such as "folk" in Turkey (`AT_HOME` in `styles.py`).
- **What none of the many ever say goes.** 158 people have David Guetta in a list of some genre, and not one in a list of variété française. It takes twenty people, and lists of a country's own music do not count here, since they say nothing about a style: nobody would call Aria anything but Russian rock there, and it is still heavy metal. A song's own tags are believed.
- **What a third of them say is given,** to all the songs of the years in which people have him there, or to those songs alone when it has nothing to do with the rest: Ariana Grande sang in a musical and is no musical singer. The genre most people name comes first.
- A singer-songwriter from Italy is a cantautore, and one from the Netherlands sings luisterliedjes; the word "singer-songwriter" had put them into the folk revival of New York.
- 22,000 labels went and 60,000 came. What was decided by reading stands in tables in the two steps and in `data/not_genre.json`, with single songs from now on.

### D209. A list is no longer than what there is
25 December. "Songs about rain from Brazil" gave twenty songs of which five came from elsewhere, because the library had fifteen. Where a request names a subject and a country, or a language, the list now holds only such songs as long as there are eight of them, is shorter than asked, and says so. Below eight it fills up with what comes closest, as before.

### D210. Whoever is followed is asked about at Apple, and nobody is told
25 December, asked for at 19:28: "follow/fan/subscribe artist feature on the artist page. To select artists you like." Hearts said which songs somebody loves and nothing said whom.
- **Choosing is a page of faces,** in turn one from where the listener is and one from elsewhere, leaning to the years when they were young. At home both count, whom people have in the lists of their country's music and whom the world knows; for Canada the first alone gave a page of singers from Quebec, and the second alone would have left them out.
- **What is new comes from Apple,** by the artist's number there (`63_artist_numbers.py` found 14,600 more of them, 54,800 now). The page asks: our own server was turned away twenty-four times out of twenty-four, a phone is answered. A notification would need a server that reads who follows whom, and nobody but the person may read that.
- **Old music in new clothes is not new:** a single whose song the library knows from earlier years, a best-of, the fifth version of one song. Nothing comes from those who have died, since labels go on putting out their records every month.
- An artist somebody follows counts first where a playlist leans on their taste. Friends see them under the same switch as the loved songs, which is off until it is switched on.

### D211. An artist nobody places is placed by those who listen
25 December. 11,000 artists with 18,400 songs had no country and stood nowhere on the globe, The High Kings, Nação Zumbi and Cody Jinks among them. `64_homes.py` asks what is there already: in how many lists of which country's music people have them, which country gave out the codes of their recordings, the language of their songs, and what they play.
- **Every kind of evidence is tried first on the artists whose country is known.** Codes from Brazil with songs in Portuguese are nearly always right. Codes from Germany or France by themselves are right half the time, since companies there release for the whole world, so they place nobody. Of 33,000 known artists, treated as if nobody knew them, it placed 8,700, and 97.6 in 100 of those where they belong.
- 2,200 artists got a home this way and 460 by their number at Wikidata. Their pages say "probably Brazil" for the first and "Brazil" for the second. 8,300 artists with 13,400 songs still have none.
- **The same evidence tells two people of one name apart.** The songs of the Malaysian band Spring stood under a Belgian one, and those of Papillon from Peru under the rapper from Portugal. 94 songs went to whoever sings them.
- What was considered and left: reading the country out of the spelling of titles. It would have placed more, and nobody could have checked why.

### D212. A piece of music belongs to its composer, whoever else is on the record
25 December, after the report behind D204. A record with concertos by Corelli and Torelli gave Torelli's to Corelli, because his name was on it. Of 2,200 pieces six stood under the wrong composer. Now a title that begins with one composer's name is never another's, "Op. 6 No. 8" is not "Op. 8 No. 6", and a name many have used, such as "Symphony No. 2" or "Nocturne", counts only where the composer stands in the title or alone on the record: Bernstein conducts more symphonies than he wrote.
- The list of names to ask for grew from 200 lines to 670, and `32_classics.py more` adds what is missing without touching the rest. What it adds is what Deezer has, under the title it has there.

### D213. One song in two scripts is one song
25 December. 490 songs stood twice, as 真夏の通り雨 and as "Manatsu No Tooriame", half of them from Japan. The readings that the catalogues give for 23,000 titles now settle it (`33_twins.py`): the same artist, the same sounds however they are spelt, and the same numbers in the title. The song keeps its own script, and is found by both.

### D214. A request nobody can read still gets songs, and is told so
26 December. When the day's time for the model is used up, the engine reads a request by rule. Of 25 everyday requests sixteen came out as an empty page: music for cleaning the house, a long flight, a saxophone, songs from films.
- **It knows nine more occasions, 23 in all, and 22 instruments** (`MOODS` and `BROAD` in `cook.js`). The hour and the weather give way to what somebody is doing: an evening drive is a drive.
- **What it cannot read gets songs for anybody,** by styles nearly everybody likes, or what is close to the songs somebody has loved here. The note says that rules alone cannot tell what this should sound like, and what to say instead. An empty page taught people that the site does not work. A list for somebody still asks for a year of birth and places first, since without them it would be about nobody.
- **In the concert hall it counts what something is played on.** "Peaceful piano" had brought the furious second movement of a string quartet by Shostakovich. A title says what it is for: a nocturne is for piano, a symphony is not. Where nothing was measured, the word for the speed says how lively it is, so a presto is no lullaby.

### D215. R&B since 2010 is a genre of its own
26 December. The tree has a branch for every stretch of R&B, from jump blues to the R&B of 2000, and beside them alternative R&B and trap soul. Whatever came after 2010 and was neither had been left without one (`rnb_of_its_time` in `styles.py`), and that was 7 rings, Pillowtalk and most of Chris Brown.
- **The name is what people write over their lists,** "Modern R&B"; Wikipedia keeps it as the last chapter of contemporary R&B, and the story is written from there. Its origin, Atlanta, is an estimate like those of the other branches.
- A song belongs here when listeners, Discogs or people's lists say contemporary R&B of it or its singer, and it is from 2011 or later. What is called alternative stays where it is.

### D216. A piece takes the genre of its composer, not of the orchestra
26 December. The Ride of the Valkyries stood under minimal music, because an old rule had read "classical" as the one classical genre alive in London in 1994. For pieces that stand under those who play them, the composer is now found by his name in the title, or by the piece where it is here under him: 454 changed. Minimal music stays with 38 who are known for it, and 141 songs of others lost it.
- 376 songs filed as classical, whose artist's others stand elsewhere, went there: Bryan Adams beside a tenor, The Jam, film music by John Williams.

### D217. When a year is believed after somebody's death
26 December. A year after the end of a career was taken for that of a reissue, which is right for most and wrong for Nirvana's You Know You're Right (2002), Free as a Bird (1995) and half of what Johnny Cash is known for. Now it stands when MusicBrainz and Apple agree on it, and the artist's records are well written down: of a singer with six songs here, the record of 2019 is only the first that anybody entered.
- **The year in a recording's code counts** where the date in the shop is the same and the singer sang in those years. An old recording gets a new code when it is sold again, so of a singer nobody knows a year of, it says nothing.
- **A work has the year under which its article is filed,** "1888 compositions", where Wikidata has none (`65_written.py`). What was written over many years, such as the Songs Without Words, has none.

### D218. What a song is played on
26 December. "Quiet piano" was answered with whatever stood under classical, and "saxophone for a late night" could not be answered at all, because nothing in the library says what is heard on a recording.
- **For most music it is the player who says it:** whoever is known for the saxophone, by Wikidata's list of his occupations and by what listeners on MusicBrainz write, and is on the record under his own name (`66_players.py`, `plays` beside 1,690 artists). A singer who also plays the piano does not count, nor do composers, leaders of dance bands, and those who write for films. Some 230 well known names are written by hand, where nobody had written them down.
- **In the concert hall the title says it first,** then the player, then the ensemble: a nocturne is for piano whoever plays it, and an aria is for no instrument, whatever orchestra is there. Singers of the hall are marked `voice` for this.
- What nobody can say stays open. The filter shows 19,000 songs of 780,000 and does not claim to be all of them.

### D219. "Like Nick Drake" means the company he is put in
26 December. A request that names an artist as an example brought twenty songs by that artist when the model was away, and a guess from its memory when it was there.
- **People have already answered it:** the ten artists who stand most often in the same lists as him (`data/beside.json`, D197) fill most of the list, he himself has two or three songs, and what only shares his style has to be from about his years. The model chooses from these, too.
- **Names are looked up, not guessed.** The longest name that exists counts, so "Simon & Garfunkel and Cat Stevens" is two and "Chicago" after "like" is the band. In small letters it has to be somebody known, since nearly every word is the name of some band. "Songs like Bohemian Rhapsody" goes by whoever sings the best known song of that name.

### D220. Kinds of songs
26 December. "One-hit wonders" or "songs by women" is a plain request, and neither a style nor a mood nor a subject answers it.
- **Eighteen kinds come from the categories of Wikipedia's articles on songs** (`KIND` in `48_wikipedia.py`, `kind` in `data/wiki/`), from number ones in 60 countries to songs the BBC banned. Charity singles were left out, since the category names the song for a cover that somebody else recorded. Duets are also counted from our own credits, a woman and a man of equal rank, because Wikipedia's are nearly all English.
- **One-hit wonders are counted, not listed.** A song is one when it alone of its singer's was among the first twenty of a chart on record, none of the others is within twenty points of it in how well known they are, and it is six years old or more, since the second hit may still come. That finds 316, with The Archies, Taco and Baz Luhrmann among them (`one_hit` in `site_data.py`).
- **Who is a woman, MusicBrainz says** of 13,400 of our singers (`woman` beside an artist). Bands count when two members or more are known and all of them are women, 801 of them, from The Supremes to Babymetal. A band with a woman singing and men around her is not among them, since no catalogue here says who sings. In a request it holds for every song, unless the model named it.

### D221. The years that were asked for are kept to
26 December. A list of the 1980s could hold songs from 1978 to 1991, because the engine looked two years to either side. It does so now only where fewer than twelve songs of a style are from the years themselves.

### D222. Music goes on when a list has ended
26 December. A list ended in silence, and a single song after three minutes. The big services go on by themselves, and the owner had asked on 23 December that music should not stop.
- **What follows is made from people's own lists, not by a model:** the singer and the ten who stand most often in the same lists (D197), and of their songs those of the same style, from about the same years and about as lively, nobody twice among four. After a list it goes by three of its last ten songs, the loved ones first. Christmas goes on with Christmas.
- **It is on until somebody switches it off,** in the queue, where it can be seen beforehand, or in the settings. It stays away where songs are judged one by one, from a chapter's short examples, and from a room, where the DJ says what comes next.
- What was heard in the last three hours does not come again.

### D223. The library comes as far as it is needed
26 December. Opening the list of songs fetched all 780,000 of them, 22 MB, although hardly anybody looks further than the first few hundred. Now the 50,000 best known come at once, 1.4 MB, and the others a hundred thousand at a time: when a filter leaves fewer than sixty, when somebody reaches the end of a list, or when it is put in another order.
- The number above the list is that of all songs where it is known beforehand, which it is for one filter. For two or more it is what has been found so far, with a plus sign.
- The start file is asked for in the page's head by a script and not by a preload link, because Safari fetched it a second time. That was seen when the main screens were opened in Safari's engine for the first time (`webkit` in Playwright); they look and work as in Chrome.

### D224. A video by another singer is another song
26 December. Dreams by Fleetwood Mac played the version by the Corrs, because the check asked only whether the title was right (`judge` in `45_videos.py`). 850 of 425,000 videos went, 320 of them by somebody else.
- **A video is refused when its title names a singer whom the library knows, and nobody of the song's own.** The song's singer may stand there in another spelling, under another name or by the name of his band: `data/known_as.json` says so, from MusicBrainz. On the channels of Indian film companies the rule does not hold, since they write the film where others write the singer.
- Where the title names nobody we know, a person has to look. Of 520 that were read, 93 were wrong and stand in `data/wrong_video.json`.
- What is refused gets its second choice at once, or is looked for by the daily job.

### D225. How well known a song is, beside those of others
26 December. The number that orders every list came mostly from plays at Deezer. It is good within an artist's songs and unreliable between artists, because plays are split when a record stands there several times: Enter Sandman had 78 and Holy Diver 86, Cotton Eye Joe 62 and Spirit in the Sky 65.
- **Two more witnesses are asked** (`67_known.py`): listeners at ListenBrainz with people's own lists, the charts and the records a song is on, taken together; and the readers of its articles in 89 Wikipedias in November 2026. The second does not come from people who listen to such music anyway.
- **A song rises only as far as both say.** Weighing all three by how far they err was tried first and took from songs that one witness simply does not know, such as Iris and what is newer than the count. A witness knows too little of a song, hardly ever too much.
- There are as many songs of every number as before, in the West and elsewhere, so what the engine calls well known keeps its meaning. The order within an artist's songs stays, since step 59 has settled it.

### D226. Every genre has its story
26 December. 171 of the 789 genres had none, nearly all of them from outside Europe and North America: the bihu of Assam, the timbila of Mozambique, the pop of Burma. The page of such a genre was a list of names nobody knew, exactly where an explanation is needed most.
- **Claude wrote them out of the English articles named under each,** which were taken from Wikipedia's own dump of December 2026. A script then looked for every name and every number in the articles (nothing but spellings and well known places was left over), and every sentence that said more than its article was changed. Nobody else has read them against their sources.
- Where the article of a style is thin, the story follows a person of whom more is known: Hira Devi Waiba for the Tamang selo, Pedro Morales Pino for the bambuco.
- **A genre without a story is an error now** (`tests/data.py`).
