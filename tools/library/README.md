# How the song library is built

The library is built from open and public catalogues by script. No page is read by a model, and no song, year or credit is written by one.

The scripts are numbered in the order they were written. They are run in this order:

| Run | Script | Source | Gives |
| :- | :- | :- | :- |
| 1 | `01_artists.py` | MusicBrainz dump | which MusicBrainz artist each of ours is, and the country and city of every artist |
| 2 | `02_match.py`, `03_years.c`, `04_links.py`, `05_choose.py` | MusicBrainz dump | for our songs: the matching recordings, the first year released, the video and streaming addresses, the tags |
| 3 | `06_popular.py artist` | ListenBrainz | how many people listen to an artist |
| 4 | `09_country_artists.py` | the above | which artists to take: the most listened to of every country, and everyone many people listen to wherever they are from |
| 5 | `18_service_ids.py`, `19_apple_barcodes.py` | MusicBrainz, Wikidata, Apple | the artists' numbers at Apple and Deezer. Apple's come by the barcodes of their records, since its search allows twenty questions a minute |
| 6 | `07_apple.py`, `08_deezer.py`, `11_deezer_find.py`, `12_deezer_fans.py`, `14_apple_find.py` | Apple, Deezer | an artist's best known songs with artwork, a 30-second preview and Apple's name for the style; how much each is played today; how many follow the artist |
| 7 | `10_country_titles.py` | MusicBrainz dump | every title of those artists that was released often, or that a service shows first, with its first year. The most heard artists bring 140 titles, others 40 |
| 8 | `17_canonical.py`, then `06_popular.py recording` twice | MusicBrainz, ListenBrainz | how many people listen to each song, counted under the recording ListenBrainz counts it under |
| 9 | `13_wikidata_years.py`, `21_old_records.py`, `23_discogs.py`, `24_discogs_match.py` | Wikidata, the Internet Archive's 78s, Discogs | better first years, and videos |
| 10 | `22_song_links.py` | MusicBrainz, Wikidata | where a whole song can be played |
| 11 | `15_merge.py --apply` | our own data | one record per artist and per song, whatever language or spelling each was found under |
| 12 | `TM_FRESH=1 20_integrate.py` | everything above | writes `data/media/`, new songs, artists, years and styles. Without `TM_FRESH` the songs of the last run stay in |
| 13 | `16_deezer_songs.py quiet_need.json`, then 12 again | Deezer | sound for classics that no artist's list brought |
| 14 | `25_whole_songs.py ask`, then `write` | YouTube | which videos are still there and may be shown on another site, the best known songs first |
| 15 | `moved.py`, `../course_stops.py` | our own data | where the songs and artists went that had another key, so that old links and playlists still open; the songs of the two courses |

`styles.py` says which genre of our tree a tag, a label or a country means, and which of twenty plain words a song is filed under when no genre fits. `roman.py` reads a title in Latin letters back into its own script, and `han.py` makes the table that lets Chinese characters old and new be compared. `add_songs.py` adds songs by name, such as the ones accepted in Admin. `common.py` holds what they share.

The downloads are large (about 60 GB unpacked) and stay outside the repository: `TM_CACHE` names the folder for what the services answer (by default `.cache/library`) and `TM_DUMP` the folder of the MusicBrainz tables (by default `mbdump` inside it). Running a step again skips what it already has. Steps 10 and 20 need about six gigabytes of memory, so nothing else large can run beside them. After the last step run `python3 tests/run.py data canon`: the first proves the data keeps its own rules, the second that the songs everyone would expect are there.

**Whose country is taken.** MusicBrainz's, except for the artists in `data/home.json`: those listed under `born` get the country they were born in, those under `is` the one written there. A band named after a person takes that person's country.

**Whose year is taken.** MusicBrainz first. Wikidata, Discogs, the Internet Archive and Apple correct it where they show it to be a reissue, a demo or somebody else's song; `discogs_year` and `old_year` in `20_integrate.py` hold the rules, and `docs/DECISIONS.md` D103 the reasons.

The services ask to be asked slowly: Apple about twenty questions a minute, Deezer fifty in five seconds, YouTube six a second as we chose it, ListenBrainz and Wikidata as their answers say.

MusicBrainz core data, Wikidata and Discogs' monthly files are public domain (CC0). MusicBrainz tags are CC BY-NC-SA and are used for styles only. Apple's previews and artwork are shown with a link to Apple Music, as its terms ask, and are never stored.
