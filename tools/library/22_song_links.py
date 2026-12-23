"""Where a whole song can be played: YouTube and Spotify addresses by artist and title, best first. Step 20 takes them for songs whose own
recording has none. Three sources: every recording of the title that MusicBrainz links (not only the twelve best known ones step 10
keeps), the videos MusicBrainz ties to a recording, and Wikidata (CC0). Run after steps 4 and 10, before step 20.
Writes song_links.jsonl: [MusicBrainz artist, title key, {"yt": [...], "sp": [...]}].

Needs one table of the full MusicBrainz export that no other step uses: l_recording_recording."""

import collections, os, urllib.error, urllib.parse, urllib.request

from common import *

os.chdir(CACHE)
AGENT = {'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'}
OTHER = re.compile(
    r'\b(live|karaoke|instrumental|cover|remix|mix|teaser|trailer|making of|behind the scenes|interview|reaction|snippet|preview|demo|'
    r'rehearsal|session|unplugged|acoustic|sped up|slowed|8d)\b|伴奏|現場|现场|ライブ',
    re.I,
)
KEEP = json.load(open('c1_artists.json'))
num = {v[0]: m for m, v in KEEP.items()}
credit = {}
for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
    r = l.split('\t', 4)
    if int(r[2]) in num:
        credit.setdefault(int(r[0]), []).append(num[int(r[2])])
print('credits', len(credit), flush=True)

link = collections.defaultdict(lambda: ([], []))
for l in open('mb_rec_url.tsv'):
    i, v = l.rstrip('\n').split('\t')
    if v[0] in 'ys':
        link[int(i)][v[0] == 's'].append(v[2:])
pair = collections.defaultdict(list)  # a video -> the recordings it shows
kind = {
    l.split('\t', 1)[0]
    for l in open(DUMP + 'link_type', encoding='utf-8')
    if l.split('\t')[4:7] == ['recording', 'recording', 'music video']
}
of = {l.split('\t', 2)[0] for l in open(DUMP + 'link', encoding='utf-8') if l.split('\t', 2)[1] in kind}
for l in open(DUMP + 'l_recording_recording', encoding='utf-8'):
    r = l.split('\t', 4)
    if r[1] in of:
        for a, b in ((int(r[2]), int(r[3])), (int(r[3]), int(r[2]))):
            if a in link and link[a][0]:
                pair[b] += link[a][0]
print('recordings with a link', len(link), 'with a video of their own', len(pair), flush=True)

# 0 the recording itself, 1 its video, 2 Wikidata, 3 another version of the title
found = collections.defaultdict(lambda: (collections.Counter(), collections.Counter()))


def add(m, k, spot, v, rank):
    c = found[(m, k)][spot]
    c[v] = max(c[v], 10 - rank)


for l in open(DUMP + 'recording', encoding='utf-8'):
    r = l.split('\t', 7)
    i = int(r[0])
    if (i not in link and i not in pair) or int(r[3]) not in credit:
        continue
    odd = bool(OTHER.search(r[2]) or OTHER.search(r[5]))
    if odd:
        continue
    video = r[6] == 't'
    k = key(r[2])
    for m in credit[int(r[3])]:
        for v in link[i][0] if i in link else ():
            add(m, k, 0, v, 1 if video else 0)
        for v in link[i][1] if i in link else ():
            add(m, k, 1, v, 0)
        for v in pair.get(i, ()):
            add(m, k, 0, v, 1)
print('titles with a link', len(found), flush=True)


def ask(q):
    for tries in range(8):
        try:
            body = urllib.parse.urlencode({'query': q, 'format': 'json'}).encode()
            r = urllib.request.Request('https://query.wikidata.org/sparql', data=body, headers=AGENT)
            return json.load(urllib.request.urlopen(r, timeout=100))['results']['bindings']
        except (urllib.error.URLError, ValueError, TimeoutError) as e:
            wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 12 * (tries + 1))
            print('again in', wait, 's', str(e)[:80], flush=True)
            time.sleep(wait)
    return []


if not os.path.exists('wd_song_links.jsonl'):
    Q = (
        'SELECT ?mb ?v ?t ?l WHERE { ?s wdt:%s ?v ; wdt:P175 ?a . ?a wdt:P434 ?mb . FILTER(REGEX(?v, "^[%s]")) '
        'OPTIONAL { ?s wdt:P1476 ?t } OPTIONAL { ?s rdfs:label ?l . FILTER(LANG(?l) IN ("en", "mul")) } }'
    )
    with open('wd_song_links.jsonl', 'w', encoding='utf-8') as g:
        for p, cut in (
            ('P1651', ('A-F', 'G-L', 'M-R', 'S-Z', 'a-f', 'g-l', 'm-r', 's-z', '0-4', '5-9_-')),
            ('P2207', ('0', '1', '2', '3', '4', '5', '6', '7')),
        ):
            for c in cut:
                B = ask(Q % (p, c))
                for b in B:
                    T = {b[x]['value'] for x in 'tl' if x in b}
                    g.write(
                        json.dumps([b['mb']['value'], p == 'P2207', b['v']['value'], sorted(T)], ensure_ascii=False)
                        + '\n'
                    )
                print(p, c, len(B), flush=True)
                time.sleep(3)
n = 0
for m, spot, v, T in lines('wd_song_links.jsonl'):
    if m in KEEP:
        for t in T:
            for k in keys(re.sub(r'\s*\((?:[^)]*\b)?(?:song|music video|single|video)\)$', '', t, flags=re.I)):
                add(m, k, int(spot), v, 2)
                n += 1
print('from Wikidata', n)
with open('song_links.jsonl', 'w', encoding='utf-8') as g:
    for (m, k), (y, s) in found.items():
        o = {n_: [v for v, _ in c.most_common(3)] for n_, c in (('yt', y), ('sp', s)) if c}
        g.write(json.dumps([m, k, o], ensure_ascii=False) + '\n')
print(
    'titles',
    len(found),
    'with a video',
    sum(bool(y) for y, _ in found.values()),
    'on Spotify',
    sum(bool(s) for _, s in found.values()),
)
