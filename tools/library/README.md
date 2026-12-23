# How the song library is built

The library is built from open and public catalogues by script. No page is read by a model, and no song is written by one.

| Step | Script | Source | Gives |
| :- | :- | :- | :- |
| 1 | `01_artists.py` | MusicBrainz dump | which MusicBrainz artist each of ours is, and the country and city of every artist |
| 2 | `02_match.py`, `03_years.c`, `04_links.py`, `05_choose.py` | MusicBrainz dump | for our songs: the matching recordings, the year first released, the video and streaming addresses, the genre tags |
| 3 | `06_popular.py` | ListenBrainz | how many people listen to an artist or a recording |
| 4 | `07_apple.py` | Apple's iTunes lookup | an artist's best known songs in the store of the artist's own country, with artwork and a 30-second preview |
| 5 | `08_deezer.py` | Deezer | how much a song is played today, and a second source of previews |
| 6 | `09_country_artists.py`, `10_country_titles.py` | the above | the artists of every country most listened to, and all their titles with first years |
| 7 | `20_integrate.py` | everything above | writes `data/media/`, new songs, artists and links, and years and genres for songs that had none |

The downloads are large (about 40 GB unpacked) and stay outside the repository, in the folder named by `TM_CACHE` and `TM_DUMP`. Running a step again skips what it already has.

MusicBrainz core data is public domain (CC0); its tags are CC BY-NC-SA and are used for genre only. Apple's previews and artwork are shown with a link to Apple Music, as its terms ask, and are never stored.
