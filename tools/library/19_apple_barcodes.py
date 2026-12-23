"""Apple's numbers for the chosen artists that still have none, without asking Apple's search, which allows about twenty questions a
minute: the barcodes of the artist's records (MusicBrainz) are looked up 120 at a time, and an album that comes back names its artist.
Then the songs of ten artists come in one answer. Appends to apple_src2.tsv and apple_artists2.jsonl like steps 6 and 14, which it
should run before: what it cannot find is left for step 14.

The best known come first, and what was asked is kept in apple_barcodes_asked.txt, so the step can be stopped and run again."""

import collections, os, threading, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

from common import *
from rapidfuzz import fuzz
from unidecode import unidecode

os.chdir(CACHE)
RATE = Rate(0.33)
KEEP = (
    'trackId trackName artistName collectionName releaseDate primaryGenreName previewUrl artworkUrl100 '
    'trackTimeMillis collectionId trackExplicitness'
).split()
STORE = {l.split()[1] for f in ('apple_src1.tsv', 'apple_src2.tsv') for l in open(f)}
PER = 8  # barcodes of one artist


def look(**q):
    u = 'https://itunes.apple.com/lookup?' + urllib.parse.urlencode(q, safe=',')
    for tries in range(6):
        RATE.wait()
        try:
            r = urllib.request.Request(u, headers={'User-Agent': 'world-music-time-machine/2.0'})
            return json.load(urllib.request.urlopen(r, timeout=90)).get('results', [])
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return []
            time.sleep((2, 5, 15, 40, 60, 60)[tries])
        except (urllib.error.URLError, ValueError, TimeoutError):
            time.sleep(5)
    return None


def sound(s):
    return norm(unidecode(s or '')).replace(' ', '')


def same(a, b):
    x, y = sound(a), sound(b)
    return key(a) == key(b) or (min(len(x), len(y)) > 2 and fuzz.ratio(x, y) >= 90)


# who still needs a number, best known first
mbo = {j['id']: j['mb'] for j in lines('artists_mb.jsonl')}
got = {j['a'] for f in ('apple_artists.jsonl', 'apple_artists2.jsonl') for j in lines(f) if j['t']}
have = {mbo.get(w, w) for f in ('apple_src1.tsv', 'apple_src2.tsv') for a, _, w in map(str.split, open(f)) if a in got}
done = {l.strip() for l in open('apple_barcodes_asked.txt')} if os.path.exists('apple_barcodes_asked.txt') else set()
A = {a['id']: a for a in rows('data/artists/*.json')}
pop = {m['song']: m.get('pop', 0) for m in rows('data/media/*.json')}
best, titles = collections.Counter(), collections.defaultdict(set)
for s in rows('data/songs/*.json'):
    for c in s['credits'][:1]:
        m = A[c['artist']].get('mb')
        best[m] = max(best[m], pop.get(s['id'], 0))
        titles[m] |= set(keys(s['title']))
names = {a['mb']: [a['name'], a.get('alias'), *(a.get('also') or [])] for a in A.values() if a.get('mb')}
cc = {a['mb']: a.get('country') for a in A.values() if a.get('mb')}
for m, r in json.load(open('c1_artists.json')).items():
    names.setdefault(m, [r[1]])
    cc.setdefault(m, r[2])
want = {m for m in names if m not in have and m not in done}
print('artists without a number', len(want), flush=True)
num, credit, codes = {}, {}, collections.defaultdict(list)
for l in open(DUMP + 'artist', encoding='utf-8'):
    r = l.split('\t', 3)
    if r[1] in want:
        num[r[0]] = r[1]
for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
    c, pos, a = l.split('\t', 3)[:3]
    if pos == '0' and a in num:
        credit[c] = num[a]
    elif pos == '1':
        credit.pop(c, None)  # records by two artists at once would name either
