"""Adds the best known songs of artists named by hand: for the countries that open catalogues hardly know, where MusicBrainz has a metal
band and not the singer everybody hums. Each artist is looked up at Deezer; whoever is not there under that name is left out, and so is a
name that MusicBrainz or our library knows from another country.

    python3 tools/library/add_artists.py list.txt            says what would happen
    python3 tools/library/add_artists.py list.txt --write

list.txt: a line for each country, `LS: Tsepo Tshola; *Sankomota; Ntate Stunna = Stunna`, or for a genre of that country,
`LS/famo: *Famole`, when all that these artists do belongs to it: their songs then get the genre too. A star marks artists of old, whose
songs get no year from the service, because its date is that of a later pressing; "=" gives another name the catalogue may use. MusicBrainz's first
year counts where it has one. The answers are kept in asked_artists.json."""

import concurrent.futures as cf, json, sys, collections
from common import *
from styles import Styles

EACH = 12
AT = os.path.join(CACHE, 'asked_artists.json')
KEPT = json.load(open(AT, encoding='utf-8')) if os.path.exists(AT) else {}


RATE = Rate(8)


def songs_of(names, cc):
    """The songs Deezer shows first for the artist of that name with the most followers, or none."""
    k = f'{cc}|{names[0]}'
    if k in KEPT:
        return KEPT[k]
    out, seen = [], set()
    try:
        for n in names:
            A = [
                r
                for r in deezer('search/artist', RATE, q=n, limit=10) or []
                if norm(r['name']) == norm(n) and r['id'] not in seen
            ]
            A = sorted(A, key=lambda r: -(r.get('nb_fan') or 0))[:4]  # one name can stand there several times
            for a in A + [None]:
                if a:
                    seen.add(a['id'])
                    T = deezer(f'artist/{a["id"]}/top', RATE, limit=30) or []
                    if len(T) < 6:  # hardly anybody plays them there: whatever the search knows, the best placed first
                        T += deezer('search', RATE, q=f'artist:"{a["name"]}"', order='RANKING', limit=60) or []
                    T = [r for r in T if r['artist']['id'] == a['id']]
                elif len(out) < 6:  # not among the artists, but perhaps on a record
                    T = [r for r in deezer('search', RATE, q=n, limit=60) or [] if norm(r['artist']['name']) == norm(n)]
                T = [
                    r
                    for r in {r['id']: r for r in T}.values()
                    if r.get('readable', True) and not other_take(r['title'])
                ]
                for r in T[: EACH + 4]:
                    if any(r['id'] == x['id'] for x in out):
                        continue
                    d = deezer(f'track/{r["id"]}', RATE) or {}
                    out.append(
                        {
                            'id': r['id'],
                            't': r['title'],
                            'm': r['album'].get('md5_image'),
                            'r': r['rank'],
                            'al': r['album']['title'],
                            'y': (d.get('album') or {}).get('release_date') or d.get('release_date'),
                            'i': d.get('isrc'),
                            'fans': a.get('nb_fan') if a else 0,
                        }
                    )
                if T:
                    break
    except OSError as e:
        print(e, k, flush=True)
        return []
    with LOCK:
        KEPT[k] = out
        if len(KEPT) % 20 == 0:
            keep()
    return out


LOCK = threading.Lock()


def keep():
    with open(AT + '.new', 'w', encoding='utf-8') as f:
        json.dump(KEPT, f, ensure_ascii=False)
    os.replace(AT + '.new', AT)


def wanted():
    """[(country, genre or '', the artist's names, of old)] from the list."""
    for line in open(sys.argv[1], encoding='utf-8'):
        cc, _, L = line.strip().partition(': ')
        for x in filter(None, (y.strip() for y in L.split(';'))):
            yield *(cc.split('/') + [''])[:2], [y.strip() for y in x.lstrip('*').split('=')], x[0] == '*'


