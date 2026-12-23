"""Deezer's most played titles for artists with a Deezer id in MusicBrainz, and their number of followers. Resumable."""

import sys, json, time, threading, queue, urllib.request, os

sys.path.insert(0, '/home/claude/enrich')
from common import Rate

src, out = sys.argv[1:3]
done = set()
if os.path.exists(out):
    for l in open(out, encoding='utf-8'):
        try:
            done.add(json.loads(l)['d'])
        except Exception:
            pass
Q = queue.Queue()
[Q.put((l.split()[0], 0)) for l in open(src) if l.split()[0] not in done]
print('to ask', Q.qsize(), flush=True)
rt = Rate(4.5)
lk = threading.Lock()
g = open(out, 'a', encoding='utf-8')
st = [0, 0]
t0 = time.time()


def get(u):
    rt.wait()
    j = json.load(urllib.request.urlopen(u, timeout=30))
    if isinstance(j, dict) and j.get('error') and j['error'].get('code') == 4:
        time.sleep(5)
        raise RuntimeError('quota')
    return j


def work():
    while True:
        try:
            d, tr = Q.get_nowait()
        except queue.Empty:
            return
        try:
            t = get(f'https://api.deezer.com/artist/{d}/top?limit=30')
        except Exception as e:
            st[1] += 1
            if tr < 5:
                Q.put((d, tr + 1))
            continue
        L = [
            [
                x['id'],
                x.get('title'),
                x['artist']['name'],
                x.get('rank'),
                x.get('duration'),
                x.get('album', {}).get('title'),
            ]
            for x in t.get('data', [])
        ]
        with lk:
            g.write(json.dumps({'d': d, 't': L}, ensure_ascii=False) + '\n')
            st[0] += 1
            if st[0] % 500 == 0:
                g.flush()
                print(st, round(time.time() - t0), 's left', Q.qsize(), flush=True)


T = [threading.Thread(target=work) for _ in range(4)]
[t.start() for t in T]
[t.join() for t in T]
g.close()
print('done', st, flush=True)
