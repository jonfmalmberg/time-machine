"""What people put into lists they name after a genre: "shoegaze", "forró", "sevdah". As 50_lists.py does for countries.

    python3 51_genre_lists.py ask            looks for lists by the genres' names and by genre_lists_by_name.txt, up to 60 of a genre
    python3 51_genre_lists.py codes          looks up at MusicBrainz the recordings we did not recognise by name
    python3 51_genre_lists.py [GENRE ...]    says for every genre which songs come first and which are not here
    python3 51_genre_lists.py who            asks who is on the songs that are not here
    python3 51_genre_lists.py add [--write]  adds them
    python3 51_genre_lists.py write          writes data/genre_lists/: how many people's lists of a genre hold a song. The last thing to run

Many a list is not what its name says: "son" is Danish for a son, "trap" a trap, and "house" a list for the kitchen. So a list counts for a
genre only when the songs in it that have a genre here are mostly of this one, or of one beside it on the tree: a parent, a child, or
another child of the same parent. One that is mostly of a single artist does not count: it says what he is known for, not what the genre is."""

import collections, concurrent.futures as cf, importlib, itertools, json, os, re, sys
from common import *

L = importlib.import_module('50_lists')
AT = os.path.join(CACHE, 'lists', 'g')
EACH, MOST = 60, 24
# the tree has hymns under the music of the church in Europe; the lists of them are full of gospel
BESIDE = {'hymns': {'gospel', 'southerngospel', 'contemporarychrist', 'spirituals'}}
G = {g['id']: g for g in json.load(open(os.path.join(REPO, 'data/genres.json'), encoding='utf-8'))}


def names():
    """{genre: [names of lists]}: every name and byname it has, taken apart at "and" and at brackets, and what is written down by hand."""
    more = {}
    for l in open(os.path.join(HERE, 'genre_lists_by_name.txt'), encoding='utf-8'):
        if l.strip() and l[0] != '#':
            g, _, N = l.partition(':')
            more[g] = [x.strip() for x in N.split(';') if x.strip()]
    out = {}
    for g, r in G.items():
        L_ = list(more.get(g, []))
        for n in [r['name'], *(x if isinstance(x, str) else x.get('name', '') for x in r.get('aliases') or [])]:
            for x in [re.sub(r'\([^()]*\)', '', n), *re.findall(r'\(([^()]*)\)', n)]:
                L_ += [y.strip().lower() for y in re.split(r',| and | & |/| or |;', x)]
        out[g] = [x for x in dict.fromkeys(L_) if 2 < len(x) < 40]
    return out


def ask():
    os.makedirs(AT, exist_ok=True)
    with cf.ThreadPoolExecutor(9) as pool:
        for n, (g, N) in enumerate(names().items(), 1):
            at = os.path.join(AT, g + '.json')
            if os.path.exists(at):
                continue
            by = [[[*l, q] for l in F] for q, F in zip(N, pool.map(lambda q: L.safe(L.found, q) or [], N))]
            take, ids, who = [], set(), collections.Counter()
            for l in itertools.chain(*itertools.zip_longest(*[F[:MOST] for F in by])):
                if l and l[0] not in ids and who[l[2]] < 2 and len(take) < EACH:
                    ids.add(l[0])
                    who[l[2]] += 1
                    take.append(l)
            out = [
                {'id': l[0], 'q': l[3], 'n': l[1], 'u': l[2], 't': T}
                for l, T in zip(take, pool.map(lambda l: L.safe(L.read, l), take))
                if T and len(T) >= 6
            ]
            with open(at + '.new', 'w', encoding='utf-8') as f:
                json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
            os.replace(at + '.new', at)
            print(n, g, len(out), 'lists', flush=True)


def kin():
    """{genre: the genres beside it on the tree}: its parents, its children, and the other children of its main parent."""
    up, down, main = collections.defaultdict(set), collections.defaultdict(set), {}
    for r in json.load(open(os.path.join(REPO, 'data/parentage.json'), encoding='utf-8')):
        up[r['to']].add(r['from'])
        down[r['from']].add(r['to'])
        if r['kind'] == 'principal':
            main[r['to']] = r['from']
    side = collections.defaultdict(set)
    for g, p in main.items():
        side[p].add(g)
    return {g: {g} | up[g] | down[g] | side[main.get(g)] | BESIDE.get(g, set()) for g in G}


def styles(S):
    """{song: its genres here}"""
    out = collections.defaultdict(set)
    for k, m in S.media.items():
        out[k] |= set(m.get('g') or ())
    for k, s in S.songs.items():
        g = s.get('genre')
        out[k] |= {g} if isinstance(g, str) else set(g or ())
    for r in rows('data/links/g/*.json'):
        if r['role'] in ('intro', 'peak', 'reference'):
            out[r['song']].add(r['scope'].split(':')[1])
    return out


def told(g, S, beside, style):
    """The lists that are of this genre and differ from each other, each with our songs beside its lines."""
    out, seen = [], []
    fam = {x for x in G if G[x]['family'] == G[g]['family']}
    for l in json.load(open(os.path.join(AT, g + '.json'), encoding='utf-8')):
        T = frozenset(t[0] for t in l['t'])
        if any(len(T & o) > 0.7 * min(len(T), len(o)) for o in seen):
            continue
        if collections.Counter(t[2] for t in l['t']).most_common(1)[0][1] > 0.34 * len(l['t']):
            continue
        l['k'] = [S.song(t) for t in l['t']]
        known = [style[k] for k in l['k'] if k and style.get(k)]
        near, wide = sum(bool(beside[g] & s) for s in known), sum(bool((beside[g] | fam) & s) for s in known)
        l['fit'] = (len(known), near, wide)
        if len(known) >= 6 and (near < 0.25 * len(known) or wide < 0.4 * len(known)):
            continue
        if len(known) < 6 and not near:
            continue
        seen.append(T)
        out.append(l)
    return out


