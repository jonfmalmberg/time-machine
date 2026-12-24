"""How a song feels, measured in the recording: how much energy it has, how fast it is, whether anybody sings. From AcousticBrainz (CC0),
where people let a machine listen to seven million recordings until June 2022. Run after step 25; the 40 GB are read as they arrive, in
an hour.

    cc -O3 -o moods moods.c
    python3 44_feel.py want                 the recordings of our songs, to ab_want.bin and ab_songs.tsv
    for i in $(seq 0 29); do python3 44_feel.py fetch highlevel-json $i | zstd -dc | ./moods $TM_CACHE/ab_want.bin > $TM_CACHE/ab_moods$i.tsv; done
    for t in rhythm lowlevel; do python3 44_feel.py fetch lowlevel-features $t | zstd -dc | ./moods $TM_CACHE/ab_want.bin csv > $TM_CACHE/ab_$t.csv; done
    python3 44_feel.py                      what they make together, and how well it agrees with songs everybody knows
    python3 44_feel.py write                into data/media: `energy`, `bpm`, `wordless`

Energy is one number from 1, a lullaby, to 9, a full dance floor. No machine measures that, so 470 well known songs rated by hand
(known_energy.txt) say how the seventeen things it did measure add up to it. Left out one at a time, those songs are told within a
point and a half in four cases of five. Beats a minute are right in three cases of four and double or half in most others. Whether
anybody sings is only a hint: it is right for five songs of six. In the concert hall the composer's own words count too: an allegro is not
calm, however quiet the record is. How cheerful a song is could not be told, so it is not said."""

import array, collections, glob, os, re, sys
import numpy as np
from common import *

mode = sys.argv[1] if len(sys.argv) > 1 else ''
if mode == 'fetch':
    d = f'acousticbrainz-{sys.argv[2]}-20220623'
    in_parts(f'https://data.metabrainz.org/pub/musicbrainz/acousticbrainz/dumps/{d}/{d}-{sys.argv[3]}.tar.zst', 4)
    sys.exit()

W, S = os.path.join(CACHE, 'ab_want.bin'), os.path.join(CACHE, 'ab_songs.tsv')
if mode == 'want':
    arts = {r['id']: r.get('mb') for r in rows('data/artists/*.json')}
    have, out = collections.defaultdict(list), {}
    for s in rows('data/songs/*.json'):
        for c in s['credits'][:3]:
            if arts.get(c['artist']):
                for k in keys(s['title']):
                    have[arts[c['artist']], k].append(s['id'])
    for m in rows('data/media/*.json'):
        if m.get('mb'):
            out[m['mb']] = m['song']
    ids = {}
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 2)
        ids[int(r[0])] = r[1]
    mine = {a for a, _ in have}
    ids = {n: g for n, g in ids.items() if g in mine}
    credit = collections.defaultdict(list)
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        if int(r[2]) in ids:
            credit[r[0]].append(ids[int(r[2])])
    for l in open(DUMP + 'recording', encoding='utf-8'):
        r = l.split('\t', 6)
        if (
            r[3] not in credit
            or r[1] in out
            or other_take(r[2])
            or re.search(r'\b(live|remix|demo|karaoke|instrumental|acoustic|rehearsal)\b', r[5], re.I)
        ):
            continue
        for a in credit[r[3]]:
            L = next((L for k in keys(r[2]) if (L := have.get((a, k)))), None)
            if L:
                out[r[1]] = L[0]
                break
    G = sorted(out)
    with open(W, 'wb') as g:
        g.write(b''.join(bytes.fromhex(x.replace('-', '')) for x in G))
    with open(S, 'w') as g:
        g.writelines(f'{x}\t{out[x]}\n' for x in G)
    print(len(G), 'recordings of', len(set(out.values())), 'songs')
    sys.exit()


# ---- what was measured, for each song: the middle one of all the times somebody measured a recording of it ----
ids, of, at = [], {}, {}
for l in open(S):
    g, s = l.split()
    if s not in at:
        at[s] = len(ids)
        ids.append(s)
    of[g] = at[s]


def middle(I, V, n):
    I, V = np.frombuffer(I, np.int32), np.frombuffer(V, np.float32).reshape(-1, n)
    o = np.argsort(I, kind='stable')
    I, V, out = I[o], V[o], np.full((len(ids), n), np.nan, np.float32)
    a = np.flatnonzero(np.r_[True, I[1:] != I[:-1]])
    for a, z in zip(a, np.r_[a[1:], len(I)]):
        out[I[a]] = np.median(V[a:z], axis=0)
    return out


def table(name, cols):
    I, V = array.array('i'), array.array('f')
    for l in open(os.path.join(CACHE, f'ab_{name}.csv')):
        p = l.rstrip('\n').split(',')
        if p[0] in of:
            try:
                V.extend([float(p[c]) for c in cols])
                I.append(of[p[0]])
            except (ValueError, IndexError):
                pass
    return middle(I, V, len(cols))


def moods():
    I, V = array.array('i'), array.array('f')
    for f in glob.glob(os.path.join(CACHE, 'ab_moods*.tsv')):
        for l in open(f):
            p = l.rstrip('\n').split('\t')
            if len(p) == 4 and p[0] in of and len(q := p[3].split(' ')) == 9:
                I.append(of[p[0]])
                V.extend([float(p[2]), *map(float, q)])
    return middle(I, V, 10)


