"""Years that are wrong. A song takes the first year anybody gives for (artist, title), and that fails in three ways:
1. A duet gets the year in which one of the two first sang the song alone. "Crying" by Roy Orbison and k.d. lang stood in 1961.
2. A cover, or a date that somebody mistyped, stands years before anything else its artist did: "Changes" by Kelly Osbourne in 1988.
3. Apple's date is taken where it is earlier than MusicBrainz's. That is right for an old song MusicBrainz knows by a reissue only, and
   wrong where a label has typed the start of a career or of the recordings: "Have a Cigar" stood in 1973, "Turbo Lover" in 1982.

For 1 and 2 the recordings are read once more, by everyone who is credited, with the date of every release they are on. For 3 the year
stays when anybody else gives it (a chart, a session, Discogs, Wikidata), and falls when two others agree on a later one.
  python3 40_right_years.py fetch    reads the MusicBrainz dump (six minutes): right_seen.jsonl
  python3 40_right_years.py ask      asks Deezer for the date of the songs only MusicBrainz speaks against (20 minutes): right_deezer.jsonl
  python3 40_right_years.py          decides: right_years.jsonl, [song, was, is, why]
  python3 40_right_years.py write    puts the years into data/songs
Run after step 39 and again whenever songs have been added."""

import sys
from common import *

NOW = 2026
BANDS = {
    'Nena'
}  # the singer has a number at MusicBrainz and so has the band of that name, which made the records of the 1980s


def numbers():
    """Our artists at MusicBrainz: our key -> number, and number -> (born or founded, a person, died or parted, name)."""
    KEEP = json.load(open(os.path.join(CACHE, 'c1_artists.json')))
    ids = {}
    for j in matched():
        ids[j['a'] if 'a' in j else j['id']] = j['mb']
    for r in rows('data/artists/*.json'):
        if r.get('mb'):
            ids[r['id']] = r['mb']
    return {a: KEEP[m][0] for a, m in ids.items() if m in KEEP}, {
        v[0]: (int(v[3] or 0), v[5] == '1', int(v[4] or 0), v[1]) for m, v in KEEP.items()
    }


def active(want):
    """number -> {title key: first year}, from MusicBrainz, Discogs and the 78s together: what an artist did, and when."""
    KEEP = json.load(open(os.path.join(CACHE, 'c1_artists.json')))
    num = {m: v[0] for m, v in KEEP.items()}
    A = collections.defaultdict(dict)

    def told(n, k, y):
        if n in want and y:
            A[n][k] = min(y, A[n].get(k, 9999))

    for l in open(os.path.join(CACHE, 'c2_titles.jsonl'), encoding='utf-8'):
        n = int(l[1 : l.index(',')])
        if n in want:
            j = json.loads(l)
            told(n, j[1], j[4])
    for l in open(os.path.join(CACHE, 'dg_years.tsv'), encoding='utf-8'):
        m, k, y = l.rstrip('\n').split('\t')
        told(num.get(m), k, int(y))
    for m, k, y, _ in lines('old_years.jsonl'):
        told(num.get(m), k, y)
    return A


def began(T, K):
    """The first year with two titles beside this one within four years, and how many titles are dated at all."""
    Y = sorted(y for k, y in T.items() if k not in K)
    return next((a for a, b in zip(Y, Y[1:]) if b - a <= 3), Y[0] if Y else 0), len(Y)


def look():
    """The songs worth a second look, with what is known of everyone they are credited to:
    song -> (year, title, source, numbers, [(could not have been there, first year of regular work, dated titles, born, last year)])."""
    no, who = numbers()
    songs = {}
    for s in rows('data/songs/*.json'):
        y = (s.get('released') or {}).get('year')
        C = [no.get(c['artist']) for c in s.get('credits', [])]
        if y and C and all(C):
            songs[s['id']] = (y, s['title'], s['released'].get('source'), C)
    A = active({c for *_, C in songs.values() for c in C})
    ask = {}
    for i, (y, t, by, C) in songs.items():
        K, W = set(keys(t)), []
        for c in C:
            b, person, e, name = who[c]
            a, n = began(A.get(c, {}), K)
            W.append((bool(b and (y < b + 10 if person else y < b - 3)), a, n, b if person else 0, e + 2 if e else NOW))
            if name in BANDS:
                W = [(False, 0, 0, 0, NOW)]
        if len(set(C)) > 1 or W[0][0] or (W[0][2] > 3 and y < W[0][1] - 2):
            ask[i] = (y, t, by, C, W)
    return ask


