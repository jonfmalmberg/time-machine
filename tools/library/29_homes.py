"""Where an artist is from when MusicBrainz does not say: Wikidata, by the artist's MusicBrainz id. A band by its country of origin or
the place it was formed, a person by the place of birth where it agrees with the nationality. Run when step 20 has been run once: it
asks for the artists in data/artists that still have no country. Writes wd_home.jsonl: {mb, c, how}; step 20 reads it.

  python3 29_homes.py [folder with artists/*.json]"""

import collections, json, os, sys, time, urllib.parse, urllib.request

from common import *

AGENT = {'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'}
at = os.path.join(CACHE, 'wd_home.jsonl')
WHERE = sys.argv[1] if len(sys.argv) > 1 else 'data/artists'
have = {j['mb'] for j in lines('wd_home.jsonl')}
need = sorted({r['mb'] for r in rows(WHERE + '/*.json') if r.get('mb') and not r.get('country')} - have)
print('to ask for', len(need), flush=True)
WAYS = {
    'o': 'wdt:P495/wdt:P297',  # country of origin
    'f': 'wdt:P740/wdt:P17/wdt:P297',  # place of formation
    'b': 'wdt:P19/wdt:P17/wdt:P297',  # place of birth
    'n': 'wdt:P27/wdt:P297',  # nationality
}
Q = 'SELECT DISTINCT ?mb ?k ?c WHERE { VALUES ?mb { %s } ?a wdt:P434 ?mb . %s }'
U = ' UNION '.join('{ ?a %s ?c . BIND("%s" AS ?k) }' % (p, k) for k, p in WAYS.items())
found = 0
with open(at, 'a', encoding='utf-8') as out:
    for i in range(0, len(need), 150):
        q = Q % (' '.join('"%s"' % m for m in need[i : i + 150]), U)
        for tries in range(6):
            try:
                r = urllib.request.Request(
                    'https://query.wikidata.org/sparql',
                    data=urllib.parse.urlencode({'query': q, 'format': 'json'}).encode(),
                    headers=AGENT,
                )
                B = json.load(urllib.request.urlopen(r, timeout=100))['results']['bindings']
                break
            except (OSError, ValueError) as e:
                wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 10 * (tries + 1))
                print('again in', wait, 's', str(e)[:80], flush=True)
                time.sleep(wait)
        else:
            continue
        H = collections.defaultdict(lambda: collections.defaultdict(set))
        for b in B:
            H[b['mb']['value']][b['k']['value']].add(b['c']['value'])
        for m in need[i : i + 150]:
            h = H.get(m, {})
            c = how = ''
            for k in ('o', 'f'):
                if not c and len(h.get(k, ())) == 1:
                    c, how = next(iter(h[k])), k
            if not c and h.get('b') and (not h.get('n') or h['b'] & h['n']):
                L = h['b'] & h['n'] if h.get('n') else h['b']
                if len(L) == 1:
                    c, how = next(iter(L)), 'b'
            if not c and len(h.get('n', ())) == 1:
                c, how = next(iter(h['n'])), 'n'
            found += bool(c)
            out.write(json.dumps({'mb': m, 'c': c, 'how': how}) + '\n')
        out.flush()
        time.sleep(1)
print('found', found, 'of', len(need))
