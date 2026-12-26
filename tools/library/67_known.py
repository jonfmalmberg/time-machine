"""How well known a song is beside those of others. Until now the number came mostly from plays at Deezer, and these are few where a record stands
there several times: Enter Sandman was below Holy Diver, and Spirit in the Sky at 65. Two more witnesses are asked. One is what listeners at
ListenBrainz play, what people keep in their own lists, the charts, and on how many records a song is, taken together. The other is how often
people look a song up: the readers of its articles in all the Wikipedias in one month (Wikimedia's page views, CC0). That one does not come from
people who listen to such music anyway.

    python3 67_known.py want          which articles are about songs of the library, into views/want.tsv
    gcc -O3 -march=native -o $TM_CACHE/views/page_views page_views.c
    python3 67_known.py read 202611   streams that month's file, 4 GB, and keeps what was wanted, into views/202611.tsv
    python3 67_known.py               says what it would change
    python3 67_known.py --write       run after step 59

A song rises as far as both of the new witnesses say, and where there is only one of them, half as far. There are as many songs of every number
afterwards as before, among those from the West and among all others, so that nobody rises because his half of the world is read about more. The
order within an artist's songs stays as well, since step 59 has settled it with witnesses that know it better. Music of the concert hall and for
Christmas is left as it is."""

import collections, glob, importlib, json, math, os, re, subprocess, sys

import numpy as np

from common import *

AT = os.path.join(CACHE, 'views')
FILE = 'https://dumps.wikimedia.org/other/pageview_complete/monthly/{0}/{0}-{1}/pageviews-{0}{1}-user.bz2'
lg = lambda x: math.log10(1 + x)
WEST = set(
    'US GB CA AU NZ IE DE AT CH NL BE LU SE NO DK FI IS FR'.split()
)  # where ListenBrainz and Deezer have most of their listeners


def want():
    """{article: the songs here that it may mean}: the English ones that step 48 has found, and those about the same work in any language, which
    step 57 has read from Wikidata with who sings it. Who is named there comes first."""
    H = importlib.import_module('57_home_articles')
    songs = {s['id']: s for s in rows('data/songs/*.json')}
    arts = {a['id']: a for a in rows('data/artists/*.json')}
    out, sung = collections.defaultdict(set), collections.defaultdict(set)
    for r in rows('data/wiki/*.json'):
        if r['song'] in songs:
            out['en', r['page']].add(r['song'])
    of = collections.defaultdict(set)
    for a in arts.values():
        if a.get('mb'):
            of[a['mb']].add(a['id'])
    mine = collections.defaultdict(lambda: collections.defaultdict(set))
    for k, s in songs.items():
        for t in (s['title'], *(s.get('also') or ())):
            for x in H.forms_of(t):
                for c in s['credits'][:3]:
                    mine[c['artist']][x].add(k)
    called, who = collections.defaultdict(list), {}
    for f in sorted(glob.glob(os.path.join(H.AT, '*.json'))):
        w = os.path.basename(f)[:-5]
        for q, t, P, _ in json.load(open(f, encoding='utf-8')):
            called[q].append((w, t))
            who.setdefault(q, {a for p in P for a in of.get(p[1], ())})
    for q, L in called.items():
        K = {k for _, t in L for x in H.forms_of(H.BRACKET.sub('', t)) for a in who[q] for k in mine[a].get(x, ())}
        for x in L if K else ():
            out[x] |= K
            sung[x] |= {k for k in K if songs[k]['credits'][0]['artist'] in who[q]}
    os.makedirs(AT, exist_ok=True)
    with open(os.path.join(AT, 'want.tsv'), 'w', encoding='utf-8') as g:
        for (w, t), K in sorted(out.items()):
            g.write(f'{w}.wikipedia\t{t.replace(" ", "_")}\t{" ".join(sorted(sung.get((w, t)) or K))}\n')
    print(len(out), 'articles about', len(set().union(*out.values())), 'songs')


def read(month):
    to = os.path.join(AT, month + '.tsv')
    subprocess.run(
        [
            'bash',
            '-o',
            'pipefail',
            '-c',
            f'curl -sf --retry 3 {FILE.format(month[:4], month[4:])} | bzip2 -dc | {AT}/page_views {AT}/want.tsv > {to}.new',
        ],
        check=True,
    )
    os.replace(to + '.new', to)


