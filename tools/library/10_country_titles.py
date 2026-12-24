"""Stage C2: every title of the chosen artists, grouped, with its number of releases, earliest year and best recordings.
Writes c2_titles.jsonl: [artist's number, title key, title, releases, first year, [recording ids], [recording numbers]] and, for a song that
is mostly released under several names ("Queen & David Bowie"), an eighth field: the numbers of all of them in the order of the credit, those of
guests with a minus. joint_artists.txt has the number of everyone who appears there.

Ten million recordings do not fit in memory at once, so the artists are done in four parts, two at a time. Takes about seven minutes."""

import sys, json, collections, array, os, re, time, uuid

from common import *

os.chdir(CACHE)
t0 = time.time()
PARTS = 4
if len(sys.argv) < 2:
    import shutil, subprocess
    from concurrent.futures import ThreadPoolExecutor

    with ThreadPoolExecutor(2) as E:
        list(E.map(lambda k: subprocess.run([sys.executable, __file__, str(k)], check=True), range(PARTS)))
    for name in ('c2_titles.jsonl', 'lb_rec_ids.txt', 'joint_artists.txt'):
        with open(name, 'w', encoding='utf-8') as g:
            for k in range(PARTS):
                with open(f'{name}.{k}', encoding='utf-8') as f:
                    shutil.copyfileobj(f, g)
                os.remove(f'{name}.{k}')
    print('done', round(time.time() - t0), 's')
    sys.exit()

PART = int(sys.argv[1])
A = {m: v for m, v in json.load(open('c1_artists.json')).items() if v[0] % PARTS == PART}
byid = {v[0]: (m,) + tuple(v) for m, v in A.items()}
T = DUMP
GUEST = re.compile(r'\b(feat|ft|featuring|introducing|guest)\b', re.I)
cred = {}
several = {}  # credit -> [(position, artist, the words behind the name)], where it names more than one
for l in open(T + 'artist_credit_name', encoding='utf-8'):
    r = l.rstrip('\n').split('\t')
    if r[1] == '0':
        c, a = int(r[0]), int(r[2])
        if a in byid:
            cred[c] = a
            if r[4]:
                several[c] = [(0, a, r[4])]
for l in open(T + 'artist_credit_name', encoding='utf-8'):
    r = l.rstrip('\n').split('\t')
    if r[1] != '0' and int(r[0]) in several:
        several[int(r[0])].append((int(r[1]), int(r[2]), r[4]))
joint = {}
for c, P in several.items():
    L, guest = [], 1
    for _, a, words in sorted(P):
        L.append(a * guest)
        guest = -1 if guest < 0 or GUEST.search(words) else 1
    if len(L) > 1:
        joint[c] = L
del several
NOBODY = {
    1,
    97546,
    762646,
    105725,
    15071,
    92121,
    23323,
    41744,
}  # Various Artists, [unknown], [traditional], [no artist] and so on
print('credits', len(cred), round(time.time() - t0), flush=True)
Y = array.array('H')
Y.frombytes(open('rec_year.bin', 'rb').read())
NR = open('rec_year.bin.n', 'rb').read()
# in the note MusicBrainz puts beside a recording, "live, 1985-07-13: Wembley", any of these words is enough
SKIP = re.compile(
    r'\b(live|remix|rmx|karaoke|instrumental|medley|intro|outro|interlude|skit|demo|a cappella|acapella|acappella|commentary|interview|megamix|rehearsal|outtake|alternate|take \d+|backing track|audiobook|untitled|dub mix|club mix|extended|bonus|dj mix|mixed|session|unplugged|excerpt|reprise)\b|ライブ|カラオケ|现场|現場|演唱會|伴奏',
    re.I,
)
# A song of Umm Kulthum's lasts forty minutes, and a raga an hour; elsewhere so long a track is a concert or an album.
LONG = set('EG LB SY IQ JO PS SA KW BH AE QA OM YE MA TN DZ LY SD IN PK BD IR AF AZ'.split())
LONGEST = 5400000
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
    if other_take(t) or len(t) > 90:
        continue
    ln = int(r[4]) if r[4][:1].isdigit() else 0
    if ln and (ln < 55000 or ln > (LONGEST if byid[a][3] in LONG else 960000)):
        continue
    k = key(t)
    g = G[a].get(k)
    if g is None:
        g = G[a][k] = [0, 0, []]
    g[0] += NR[i]
    y = Y[i]
    if y and (not g[1] or y < g[1]):
        g[1] = y
    # nine million of these are kept at once: one copy of a title, and a recording's id in sixteen bytes
    g[2].append((NR[i], i, bytes.fromhex(r[1].replace('-', '')), sys.intern(t), int(r[3])))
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
        if m in A:
            src[a] = m