def count(only=()):
    S, beside = L.Shelf(), kin()
    style = styles(S)
    have, makers = {}, {}
    gone, line = collections.defaultdict(lambda: collections.defaultdict(set)), {}
    for f in sorted(os.listdir(AT)):
        g = f[:-5]
        if not f.endswith('.json') or g not in G or (only and g not in only):
            continue
        H, F = collections.defaultdict(set), told(g, S, beside, style)
        makers[g] = len({l['u'] for l in F})
        for l in F:
            L.put(S, l, (G[g].get('origin') or {}).get('country') or '', H, gone, line, g)
        have[g] = H
    return S, style, have, makers, gone, line


def homes(S):
    """{an artist's number at Deezer: the country in whose lists he stands most}, for those no catalogue knows. Only lists that are about a
    country's music count: "Maldives" is also what people call the songs for their holiday. Who stands in the lists of several countries
    alike is from none that we could name."""
    by, many = collections.defaultdict(lambda: collections.defaultdict(set)), {}
    for f in sorted(os.listdir(L.AT)):
        if f.endswith('.json'):
            F = L.told(f[:2], S)
            many[f[:2]] = max(20, len({l['u'] for l in F}))
            for l in F:
                for t in l['t']:
                    by[t[2]][f[:2]].add(l['u'])
    out = {}
    for n, C in by.items():
        T = sorted(((len(C[c]) / many[c], c) for c in C if len(C[c]) > 1), reverse=True)
        if T and (len(T) == 1 or T[0][0] >= 1.5 * T[1][0]):
            out[n] = T[0][1]
    return out


def write(S, have, makers, style):
    """data/genre_lists/s.json: for each genre how many people's lists were read, and the songs that at least two of them hold."""
    D = os.path.join(REPO, 'data/genre_lists')
    os.makedirs(D, exist_ok=True)
    for f in os.listdir(D):
        os.remove(os.path.join(D, f))
    n, by = collections.Counter(), collections.defaultdict(list)

    def meant(g, k):
        """Many write "afrobeat" over what Lagos dances to now: a newer song is that only when step 22 says so (styles.py, afrobeats)."""
        y = (S.songs[k].get('released') or {}).get('year') or 9999
        return (
            g != 'afrobeat'
            or 'afrobeat' in (style.get(k) or ())
            or (y < 2005 and 'afrobeats' not in (style.get(k) or ()))
        )

    for g, H in sorted(have.items()):
        F = sorted(((len(u), k) for k, u in H.items() if len(u) > 1 and meant(g, k)), key=lambda x: (-x[0], x[1]))[:400]
        if makers[g] < 5 or not F:
            continue
        n['genres'] += 1
        n['songs'] += len(F)
        by[g[0]] += [{'genre': g, 'makers': makers[g]}, *({'song': k, 'of': g, 'in': c} for c, k in F)]
    for b, R in by.items():
        dump(f'{D}/{b}.json', R)
    print(dict(n))


if __name__ == '__main__':
    if 'ask' in sys.argv:
        ask()
        print('done', flush=True)
        sys.exit()
    if 'codes' in sys.argv:
        L.codes(L.Shelf(), AT)
        sys.exit()
    S, style, have, makers, gone, line = count([a for a in sys.argv[1:] if a in G])
    W = L.wanted(makers, gone)
    if 'who' in sys.argv:
        L.who(W, line, S)
    elif 'add' in sys.argv:
        beside, his, home = kin(), collections.defaultdict(set), homes(S)
        for k, s in S.songs.items():
            for c in s['credits']:
                his[c['artist']] |= style.get(k) or set()
        fam = lambda g: {x for x in G if G[x]['family'] == G[g]['family']}
        near = {g: beside[g] | fam(g) for g in G}
        L.add(
            S,
            W,
            gone,
            line,
            makers,
            '--write' in sys.argv,
            fits=lambda a, g: bool(his[a] & near[g]) or not his[a],
            land=lambda name, num, g: home.get(num, ''),
        )
    elif 'write' in sys.argv:
        write(S, have, makers, style)
    else:
        M = collections.defaultdict(list)
        for q, g in W:
            M[g].append(f'{len(gone[q][g])} {line[q][1][3]} – {line[q][2]}')
        say = lambda k: f'{S.songs[k]["title"]} – {S.arts[S.songs[k]["credits"][0]["artist"]]["name"]}'
        for g, H in have.items():
            F = sorted(((len(u), k) for k, u in H.items()), reverse=True)
            new = [x for x in F if x[0] >= L.enough(makers[g]) and g not in style.get(x[1], ())]
            print(
                g,
                makers[g],
                'makers;',
                '; '.join(f'{n} {say(k)}{"" if g in style.get(k, ()) else " *"}' for n, k in F[:12]),
            )
            print('    of it now:', len(new), '| not here:', len(M[g]), '; '.join(M[g][:8]), flush=True)
        print(len(W), 'songs that are not here')