def fetch():
    """song -> how many releases of each year have a recording credited to everyone the song is credited to."""
    ask = look()
    want, mine = collections.defaultdict(list), set()  # (artist, title key) -> songs
    for i, (_, t, _, C, _) in ask.items():
        mine |= set(C)
        for k in keys(t):
            want[(min(C), k)].append(i)
    by = collections.defaultdict(set)  # credit -> our artists in it
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        if (a := int(r[2])) in mine:
            by[int(r[0])].add(a)
    rec = collections.defaultdict(set)  # recording -> songs
    for l in open(DUMP + 'recording', encoding='utf-8'):
        r = l.split('\t', 4)
        w = by.get(int(r[3]))
        if w and not other_take(r[2]):
            for k in keys(r[2]):
                for a in w:
                    rec[int(r[0])].update(i for i in want.get((a, k), ()) if set(ask[i][3]) <= w)
    rec = {r: v for r, v in rec.items() if v}
    del by
    med, rel = collections.defaultdict(set), collections.defaultdict(set)
    for l in open(DUMP + 'track', encoding='utf-8'):
        r = l.split('\t', 4)
        if (n := int(r[2])) in rec:
            med[int(r[3])] |= rec[n]
    for l in open(DUMP + 'medium', encoding='utf-8'):
        r = l.split('\t', 2)
        if (n := int(r[0])) in med:
            rel[int(r[1])] |= med[n]
    date = {}
    for f, c in (('release_country', 2), ('release_unknown_country', 1)):
        for l in open(DUMP + f, encoding='utf-8'):
            r = l.rstrip('\n').split('\t')
            if (n := int(r[0])) in rel and r[c].isdigit() and 1890 <= int(r[c]) <= NOW:
                date[n] = min(int(r[c]), date.get(n, 9999))
    Y = {i: collections.Counter() for i in ask}
    for n, y in date.items():
        for i in rel[n]:
            Y[i][y] += 1
    with open(os.path.join(CACHE, 'right_seen.jsonl'), 'w', encoding='utf-8') as g:
        g.writelines(json.dumps([i, sorted(c.items())]) + '\n' for i, c in Y.items())


def takes():
    """song -> the first year of any recording of its title by its artist, by a band the artist plays in, or under a longer name ("Paul McCartney &
    Wings"), live ones and those on compilations too. Our year may be that of one of these."""
    no, who = numbers()
    D = doubtful({})
    mine = {
        s['id']: (no[s['credits'][0]['artist']], keys(s['title'])) for s in rows('data/songs/*.json') if s['id'] in D
    }
    A = {a for a, _ in mine.values()}
    kin = {a: {a} for a in A}
    member = {l.split('\t', 1)[0] for l in open(DUMP + 'link', encoding='utf-8') if l.split('\t', 2)[1] == '103'}
    for l in open(DUMP + 'l_artist_artist', encoding='utf-8'):
        r = l.split('\t', 4)
        if r[1] in member:
            a, b = int(r[2]), int(r[3])
            for x, y in ((a, b), (b, a)):
                if x in A:
                    kin[x].add(y)
    word = collections.defaultdict(set)
    for n, w in who.items():
        for x in set(norm(w[3]).split()):
            word[x].add(n)
    for a in A:
        m = norm(who[a][3])
        if len(m) > 4:
            near = min((word[x] for x in m.split()), key=len)
            kin[a] |= {b for b in near if f' {m} ' in f' {norm(who[b][3])} '}
    want = collections.defaultdict(list)
    for i, (a, K) in mine.items():
        for b in kin[a]:
            for k in K:
                want[b, k].append(i)
    every, by = {b for b, _ in want}, collections.defaultdict(set)
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        if (a := int(r[2])) in every:
            by[int(r[0])].add(a)
    Y = array.array('H')
    Y.frombytes(open(os.path.join(CACHE, 'rec_year.bin'), 'rb').read())
    out = {}
    for l in open(DUMP + 'recording', encoding='utf-8'):
        r = l.split('\t', 4)
        if (w := by.get(int(r[3]))) and (y := Y[int(r[0])]):
            for k in keys(r[2]):
                for a in w:
                    for i in want.get((a, k), ()):
                        out[i] = min(y, out.get(i, 9999))
    with open(os.path.join(CACHE, 'right_takes.jsonl'), 'w', encoding='utf-8') as g:
        g.writelines(json.dumps(x) + '\n' for x in out.items())
    print(len(out), 'takes')


