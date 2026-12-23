"""Step 5: settle which MusicBrainz artist each of our artists is, and gather per song: earliest year, YouTube, Apple, Spotify, Deezer ids, number of releases, tags."""

import sys, time, collections, pickle, array

from common import *

os.chdir(CACHE)  # the downloads and what is made of them

t0 = time.time()
say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
songs, arts = load()
cand = pickle.load(open('mb_cand.pkl', 'rb'))
info = {}
for l in open('mb_artist_country.tsv', encoding='utf-8'):
    r = l.rstrip('\n').split('\t')
    i = int(r[0])
    if i in cand:
        info[i] = r[1:]
sc = collections.defaultdict(lambda: collections.defaultdict(set))
M = collections.defaultdict(list)
for l in open('mb_match.tsv', encoding='utf-8'):
    r = l.rstrip('\n').split('\t')
    sc[r[1]][int(r[2])].add(r[0])
    M[r[0]].append((r[1], int(r[2]), int(r[3]), int(r[4]), r[5], r[6]))
nsongs = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
rev = collections.defaultdict(list)
for m, L in cand.items():
    for o in L:
        rev[o].append(m)
home = {}
for f in rows('data/links/c/*/*.json'):
    if f.get('role') == 'home':
        for c in songs[f['song']]['credits'] if f['song'] in songs else ():
            home.setdefault(c['artist'], collections.Counter())[f['scope'].split(':')[1]] += 1
pick = {}
st = collections.Counter()
for a in arts.values():
    L = rev.get(a['id'])
    if not L:
        st['no candidate'] += 1
        continue
    best = None
    for m in L:
        n = len(sc[a['id']].get(m, ()))
        i = info[m]
        ex = 2 if i[1] == a['name'] else (1 if norm(i[1]) == norm(a['name']) else 0)
        h = home.get(a['id'])
        hc = 1 if h and i[2] and h.most_common(1)[0][0] == i[2] else 0
        k = (n, hc, ex, 1 if i[2] else 0)
        if best is None or k > best[0]:
            best = (k, m)
    k, m = best
    if k[0] == 0 and not (len(L) == 1 and k[2] == 2) and not (k[1] and k[2] == 2):
        st['only a name'] += 1
        continue
    pick[a['id']] = (m,) + k
    st['matched by songs' if k[0] else 'matched by name'] += 1
say(st)
say('songs of matched artists', sum(1 for s in songs.values() if any(c['artist'] in pick for c in s['credits'])))
say('with a country', sum(1 for m in pick.values() if info[m[0]][2]))
Y = array.array('H')
Y.frombytes(open('rec_year.bin', 'rb').read())
NR = open('rec_year.bin.n', 'rb').read()
YC = open('rec_year.bin.c', 'rb').read()
Y2 = array.array('H')
Y2.frombytes(open('rec_year.bin.2', 'rb').read())
R = {}
for s, L in M.items():
    keep = [x for x in L if x[0] in pick and pick[x[0]][0] == x[1]]
    if keep:
        R[s] = keep
recs = set(x[3] for L in R.values() for x in L)
say('songs with recordings', len(R), 'recordings', len(recs))
urls = collections.defaultdict(list)
for l in open('mb_rec_url.tsv'):
    a, v = l.rstrip('\n').split('\t')
    a = int(a)
    if a in recs:
        urls[a].append(v)
say('recordings with links', len(urls))
isrc = collections.defaultdict(list)
for l in open(DUMP + 'isrc', encoding='utf-8'):
    r = l.split('\t', 4)
    a = int(r[1])
    if a in recs:
        isrc[a].append(r[2])
tags = {int(l.split('\t', 2)[0]): l.split('\t', 2)[1] for l in open(DUMP + 'tag', encoding='utf-8')}
rt = collections.defaultdict(list)
for l in open(DUMP + 'recording_tag', encoding='utf-8'):
    r = l.split('\t', 3)
    a = int(r[0])
    if a in recs and int(r[2]) > 0:
        rt[a].append((tags.get(int(r[1])), int(r[2])))
arev = {v[0]: k for k, v in pick.items()}
at = collections.defaultdict(list)
for l in open(DUMP + 'artist_tag', encoding='utf-8'):
    r = l.split('\t', 3)
    a = int(r[0])
    if a in arev and int(r[2]) > 0:
        at[a].append((tags.get(int(r[1])), int(r[2])))
au = collections.defaultdict(list)
for l in open('mb_artist_url.tsv'):
    a, v = l.rstrip('\n').split('\t')
    a = int(a)
    if a in arev:
        au[a].append(v)
import json

with open('artists_mb.jsonl', 'w', encoding='utf-8') as g:
    for o, k in pick.items():
        i = info[k[0]]
        g.write(
            json.dumps(
                {
                    'id': o,
                    'mb': i[0],
                    'n': i[1],
                    'c': i[2],
                    'b': i[3],
                    'e': i[4],
                    't': i[5],
                    'hits': k[1],
                    'tags': sorted(at.get(k[0], []), key=lambda x: -x[1])[:12],
                    'u': au.get(k[0], []),
                },
                ensure_ascii=False,
            )
            + '\n'
        )
yt = 0
yr = 0
ap = 0
sp = 0
dz = 0
with open('songs_mb.jsonl', 'w', encoding='utf-8') as g:
    for s, L in R.items():
        by = sorted(L, key=lambda x: -NR[x[3]])
        ys, y2 = first_year((Y[x[3]], YC[x[3]], Y2[x[3]]) for x in L)
        o = {'s': s, 'y': ys or None, 'n': sum(NR[x[3]] for x in L), 'mb': by[0][4], 't': by[0][5]}
        if y2:
            o['y2'] = y2
        d = collections.defaultdict(collections.Counter)
        for x in L:
            for v in urls.get(x[3], ()):
                k, _, z = v.partition(':')
                d[k][z] += NR[x[3]] + 1
        for k, q0 in (('y', 'yt'), ('a', 'ap'), ('s', 'sp'), ('d', 'dz')):
            if d[k]:
                o[q0] = [z for z, _ in d[k].most_common(4)]
        q = collections.Counter()
        for x in L:
            for z in isrc.get(x[3], ()):
                q[z] += NR[x[3]] + 1
        if q:
            o['i'] = [z for z, _ in q.most_common(3)]
        tg = collections.Counter()
        for x in L:
            for t, n in rt.get(x[3], ()):
                tg[t] += n
        if tg:
            o['tags'] = tg.most_common(8)
        yr += bool(ys)
        yt += 'yt' in o
        ap += 'ap' in o
        sp += 'sp' in o
        dz += 'dz' in o
        g.write(json.dumps(o, ensure_ascii=False) + '\n')
say('songs', len(R), 'year', yr, 'youtube', yt, 'apple', ap, 'spotify', sp, 'deezer', dz)
