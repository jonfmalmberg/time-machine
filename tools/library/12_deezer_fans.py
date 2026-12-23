"""How many followers an artist has on Deezer: a measure of fame that is less Western than ListenBrainz. usage: deezer_fans.py ids.txt out.tsv"""

import sys, json, time, threading, queue, urllib.request, os

src, out = sys.argv[1:3]
done = {l.split('\t')[0] for l in open(out)} if os.path.exists(out) else set()
Q = queue.Queue()
[Q.put((l.strip(), 0)) for l in open(src) if l.strip() and l.strip() not in done]
print('to ask', Q.qsize(), flush=True)
lk = threading.Lock()
nxt = [time.time()]
g = open(out, 'a')
n = [0]


def wait(gap=1 / 8.6):
    with lk:
        t = max(nxt[0], time.time())
        nxt[0] = t + gap
    d = t - time.time()
    if d > 0:
        time.sleep(d)


def work():
    while True:
        try:
            d, tr = Q.get_nowait()
        except queue.Empty:
            return
        try:
            wait()
            j = json.load(urllib.request.urlopen('https://api.deezer.com/artist/' + d, timeout=30))
            if j.get('error'):
                if j['error'].get('code') == 4:
                    time.sleep(5)
                    raise RuntimeError
                j = {'nb_fan': 0}
            with lk:
                g.write(f'{d}\t{j.get("nb_fan", 0)}\n')
                n[0] += 1
                if n[0] % 1000 == 0:
                    g.flush()
                    print(n[0], Q.qsize(), flush=True)
        except Exception:
            if tr < 5:
                Q.put((d, tr + 1))


T = [threading.Thread(target=work) for _ in range(6)]
[t.start() for t in T]
[t.join() for t in T]
g.close()
print('done', n[0], flush=True)