def apple(ids):
    """song -> the year Apple gives the track it plays."""
    ap = {r['ap']: r['song'] for r in rows('data/media/*.json') if r['song'] in ids and r.get('ap')}
    out, no = {}, re.compile(r'\[(\d{5,12}), "')
    for f in ('apple_artists.jsonl', 'apple_artists2.jsonl'):
        for l in open(os.path.join(CACHE, f), encoding='utf-8'):
            if any(int(i) in ap for i in no.findall(l)):
                out.update({ap[t[0]]: int(t[4][:4]) for t in json.loads(l)['t'] if t[0] in ap and t[4]})
    return out


def first_of(Y, least):
    """The year a record came out, and how many releases that year and the next have: its first release from `least` on, or, when that one
    stands alone and a crowd follows within four years, the crowd."""
    L = [(y, n) for y, n in Y if y >= least]
    if not L:
        return 0, 0
    z, n = L[0]
    z = next((y for y, k in L[1:] if n == 1 and y <= z + 4 and k > 3), z)
    return z, sum(k for y, k in L if z <= y <= z + 1)


def decide(y, by, W, Y, ya, others):
    """The right year, or None to leave the year alone; and why. `ya` is Apple's year, `others` what Discogs and the 78s say."""
    never = any(w[0] for w in W)  # somebody was a small child or not yet born, or the group did not exist
    start = max(w[1] for w in W)
    early = any(w[2] > 3 and y < w[1] - 2 for w in W)
    listed = by in ('first list', None)  # from a chart, or from a list put together by hand
    said = sum(n for z, n in Y if abs(z - y) <= 1)
    if len(W) > 1:
        z, n = first_of(Y, y + 2)
        if said or not z:
            return None, ''
        near = ya and abs(ya - z) <= 1
        if never:
            return z, 'together, and one could not have been there'
        if listed:
            return None, ''
        if early and y >= 1960 and (near or (n > 2 and abs((ya or z) - y) > 1)):
            return z, 'together, before one of them began'
        if near and n > 2 and z >= y + 3 and (y >= 1975 or (y >= 1960 and z <= y + 12)):
            return z, 'together, and first sung by one alone'
        return None, ''
    born = W[0][3]
    if listed or not (early or never):
        return None, ''
    if said:
        z, n = first_of(Y, y + 2)
        if said == 1 and y >= 1985 and z >= max(y + 3, start - 2) and n > 4:
            return z, 'one release with a date of its own'
        return None, ''
    if by == 'discogs' and not never:
        return None, ''
    z, n = first_of(Y, max(y + 2, start - 2))
    L = [v for v in (z, *others) if v >= max(y + 3, start - 2)]
    if L and max(y + 3, start - 2) <= ya < min(L):
        L.append(ya)
    child = never or (born and y < born + 18)
    if not L or min(L) > min(start + 25, W[0][4]) or (born and start > born + 35 and not child):
        return None, ''  # that would be a reissue, or little of a long life's work is in the catalogues
    v = min(L)
    if y < 1985 and not child and not (v == z and n > 1) and not any(abs(o - v) <= 2 for o in others):
        return None, ''  # a lone late release says little about an old record
    return (v, 'alone, long before anything else') if abs(ya - y) <= 1 or child else (None, '')