for l in open(DUMP + 'release', encoding='utf-8'):
    r = l.split('\t')
    m = credit.get(r[3])
    if m and r[9].isdigit() and 11 < len(r[9]) < 15 and int(r[9]):
        codes[m].append((r[6] == '7', int(r[0]), r[9], key(r[2])))  # 7: sold without a package, as a download is
print('of these with barcodes', len(codes), flush=True)
L = sorted(codes, key=lambda m: -best[m])
src, out, asked = (
    open('apple_src2.tsv', 'a'),
    open('apple_artists2.jsonl', 'a', encoding='utf-8'),
    open('apple_barcodes_asked.txt', 'a'),
)
queue, tally = collections.defaultdict(list), collections.Counter()
pool, lock = ThreadPoolExecutor(4), threading.Lock()  # a list of a thousand songs takes Apple a quarter of a minute


def songs_of(store, L):
    """L: [(MusicBrainz id, Apple's number)]"""
    T = look(id=','.join(a for _, a in L), entity='song', limit=100, country=store)
    if T is None:
        return
    by, cur = {a: [] for _, a in L}, None
    for r in T:
        if r.get('wrapperType') == 'artist':
            cur = str(r['artistId'])
        elif r.get('kind') == 'song':
            i = str(r.get('artistId'))
            i = i if i in by else cur
            if i in by:
                by[i].append([r.get(k) for k in KEEP])
    with lock:
        for m, a in L:
            if by[a]:
                out.write(json.dumps({'a': a, 'cc': store, 'n': names[m][0], 't': by[a]}, ensure_ascii=False) + '\n')
                src.write(f'{a} {store} {m}\n')
                tally['songs'] += len(by[a])
                tally['artists'] += 1
        out.flush()
        src.flush()


def ask(store, batch):
    """The artists of a batch, by the barcodes of their records. Returns those not found."""
    C = {c: m for m in batch for *_, c, _ in sorted(codes[m], reverse=True)[:PER]}
    R = look(upc=','.join(C), country=store)
    if R is None:
        return []
    votes = collections.defaultdict(collections.Counter)
    title = collections.defaultdict(set)
    for m in batch:
        for *_, t in codes[m]:
            title[t].add(m)
    for r in R:
        if r.get('wrapperType') != 'collection' or not r.get('artistId'):
            continue
        n = r.get('artistName') or ''
        hit = [m for m in batch if any(x and same(x, n) for x in names[m])]
        if not hit:  # another spelling, or another script: the title of the record decides, when only one here has it
            t = title.get(key(r.get('collectionName') or ''), set())
            hit = (
                [m for m in t if latin(n) != latin(names[m][0]) or sound(names[m][0])[:4] == sound(n)[:4]]
                if len(t) == 1
                else []
            )
        if len(hit) == 1:
            votes[hit[0]][str(r['artistId'])] += 1
    for m, v in votes.items():
        queue[store].append((m, v.most_common(1)[0][0]))
    while len(queue[store]) >= 10:
        pool.submit(songs_of, store, queue[store][:10])
        del queue[store][:10]
    return [m for m in batch if m not in votes]


again, wait = [], collections.defaultdict(list)
for n, m in enumerate(L, 1):
    c = (cc.get(m) or '').lower()
    c = c if c in STORE else 'us'
    wait[c].append(m)
    if len(wait[c]) == 15:
        B = wait.pop(c)
        miss = ask(c, B)
        if c != 'us':
            again += miss
        for m in B:
            if m not in miss or c == 'us':
                asked.write(m + '\n')
    if len(again) >= 15:
        B, again = again[:15], again[15:]
        ask('us', B)
        asked.write('\n'.join(B) + '\n')
    asked.flush()
    if n % 300 == 0:
        print(n, 'of', len(L), dict(tally), flush=True)
for c, B in list(wait.items()):
    again += [m for m in ask(c, B) if c != 'us']
for i in range(0, len(again), 15):
    ask('us', again[i : i + 15])
for c in list(queue):
    if queue[c]:
        pool.submit(songs_of, c, queue[c])
pool.shutdown()
print('done', dict(tally))
