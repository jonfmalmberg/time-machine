"""Which songs are hymns, and which are for Christmas. Wikidata (CC0) lists ten thousand hymns and two thousand songs and carols for
Christmas by name; a recording of one of them is a hymn or a song for Christmas whoever sings it, and however a shop files it. What people
put into lists they name "Christmas", in forty languages, says the same of the others. Run after songs were added, before step 34.

    python3 60_hymns.py ask            reads the names, to hymns.json: [kind, names, singers, articles]
    python3 60_hymns.py lists          reads people's lists for Christmas at Deezer, to christmas_lists.json
    python3 60_hymns.py                says what it would mark
    python3 60_hymns.py --write
    python3 60_hymns.py missing        the songs in many of these lists that are not here, to christmas_missing.json for add_songs.py

A title that is also an everyday one counts only where something else speaks for it: the singer it is known by, how the song is filed, or
the lists. "It Must Have Been Love" was written for Christmas and is nobody's Christmas song; a song that people put into other lists far
oftener is none."""

import collections, concurrent.futures as cf, http.client, importlib, json, os, random, re, sys, time, urllib.error, urllib.parse, urllib.request

from common import *

AT, LISTS = os.path.join(CACHE, 'hymns.json'), os.path.join(CACHE, 'christmas_lists.json')
CHRISTMAS = """christmas; xmas; christmas songs; christmas classics; christmas jazz; christmas carols; christmas gospel; christmas rock; christmas country;
 christmas pop; christmas soul; christmas party; christmas dinner; irish christmas; australian christmas; caribbean christmas; reggae christmas; noël; chansons de noël;
 noël québécois; weihnachten; weihnachtslieder; weihnachtsmusik; navidad; villancicos; aguinaldos; gaitas; parranda; natale; canzoni di natale; natal; músicas de natal;
 jul; julmusik; julsånger; svensk jul; julemusik; julesange; dansk jul; julemusikk; norsk jul; joulu; joululaulut; joulumusiikki; jól; jólalög; kerst; kerstmis;
 kerstmuziek; kerstliedjes; boże narodzenie; kolędy; święta; vánoce; koledy; vánoční; vianoce; karácsony; karácsonyi; crăciun; colinde; božić; božićne;
 kalėdos; ziemassvētki; jõulud; рождество; різдво; колядки; коледа; χριστούγεννα; κάλαντα; クリスマス; 크리스마스; 캐롤; 聖誕; 圣诞; pasko; paskong pinoy;
 parang; giáng sinh; lagu natal; african christmas; ميلاد; noel şarkıları; maltese christmas; estonian christmas; gwyl nadolig; nadolig; nollaig"""
WORDS = re.compile(
    r'christmas|x-?mas|santa\b|sleigh|jingle|reindeer|rudolph|mistletoe|snowman|carol|bethlehem|manger|nativity|noel|noël|nadolig|nollaig|weihnacht|navidad'
    r'|villancico|belen|belén|pastores|reyes|aguinaldo|natal\b|natale|natalizi|bambinello|\bjul|\bjól|joulu|tonttu|nisse|\bkerst|kolęd|święt|vánoc|vianoc|koled'
    r'|karácson|crăciun|colind|bozic|božić|kalėd|ziemassv|jõul|рожд|різдв|коляд|колед|χριστού|κάλαντ|クリスマス|크리스마스|聖誕|圣诞|pasko|parang|giáng sinh'
    r'|silent night|stille nacht|holy night|winter wonderland|let it snow|frosty|wise men|three kings|drummer boy|new year|auld lang',
    re.I,
)
SACRED = {
    'gospel',
    'contemporarychrist',
    'southerngospel',
    'spirituals',
    'braziliangospel',
    'afgospel',
    'hymns',
    'renaiss',
    'baroque',
    'gregorian',
}
KINDS = (
    ('hymn', 'wdt:P31 wd:Q484692'),
    ('hymn', 'wdt:P31 wd:Q856713'),
    ('hymn', 'wdt:P31 wd:Q42525933'),
    ('xmas', 'wdt:P31 wd:Q503354'),
    ('xmas', 'wdt:P136 wd:Q503354'),
    ('xmas', 'wdt:P136 wd:Q1443316'),
)


