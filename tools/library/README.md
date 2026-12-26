# How the song library is built

The library is built from open and public catalogues by script. No page is read by a model, and no song, year or credit is written by one.

The scripts are numbered in the order they were written. They are run in this order:

| Run | Script | Source | Gives |
| :- | :- | :- | :- |
| 1 | `01_artists.py` | MusicBrainz dump | which MusicBrainz artist each of ours is, and the country and city of every artist |
| 2 | `02_match.py`, `03_years.c`, `04_links.py`, `05_choose.py` | MusicBrainz dump | for our songs: the matching recordings, the first year released, the video and streaming addresses, the tags |
| 3 | `06_popular.py artist` | ListenBrainz | how many people listen to an artist |
| | `27_famous_songs.py` | Wikidata | the songs that have an article in eight Wikipedias or more: their singers and titles are taken in whatever the counts say |
| 4 | `09_country_artists.py` | the above | which artists to take: the most listened to of every country, and everyone many people listen to wherever they are from. Film composers, pianists and dance bands are in; orchestras, conductors and composers of old are not |
| 5 | `18_service_ids.py`, `19_apple_barcodes.py` | MusicBrainz, Wikidata, Apple | the artists' numbers at Apple and Deezer. Apple's come by the barcodes of their records, since its search allows twenty questions a minute |
| 6 | `07_apple.py`, `08_deezer.py`, `11_deezer_find.py`, `12_deezer_fans.py`, `14_apple_find.py` | Apple, Deezer | an artist's best known songs with artwork, a 30-second preview and Apple's name for the style; how much each is played today; how many follow the artist |
| 7 | `10_country_titles.py` | MusicBrainz dump | every title of those artists that was released often, or that a service shows first, with its first year. The most heard artists bring 140 titles, others 40. For a duet, everyone on the record |
| 8 | `17_canonical.py`, then `06_popular.py recording` twice | MusicBrainz, ListenBrainz | how many people listen to each song, counted under the recording ListenBrainz counts it under |
| 9 | `13_wikidata_years.py`, `21_old_records.py`, `23_discogs.py`, `24_discogs_match.py` | Wikidata, the Internet Archive's 78s, Discogs | better first years, and videos |
| 10 | `22_song_links.py` | MusicBrainz, Wikidata | where a whole song can be played |
| | `26_genre_artists.py` | Wikidata, Wikipedia | who plays the genres that no listener's tag names, such as bikutsi or klapa |
| | `28_other_names.py` | MusicBrainz, Wikidata | who an artist is whom a chart names in its own way: 瑪丹娜 is Madonna |
| 11 | `15_merge.py --apply` | our own data | one record per artist and per song, whatever language or spelling each was found under |
| 12 | `TM_FRESH=1 20_integrate.py` | everything above | writes `data/media/`, new songs, artists, years and styles. Without `TM_FRESH` the songs of the last run stay in |
| 13 | `29_homes.py`, `16_deezer_songs.py quiet_need.json`, then 12 again | Wikidata, Deezer | where the artists are from who still have no country; sound for classics that no artist's list brought |
| 14 | `37_discogs_releases.py artists`, `discogs_releases.c`, `37_discogs_releases.py match` | Discogs | the videos people linked to every pressing of a record, ten times as many as step 9 finds |
| | `38_listens.py want`, `listens.c`, `38_listens.py match` | ListenBrainz | which video, and which number at Spotify, people played each song under. Reads 115 GB as they arrive, in two hours and a half |
| | `25_whole_songs.py ask`, then `write` | YouTube | which videos are still there and may be shown on another site, the best known songs first |
| | `36_spotify.py ask`, then `write` | ListenBrainz | the number at Spotify of songs that have none |
| 15 | `27_famous_songs.py 8 missing.json` once more, then `add_songs.py missing.json --write` | Wikidata | how many of those famous songs are here now, and the ones that are not |
| 16 | `add_artists.py ask`, then `--write` | MusicBrainz, Wikidata, Deezer, Apple | the singers and bands that people at home know, 13,900 of 190 countries written down by name in `artists_by_name.txt`: whoever is missing or has fewer than eight songs gets the twelve that a service puts first. A line of the list is `CC: name; name` or `CC/genre: name; name`, and the songs then carry that genre; a star marks a singer of old. Another list may be named instead |
| 17 | `30_live_songs.py --write` | Deezer | songs that exist only from a stage, such as most of Brazil's hits of today |
| 18 | `31_famous_artists.py ask`, then `--write` | Wikidata, Deezer | singers and bands with an article in twelve Wikipedias or more: at least twelve songs of each |
| 19 | `32_classics.py --write` | Wikidata, Deezer | works of the concert hall and the opera, each with the year it was written and the recording people play most; the pieces in `classics_by_name.txt` are asked by name. `more --write` adds only the pieces asked by name that are not here yet and leaves the rest alone |
| 20 | `33_twins.py ask`, then `--write` | Deezer, our own data | one entry for a song that stands under two titles or two names, such as a leader's and his band's, and for an artist who stands twice |
| 21 | `35_put_back.py COMMIT --write` | our own data, MusicBrainz | songs an earlier commit had and the rebuild lost; then 20 once more |
| 22 | `34_settle_genres.py --write` | our own data | the rules for genres, applied to what steps 16 to 21 brought |
| 23 | `../genre_songs.py ask`, then `write` | our own data | the songs that show what a genre is |
| 24 | `39_namesakes.py write` | MusicBrainz, Discogs | songs that hang on another artist of the same name go to the one who made them |
| 25 | `40_right_years.py fetch`, `ask`, then `write` | MusicBrainz, Discogs, Wikidata, Deezer | years that no witness speaks for: duets, covers, demos, and the dates labels make up |
| 26 | `41_originals.py write`, then `sound`; after it `40_right_years.py write`, `33_twins.py bands --write`, `34_settle_genres.py --write`, then 38 `match`, 36 `ask` and `write`, and 25 `write` once more | MusicBrainz, Apple, Deezer | originals that the library only had as a later duet or remix, because both begin with the same name and title: One by U2 stood under Mary J. Blige |
| 27 | `42_first_records.py ask`, then `--write`, `33_twins.py bands --write` and 25 `write` once more | the Internet Archive, MusicBrainz | songs recorded before 1926, whole: those that both catalogues know. Every January the records of one more year are free |
| 28 | `43_missing_years.py`, then `write` | Discogs, the Internet Archive | a year for songs that have none |
| | `43_missing_years.py codes write`, `43_missing_years.py late write` | Deezer, Apple, MusicBrainz | years where the recording's code and the shop's date agree, and years after a singer's death where two catalogues agree |
| | `65_written.py ask`, then `--write` | Wikidata, Wikipedia | the year in which a piece of the concert hall was written |
| 29 | `44_feel.py want`, `moods.c`, `44_feel.py`, then `write` | AcousticBrainz | how much energy a song has, how fast it is and whether anybody sings, as measured in the recording. Reads 40 GB as they arrive, in an hour; what was read once need not be read again, since AcousticBrainz has ended |
| | `45_videos.py`, then `write` | YouTube, through the job `.github/workflows/videos.yml` | which videos still play and where, which are the wrong song or by somebody else, and videos for songs that have none, from artists' and record companies' own channels; the key is kept on GitHub and only the job can use it. `names` renews `data/known_as.json`, so that Avicii may stand for Tim Bergling and the Corrs not for Fleetwood Mac; what only a person sees is in `data/wrong_video.json` |
| 30 | `46_words.py fetch`, then `write` | MusicBrainz, AcousticBrainz | in which language a song is sung, and whether anybody sings at all |
| 31 | `47_key.py`, then `write` | AcousticBrainz | the key a machine heard, for the order of lists only |
| 32 | `48_wikipedia.py read 0` and `read 1` side by side, then `write` | Wikipedia | who wrote and produced a song, its key and tempo, what it is about and what kind of song it is: `data/wiki/`. Reads 27 GB as they arrive, in two hours; what is done is kept. `themes.txt` says which of Wikipedia's categories make which theme |
| | `48_wikipedia.py missing LIST`, then `add_songs.py LIST --sure --write` | Wikipedia, Deezer | songs with an article of their own that were not here |
| 33 | `49_tempo.py`, then `write` | the two above | tempos that the machine counted double |
| | `50_lists.py ask`, `codes`, `who`, `add --write` | Deezer, MusicBrainz | the songs that people put into lists of their own country's music, "svenska klassiker" or "música chilena", and that were not here; `lists_by_name.txt` holds the names of such lists |
| | `51_genre_lists.py ask`, `codes`, `who`, `add --write` | Deezer, MusicBrainz | the same for lists named after a genre, "shoegaze" or "forró"; `genre_lists_by_name.txt` holds the names a genre goes by besides its own. After both, steps 20, 22 and 28 once more, `50_lists.py years --write` for years that the codes of the recordings show to be wrong, and step 14 for the new songs |
| | `57_home_articles.py ask`, `want`, `names`, `want`, `find`, `singers`, `add --write`, `called --write` | Wikidata, Deezer, Apple | the songs that have an article in the Wikipedia of the language they come from, 84 languages, and what they are called in Latin letters. `07_apple.py home_apple_src.txt apple_home.jsonl 5 200` reads the singers whom MusicBrainz links to Apple. Asking takes an hour, Apple several |
| | `58_most_played.py ask`, `58_most_played.py LIST`, `add_songs.py LIST --sure --write`, `58_most_played.py credits --write` | Apple | the hundred songs most played today in each of 170 countries |
| | `56_their_genre.py --write` | the lists of `51_genre_lists.py`, MusicBrainz, Discogs | a genre for songs nobody labelled: what their artist plays, by the lists people have him in, by his other songs, by listeners' tags. It keeps what the lists say of every artist and song in `lists_say.json`, which the next two read; delete that file after `51_genre_lists.py ask` |
| | `61_witnesses.py --write` | the same lists, MusicBrainz, Discogs, our stories | takes genres that one reading gave and nobody else says: bands whom the article on East German rock only links to, everything Cuban that was tagged "latin", and what none of the many who have an artist in their lists ever call him. With `--all` it names every artist it changes |
| | `62_missing_labels.py --write`, then step 22 | the same | gives genres that a third or half of the lists say and no tag had: Dr. Dre under gangsta rap; also songs and singers that a genre's own story names. The genre most people say comes first |
| | `55_tidy.py --write` | our own data | stray spaces, countries that are no more, "Various Artists" beside a singer, entries whose title says that nobody knew it; readings in Latin letters for titles in another script |
| | `59_best_known.py --write` | all of the above | which of an artist's songs are known best, counted alike for all of them |
| | `67_known.py want`, `read 202611`, then `--write` | step 57, Wikimedia's page views of one month (4 GB, read as it arrives), ListenBrainz | how well known a song is beside those of others: Enter Sandman no longer below Holy Diver |
| | `60_hymns.py ask`, `lists`, `missing`, `--write` | Wikidata, Deezer | which songs are hymns and which are for Christmas, by the names of the hymns and by 2,000 lists people made for Christmas; `missing` writes down what these lists have and we have not, for `add_songs.py` |
| | `63_artist_numbers.py ask`, then `--write` | MusicBrainz, Wikidata, Apple | the artists' own numbers at Apple Music, Spotify and Deezer, and their channel at YouTube: where an artist's page leads, and how the site learns what they put out lately |
| | `64_homes.py ask`, then `--write` | Wikidata, the lists of steps 50 and 51 | a home for artists whom no catalogue places, from the lists they stand in, the codes of their recordings, their language and what they play. It is tried first on 33,000 artists whose country is known. Songs by two people of one name are told apart by the same evidence |
| 34 | `moved.py`, `../course_stops.py` | our own data | where the songs and artists went that had another key, so that old links and playlists still open; the songs of the three courses |
| 35 | `50_lists.py write`, `51_genre_lists.py write` | Deezer | in how many of its country's lists a song stands, `data/lists/`, and in how many of a genre's, `data/genre_lists/`. Last of all, since they name songs by their keys |
| 36 | `52_artist_facts.py write` | MusicBrainz dump | days and towns of birth and death, who was in a band and when, and who of our artists is whose child, wife or pupil, `data/people/` |
| | `54_artist_stories.py ask`, then without a word | Wikipedia | the articles that the stories of the best known artists rest on, `data/artist_stories.json`, and what in a story its article does not have. The stories are written by hand |
| 37 | `53_beside.py write` | the lists of 33 and 34 | whom people put into the same lists as an artist, `data/beside.json` |
| 38 | `66_players.py ask`, then `--write` | Wikidata, MusicBrainz | what an artist is known for playing, `plays` in `data/artists/`: the filter "Played on"; and who is a woman, `woman` |

