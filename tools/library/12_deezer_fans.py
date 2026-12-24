"""How many followers an artist has on Deezer: a measure of fame that is less Western than ListenBrainz. Run after
step 11. Resumable.

    python3 12_deezer_fans.py                     every artist whose number at Deezer is known, to dz_fans.tsv
    python3 12_deezer_fans.py ids.txt out.tsv     a list of one's own"""

import sys, json, time, threading, queue, urllib.request, os

from common import CACHE, chosen, lines

if len(sys.argv) > 2:
    ids, out = [l.strip() for l in open(sys.argv[1]) if l.strip()], sys.argv[2]
else:
    at, told = {}, set()
    for l in open(os.path.join(CACHE, 'deezer_src2.tsv')):
        d, m = l.split()
        at.setdefault(m, d)
    for f in ('deezer_found.jsonl', 'deezer_pics.jsonl'):
        for j in lines(f):
            if j.get('fans'):
                told.add(j['m'])  # step 11 has counted them
            if j.get('d'):
                at.setdefault(j['m'], str(j['d']))
    ids = [at[x['m']] for x in chosen() if x['m'] in at and x['m'] not in told]
    out = os.path.join(CACHE, 'dz_fans.tsv')
done = {l.split('\t')[0] for l in open(out)} if os.path.exists(out) else set()
Q = queue.Queue()
[Q.put((d, 0)) for d in dict.fromkeys(ids) if d not in done]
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
