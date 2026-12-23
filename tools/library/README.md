# How the song library is built

The library is built from open and public catalogues by script. No page is read by a model, and no song, year or credit is written by one.

| Step | Script | Source | Gives |
| :- | :- | :- | :- |
| 1 | `01_artists.py` | MusicBrainz dump | which MusicBrainz artist each of ours is, and the country and city of every artist |
| 2 | `02_match.py`, `03_years.c`, `04_links.py`, `05_choose.py` | MusicBrainz dump | for our songs: the matching recordings, the first year released, the video and streaming addresses, the tags |
| 3 | `06_popular.py` | ListenBrainz | how many people listen to an artist or a recording |
| 4 | `09_country_artists.py` | the above | which artists to take: the most listened to of every country, and everyone many people listen to wherever they are from |
| 5 | `10_country_titles.py` | MusicBrainz dump | every title of those artists, with its first year and how often it was released |
| 6 | `07_apple.py` | Apple's iTunes lookup | an artist's best known songs in the store of the artist's own country, with artwork, a 30-second preview and Apple's name for the style |
| 7 | `08_deezer.py`, `11_deezer_find.py`, `12_deezer_fans.py` | Deezer | the most played songs of an artist, how much each is played today, a second source of previews and covers, and how many follow the artist |
| 8 | `13_wikidata_years.py` | Wikidata | the year of songs MusicBrainz has no date for, or only that of a reissue |
| 9 | `15_merge.py --apply` | our own data | one record per artist and per song, whatever language or spelling each was found under |
| 10 | `20_integrate.py` | everything above | writes `data/media/`, new songs, artists, years and styles |
| 11 | `../course_stops.py` | our own data | ties the history chapters to the songs again |

Step 5 is run twice: once before steps 6 and 7, which need the titles to be sure that a name is the right artist, and once after them, so that the songs a service shows first are in however seldom they were released.

`styles.py` says which genre of our tree a tag, a label or a country means, and which of twenty plain words a song is filed under when no genre fits. `roman.py` reads a title in Latin letters back into its own script. `add_songs.py` adds songs by name, such as the ones accepted in Admin. `common.py` holds what they share.

The downloads are large (about 40 GB unpacked) and stay outside the repository: `TM_CACHE` names the folder for what the services answer (by default `.cache/library`) and `TM_DUMP` the folder of the MusicBrainz tables (by default `mbdump` inside it). Running a step again skips what it already has. After the last step run `python3 tests/run.py data canon`: the first proves the data keeps its own rules, the second that the songs everyone would expect are there.

The services ask to be asked slowly: Apple about twenty questions a minute, Deezer fifty in five seconds, ListenBrainz and Wikidata as their answers say.

MusicBrainz core data and Wikidata are public domain (CC0). MusicBrainz tags are CC BY-NC-SA and are used for styles only. Apple's previews and artwork are shown with a link to Apple Music, as its terms ask, and are never stored.