`styles.py` says which genre of our tree a tag, a label or a country means, and which of twenty plain words a song is filed under when no genre fits. `roman.py` reads a title in Latin letters back into its own script, and `han.py` makes the table that lets Chinese characters old and new be compared. `add_songs.py` adds songs by name, such as the ones accepted in Admin. With `--sure` it takes one Deezer finds under that very name and title even where no other catalogue confirms it. `video_titles.py` tells from a video's title which song it is and whether it is another take. `common.py` holds what they share.

The downloads are large (about 60 GB unpacked) and stay outside the repository: `TM_CACHE` names the folder for what the services answer (by default `.cache/library`) and `TM_DUMP` the folder of the MusicBrainz tables (by default `mbdump` inside it). Running a step again skips what it already has. `20_integrate.py` needs about four and a half gigabytes of memory and twelve minutes, `10_country_titles.py` 1.7 for each of its four parts, two at a time; nothing else large can run beside them on eight. After the last step run `python3 tests/run.py data canon`: the first proves the data keeps its own rules, the second that the songs everyone would expect are there.

**Whose song it is.** An artist's list at Apple or Deezer also has other people's songs with the artist as a guest, so a title there counts only when the service names the artist as one who made it. A song by several is credited to all of them, in the order MusicBrainz gives.