def evidence(which):
    """The songs with a year that `which` lets through, and what anybody says about them. song -> (year, artist's number, credits, source), and
    a function that gives for a song: the first year at MusicBrainz, releases by year, Discogs, the session, (Wikidata, shared), the charts."""
    no, _ = numbers()
    num = {m: v[0] for m, v in json.load(open(os.path.join(CACHE, 'c1_artists.json'))).items()}
    S, want = {}, collections.defaultdict(list)
    for s in rows('data/songs/*.json'):
        r, C = s.get('released') or {}, [no.get(c['artist']) for c in s.get('credits', [])]
        if r.get('year') and C and C[0] and which(r, C):
            S[s['id']] = r['year'], C[0], len(C), r.get('source')
            for k in keys(s['title']):
                want[C[0], k].append(s['id'])
    Y = array.array('H')
    Y.frombytes(open(os.path.join(CACHE, 'rec_year.bin'), 'rb').read())
    count = open(os.path.join(CACHE, 'rec_year.bin.c'), 'rb').read()
    M, crowd = {}, collections.defaultdict(collections.Counter)
    for l in open(os.path.join(CACHE, 'c2_titles.jsonl'), encoding='utf-8'):
        if (int(l[1 : l.index(',')]), l.split('"', 2)[1]) in want:
            j = json.loads(l)
            for i in want[j[0], j[1]]:
                if j[4]:
                    M[i] = min(j[4], M.get(i, 9999))
                for n in j[6]:
                    if Y[n]:
                        crowd[i][Y[n]] += max(1, count[n])
    DG, OLD, WD, chart = {}, {}, {}, {}
    for l in open(os.path.join(CACHE, 'dg_years.tsv'), encoding='utf-8'):
        m, k, y = l.rstrip('\n').split('\t')
        for i in want.get((num.get(m), k), ()):
            DG[i] = min(int(y), DG.get(i, 9999))
    for m, k, y, _ in lines('old_years.jsonl'):
        for i in want.get((num.get(m), k), ()):
            OLD[i] = y
    L = [j for j in lines('wd_years.jsonl') if isinstance(j, list)]
    several = collections.Counter((j[1], *j[2]) for j in L)
    for j in L:
        for k in {k for t in j[2] for k in keys(t)}:
            for i in want.get((num.get(j[0]), k), ()):
                WD[i] = min((j[1], several[(j[1], *j[2])] > 1), WD.get(i, (9999, True)))
    for r in rows('data/links/c/*/*.json'):
        y = r['scope'].split(':')[2][:4]
        if r['song'] in S and y.isdigit():
            chart[r['song']] = min(int(y), chart.get(r['song'], 9999))
    return S, lambda i: (
        M.get(i, 0), crowd[i], DG.get(i, 0), OLD.get(i, 0), WD.get(i, (0, True)), chart.get(i, 9999)
    )  # fmt: skip


def near(v, z):
    return bool(v) and abs(v - z) <= 1


def doubtful(take=None):
    """Songs whose year is two or more earlier than the first MusicBrainz knows, when nobody else gives it:
    song -> (year, first at MusicBrainz, how many releases that year and the next, Discogs, session, Wikidata, last year of the artist)."""
    who = numbers()[1]
    S, told = evidence(lambda r, C: r.get('source') == 'musicbrainz' and who[C[0]][3] not in BANDS)
    out, take = {}, dict(lines('right_takes.jsonl')) if take is None else take
    for i, (y, a, *_) in S.items():
        m, crowd, d, o, (w, shared), chart = told(i)
        if m < y + 2 or take.get(i, 9999) <= y + 1:
            continue
        if near(o, y) or (d and d <= y + 1) or chart <= y + 1 or (near(w, y) and not shared):
            continue
        if near(w, y) and not (near(d, m) or near(o, m)):
            continue  # Wikidata's year may be that of another performer, or of this one
        out[i] = y, m, crowd[m] + crowd[m + 1], d, o, w, (who[a][2] or NOW) + 2
    return out


def lone():
    """4. The year of a tape that three people had, or of one release with a mistyped date, before the one everybody knows: "Down With the Sickness"
    stood in 1998. song -> (year, was)."""
    S, told = evidence(lambda r, C: r.get('source') == 'musicbrainz' and len(C) == 1)
    for i, (y, *_) in S.items():
        m, crowd, d, o, (w, _), chart = told(i)
        at = sum(n for z, n in crowd.items() if z <= y + 1)
        if not 0 < at < 4 or any(0 < v <= y + 1 for v in (d, o, w, chart)):
            continue
        L = sorted(z for z in crowd if z > y + 1)
        z = next((z for z in L if (n := crowd[z] + crowd[z + 1]) > 4 and n >= 4 * at), 0)
        if z and crowd[z] == 1 and crowd[z + 1] > 4:
            z += 1
        if z and (near(w, z) or (at < 3 and near(d, z))):
            yield i, y, z, 'one release before a crowd'
        elif at == 1 and w > y + 1 and d > y + 1 and near(d, w):
            if z := next((z for z in L if min(d, w) - 1 <= z <= max(d, w) + 1), 0):
                yield i, y, min(z, d, w), 'one release before all others'


