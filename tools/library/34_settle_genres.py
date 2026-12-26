"""Settles the genres again after songs were added: what was decided by hand in data/not_genre.json, the genres of the concert hall, Afrobeat and
Afrobeats, dance genres that came with a remix, chanson sung in English, R&B that Discogs calls hip hop, and genres that do not go with how a song is filed. Step 20 does the same for its own songs; this is for the songs that steps 30 to 33 and
35 bring after it.

python3 34_settle_genres.py --write      without --write it only counts"""

import collections, json, sys

from common import CACHE, DUMP, REPO, dump, original, rows
from styles import (
    afrobeats,
    after_its_time,
    concert_only,
    drop_odd,
    games_and_films,
    gospel_at_home,
    in_french,
    no_words,
    not_rap,
    of_its_composer,
    of_their_artist,
    off_the_shelf,
    only_style,
    out_of_place,
    remixed,
    rnb_of_its_time,
)

songs = {s['id']: s for s in rows('data/songs/*.json')}
media = {m['song']: m for m in rows('data/media/*.json')}
arts = {a['id']: a for a in rows('data/artists/*.json')}
hand = json.load(open(f'{REPO}/data/not_genre.json', encoding='utf-8'))
said = {j['mb']: j for j in hand['artists']}

n = 0
for i, s in songs.items():
    j = said.get(arts.get(s['credits'][0]['artist'], {}).get('mb')) if s['credits'] else None
    m = media.get(i)
    if j and m and j.get('only') and m.get('g') != [j['genre']]:
        m['g'] = [j['genre']]
        n += 1
    elif j and m and set(m.get('g', ())) & set(j['not']):
        m['g'] = [g for g in m['g'] if g not in j['not']] or ([j['genre']] if j.get('genre') else [])
        if not m['g']:
            del m['g']
        n += 1
print('settled by hand', n)
print(
    'originals that take the genres of their artist',
    of_their_artist(songs, media, {i for i, s in songs.items() if original(s)}),
)
print('pieces put with their composer, and taken from minimal music', of_its_composer(songs, media, arts))
print('songs that are not classical, put on the shelf of their artist', off_the_shelf(songs, media, arts))
print('genres of the concert hall taken from other songs', concert_only(songs, media))
print('Afrobeat told from Afrobeats', afrobeats(songs, media, arts))
shown = {(r['song'], r['scope'][2:]) for r in rows('data/links/g/*.json') if r.get('song')}
print('dance genres that came with a remix', remixed(songs, media, shown))
print('gospel put where it is from', gospel_at_home(songs, media, arts, shown))
print('genres that do not go with the filing taken out', drop_odd(media.values()))
print('chanson taken from songs in English', in_french(songs, media, arts, shown))
print('disco and easy music long after their time', after_its_time(songs, media, arts, shown))
print('hip hop of a country without a word of it', no_words(songs, media, shown))
print('hip hop taken from singers who are no rappers', not_rap(songs, media, arts, DUMP, shown))
print('R&B put where its year is', rnb_of_its_time(songs, media, arts, DUMP, f'{CACHE}/dg_styles.tsv', shown))
print('beat and Afropop out of their place', out_of_place(songs, media, arts, shown))
print('game music that is something else', games_and_films(songs, media, arts, DUMP, shown))
print('songs that take the only style of their artist', only_style(songs, media, arts))
n = 0
for j in hand['songs']:
    if j['song'] in media and media[j['song']].get('g') != j['genres']:
        media[j['song']]['g'] = j['genres']
        n += 1
print('single songs by hand', n)
if '--write' in sys.argv:
    by = collections.defaultdict(list)
    for m in media.values():
        by[m['song'][2]].append(m)
    for b, L in by.items():
        dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))