def main():
    with cf.ThreadPoolExecutor(8) as ex:
        list(ex.map(lambda x: songs_of(x[2], x[0]), list(wanted())))
    keep()
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    names = collections.defaultdict(list)
    for a, r in arts.items():
        for x in {norm(r['name']), norm(r.get('alias', ''))} - {''}:
            names[x].append(a)
    have = {(c['artist'], key(s['title']).replace(' ', '')) for s in songs.values() for c in s['credits']}
    dz = {m['dz'] for m in media.values() if m.get('dz')}
    n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
    ST = Styles(REPO, rows('data/presence.json'))
    F, none = [], []
    for cc, genre, N, old in wanted():
        T = songs_of(N, cc)
        if not T:
            none.append(f'{cc} {N[0]}')
        seen = set()
        for r in T:
            t = plain_title(re.sub(r'\s*[(\[]?\b(?:feat|ft|featuring)\b\.?\s.*$', '', r['t'], flags=re.I) or r['t'])
            t = re.sub(rf'\s+by {re.escape(N[0])}$', '', t, flags=re.I)
            if '_' in t or re.match(r'(extract|track|piste|untitled|intro|outro|interlude)\b', t, re.I):
                continue
            k = key(t).replace(' ', '')
            if k in seen or len(seen) >= EACH:
                continue
            seen.add(k)
            F.append({'names': N, 'cc': cc, 'genre': genre, 'old': old, 'title': t, 'r': r})
    print('artists not in the catalogue', len(none), none)
    WRITE = '--write' in sys.argv
    Y1, WHO = known([(N, key(x['title'])) for x in F for N in x['names']]) if WRITE else ({}, {})
    add, other, belongs = collections.Counter(), {}, {}
    HOME = {j['mb']: j['country'] for j in json.load(open(REPO + '/data/homes.json', encoding='utf-8'))['artists']}
    for x in F:
        N, r = x['names'], x['r']
        m, c = next((WHO[norm(y)] for y in N if norm(y) in WHO), ('', ''))
        c = HOME.get(m, c)
        here = [i for y in N for i in names.get(norm(y), [])]
        if all(arts[i].get('country') not in (x['cc'], None) for i in here) if here else c not in ('', None, x['cc']):
            other[f'{x["cc"]} {N[0]}'] = c or arts[here[0]].get('country')
            continue
        a = max(
            (i for y in N for i in names.get(norm(y), []) if arts[i].get('country') in (x['cc'], None)),
            key=lambda i: n[i],
            default=None,
        )
        if a and x['genre']:
            belongs[a] = x['genre']
        k = key(x['title']).replace(' ', '')
        if r['id'] in dz or (a and (a, k) in have):
            continue
        if not a:
            a = new_id('a', 'name', x['cc'], norm(N[0]))
            arts[a] = {'id': a, 'name': N[0], 'country': x['cc'], **({'mb': m} if m else {})}
            names[norm(N[0])].append(a)
        arts[a].setdefault('country', x['cc'])
        y = next((Y1[norm(q), key(x['title'])] for q in N if (norm(q), key(x['title'])) in Y1), 0)
        d = int((r.get('y') or '0')[:4] or 0)
        if (
            not x['old']
            and d
            and not re.search(r'best|greatest|hits|collection|anthology|vol|years', r.get('al') or '', re.I)
        ):
            y = min(y or d, d)
        s = new_id('s', 'asked', a, k)
        have.add((a, k))
        g = [x['genre']] if x['genre'] else [ST.own('pop', x['cc'], y)] if x['cc'] in ('OM', 'QA', 'BH') else []
        songs[s] = {
            'id': s,
            'title': x['title'],
            'credits': [{'artist': a, 'role': 'main'}],
            **({'released': {'year': y, 'source': 'deezer' if y == d else 'musicbrainz'}} if y else {}),
            **({'genre': g[0], 'genre_basis': 'given' if x['genre'] else 'country'} if g else {}),
            'added': 'asked',
        }
        media[s] = {
            q: v
            for q, v in (
                ('song', s),
                ('pop', max(8, min(50, (r['r'] - 50000) // 10000))),
                ('dz', r['id']),
                ('art', 'dz:' + r['m'] if r.get('m') else ''),
                ('g', g),
            )
            if v
        }
        add[x['cc']] += 1
    filed = 0
    for i, s in songs.items():  # what the library had of the artists of a genre belongs to it as well
        g = belongs.get(s['credits'][0]['artist'])
        if g and i in media and g != s.get('genre') and g not in media[i].get('g', []):
            media[i]['g'] = [g] + media[i].get('g', [])[:3]
            filed += 1
    print('known from elsewhere', len(other), other)
    print('songs we had, now in their genre', filed)
    print(sum(add.values()), 'new songs', dict(add))
    if WRITE and add:
        for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
            B = collections.defaultdict(list)
            for r in recs.values():
                B[r[f][2]].append(r)
            for b, R in B.items():
                dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))


if __name__ == '__main__':
    main()