def query(q):
    for k in range(9):
        try:
            r = urllib.request.Request(
                'https://query.wikidata.org/sparql',
                data=urllib.parse.urlencode({'query': q, 'format': 'json'}).encode(),
                headers={'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'},
            )
            return json.load(urllib.request.urlopen(r, timeout=100))['results']['bindings']
        except (OSError, http.client.HTTPException, ValueError) as e:
            wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 12 * (k + 1))
            print('again in', wait, 's', str(e)[:80], flush=True)
            time.sleep(wait)
    return []


def ask():
    F, v = {}, lambda b, f: b[f]['value'] if f in b else ''
    for kind, what in KINDS:
        for b in query('SELECT ?s ?n WHERE { ?s %s ; wikibase:sitelinks ?n }' % what):
            i = v(b, 's').rsplit('/', 1)[-1]
            if i not in F or kind == 'xmas':
                F[i] = [kind, [], [], int(v(b, 'n'))]
        print(what, len(F), flush=True)
        time.sleep(1)
    L = sorted(F)
    for i in range(0, len(L), 250):
        S = ' '.join('wd:' + x for x in L[i : i + 250])
        for b in query('SELECT ?s ?l WHERE { VALUES ?s { %s } ?s rdfs:label|skos:altLabel ?l }' % S):
            t, N = v(b, 'l'), F[v(b, 's').rsplit('/', 1)[-1]][1]
            if t not in N:
                N.append(t)
        for b in query(
            'SELECT ?s ?l WHERE { VALUES ?s { %s } ?s wdt:P175 ?p . ?p rdfs:label ?l . FILTER(LANG(?l) IN ("en", "de", "es", "sv", "fr", "ja")) }'
            % S
        ):
            P = F[v(b, 's').rsplit('/', 1)[-1]][2]
            if v(b, 'l') not in P:
                P.append(v(b, 'l'))
        if i % 1000 == 0:
            print(i, 'of', len(L), flush=True)
        time.sleep(0.6)
    with open(AT, 'w', encoding='utf-8') as f:
        json.dump(F, f, ensure_ascii=False, separators=(',', ':'))


def lists():
    """{name asked for: [[number, maker, [[title, artist, ...] of each song]]]}, up to 40 lists of a name, at most two by one person."""
    L = importlib.import_module('50_lists')
    out = json.load(open(LISTS, encoding='utf-8')) if os.path.exists(LISTS) else {}
    seen = {l[0] for A in out.values() for l in A}
    with cf.ThreadPoolExecutor(9) as pool:
        for q in (x.strip() for x in CHRISTMAS.split(';')):
            if q in out:
                continue
            who, take = collections.Counter(), []
            for l in L.safe(L.found, q) or []:
                if l[0] not in seen and who[l[2]] < 2 and len(take) < 40:
                    seen.add(l[0])
                    who[l[2]] += 1
                    take.append(l)
            read = pool.map(lambda l: L.safe(L.read, l), take)
            out[q] = [[l[0], l[2], T] for l, T in zip(take, read) if T and len(T) >= 8]
            print(q, len(out[q]), flush=True)
            with open(LISTS + '.new', 'w', encoding='utf-8') as f:
                json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
            os.replace(LISTS + '.new', LISTS)


def told(say=False):
    """{song: how many people have it in a list for Christmas}, and the lines that are not here: {(title, artist): [makers, line, where]}. A list counts
    when a third of its titles speak of Christmas."""
    if not os.path.exists(LISTS):
        return {}, {}
    S = importlib.import_module('50_lists').Shelf()
    n, gone, used = collections.defaultdict(set), {}, 0
    for q, _, who, T in ((q, *l) for q, A in json.load(open(LISTS, encoding='utf-8')).items() for l in A):
        K = [S.song(t) for t in T]
        ours = sum(
            bool(WORDS.search(t[1])) or bool(k and S.media.get(k, {}).get('b') == 'holiday') for t, k in zip(T, K)
        )
        if ours < 0.34 * len(T):
            continue
        used += 1
        for t, k in zip(T, K):
            if k:
                n[k].add(who)
            else:
                x = gone.setdefault(
                    (key(plain_title(t[1])).replace(' ', ''), key(t[3])), [set(), t, collections.Counter()]
                )
                x[0].add(who)
                x[1] = max(x[1], t, key=lambda t: (t[7], t[4]))
                x[2][q] += 1
    if say:
        print(used, 'lists count', len(n), 'songs of ours', len(gone), 'not here')
    return {k: len(v) for k, v in n.items()}, gone


