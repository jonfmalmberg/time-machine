"""Apple's and Deezer's numbers for the chosen artists that have none yet: from MusicBrainz's links (step 2), else from Wikidata (CC0),
300 artists a question. Appends them to apple_src2.tsv (Apple's number, store, artist) and deezer_src2.tsv (Deezer's number, artist),
which steps 6 and 7 then work through. Run after step 4. What was asked of Wikidata is kept in wd_ids.jsonl."""

import collections, json, os, time, urllib.error, urllib.parse, urllib.request

from common import *

Q = 'SELECT ?mb ?ap ?dz WHERE { VALUES ?mb { %s } ?a wdt:P434 ?mb . OPTIONAL { ?a wdt:P2850 ?ap } OPTIONAL { ?a wdt:P2722 ?dz } }'
at = lambda f: os.path.join(CACHE, f)
KEEP = json.load(open(at('c1_artists.json')))
mbo = {j['id']: j['mb'] for j in lines('artists_mb.jsonl')}
want = set(KEEP) | set(mbo.values())
STORE = {l.split()[1] for l in open(at('apple_src1.tsv'))}
apple, deezer = collections.defaultdict(set), collections.defaultdict(set)
for f in ('apple_src1.tsv', 'apple_src2.tsv'):
    for l in open(at(f)):
        a, _, who = l.split()
        apple[mbo.get(who, who)].add(a)
for l in open(at('deezer_src2.tsv')):
    d, m = l.split()
    deezer[m].add(d)
for f in ('deezer_found.jsonl', 'deezer_pics.jsonl'):
    for j in lines(f):
        if j.get('d'):
            deezer[j['m']].add(str(j['d']))
num, cc = {}, {}
for l in open(at('mb_artist_country.tsv'), encoding='utf-8'):
    r = l.split('\t')
    if r[1] in want:
        num[r[0]], cc[r[1]] = r[1], r[3].lower()
link = collections.defaultdict(lambda: (collections.Counter(), collections.Counter()))
for l in open(at('mb_artist_url.tsv')):
    a, v = l.rstrip('\n').split('\t')
    if a in num and v[0] in 'AD':
        link[num[a]][v[0] == 'D'][v.split(':')[1]] += 1
before = len(apple), len(deezer)
newA = {m: [a for a, _ in x[0].most_common(2)] for m, x in link.items() if x[0] and not apple.get(m)}
newD = {m: [d for d, _ in x[1].most_common(1)] for m, x in link.items() if x[1] and not deezer.get(m)}
print('artists', len(want), 'with Apple', len(apple), 'with Deezer', len(deezer))
print('from MusicBrainz: Apple', len(newA), 'Deezer', len(newD), flush=True)
known = {j[0]: j for j in lines('wd_ids.jsonl')}
ask = sorted(m for m in want if m not in known and not ((apple.get(m) or m in newA) and (deezer.get(m) or m in newD)))
print('to ask Wikidata', len(ask), flush=True)
with open(at('wd_ids.jsonl'), 'a') as g:
    for i in range(0, len(ask), 300):
        L = ask[i : i + 300]
        body = urllib.parse.urlencode({'query': Q % ' '.join(f'"{m}"' for m in L), 'format': 'json'}).encode()
        for tries in range(8):
            try:
                r = urllib.request.Request(
                    'https://query.wikidata.org/sparql',
                    data=body,
                    headers={'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'},
                )
                B = json.load(urllib.request.urlopen(r, timeout=90))['results']['bindings']
                break
            except (urllib.error.URLError, ValueError, TimeoutError) as e:
                wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 10 * (tries + 1))
                print('again in', wait, 's', str(e)[:80], flush=True)
                time.sleep(wait)
        else:
            continue
        got = {m: (set(), set()) for m in L}
        for b in B:
            for n, k in enumerate(('ap', 'dz')):
                if k in b and b['mb']['value'] in got:
                    got[b['mb']['value']][n].add(b[k]['value'])
        for m, (a, d) in got.items():
            known[m] = [m, sorted(a), sorted(d)]
            g.write(json.dumps(known[m]) + '\n')
        g.flush()
        time.sleep(1)
for m, A, D in known.values():
    if A and not apple.get(m) and m not in newA:
        newA[m] = A[:2]
    if D and not deezer.get(m) and m not in newD:
        newD[m] = D[:1]
with open(at('apple_src2.tsv'), 'a') as g:
    for m, A in newA.items():
        for a in A:
            g.write(f'{a} {cc.get(m) if cc.get(m) in STORE else "us"} {m}\n')
with open(at('deezer_src2.tsv'), 'a') as g:
    for m, D in newD.items():
        for d in D:
            g.write(f'{d} {m}\n')
print('new with Apple', len(newA), 'with Deezer', len(newD))
