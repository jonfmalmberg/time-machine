"""ListenBrainz listener counts for artists or recordings, 1,000 a request, three at a time, at most 2 requests a second. Resumable.

python3 06_popular.py artist                         every artist MusicBrainz credits twenty times or more, to lb_a.tsv
python3 06_popular.py artist|recording ids out.tsv   a list of one's own"""

import collections, sys, json, time, threading, queue, urllib.request, os

from common import CACHE, DUMP, Rate

kind = sys.argv[1]
if len(sys.argv) > 3:
    src, out = sys.argv[2:4]
else:
    src, out = (os.path.join(CACHE, f) for f in ('lb_artist_ids.txt', 'lb_a.tsv'))
    ref, use, asked = {}, collections.Counter(), []
    for l in open(DUMP + 'artist_credit', encoding='utf-8'):
        r = l.split('\t', 4)
        ref[r[0]] = int(r[3])  # so many recordings, tracks and releases bear this credit
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        use[r[2]] += ref.get(r[0], 0)
    with open(src, 'w') as g:
        for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
            i, m, _ = l.split('\t', 2)
            if use[i] >= 20:
                g.write(m + '\n')
    del ref, use
done = set()
if os.path.exists(out):
    for l in open(out):
        done.add(l.split('\t', 1)[0])
want = []
for l in open(src):
    x = l.split()[0]
    if x not in done:
        want.append(x)
Q = queue.Queue()
[Q.put((want[k : k + 1000], 0)) for k in range(0, len(want), 1000)]
print('to ask', len(want), 'requests', Q.qsize(), flush=True)
rt = Rate(2)
lk = threading.Lock()
g = open(out, 'a')
t0 = time.time()
st = [0, 0]


def work():
    while True:
        try:
            b, tr = Q.get_nowait()
        except queue.Empty:
            return
        rt.wait()
        try:
            q = urllib.request.Request(
                f'https://api.listenbrainz.org/1/popularity/{kind}',
                data=json.dumps({kind + '_mbids': b}).encode(),
                headers={
                    'content-type': 'application/json',
                    'user-agent': 'world-music-time-machine/1.0 (https://github.com/jonfmalmberg/time-machine)',
                },
            )
            r = urllib.request.urlopen(q, timeout=40)
            j = json.load(r)
        except Exception as e:
            st[1] += 1
            code = getattr(e, 'code', 0)
            if code in (429, 503):
                time.sleep(10)
            if tr < 20:
                Q.put((b, tr + 1))
            else:
                print('gave up', str(e)[:100], flush=True)
            continue
        with lk:
            for x in j:
                g.write(f'{x[kind + "_mbid"]}\t{x["total_user_count"] or 0}\t{x["total_listen_count"] or 0}\n')
            g.flush()
            st[0] += 1
            if st[0] % 50 == 0:
                print(st, round(time.time() - t0), 's left', Q.qsize(), flush=True)


T = [threading.Thread(target=work) for _ in range(3)]
[t.start() for t in T]
[t.join() for t in T]
print('done', st, round(time.time() - t0), flush=True)