**Whose country is taken.** MusicBrainz's, except for the artists in `data/home.json`: those listed under `born` get the country they were born in, those under `is` the one written there. A band named after a person takes that person's country.

**What was settled by hand.** `data/homes.json` holds artists whom no catalogue places right, `not_genre.json` labels that belong to somebody else, `not_holiday.json` songs that only sound like Christmas, `same_song.json` one song under two titles, `same_artist.json` one artist under two entries, `same_name.json` whose song it is where two artists share a name, and `right_year.json` years, each with who says so. Each step reads them, so they outlast a rebuild.

**What is added and what is rebuilt.** Records marked `"added": "catalogue"` are dropped and made again when step 12 runs; steps 17 to 33 then have to be run again too. Those marked `"asked"` stay. Two steps that write `data/` never run at the same time. Do not pipe a step's output into `head`: a tool that prints before it writes is stopped before it writes.

**Whose year is taken.** MusicBrainz first. Wikidata, Discogs, the Internet Archive and Apple correct it where they show it to be a reissue, a demo or somebody else's song; `discogs_year` and `old_year` in `20_integrate.py` hold the rules, and `docs/DECISIONS.md` D103 the reasons.

The services ask to be asked slowly: Apple about twenty questions a minute, Deezer fifty in five seconds, YouTube six a second as we chose it, ListenBrainz and Wikidata as their answers say.

MusicBrainz core data, ListenBrainz, AcousticBrainz, Wikidata, Wikimedia's page views and Discogs' monthly files are public domain (CC0). MusicBrainz tags are CC BY-NC-SA and are used for styles only. Wikipedia's text is under CC BY-SA; only facts are taken out of it, and every song's page links to the article. Apple's previews and artwork are shown with a link to Apple Music, as its terms ask, and are never stored.
