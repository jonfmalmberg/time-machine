"""Deezer's answers for songs asked for one by one: old entries of the library, and classics that no artist's list brought.
usage: 16_deezer_songs.py list.json     list: [{"s": key, "t": title, "a": artist}]     to deezer_songs.jsonl. Resumable.
Step 10 writes the list of classics it has no sound for to quiet_need.json, and takes in the answers when it is run again."""

import concurrent.futures as cf, json, os, re, sys, time, urllib.parse, urllib.request

from common import *

OUT = os.path.join(CACHE, 'deezer_songs.jsonl')
RATE = Rate(9)


def ask(q):
    u = 'https://api.deezer.com/search?' + urllib.parse.urlencode({'q': q[:180], 'limit': 8})
    for k in range(6):
        RATE.wait()
        try:
            r = urllib.request.Request(u, headers={'User-Agent': 'world-music-time-machine/2.0'})
            d = json.load(urllib.request.urlopen(r, timeout=25))
            if 'error' not in d:
                return [
                    {
                        'id': x['id'],
                        't': x['title'],
                        'a': x['artist']['name'],
                        'r': x['rank'],
                        'd': x['duration'],
                        'm': x['album'].get('md5_image') or x.get('md5_image'),
                        'al': x['album']['title'],
                    }
                    for x in d.get('data', [])
                ]
            time.sleep(2 + 2 * k)
        except Exception:
            time.sleep(1 + 2 * k)
    return None


def job(x):
    a = re.split(r'\s+(?:featuring|feat\.?|ft\.?)\s+', x['a'], flags=re.I)[0]
    t = JUNK.sub(' ', x['t']).strip() or x['t']
    c = ask(f'{a} {t}')
    if c == [] and re.search(r'[(/\[]', t):  # without what stands in brackets
        c = ask(f'{a} {re.split(r"[(/[]", t)[0]}')
    return {'s': x['s'], 'c': c}


done = {j['s'] for j in lines('deezer_songs.jsonl')}
todo = [x for x in json.load(open(sys.argv[1], encoding='utf-8')) if x['s'] not in done]
print('to ask', len(todo), flush=True)
n, found, t0 = 0, 0, time.time()
with open(OUT, 'a', encoding='utf-8') as f, cf.ThreadPoolExecutor(10) as ex:
    for r in ex.map(job, todo):
        if r['c'] is None:
            continue
        f.write(json.dumps(r, ensure_ascii=False) + '\n')
        n += 1
        found += bool(r['c'])
        if n % 1000 == 0:
            f.flush()
            print(n, 'asked', found, 'with an answer', round(time.time() - t0), 's', flush=True)
print('done', n, found)
