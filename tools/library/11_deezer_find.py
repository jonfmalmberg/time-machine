"""Deezer artists that MusicBrainz has no link for, found by name and proved by a title in common; and album pictures for songs without one.
usage: deezer_find.py list.json out.jsonl   list: [{"m": mbid, "n": [names], "d": deezer id or null, "k": [title keys]}]. Resumable."""

import sys, json, time, threading, queue, urllib.request, urllib.parse, os
from common import key, norm

src, out = sys.argv[1:3]
done = set()
if os.path.exists(out):
    for l in open(out, encoding='utf-8'):
        try:
            done.add(json.loads(l)['m'])
        except Exception:
            pass
Q = queue.Queue()
[Q.put((x, 0)) for x in json.load(open(src)) if x['m'] not in done]
print('to ask', Q.qsize(), flush=True)
lk = threading.Lock()
nxt = [time.time()]


def wait(gap=1 / 8.6):
    with lk:
        t = max(nxt[0], time.time())
        nxt[0] = t + gap
    d = t - time.time()
    if d > 0:
        time.sleep(d)


g = open(out, 'a', encoding='utf-8')
st = {'asked': 0, 'found': 0, 'failed': 0}
t0 = time.time()
wl = threading.Lock()


def get(u):
    wait()
    j = json.load(urllib.request.urlopen(u, timeout=30))
    if isinstance(j, dict) and j.get('error') and j['error'].get('code') == 4:
        time.sleep(5)
        raise RuntimeError('quota')
    return j


def top(d):
    return [
        [
            x['id'],
            x.get('title'),
            x['artist']['name'],
            x.get('rank'),
            x.get('duration'),
            x.get('album', {}).get('title'),
            x.get('album', {}).get('md5_image') or x.get('md5_image'),
        ]
        for x in get(f'https://api.deezer.com/artist/{d}/top?limit=60').get('data', [])
    ]


def one(x):
    if x.get('d'):
        return {'m': x['m'], 'd': x['d'], 't': top(x['d'])}
    K = set(x['k'])
    N = {norm(n) for n in x['n']}
    C = []
    for n in x['n'][:2]:
        C = [
            a
            for a in get('https://api.deezer.com/search/artist?limit=12&q=' + urllib.parse.quote(n)).get('data', [])
            if norm(a['name']) in N
        ]
        if C:
            break
    for a in sorted(C, key=lambda a: -a.get('nb_fan', 0))[:3]:
        t = top(a['id'])
        hit = sum(key(y[1]) in K for y in t if y[1])
        if hit >= 2 or (hit == 1 and len(t) <= 8):
            return {'m': x['m'], 'd': str(a['id']), 'fans': a.get('nb_fan'), 'hit': hit, 't': t}
    return {'m': x['m'], 'd': None}


def work():
    while True:
        try:
            x, tr = Q.get_nowait()
        except queue.Empty:
            return
        try:
            r = one(x)
        except Exception as e:
            st['failed'] += 1
            if tr < 5:
                Q.put((x, tr + 1))
            continue
        with wl:
            g.write(json.dumps(r, ensure_ascii=False) + '\n')
            st['asked'] += 1
            st['found'] += bool(r['d'])
            if st['asked'] % 500 == 0:
                g.flush()
                print(st, round(time.time() - t0), 's left', Q.qsize(), flush=True)


T = [threading.Thread(target=work) for _ in range(6)]
[t.start() for t in T]
[t.join() for t in T]
g.close()
print('done', st, flush=True)
