"""Who an artist is that step 2 could not match, because a chart writes the name in its own way: 瑪丹娜 is Madonna, "吉幾三 (Ikuzo Yoshi)" is
吉幾三, Mari Amachi is 天地真理. Looks in MusicBrainz for every form of the name (either half of a name with its reading, other names,
the family name last) and in Wikidata for the name in Chinese, Japanese and Korean, and settles it by the songs: the artist must have
some of ours. Run after step 5 and before step 15. Writes artists_more.jsonl: {id, mb, n, name there, songs in common}."""

import collections, json, os, sys, time, urllib.error, urllib.parse, urllib.request

from common import *
from roman import loose, plain, roman, script

t0 = time.time()
say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
AGENT = {'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'}
at = lambda f: os.path.join(CACHE, f)
NOBODY = {'various artists', 'various', 'unknown', 'unknown artist', '群星', 'traditional'}
arts = {r['id']: r for r in rows('data/artists/*.json') if r.get('added') != 'catalogue'}
known = {a for a, r in arts.items() if r.get('mb')} | {j['id'] for j in lines('artists_mb.jsonl')}
rest = {a: r['name'] for a, r in arts.items() if a not in known and norm(r['name']) not in NOBODY}
mine = collections.defaultdict(list)
for s in rows('data/songs/*.json'):
    for c in s['credits']:
        if c['artist'] in rest:
            mine[c['artist']].append(s['title'])
rest = {a: n for a, n in rest.items() if a in mine}
CJK = re.compile(r'[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]')
squeeze = lambda x: re.sub(r'[ʻʼ‘’\'` ]', '', norm(x))


def forms(name):
    """A name, either half of it with its reading, and each script of "BoA寶兒" by itself."""
    L = [*halves(name)]
    if CJK.search(name) and re.search(r'[A-Za-z]{2}', name):
        L += [
            ''.join(re.findall(r'[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+', name)),
            ' '.join(re.findall(r"[A-Za-z][A-Za-z.' -]+", name)),
        ]
    return {q for q in map(squeeze, L) if len(q) > 1}


F = collections.defaultdict(set)
for a, n in rest.items():
    for q in forms(n):
        F[q].add(a)
say('without a match', len(rest), 'forms', len(F))
cand = collections.defaultdict(set)  # MusicBrainz number -> ours it may be
turned = lambda x: ' '.join(reversed(x.split(', '))) if x.count(', ') == 1 else ''
gid, name_ = {}, {}
for l in open(DUMP + 'artist', encoding='utf-8'):
    r = l.split('\t', 4)
    for x in {r[2], turned(r[3])}:
        for a in F.get(squeeze(x), ()) if x else ():
            cand[int(r[0])].add(a)
for l in open(DUMP + 'artist_alias', encoding='utf-8'):
    r = l.split('\t', 8)
    for x in {r[2], turned(r[7])}:
        for a in F.get(squeeze(x), ()) if x else ():
            cand[int(r[1])].add(a)
say('may be', len(cand), 'artists of MusicBrainz')

# ---- Wikidata, for names in Chinese, Japanese and Korean characters ----
p = at('wd_names.json')
told = json.load(open(p)) if os.path.exists(p) else {}  # name -> MusicBrainz ids
ask_ = sorted({q for n in rest.values() for q in halves(n) + [''.join(CJK.findall(n))] if CJK.search(q)} - set(told))
Q = 'SELECT ?l ?mb WHERE { VALUES ?t { %s } ?a rdfs:label|skos:altLabel ?t ; wdt:P434 ?mb . BIND(STR(?t) AS ?l) }'
for i in range(0, len(ask_), 40):
    T = ' '.join(
        json.dumps(x, ensure_ascii=False) + '@' + g
        for x in ask_[i : i + 40]
        for g in ('zh', 'zh-hant', 'zh-hans', 'zh-tw', 'zh-hk', 'zh-cn', 'ja', 'ko')
    )
    for tries in range(6):
        try:
            u = urllib.request.Request(
                'https://query.wikidata.org/sparql',
                data=urllib.parse.urlencode({'query': Q % T, 'format': 'json'}).encode(),
                headers=AGENT,
            )
            B = json.load(urllib.request.urlopen(u, timeout=100))['results']['bindings']
            break
        except (OSError, ValueError) as e:
            wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 10 * (tries + 1))
            print('again in', wait, 's', str(e)[:80], flush=True)
            time.sleep(wait)
    else:
        continue
    for x in ask_[i : i + 40]:
        told[x] = []
    for b in B:
        told[b['l']['value']].append(b['mb']['value'])
    json.dump(told, open(p, 'w'), ensure_ascii=False)
    time.sleep(1)