def unseen(ask, seen):
    """5. A cover that carries the year the song was written, or the round number with which a label dates an old singer: long before the artist began,
    and no release, session or chart of that year. The first year known later, or none. song -> (year or None, was)."""
    who = numbers()[1]
    S, told = evidence(lambda r, C: r.get('source') not in ('first list', None))
    apples = apple(set(ask))
    for i, (y, _, by, C, W) in ask.items():
        if i not in S or not any(w[0] or (w[2] > 3 and y < w[1] - 2) for w in W):
            continue
        m, _, d, o, (w, shared), chart = told(i)
        c, ya = seen.get(i, []), apples.get(i, 0)
        if any(z <= y + 1 for z, _ in c) or any(0 < v <= y + 1 for v in (d, o, chart)):
            continue
        begins, born = max(x[1] for x in W), min(x[3] for x in W)
        z, n = first_of(c, y + 2)
        L = [v for v in (d, o) if v] + ([z] if z and (n > 2 or near(ya, z) or z <= y + 5) else [])
        if near(ya, y) and not w and y % 5 and not (born and y < born + 15):
            continue  # a label that gives an odd year may well know it
        if near(w, y) and not shared and not L:
            continue  # an article about this very record
        if L and min(L) <= y + 45:
            yield i, y, min(L), 'nothing heard of it before'
        elif (born and y < born + 15) or (near(ya, y) and not y % 5 and y < begins - 4 and not w):
            yield i, y, None, 'nobody knows the year'


def settle(y, m, crowd, d, o, w, last, z):
    """The year two others agree on, or None. `z` is Deezer's date: that of the album the track is on there."""
    if o > y + 1:
        return o, 'when it was recorded'
    if d and abs(d - m) <= 1:
        return min(d, m), 'Discogs and MusicBrainz agree'
    if w and abs(w - m) <= 1:
        return min(w, m), 'Wikidata and MusicBrainz agree'
    if m <= last and crowd > 2 and m <= y + 15:
        return m, 'many releases, none before'
    if m <= min(last, y + 12) and z and abs(z - m) <= 1:  # later than that, both may know a reissue only
        return min(z, m), 'Deezer and MusicBrainz agree'
    return None, ''


def ask():
    """Deezer's date for the songs that nobody else can settle."""
    had = {r[0] for r in lines('right_deezer.jsonl')}
    D = {i: v for i, v in doubtful().items() if i not in had and settle(*v, 0)[0] is None}
    dz = {r['song']: r['dz'] for r in rows('data/media/*.json') if r['song'] in D and r.get('dz')}
    print(len(D), 'doubtful,', len(dz), 'at Deezer', flush=True)
    rate = Rate(9)
    with open(os.path.join(CACHE, 'right_deezer.jsonl'), 'a', encoding='utf-8') as g:
        for n, (i, k) in enumerate(sorted(dz.items())):
            j = deezer(f'track/{k}', rate) or {}
            L = [
                int(x[:4])
                for x in (j.get('release_date'), (j.get('album') or {}).get('release_date'))
                if x and x[:4] > '1900'
            ]
            g.write(json.dumps([i, min(L, default=0)]) + '\n')
            if not n % 1000:
                print(n, flush=True)
                g.flush()


# Behind one of these the song is the singer's own, and records that name them too are only the ones that were written down with care.
BACKING = re.compile(
    r'\bhis\b|\bher\b|orchest|orquest|orkest|philharm|symphon|sinfon|mariachi|conjunto|\bchoir\b|chorus|singers|cowboys|\bboys\b|\bband\b|'
    r'wings|crickets|drifters|attractions|t\. rex|\bwar\b',
    re.I,
)


def joint(ask, seen, ya, chart):
    """A duet or a remix that has the year in which one of them made the song alone: "Prayer in C" of 2010 is by Lilly Wood and the Prick, and
    what everybody heard in 2014 is Robin Schulz's. No joint record is near the year, and either a crowd of them begins later, or a few do and
    Apple says the same. A year that a chart, a list or Wikidata gives stays."""
    name = {r['id']: r['name'] for r in rows('data/artists/*.json')}
    songs = {s['id']: s for s in rows('data/songs/*.json') if s['id'] in ask and len(s.get('credits', [])) > 1}
    for i, s in songs.items():
        y, t, by, C, _ = ask[i]
        Y = seen.get(i) or []
        z, _ = first_of(Y, y + 2)
        if (
            len(set(C)) < 2
            or not z
            or sum(n for v, n in Y if abs(v - y) <= 1)
            or by in ('first list', None, 'wikidata', 'by hand')
            or chart.get(i, z) <= z - 2
            or any(BACKING.search(name[c['artist']]) for c in s['credits'])
        ):
            continue
        crowd, all_ = sum(n for v, n in Y if z <= v <= z + 2), sum(n for _, n in Y)
        near = i in ya and abs(ya[i] - z) <= 1
        if (
            y >= 1960
            and crowd >= 5
            or y >= 1960
            and z >= 1990
            and crowd >= 3
            and (not ya.get(i) or near)
            or near
            and z >= y + 3
            and all_ >= 10
        ):
            yield i, y, z, 'together, and the crowd begins later'