R, L, M = table('rhythm', (2, 7, 8)), table('lowlevel', (2, 3, 4)), moods()
del of
bpm, voice = R[:, 0], M[:, 9]
odds = lambda p: np.log(np.clip(p, 1, 99) / (100 - np.clip(p, 1, 99)))
off = np.abs(np.log2(np.maximum(bpm, 20) / 115))  # how far from the pace of a walk
A = np.c_[bpm / 120, off, R[:, 1:], L[:, :2], L[:, 2] / 100, np.clip(M[:, 0], -20, 10) / 5, odds(M[:, 1:])]
arts = {r['id']: r for r in rows('data/artists/*.json')}
songs = {r['id']: r for r in rows('data/songs/*.json')}
media = {r['song']: r for r in rows('data/media/*.json')}

# ---- the scale: songs everybody knows ----
known = collections.defaultdict(list)
for l in open(os.path.join(HERE, 'known_energy.txt'), encoding='utf-8'):
    if l.strip() and l[0] != '#':
        t, a, e = l.rstrip('\n').split(' | ')
        known[key(t)].append((t, a, int(e)))
hit = {}
for k, s in songs.items():
    for t, a, e in known.get(key(s['title']), ()):
        N = {
            norm(y)
            for c in s['credits']
            if c['artist'] in arts
            for x in (arts[c['artist']]['name'], arts[c['artist']].get('alias') or '')
            for y in [x, *halves(x)]
            if x
        }
        if any(
            h in N or any(len(q) > 4 and len(h) > 4 and (h in q or q in h) for q in N)
            for h in map(norm, [a, *halves(a)])
        ):
            if (t, a) not in hit or media[k].get('pop', 0) > media[hit[t, a][0]].get('pop', 0):
                hit[t, a] = (k, e)


def scale(F, heard):
    """The energy of all songs from the columns F, and how the known ones do when each is left out."""
    X = (F - F[heard].mean(0)) / (F[heard].std(0) + 1e-9)
    J = np.array([at[k] for k, _ in hit.values() if k in at and heard[at[k]]])
    y = np.array([e for k, e in hit.values() if k in at and heard[at[k]]], float)
    B = np.c_[X, np.ones(len(X))]
    P = 10 * np.eye(B.shape[1])
    P[-1, -1] = 0
    fit = lambda K: np.linalg.solve(B[J[K]].T @ B[J[K]] + P, B[J[K]].T @ y[K])
    out = np.array([B[J[i]] @ fit(np.arange(len(J)) != i) for i in range(len(J))])
    # a sum of many things keeps near the middle: spread as wide as the ratings are
    wide = lambda v: y.mean() + (v - out.mean()) * y.std() / out.std()
    print(
        f'{len(J)} known songs: agreement {np.corrcoef(out, y)[0, 1]:.2f}, off by {np.abs(out - y).mean():.2f} on average, within 1.5: {(np.abs(out - y) <= 1.5).mean():.0%}'
    )
    return np.clip(wide(B @ fit(slice(None))), 0.4, 9.6), [
        (k, y[i], wide(out[i])) for i, k in enumerate(k for k, _ in hit.values() if k in at and heard[at[k]])
    ]


full, part = ~np.isnan(A).any(1), ~np.isnan(A[:, :7]).any(1)
E, test = scale(A, full)
# where nobody ran the second machine, the tempo and the loudness say it less well
E2, _ = scale(A[:, :7], part)
E = np.where(full, E, E2)
print(full.sum(), 'songs with everything,', (part & ~full).sum(), 'with tempo and loudness only')
if mode != 'write':
    test.sort(key=lambda x: -abs(x[1] - x[2]))
    print('Furthest off:', '; '.join(f'{songs[k]["title"]} {a:.0f}/{b:.1f}' for k, a, b in test[:20]))
    q = [0, 0, 0]
    for g in (
        'ambient',
        'bossa',
        'chanson',
        'soul',
        'reggae',
        'folkrev',
        'swing',
        'disco',
        'house',
        'techno',
        'punk',
        'metal',
        'thrash',
    ):
        v = [E[at[k]] for k, m in media.items() if k in at and part[at[k]] and (m.get('g') or [''])[0] == g]
        print(
            f'  {g}: {np.mean(v):.1f} ({len(v)} songs, the middle half {np.percentile(v, 25):.1f} to {np.percentile(v, 75):.1f})'
            if v
            else g
        )
    sys.exit()
n = collections.Counter()
for k, m in media.items():
    for f in ('energy', 'bpm', 'wordless'):
        m.pop(f, None)
    i = at.get(k)
    asks = written(songs[k]['title']) if m.get('b') == 'classical' else 0
    if i is None or not part[i]:
        if asks:
            m['energy'] = asks
            n['as the composer wrote'] += 1
        continue
    m['energy'] = max(round(float(E[i]), 1), asks)
    if 40 <= bpm[i] <= 220:
        m['bpm'] = round(float(bpm[i]))
    if voice[i] < 12:
        m['wordless'] = True
    n.update(f for f in ('energy', 'bpm', 'wordless') if f in m)
dump_all = collections.defaultdict(list)
for k, m in media.items():
    dump_all[k[2]].append(m)
for b, L in dump_all.items():
    dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))
print(dict(n))
