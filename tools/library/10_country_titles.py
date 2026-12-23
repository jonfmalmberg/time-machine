"""Stage C2: every title of the chosen artists, grouped, with its number of releases, earliest year and best recordings."""

import sys, json, collections, array, os, re, time

from common import *

os.chdir(CACHE)
t0 = time.time()


A = json.load(open('c1_artists.json'))
byid = {v[0]: (m,) + tuple(v) for m, v in A.items()}
T = DUMP
cred = {}
for l in open(T + 'artist_credit_name', encoding='utf-8'):
    r = l.split('\t', 4)
    if r[1] == '0':
        a = int(r[2])
        if a in byid:
            cred[int(r[0])] = a
print('credits', len(cred), round(time.time() - t0), flush=True)
Y = array.array('H')
Y.frombytes(open('rec_year.bin', 'rb').read())
NR = open('rec_year.bin.n', 'rb').read()
SKIP = re.compile(
    r'\b(live|remix|rmx|karaoke|instrumental|medley|intro|outro|interlude|skit|demo|a cappella|acapella|acappella|commentary|interview|megamix|rehearsal|outtake|alternate|take \d+|backing track|audiobook|kapitel|chapter|teil \d+|track \d+|untitled|silence|dub mix|club mix|extended|bonus|dj mix|mixed|session|unplugged|excerpt|reprise|prelude|overture|act [ivx]+|op\.? ?\d+|bwv|k\. ?\d+|no\. ?\d+ in)\b|ライブ|カラオケ|现场|現場|演唱會|伴奏',
    re.I,
)
G = collections.defaultdict(dict)
n = 0
for l in open(T + 'recording', encoding='utf-8'):
    r = l.split('\t', 7)
    a = cred.get(int(r[3]))
    if a is None:
        continue
    i = int(r[0])
    if not NR[i] or (r[5] and SKIP.search(r[5])) or r[6] == 't':
        continue
    t = r[2]
    if SKIP.search(t) or len(t) > 90:
        continue
    ln = int(r[4]) if r[4][:1].isdigit() else 0
    if ln and (ln < 55000 or ln > 960000):
        continue
    k = key(t)
    g = G[a].get(k)
    if g is None:
        g = G[a][k] = [0, 0, []]
    g[0] += NR[i]
    y = Y[i]
    if y and (not g[1] or y < g[1]):
        g[1] = y
    g[2].append((NR[i], i, r[1], t))
    n += 1
print('recordings', n, round(time.time() - t0), flush=True)
# what the services show first for each artist counts too, however often it was re-released
must = collections.defaultdict(set)
mbo = {}
src = {}
for l in open('artists_mb.jsonl', encoding='utf-8'):
    j = json.loads(l)
    mbo[j['id']] = j['mb']
for f in ('apple_src1.tsv', 'apple_src2.tsv'):
    for l in open(f):
        a, cc, who = l.split()
        m = mbo.get(who) or (who if not who.startswith('a_') else None)
        if m:
            src[a] = m
for f in ('apple_artists.jsonl', 'apple_artists2.jsonl'):
    for l in open(f, encoding='utf-8'):
        j = json.loads(l)
        m = src.get(j['a'])
        if m and len(must[m]) < 60:
            for t in j['t'][:80]:
                if t[1] and t[6] and not SKIP.search(t[1]):
                    must[m].add(key(t[1]))
dsrc = {}
for l in open('deezer_src2.tsv'):
    d_, m = l.split()
    dsrc[d_] = m
for l in open('deezer_top.jsonl', encoding='utf-8'):
    j = json.loads(l)
    m = dsrc.get(j['d'])
    if m:
        for t in j['t']:
            if t[1] and not SKIP.search(t[1]):
                must[m].add(key(t[1]))
for f in ('deezer_found.jsonl', 'deezer_pics.jsonl'):  # step 11: artists found by name, and longer lists
    for l in open(f, encoding='utf-8') if os.path.exists(f) else ():
        j = json.loads(l)
        for t in j.get('t') or []:
            if t[1] and not SKIP.search(t[1]) and len(must[j['m']]) < 90:
                must[j['m']].add(key(t[1]))
print('service titles', len(must), sum(map(len, must.values())), round(time.time() - t0), flush=True)
HEARD = {}
for l in open('lb_a.tsv'):
    m, u, _ = l.split('\t')
    if m in A:
        HEARD[A[m][0]] = int(u)
out = open('c2_titles.jsonl', 'w', encoding='utf-8')
ids = set()
nt = 0
for a, d in G.items():
    lib = byid[a][8] == 'lib'
    # whoever everybody listens to made more than forty songs people know: Sinatra's "Fly Me to the Moon" is his fiftieth by pressings
    lim = 140 if HEARD.get(a, 0) >= 20000 else 70 if HEARD.get(a, 0) >= 3000 else 40
    top = sorted(d.items(), key=lambda x: -x[1][0])[:lim]
    # newest titles have had less time to be re-released: keep a few of them too
    rec = sorted((x for x in d.items() if x[1][1] >= 2015 and x not in top), key=lambda x: -x[1][0])[:8]
    has = {x[0] for x in top + rec}
    more = [(k, d[k]) for k in must.get(byid[a][0], ()) if k in d and k not in has]
    for k, (c, y, L) in top + rec + more:
        L.sort(reverse=True)
        names = collections.Counter()
        for x in L:
            names[x[3]] += x[0]
        out.write(
            json.dumps(
                [a, k, names.most_common(1)[0][0], c, y, [x[2] for x in L[:3]], [x[1] for x in L[:12]]],
                ensure_ascii=False,
            )
            + '\n'
        )
        nt += 1
        for x in L[:2]:
            ids.add(x[2])
open('lb_rec_ids.txt', 'w').write('\n'.join(ids))
print('titles', nt, 'recordings to ask', len(ids), round(time.time() - t0))