def main():
    ask, seen = look(), dict(lines('right_seen.jsonl'))
    ya = apple(set(ask))
    mbid = {v[0]: m for m, v in json.load(open(os.path.join(CACHE, 'c1_artists.json'))).items()}
    want = {(mbid[C[0]], k) for _, t, _, C, W in ask.values() if len(W) == 1 for k in keys(t)}
    also = collections.defaultdict(list)
    for l in open(os.path.join(CACHE, 'dg_years.tsv'), encoding='utf-8'):
        m, k, y = l.rstrip('\n').split('\t')
        if (m, k) in want:
            also[m, k].append(int(y))
    for m, k, y, _ in lines('old_years.jsonl'):
        if (m, k) in want:
            also[m, k].append(y)
    out, own = {}, {s['id'] for s in rows('data/songs/*.json') if original(s)}

    def put(i, y, z, w):
        if i not in out and z != y and (i not in own or w == 'by hand'):
            out[i] = [i, y, z, w]

    for i, (y, t, by, C, W) in ask.items():
        more = [v for k in keys(t) for v in also.get((mbid[C[0]], k), ())] if len(W) == 1 else []
        z, w = decide(y, by, W, seen.get(i, []), ya.get(i, 0), more)
        if z:
            put(i, y, z, w)
    deezers = dict(lines('right_deezer.jsonl'))
    for i, v in doubtful().items():
        z, w = settle(*v, deezers.get(i, 0))
        if z:
            put(i, v[0], z, w)
    for r in lone():
        put(*r)
    for r in unseen(ask, seen):
        put(*r)

    # ---- a song that was in a chart was out by then ----
    songs, chart = {s['id']: s for s in rows('data/songs/*.json')}, {}
    for r in rows('data/links/c/*/*.json'):
        y = r['scope'].split(':')[2]
        if y.isdigit():
            chart[r['song']] = min(int(y), chart.get(r['song'], 9999))
    for r in joint(ask, seen, ya, chart):
        put(*r)
    for i, c in chart.items():
        y = out[i][2] if i in out else (songs[i].get('released') or {}).get('year')
        if y and c < y:
            if y - c > 2:
                print('in a chart long before:', c, y, songs[i]['title'], i)
            else:
                out[i] = [i, (songs[i].get('released') or {}).get('year'), c, 'in a chart before']

    # ---- by hand ----
    hand = json.load(open(os.path.join(REPO, 'data/right_year.json'), encoding='utf-8'))
    name = {r['id']: r['name'] for r in rows('data/artists/*.json')}
    says = {(a, t): (y, 'by hand') for a, t, y, _ in hand['years']} | {(a, t): None for a, t, _ in hand['stay']}
    for s in songs.values():
        if s.get('credits') and (k := (name.get(s['credits'][0]['artist']), s['title'])) in says:
            out.pop(s['id'], None)
            if says[k]:
                put(s['id'], (s.get('released') or {}).get('year'), *says[k])
    with open(os.path.join(CACHE, 'right_years.jsonl'), 'w', encoding='utf-8') as g:
        g.writelines(json.dumps(r, ensure_ascii=False) + '\n' for r in out.values())
    print(len(out), 'years', collections.Counter(r[3] for r in out.values()).most_common())
    if 'write' in sys.argv:
        for f in sorted(glob.glob(os.path.join(REPO, 'data/songs/*.json'))):
            L = [json.loads(l.rstrip().rstrip(',')) for l in open(f, encoding='utf-8') if l.startswith('{')]
            for s in L:
                if s['id'] in out:
                    s.pop('released', None)
                    if y := out[s['id']][2]:
                        s['released'] = {
                            'year': y,
                            'source': 'by hand' if out[s['id']][3] == 'by hand' else 'musicbrainz',
                        }
            dump(f, L)


if __name__ == '__main__':
    if 'fetch' in sys.argv:
        fetch()
        takes()
    elif 'takes' in sys.argv:
        takes()
    else:
        ask() if 'ask' in sys.argv else main()
