"""How complete the library is, asked of a list nobody of us wrote: the songs that have an article in many Wikipedias (Wikidata, CC0).

    python3 27_famous_songs.py [least number of articles, 8]            how many of them the library has, by decade and by language
    python3 27_famous_songs.py 8 missing.json                           and writes the others as a list for add_songs.py

What was read is kept in wd_famous.jsonl: [song, its names, performers as [MusicBrainz artist, name], first year, articles]."""

import collections, http.client, json, os, sys, time, urllib.error, urllib.parse, urllib.request

from common import *

LEAST = int(sys.argv[1]) if len(sys.argv) > 1 else 8
OUT = os.path.join(CACHE, 'wd_famous.jsonl')
KINDS = (
    'Q134556 Q7366 Q105543609 Q55850593 Q55850643 Q30198'.split()
)  # single, song, composed work, recordings of a song
MANY = 'SELECT ?s ?n WHERE { ?s wdt:P31 wd:%s ; wikibase:sitelinks ?n . FILTER(?n >= 8) }'
WHO = 'SELECT ?s ?mb ?l WHERE { VALUES ?s { %s } ?s wdt:P175 ?p . ?p wdt:P434 ?mb ; rdfs:label ?l . FILTER(LANG(?l) = "en") }'
NAMES = """SELECT ?s ?l WHERE { VALUES ?s { %s } ?s rdfs:label ?l .
  FILTER(LANG(?l) IN ("en", "zh", "zh-hant", "zh-hans", "ja", "ko", "ru", "ar", "fa", "he", "es", "fr", "de", "it", "pt", "tr", "hi")) }"""
WHEN = 'SELECT ?s (MIN(YEAR(?d)) AS ?y) WHERE { VALUES ?s { %s } ?s wdt:P577 ?d } GROUP BY ?s'


def ask(q):
    for tries in range(6):
        try:
            r = urllib.request.Request(
                'https://query.wikidata.org/sparql',
                data=urllib.parse.urlencode({'query': q, 'format': 'json'}).encode(),
                headers={'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'},
            )
            return json.load(urllib.request.urlopen(r, timeout=120))['results']['bindings']
        except (OSError, http.client.HTTPException, ValueError) as e:
            wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 15 * (tries + 1))
            print('again in', wait, 's', str(e)[:90], flush=True)
            time.sleep(wait)
    return []


if not os.path.exists(OUT):
    v = lambda b, f: b[f]['value'].rsplit('/', 1)[-1] if f == 's' else b[f]['value']
    PART = OUT + '.part'  # what has been read so far
    F, done = json.load(open(PART)) if os.path.exists(PART) else ({}, 0)  # song -> [names, performers, year, articles]
    for k in KINDS if not F else ():
        for b in ask(MANY % k):
            F[v(b, 's')] = [[], {}, 0, int(v(b, 'n'))]
        print(k, len(F), flush=True)
    L = sorted(F)
    for i in range(done, len(L), 250):
        q = ' '.join('wd:' + x for x in L[i : i + 250])
        for b in ask(WHO % q):
            F[v(b, 's')][1][v(b, 'mb')] = v(b, 'l')
        for b in ask(NAMES % q):
            if v(b, 'l') not in F[v(b, 's')][0]:
                F[v(b, 's')][0].insert(0 if b['l']['xml:lang'] == 'en' else 99, v(b, 'l'))
        for b in ask(WHEN % q):
            F[v(b, 's')][2] = int(b.get('y', {}).get('value') or 0)
        if i % 1000 == 0:
            json.dump([F, i + 250], open(PART, 'w'))
            print(i, 'of', len(L), flush=True)
        time.sleep(2)
    with open(OUT, 'w', encoding='utf-8') as g:
        for q, (names, who, y, n) in sorted(F.items(), key=lambda x: -x[1][3]):
            if who and names:
                g.write(json.dumps([q, names, list(map(list, who.items())), y, n], ensure_ascii=False) + '\n')

arts = {a['id']: a for a in rows('data/artists/*.json')}
of = {a['mb']: i for i, a in arts.items() if a.get('mb')}
bare = lambda t: re.sub(r'\s*[(\[][^()\[\]]*[)\]]', '', t)  # "Norwegian Wood (This Bird Has Flown)", "Red (song)"
flat = lambda t: {k.replace(' ', '') for x in (t, bare(t)) for k in keys(x)} - {''}
has = collections.defaultdict(set)  # artist -> titles
named = collections.defaultdict(
    set
)  # a title -> the names of whoever sings it: "Jimi Hendrix" for "The Jimi Hendrix Experience"
for s in rows('data/songs/*.json'):
    K = flat(s['title'])
    for c in s['credits']:
        has[c['artist']] |= K
        for k in K:
            named[k].add(f' {norm(arts[c["artist"]]["name"])} ')
near = lambda a, b: min(len(a), len(b)) > 6 and (a in b or b in a)
by, miss = collections.defaultdict(lambda: [0, 0]), []
for q, names, who, y, n in lines('wd_famous.jsonl'):
    # a hymn, an anthem or a carol has an article for itself, and whoever sang it once is named there
    if (
        n < LEAST
        or not names
        or (y and y < 1900)
        or re.search(r'\b(anthem|symphony|sonata|concerto)\b', names[0], re.I)
    ):
        continue
    K = set().union(*map(flat, names))
    ok = any(m in of and has[of[m]] & K for m, _ in who) or any(
        near(f' {norm(w)} ', x) for _, w in who for k in K for x in named.get(k, ())
    )
    for g in ('all', f'{y // 10 * 10}s' if y else 'no year'):
        by[g][0] += ok
        by[g][1] += 1
    if not ok:
        miss.append((n, y, names, who, any(m in of for m, _ in who)))
for g in sorted(by):
    print(f'{g:8} {by[g][0]:6} of {by[g][1]:6}  {100 * by[g][0] / by[g][1]:.0f}%')
print('missing', len(miss), 'by an artist the library has', sum(x[4] for x in miss))
for n, y, names, who, a in miss[:60]:
    print('  ', n, y or '?', names[0], '|', ', '.join(w for _, w in who[:3]), '' if a else '(artist missing)')
if len(sys.argv) > 2:
    json.dump(
        [
            {'artist': who[0][1], 'title': names[0], **({'year': y} if y else {}), 'mb': who[0][0]}
            for n, y, names, who, a in miss
        ],
        open(sys.argv[2], 'w', encoding='utf-8'),
        ensure_ascii=False,
        indent=0,
    )