def missing():
    _, gone = told(True)
    L = sorted(((len(w), t, q) for w, t, q in gone.values() if len(w) > 3 and t[7]), key=lambda x: -x[0])
    out = [
        {'artist': t[3], 'title': t[1], 'found': {'id': t[0], 't': t[1], 'a': t[3], 'm': t[5], 'r': t[4]}}
        for _, t, _ in L
    ]
    json.dump(out, open(os.path.join(CACHE, 'christmas_missing.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print(len(out), *((n, t[3], t[1], q.most_common(1)[0][0]) for n, t, q in L[:60]), sep='\n')


def main():
    F = json.load(open(AT, encoding='utf-8'))
    seen, _ = told(True)
    others = collections.Counter()  # song -> people who have it in a list of a country or a genre
    for r in [*rows('data/lists/*.json'), *rows('data/genre_lists/*.json')]:
        if 'song' in r:
            others[r['song']] += r['in']
    songs, media, arts = (
        {r[f]: r for r in rows(f'data/{d}/*.json')} for d, f in (('songs', 'id'), ('media', 'song'), ('artists', 'id'))
    )
    names = collections.defaultdict(list)  # title -> [(kind, singers, articles, words in it)]
    for kind, N, P, n in F.values():
        for t in N:
            k = key(re.sub(r'\s*\([^)]*\)\s*$', '', t))
            if k:
                names[k].append((kind, {key(p) for p in P}, n, len(k.split()) if latin(k) else len(k)))
    keep = (
        set(json.load(open(REPO + '/data/not_holiday.json', encoding='utf-8')).get('songs', []))
        if os.path.exists(REPO + '/data/not_holiday.json')
        else set()
    )
    n, shown = collections.Counter(), []
    for i, s in songs.items():
        m = media.get(i)
        if not m or s.get('work') or not s['credits']:
            continue
        by = {key(arts[c['artist']]['name']) for c in s['credits']} | {
            key(arts[c['artist']].get('alias') or '') for c in s['credits']
        }
        G, sacred = (
            m.get('g') or [],
            m.get('b') in ('gospel', 'classical', 'holiday') or bool(SACRED & set(m.get('g') or ())),
        )
        H = [h for k in keys(s['title']) for h in names.get(k, ())]
        if (
            any(k == 'hymn' and (sacred and w > 1 or w > 3 and a > 1 or w > 2 and a > 4) for k, _, a, w in H)
            and 'hymns' not in G
        ):
            m['g'] = ['hymns', *G[:2]] if m.get('b') == 'holiday' else [*G[:2], 'hymns']
            m.pop('g_by', None)
            n['hymns'] += 1
            shown.append(('hymn', s['title'], arts[s['credits'][0]['artist']]['name'], m['g'], m.get('pop', 0)))
        X = [h for h in H if h[0] == 'xmas']
        carol = any(not P and (w > 2 or w > 1 and a > 3) for _, P, a, w in X)  # an old one that belongs to nobody
        his = any(P & by for _, P, _, _ in X)
        says, x, o = bool(WORDS.search(s['title'])), seen.get(i, 0), others[i]
        line = (s['title'], arts[s['credits'][0]['artist']]['name'], G, m.get('pop', 0), x, o)
        if i in keep:
            continue
        if m.get('b') == 'holiday':
            if o > 4 and x < 2 and not (says or carol or his):
                m.pop('b')
                n['not for Christmas'] += 1
                shown.append(('not', *line))
        elif (
            carol
            and (says or x or o < 4)
            or his
            and (says or x > 1 and 4 * o <= x)
            or says
            and x > 1
            and 2 * x > o
            or x > 7
            and 8 * o <= x
        ):
            m['b'] = 'holiday'
            n['for Christmas'] += 1
            shown.append(('xmas' if says or carol or his else 'heard', *line, i))
        elif carol or his:
            shown.append(('left', *line))
    print(dict(n))
    random.seed(5)
    for k in ('hymn', 'xmas', 'left', 'not', 'heard'):
        L = [x for x in shown if x[0] == k]
        few = 400 if k == 'heard' else 30
        print(len(L), *sorted(L, key=lambda x: -x[4])[:few], '...', *random.sample(L, min(30, len(L))), sep='\n')
    if '--write' in sys.argv:
        B = collections.defaultdict(list)
        for m in media.values():
            B[m['song'][2]].append(m)
        for b, L in B.items():
            dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))


if __name__ == '__main__':
    {'ask': ask, 'lists': lists, 'missing': missing}.get(sys.argv[-1], main)()