def views(heard):
    """{song: readers of its articles in a month}, the median of the months that were read. An article about a work belongs to the version that
    most people listen to."""
    of = {}
    for l in open(os.path.join(AT, 'want.tsv'), encoding='utf-8'):
        w, t, K = l.rstrip('\n').split('\t')
        of[w + '\t' + t] = max(K.split(), key=lambda k: (heard.get(k, 0), k))
    M = []
    for f in sorted(glob.glob(os.path.join(AT, '20*.tsv'))):
        n = collections.Counter()
        for l in open(f, encoding='utf-8'):
            t, v = l.rstrip('\n').rsplit('\t', 1)
            if t in of:
                n[of[t]] += int(v)
        M.append(n)
    return {k: sorted(n[k] for n in M)[len(M) // 2] for k in set().union(*M)}


def followers(arts):
    """{artist: (followers at Deezer, listeners at ListenBrainz)}"""
    ours, src, F, U = {a['mb']: a['id'] for a in arts.values() if a.get('mb')}, {}, collections.Counter(), {}
    for l in open(os.path.join(CACHE, 'lb_a.tsv')):
        m, u, _ = l.split('\t')
        if m in ours:
            U[ours[m]] = int(u)
    for l in open(os.path.join(CACHE, 'deezer_src2.tsv')):
        d, m = l.split()
        src.setdefault(d, m)
    for l in open(os.path.join(CACHE, 'dz_fans.tsv')):
        d, f = l.split('\t')
        if src.get(d) in ours:
            F[ours[src[d]]] = int(f)
    for f in ('deezer_found.jsonl', 'deezer_pics.jsonl'):
        for j in lines(f):
            if j.get('fans') and j['m'] in ours:
                F[ours[j['m']]] = max(F[ours[j['m']]], int(j['fans']))
    return {a: (F[a], U.get(a, 0)) for a in arts}


def fit(X, y):
    """What the numbers of `X` say of `y`, straight and bent."""
    A = np.hstack([np.ones((len(X), 1)), X, X * X, *(X[:, [i]] * X[:, i + 1 :] for i in range(X.shape[1] - 1))])
    b, *_ = np.linalg.lstsq(A, y, rcond=None)
    return A @ b


def main():
    songs = {s['id']: s for s in rows('data/songs/*.json')}
    arts = {a['id']: a for a in rows('data/artists/*.json')}
    media = {m['song']: m for m in rows('data/media/*.json')}
    not_holiday = set(json.load(open(REPO + '/data/not_holiday.json', encoding='utf-8')).get('songs', ()))
    xmas = re.compile(
        r'christmas|x-?mas|noël|noel\b|navidad|natal\b|natale|weihnacht|santa claus|santa baby|jingle|sleigh|mistletoe|rudolph|snowman|let it snow|'
        r'winter wonderland|silent night|drummer boy|feliz ano|クリスマス|聖誕|圣诞|크리스마스|\bjul\b|julen|joulu',
        re.I,
    )
    pop = {k: m.get('pop', 0) for k, m in media.items() if k in songs and songs[k]['credits']}
    lead = {k: songs[k]['credits'][0]['artist'] for k in pop}
    land = {k: arts.get(lead[k], {}).get('country') or '' for k in pop}
    fixed = {
        k
        for k in pop
        if media[k].get('b') == 'classical'
        or songs[k].get('work')
        or (xmas.search(songs[k]['title']) and k not in not_holiday)
    }
    times, heard, _ = importlib.import_module('59_best_known').told(songs, arts, media)
    held, chart, plays = collections.Counter(), collections.Counter(), collections.Counter()
    for d in ('lists', 'genre_lists'):
        for r in rows(f'data/{d}/*.json'):
            if 'song' in r:
                held[r['song']] += r['in']
    for r in rows('data/links/c/*/*.json'):
        if r['scope'][-1] != 's' and r.get('rank'):
            chart[r['song']] += 1 + max(0, 21 - r['rank']) / 10
    for f, n in (('lb_yt.tsv', 4), ('lb_sp.tsv', 2)):
        for l in open(os.path.join(CACHE, f), encoding='utf-8'):
            r = l.rstrip('\n').split('\t')
            if r[n].isdigit():
                plays[r[0]] += int(r[n])
    fans, seen = followers(arts), views(heard)
    print(len(seen), 'songs whose articles were read', flush=True)

    # ---- what each of the other two witnesses says, in the terms of the number there was ----
    Z, W = {}, {}
    for west in (True, False):
        K = [k for k in pop if k not in fixed and pop[k] and (land[k] in WEST) == west]
        A = [k for k in K if heard.get(k, 0) >= 30 and fans[lead[k]][1]]
        X = np.array(
            [
                (
                    lg(heard[k]),
                    lg(plays[k]),
                    lg(held[k]),
                    min(4, 2 * lg(chart[k])),
                    lg(times.get(k, 0)),
                    lg(fans[lead[k]][0]),
                    lg(fans[lead[k]][1]),
                )
                for k in A
            ]
        )
        Z.update(zip(A, fit(X, np.array([pop[k] for k in A], float))))
        B = [k for k in K if seen.get(k, 0) >= 30]
        W.update(
            zip(
                B, fit(np.array([(lg(seen[k]), lg(fans[lead[k]][0])) for k in B]), np.array([pop[k] for k in B], float))
            )
        )
        # A witness who knows little of a song says too little, hardly ever too much: a record that stands there under several numbers, a song that
        # came out after the counting. So nothing is taken from anybody, and a song rises only as far as both of the others say.
        p, z, w = (np.array([N[k] for k in A if k in W], float) for N in (pop, Z, W))
        wide = p.std() / z.std(), p.std() / w.std()
        for N, x, f in ((Z, z, wide[0]), (W, w, wide[1])):
            for k in A if N is Z else B:
                N[k] = p.mean() + (N[k] - x.mean()) * f
        for k in {*A, *B}:
            both = k in Z and k in W
            NEW[k] = max(pop[k], min(Z[k], W[k]) if both else pop[k] + (Z.get(k, W.get(k)) - pop[k] - 8) / 2)
        print(
            'west' if west else 'elsewhere',
            len(A),
            'and',
            len(B),
            'songs;',
            len(p),
            'with both; stretched',
            [round(float(x), 2) for x in wide],
        )

    # ---- the numbers stay as they are spread, in the West and elsewhere, and an artist keeps the order of his songs ----
    by = collections.defaultdict(list)
    for k in pop:
        if k not in fixed:
            by[land[k] in WEST].append(k)
    out = {}
    for K in by.values():
        out.update(
            zip(sorted(K, key=lambda k: (-NEW.get(k, pop[k]), -pop[k], k)), sorted((pop[k] for k in K), reverse=True))
        )
    his = collections.defaultdict(list)
    for k in out:
        his[lead[k]].append(k)
    for K in his.values():
        N = sorted((out[k] for k in K), reverse=True)
        out.update(zip(sorted(K, key=lambda k: (-pop[k], -NEW.get(k, pop[k]), k)), N))
    return songs, arts, media, pop, out, land, lead


NEW = {}
if __name__ == '__main__':
    if 'want' in sys.argv:
        want()
    elif 'read' in sys.argv:
        read(sys.argv[-1])
    else:
        songs, arts, media, pop, out, land, lead = main()
        name = lambda k: f'{songs[k]["title"]} / {arts[lead[k]]["name"]}'
        D = sorted(out, key=lambda k: pop[k] - out[k])
        print(
            sum(out[k] != pop[k] for k in out),
            'songs change;',
            sum(abs(out[k] - pop[k]) > 9 for k in out),
            'by ten or more',
        )
        print('up', *(f'  {pop[k]} -> {out[k]}  {name(k)}' for k in [k for k in D if out[k] > 74][:60]), sep='\n')
        print(
            'down', *(f'  {pop[k]} -> {out[k]}  {name(k)}' for k in [k for k in D[::-1] if pop[k] > 74][:60]), sep='\n'
        )
        for c in ('US', 'GB', 'JP', 'BR', 'FR', 'IN', 'CN', 'TW', 'KR', 'MX', 'NG', 'TR', 'SE', 'IT'):
            K = sorted((k for k in out if land[k] == c), key=lambda k: -out[k])[:24]
            print(c, '|', '; '.join(f'{name(k)} {pop[k]}>{out[k]}' for k in K))
        if '--write' in sys.argv:
            for k, v in out.items():
                media[k]['pop'] = v
            by = collections.defaultdict(list)
            for m in media.values():
                by[m['song'][2]].append(m)
            for b, L in by.items():
                dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))
