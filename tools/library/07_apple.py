"""Apple's own song lists for artists, ten artists a call (iTunes lookup), in the artist's home storefront. Resumable. Output: one line per artist."""

import sys, json, time, threading, queue, urllib.request, urllib.error, os

from common import Rate

src, out = sys.argv[1], sys.argv[2]
PER = int(sys.argv[3]) if len(sys.argv) > 3 else 10
LIM = int(sys.argv[4]) if len(sys.argv) > 4 else 120
done = set()
if os.path.exists(out):
    for l in open(out, encoding='utf-8'):
        try:
            done.add(json.loads(l)['a'])
        except Exception:
            pass
jobs = {}
for l in open(src):
    a, cc = l.split()[:2]
    a = a.rsplit('/', 1)[-1]  # some are written with the name in front
    if a.isdigit() and a not in done:
        jobs.setdefault(cc, []).append(a)
Q = queue.Queue()
n = 0
for cc, L in sorted(jobs.items(), key=lambda x: -len(x[1])):
    for i in range(0, len(L), PER):
        Q.put((cc, L[i : i + PER], 0))
        n += 1
print('calls', n, flush=True)
rt = Rate(0.33)
lk = threading.Lock()
g = open(out, 'a', encoding='utf-8')
t0 = time.time()
st = [0, 0, 0]
KEEP = (
    'trackId',
    'trackName',
    'artistName',
    'collectionName',
    'releaseDate',
    'primaryGenreName',
    'previewUrl',
    'artworkUrl100',
    'trackTimeMillis',
    'collectionId',
    'trackExplicitness',
)


def work():
    while True:
        try:
            cc, L, tr = Q.get_nowait()
        except queue.Empty:
            return
        rt.wait()
        u = f'https://itunes.apple.com/lookup?id={",".join(L)}&entity=song&limit={LIM}&country={cc}'
        try:
            j = json.load(
                urllib.request.urlopen(
                    urllib.request.Request(u, headers={'user-agent': 'world-music-time-machine/1.0'}), timeout=90
                )
            )
        except Exception as e:
            code = getattr(e, 'code', 0)
            st[2] += 1
            if tr < 4:
                if code in (403, 429):
                    time.sleep(60)
                Q.put((cc, L, tr + 1))
            else:
                print('gave up', cc, L[:3], e, flush=True)
            continue
        by = {a: {'a': a, 'cc': cc, 'n': None, 't': []} for a in L}
        order = {}
        for r in j.get('results', []):
            if r.get('wrapperType') == 'artist':
                k = str(r['artistId'])
                if k in by:
                    by[k]['n'] = r.get('artistName')
                    by[k]['g'] = r.get('primaryGenreName')
                order['cur'] = k
            elif r.get('kind') == 'song':
                k = str(r.get('artistId'))
                k = k if k in by else order.get('cur')
                if k in by:
                    by[k]['t'].append([r.get(x) for x in KEEP])
        with lk:
            for v in by.values():
                g.write(json.dumps(v, ensure_ascii=False) + '\n')
            g.flush()
            st[0] += 1
            st[1] += sum(len(v['t']) for v in by.values())
            if st[0] % 25 == 0:
                print(st, round(time.time() - t0), 's left', Q.qsize(), flush=True)


T = [threading.Thread(target=work) for _ in range(4)]
[t.start() for t in T]
[t.join() for t in T]
print('done', st, flush=True)
