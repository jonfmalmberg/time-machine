"""Songs that hang on another artist of the same name. A chart says only "Dave", so "Vanina", a French hit of 1975, stood with the songs of
the rapper from London, born in 1998. Step 33 moves a song between two artists the library has; this one finds the maker the library lacks.

A song is looked at when neither MusicBrainz nor Discogs lists its title under the artist it hangs on. When MusicBrainz lists it under another
artist of exactly that name, twice or in the same year, the song goes there; the artist is added if need be. When everything our artist
has goes, the artist was mistaken all along and only gets the other number. What no catalogue settles is written down in data/same_name.json:
songs that change hands, people who are credited and had no part in a song, and where somebody is from. A song that moves loses the genres it had
from the wrong artist and gets those of the right one. A song that had one name twice, or two people of one name, keeps one.

    python3 39_namesakes.py            says what it would move (four minutes)
    python3 39_namesakes.py write
Run after step 33."""

import sys
from common import *
from styles import Styles

ONE = {
    'Alice Cooper',
    'Marilyn Manson',
    'Nena',
    'Liv Kristine',
}  # the singer and the band are one act to everybody who listens


def main():
    KEEP = json.load(open(os.path.join(CACHE, 'c1_artists.json')))
    num = {m: v[0] for m, v in KEEP.items()}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    mb = {}
    for j in matched():
        mb[j['a'] if 'a' in j else j['id']] = j['mb']
    mb.update((a, r['mb']) for a, r in arts.items() if r.get('mb'))
    songs = {s['id']: s for s in rows('data/songs/*.json')}
    S, want = {}, collections.defaultdict(list)
    for i, s in songs.items():
        C = s.get('credits', [])
        if len(C) == 1 and mb.get(C[0]['artist']) in num and arts[C[0]['artist']]['name'] not in ONE:
            S[i] = C[0]['artist'], num[mb[C[0]['artist']]]
            for k in keys(s['title']):
                want[S[i][1], k].append(i)
    listed = set()
    for l in open(os.path.join(CACHE, 'c2_titles.jsonl'), encoding='utf-8'):
        listed.update(want.get((int(l[1 : l.index(',')]), l.split('"', 2)[1]), ()))
    for l in open(os.path.join(CACHE, 'dg_years.tsv'), encoding='utf-8'):
        m, k, _ = l.split('\t')
        listed.update(want.get((num.get(m), k), ()))
    S = {i: v for i, v in S.items() if i not in listed}
    print(len(S), 'songs whose title no catalogue has under their artist', flush=True)
    names = collections.defaultdict(set)
    for i, (a, _) in S.items():
        names[norm(arts[a]['name'])].add(i)
    other, credit = {}, collections.defaultdict(list)  # the artists of those names, and what they are credited on
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 3)
        if (n := norm(r[2])) in names:
            other[int(r[0])] = n, r[1]
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        if int(r[2]) in other:
            credit[int(r[0])].append(int(r[2]))
    K = collections.defaultdict(set)
    for n, L in names.items():
        for i in L:
            for k in keys(songs[i]['title']):
                K[n, k].add(i)
    Y = array.array('H')
    Y.frombytes(open(os.path.join(CACHE, 'rec_year.bin'), 'rb').read())
    hit = collections.defaultdict(lambda: collections.defaultdict(list))
    for l in open(DUMP + 'recording', encoding='utf-8'):
        r = l.split('\t', 4)
        for a in credit.get(int(r[3]), ()):
            for k in keys(r[2]):
                for i in K.get((other[a][0], k), ()):
                    if a != S[i][1]:
                        hit[i][other[a][1]].append(Y[int(r[0])])
    to = {}
    for i, H in hit.items():
        g, L = max(H.items(), key=lambda x: len(x[1]))
        y = (songs[i].get('released') or {}).get('year')
        if len(L) > 1 or (y and any(v and abs(v - y) <= 1 for v in L)):
            to[i] = g

    # ---- by hand ----
    hand = json.load(open(os.path.join(REPO, 'data/same_name.json'), encoding='utf-8'))
    of = collections.defaultdict(list)  # (artist, title key) -> songs
    for i, s in songs.items():
        for c in s.get('credits', []):
            of[c['artist'], key(s['title'])].append(i)
    short = {r['mb'][:8]: a for a, r in arts.items() if r.get('mb')}
    known = {}
    need = {y for _, _, y in hand['songs']} | {g[:8] for g in to.values()}
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = l.rstrip('\n').split('\t')
        if r[1][:8] in need:
            known[r[1]] = r
    full = {g[:8]: g for g in known}
    told = {}
    for t, x, y in hand['songs']:
        for i in of.get((short.get(x), key(t)), ()):
            told[i] = short[x], full[y]
            to.pop(i, None)
    outs = 0
    for t, x in hand['not']:
        for i in of.get((short.get(x), key(t)), ()):
            songs[i]['credits'] = [c for c in songs[i]['credits'] if c['artist'] != short[x]]
            outs += 1

    # ---- nobody stands twice on one song: of two with one name, the one under whom a catalogue has the title ----
    twice, asked = {}, collections.defaultdict(set)
    for i, s in songs.items():
        N = [norm(arts[c['artist']]['name']) for c in s.get('credits', [])]
        if len(set(N)) < len(N):
            twice[i] = collections.Counter()
            for c in s['credits']:
                if mb.get(c['artist']) in num:
                    for k in keys(s['title']):
                        asked[num[mb[c['artist']]], k].add((i, c['artist']))
    for l in open(os.path.join(CACHE, 'c2_titles.jsonl'), encoding='utf-8') if twice else ():
        for i, a in asked.get((int(l[1 : l.index(',')]), l.split('"', 2)[1]), ()):
            twice[i][a] += json.loads(l)[3]
    for i, n in twice.items():
        best, C = {}, songs[i]['credits']
        for c in C:
            x = norm(arts[c['artist']]['name'])
            if x not in best or n[c['artist']] > n[best[x]]:
                best[x] = c['artist']
        seen = set()
        songs[i]['credits'] = [
            c
            for c in C
            if best[norm(arts[c['artist']]['name'])] == c['artist']
            and not (c['artist'] in seen or seen.add(c['artist']))
        ]
    print(len(twice), 'songs had one name twice')

    # ---- where each goes ----
    here = {r['mb']: a for a, r in arts.items() if r.get('mb')}
    home = {g: c for g, c in hand['country']}
    has = collections.Counter(c['artist'] for s in songs.values() for c in s.get('credits', []))
    going = collections.Counter(S[i][0] for i in to)
    fresh, same, moved = {}, {}, {}
    for i, g in to.items():
        a = S[i][0]
        if going[a] == has[a] and len({to[j] for j in to if S[j][0] == a}) == 1:
            same[a] = g  # all of them: only the number was wrong

    def about(g):
        r = known[g]
        c = r[3] or home.get(g[:8], '')
        x = {'mb': g, 'country': c if c in COUNTRIES else '', 'born': int(r[4] or 0), 'person': r[6] == '1'}
        x['ended'] = int(r[5] or 0) if int(r[5] or 0) >= x['born'] else 0
        return {k: v for k, v in x.items() if v}

    def put(i, a, g):
        b = here.get(g) or new_id('a', g)
        if b not in arts and b not in fresh:
            fresh[b] = {'id': b, 'name': arts[a]['name'], 'added': 'catalogue', **about(g)}
            if norm(known[g][2]) != norm(arts[a]['name']) and i in told:
                fresh[b]['alias' if latin(known[g][2]) != latin(arts[a]['name']) else 'name'] = known[g][2]
        moved[i] = b
        print(
            f'{songs[i]["title"]} ({(songs[i].get("released") or {}).get("year", "no year")}): from {arts[a]["name"]} of',
            arts[a].get('country'), arts[a].get('born', ''), 'to the one of', *known[g][3:5], known[g][7], '' if b in arts else 'NEW',
        )  # fmt: skip
        for c in songs[i]['credits']:
            if c['artist'] == a:
                c['artist'] = b
                c.pop('as', None)

    for i, (a, g) in sorted(told.items(), key=lambda x: arts[x[1][0]]['name']):
        put(i, a, g)
    for i, g in sorted(to.items(), key=lambda x: arts[S[x[0]][0]]['name']):
        if S[i][0] not in same and g in known:
            put(i, S[i][0], g)
    for a, g in same.items():
        print('only the number:', arts[a]['name'], arts[a].get('country'), arts[a].get('born', ''), '->', known[g][3:8])
        for f in ('country', 'city', 'born', 'ended', 'person', 'also', 'apple', 'spotify', 'deezer', 'youtube'):
            arts[a].pop(f, None)
        arts[a].update(about(g))
        moved.update((i, a) for i in to if S[i][0] == a)
    arts.update(fresh)

    # ---- genres, from what MusicBrainz's people call the right artist ----
    ids = {int(known[arts[b]['mb']][0]): b for b in moved.values() if arts[b].get('mb') in known}
    word = {r[0]: r[1] for r in (l.split('\t', 2) for l in open(DUMP + 'tag', encoding='utf-8'))}
    tags = collections.defaultdict(list)
    for l in open(DUMP + 'artist_tag', encoding='utf-8'):
        r = l.split('\t', 3)
        if int(r[0]) in ids and int(r[2]) > 0:
            tags[ids[int(r[0])]].append((word[r[1]], int(r[2])))
    ST = Styles(REPO, rows('data/presence.json'))
    media = {r['song']: r for r in rows('data/media/*.json')}
    for i, b in moved.items():
        m, T = media.get(i, {}), tags[b]
        for f in ('g', 'b', 'mb'):
            m.pop(f, None)
        g = (
            []
            if songs[i].get('genre')
            else ST.fine([], T, arts[b].get('country', ''), (songs[i].get('released') or {}).get('year', 0))
        )
        m.update({k: v for k, v in (('g', g), ('b', ST.broad([], T))) if v})
    print(
        len(moved),
        'songs moved,',
        len(fresh),
        'artists added,',
        len(same),
        'with another number,',
        outs,
        'credits taken out',
    )
    if 'write' in sys.argv:
        used = {c['artist'] for s in songs.values() for c in s['credits']}
        for i, n in twice.items():  # who shared a name and has nothing left
            for a in set(n) - used:
                arts.pop(a, None)
        for kind, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
            B = collections.defaultdict(list)
            for r in recs.values():
                B[r[f][2]].append(r)
            for k, L in B.items():
                dump(f'{REPO}/data/{kind}/{k}.json', sorted(L, key=lambda r: r[f]))


COUNTRIES = {
    r['id'] for r in json.load(open(os.path.join(REPO, 'data/countries.json'), encoding='utf-8'))
}  # those on our map
if __name__ == '__main__':
    main()
