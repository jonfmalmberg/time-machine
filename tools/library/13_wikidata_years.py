"""Release years of songs and singles from Wikidata (CC0), for titles MusicBrainz gives no year. Writes wd_years.jsonl: one line per
song, [MusicBrainz id of the artist, year, [names of the song in every language asked for]]. Resumable by span of years."""

import os, sys, time, urllib.error, urllib.parse, urllib.request

from common import *

OUT = os.path.join(CACHE, 'wd_years.jsonl')
LANGS = 'en zh zh-hant zh-hans zh-hk zh-tw ja ko ar fa he ru uk hi ta bn th el tr pt es fr de it sv no da fi nl pl cs hu ro sr hr bg id ms vi tl sw am ka hy az kk uz mn'
KINDS = (
    'Q134556',
    'Q7366',
    'Q105543609',
    'Q55850593',
    'Q55850643',
)  # single, song, musical work, music track with and without vocals
Q = """SELECT ?s ?mb (MIN(YEAR(?d)) AS ?y) (GROUP_CONCAT(DISTINCT STR(?l); separator="|") AS ?n) WHERE {
  ?s wdt:P31 wd:%s ; wdt:P175 ?p ; wdt:P577 ?d . ?p wdt:P434 ?mb . FILTER(?d >= "%d-01-01T00:00:00Z"^^xsd:dateTime && ?d < "%d-01-01T00:00:00Z"^^xsd:dateTime)
  ?s rdfs:label ?l . FILTER(LANG(?l) IN (%s)) } GROUP BY ?s ?mb"""
done = set()
if os.path.exists(OUT):
    for j in lines('wd_years.jsonl'):
        if isinstance(j, dict):
            done.add((j['kind'], j['from']))
g = open(OUT, 'a', encoding='utf-8')
SPANS = [(1880, 1930), (1930, 1950), (1950, 1960), (1960, 1965)] + [(y, y + 2) for y in range(1965, 2027, 2)]
total = 0
for kind in KINDS:
    for a, z in SPANS:
        if (kind, a) in done:
            continue
        u = 'https://query.wikidata.org/sparql?' + urllib.parse.urlencode(
            {'format': 'json', 'query': Q % (kind, a, z, ', '.join(f'"{x}"' for x in LANGS.split()))}
        )
        for tries in range(6):
            try:
                r = urllib.request.Request(
                    u,
                    headers={'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'},
                )
                B = json.load(urllib.request.urlopen(r, timeout=90))['results']['bindings']
                break
            except (urllib.error.URLError, ValueError, TimeoutError) as e:
                wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 15 * (tries + 1))
                print(kind, a, 'again in', wait, 's', str(e)[:80], flush=True)
                time.sleep(wait)
        else:
            continue
        for b in B:
            g.write(
                json.dumps([b['mb']['value'], int(b['y']['value']), b['n']['value'].split('|')], ensure_ascii=False)
                + '\n'
            )
        g.write(json.dumps({'kind': kind, 'from': a, 'n': len(B)}) + '\n')
        g.flush()
        total += len(B)
        print(kind, a, z, len(B), flush=True)
        time.sleep(2)
print('songs', total)