for f in ('apple_artists.jsonl', 'apple_artists2.jsonl'):
    for l in open(f, encoding='utf-8'):
        m = src.get(l[7 : l.index('"', 7)])  # {"a": "278873078", ...
        if m and len(must[m]) < 60:
            for t in json.loads(l)['t'][:80]:
                if t[1] and t[6] and not other_take(t[1]):
                    must[m].add(key(t[1]))
dsrc = {}
for l in open('deezer_src2.tsv'):
    d_, m = l.split()
    if m in A:
        dsrc[d_] = m
for l in open('deezer_top.jsonl', encoding='utf-8'):
    j = json.loads(l)
    m = dsrc.get(j['d'])
    if m:
        for t in j['t']:
            if t[1] and not other_take(t[1]):
                must[m].add(key(t[1]))
for f in ('deezer_found.jsonl', 'deezer_pics.jsonl'):  # step 11: artists found by name, and longer lists
    for l in open(f, encoding='utf-8') if os.path.exists(f) else ():
        j = json.loads(l)
        for t in (j.get('t') or []) if j['m'] in A else ():
            if t[1] and not other_take(t[1]) and len(must[j['m']]) < 90:
                must[j['m']].add(key(t[1]))
for _, names, who, _, _ in lines('wd_famous.jsonl'):  # step 27: a song with an article in many Wikipedias
    for m, _ in who:
        if m in A:
            must[m].update(key(re.sub(r'\s*\([^()]*\)$', '', x)) for x in names[:3])
            must[m].update(key(x) for x in names[:3])
print('service titles', len(must), sum(map(len, must.values())), round(time.time() - t0), flush=True)
HEARD = {}
for l in open('lb_a.tsv'):
    m, u, _ = l.split('\t')
    if m in A:
        HEARD[A[m][0]] = int(u)
out = open(f'c2_titles.jsonl.{PART}', 'w', encoding='utf-8')
ids = set()
nt = nj = 0
more_ = set()
for a, d in G.items():
    # whoever everybody listens to made more than forty songs people know: Sinatra's "Fly Me to the Moon" is his fiftieth by pressings
    lim = 140 if HEARD.get(a, 0) >= 20000 else 70 if HEARD.get(a, 0) >= 3000 else 40
    top = sorted(d.items(), key=lambda x: -x[1][0])[:lim]
    # newest titles have had less time to be re-released: keep a few of them too
    rec = sorted((x for x in d.items() if x[1][1] >= 2015 and x not in top), key=lambda x: -x[1][0])[:8]
    has = {x[0] for x in top + rec}
    more = [(k, d[k]) for k in must.get(byid[a][0], ()) if k in d and k not in has]
    for k, (c, y, L) in top + rec + more:
        L.sort(reverse=True)
        names, by = collections.Counter(), collections.Counter()
        for x in L:
            names[x[3]] += x[0]
            by[x[4] if x[4] in joint else 0] += x[0]
        o = [
            a,
            k,
            names.most_common(1)[0][0],
            c,
            y,
            [str(uuid.UUID(bytes=x[2])) for x in L[:3]],
            [x[1] for x in L[:12]],
        ]
        w = by.most_common(1)[0][0]
        if w:
            who = [x for x in dict.fromkeys(joint[w]) if abs(x) not in NOBODY]
            if 1 < len(who) < 7:
                o.append(who)
                nj += 1
                more_.update(map(abs, who[1:]))
        out.write(json.dumps(o, ensure_ascii=False) + '\n')
        nt += 1
        ids.update(o[5][:2])
out.close()
open(f'lb_rec_ids.txt.{PART}', 'w').write(''.join(x + '\n' for x in ids))
open(f'joint_artists.txt.{PART}', 'w').write(''.join(f'{x}\n' for x in sorted(more_)))
print('titles', nt, 'by several', nj, 'recordings to ask', len(ids), round(time.time() - t0))