wd = collections.defaultdict(set)
for a, n in rest.items():
    for q in halves(n) + [''.join(CJK.findall(n))]:
        for m in told.get(q, ()):
            wd[m].add(a)
for l in open(DUMP + 'artist', encoding='utf-8'):
    r = l.split('\t', 3)
    if r[1] in wd:
        cand[int(r[0])] |= wd[r[1]]
    if int(r[0]) in cand:
        gid[int(r[0])], name_[int(r[0])] = r[1], r[2]
say('with Wikidata', len(cand))

# ---- the songs decide ----
credit = collections.defaultdict(set)
for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
    r = l.split('\t', 3)
    if int(r[2]) in cand:
        credit[int(r[0])].add(int(r[2]))
say('credits', len(credit))
want = {}  # ours -> title key, and how the title sounds, -> our title
for a in rest:
    d = want[a] = {}
    for t in mine[a]:
        for x in halves(t):
            k = key(x)
            d[k] = t
            if latin(x) and len(k) > 5:
                d['~' + re.sub(r'[^a-z]', '', k)] = t
hit = collections.defaultdict(lambda: collections.defaultdict(set))
for l in open(DUMP + 'recording', encoding='utf-8'):
    r = l.split('\t', 4)
    A = credit.get(int(r[3]))
    if not A:
        continue
    K = set(keys(r[2]))
    q = None
    for i in A:
        for a in cand[i]:
            d = want[a]
            for k in K:
                if k in d:
                    hit[a][i].add(d[k])
            if not latin(r[2]) and any(x[0] == '~' for x in d):
                if q is None:
                    s = script(r[2])
                    q = '', s
                    w = roman(r[2], 'JP') if s in ('ja', 'zh') else roman(r[2])
                    q = (loose(w, 'ja' if s in ('ja', 'zh') else s), s) if w else ('', s)
                if len(q[0]) > 5:
                    for x, t in d.items():
                        if x[0] == '~' and loose(x[1:], 'ja' if q[1] in ('ja', 'zh') else q[1]) == q[0]:
                            hit[a][i].add(t)
say('with songs in common', len(hit))
out, why = [], collections.Counter()
for a, H in hit.items():
    L = sorted(((len(T), i) for i, T in H.items()), reverse=True)
    n, i = L[0]
    if len(L) > 1 and L[1][0] == n:
        why['two are as likely'] += 1
        continue
    best = max(len(squeeze(t)) for t in H[i])
    long_name = max(map(len, forms(rest[a]))) >= (3 if CJK.search(rest[a]) else 7)
    if n < 2 and not (long_name or best > 9 or n == len(set(mine[a]))):
        why['one short title'] += 1
        continue
    out.append({'id': a, 'mb': gid[i], 'n': rest[a], 'is': name_[i], 'hits': n, 'of': len(set(mine[a]))})
out.sort(key=lambda o: -o['of'])
with open(at('artists_more.jsonl'), 'w', encoding='utf-8') as f:
    for o in out:
        f.write(json.dumps(o, ensure_ascii=False) + '\n')
say(
    'found',
    len(out),
    dict(why),
    [f'{o["n"]} = {o["is"]} ({o["hits"]} of {o["of"]})' for o in out if norm(o['n']) != norm(o['is'])][:80],
)
