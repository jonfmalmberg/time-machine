"""Songs the library only had as a later duet or remix. A song is known here by its first artist and its title, so "One" by U2 went into "One"
by Mary J. Blige & U2, fourteen years younger, and took its places in the charts of 1992 along. This gives the one who sang it first a song
of its own, with its own year, sound and picture, and the chart places of its time.

    python3 41_originals.py            says what is missing (three minutes)
    python3 41_originals.py write      asks Deezer about each and writes them
    python3 41_originals.py sound      asks Deezer and Apple once more about those without a sound
Run after step 40, then step 38 `match`, 36 and 25 once more, which give both their own video and number.

The original has to be two years older at MusicBrainz, credited to that one alone, and on eight releases or in a chart before the duet. Left out:
one who is the other, or plays in it, and a band with its singer, where both are one recording."""

import math, sys
from common import *

# read by hand: one recording that a catalogue files under one of the two, or another song of the same name that nobody means here
NOT = {
    ('Technotronic', 'Move This'),
    ("Israel Kamakawiwo'ole", 'Somewhere Over the Rainbow / What a Wonderful World'),
    ('John Williams', 'Across the Stars'),
    ('Lil Wayne', 'Forever'),
    ('John Williams', 'Across the Stars (Love Theme) (from “Star Wars: Attack of the Clones”)'),
    ('Bob Marley', 'Sun Is Shining'),
    ('Neil Young', 'Lotta Love'),
    ('Shirley Bassey', 'Kiss Me Honey Honey'),
    ('Allure', 'All Cried Out'),
    ('Lionel Richie', 'Easy'),
    ('Lionel Richie', 'Lady'),
    ('Lionel Richie', 'Sail On'),
    ('Mike Doughty', 'Tremendous Brunettes'),
    ('Freemasons', 'Uninvited'),
    ('Chico Buarque', 'João e Maria'),
    ('Lana Del Rey', 'Lust for Life'),
    ('DJ Sammy', 'Rise Again'),
    ('Mansun', 'Skin Up Pin Up'),
    ('Abdullah Ibrahim', 'Bra Joe From Kilimanjaro'),
    ('Matt Darey', 'Beautiful'),
    ('K.I.Z', 'Hölle'),
    ('Afrika Bambaataa', 'Reckless'),
    ('Frank Sinatra', 'All or Nothing at All'),
    ('Artie Shaw and His Orchestra', 'Deep Purple'),
    ('Artie Shaw and His Orchestra', 'All the Things You Are'),
    ('Harry James and His Orchestra', "I'll Get By (As Long as I Have You)"),
    ('Dinah Shore', 'Sweet Violets'),
    ('Lenny Kuhr', 'Visite'),
    ('Lukas Graham', 'Happy Home'),
    ('Leftfield', 'Afrika Shox'),
    ('Fat Pat', 'Superstar'),
    ('Xzibit', 'Los Angeles Times'),
    ('Fabienne Thibeault', 'La complainte de la serveuse automate'),
    ('Kool Moe Dee', 'Wild Wild West'),
    ('Pete Townshend', 'The Seeker'),
    ('Pete Townshend', "Baba O'Riley"),
    ('דורית ראובני', 'הללויה'),
    ('Gene Krupa and His Orchestra', 'Bolero at the Savoy'),
    ('Banjo Band Ivana Mládka', 'Hlásná Třebáň'),
}
WRITERS = {'Andrew Lloyd Webber', 'Stephen Sondheim', 'Lin-Manuel Miranda', 'Pritam'}


REMIXES = {'g:tropical', 'g:bloghouse'}  # what shows these genres is the remix, not the song it was made from


def kin(x, y):
    """One name is in the other, or they differ in signs only: "Bob Marley" and "Bob Marley & The Wailers"."""
    x, y = norm(x).replace('the ', ''), norm(y).replace('the ', '')
    return f' {x} ' in f' {y} ' or f' {y} ' in f' {x} ' or x.replace(' ', '') == y.replace(' ', '')


def fame(rank, users, n):
    """As in step 20, without Apple's order and the charts."""
    P = [(0.42, rank / 9500)] if rank else []
    P += [(0.27, 100 * math.log(1 + users) / math.log(120001))] if users else []
    P += [(0.13, 100 * math.log(1 + n) / math.log(400))] if n else []
    w = sum(a for a, _ in P)
    return round(max(1, min(99, sum(a * min(100, b) for a, b in P) / w * (0.78 + 0.22 * min(1, w / 0.7))))) if P else 8


def by_one_alone(want):
    """(artist's number, title key) -> [releases, first year, [recordings]] of what one has recorded without anybody else, for titles that
    step 10 keeps as a joint record: "It's Like That" is by Run-D.M.C. since 1983, and with Jason Nevins since 1997."""
    mine, by = {a for a, _ in want}, {}
    credit = collections.defaultdict(set)
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        credit[int(r[0])].add(int(r[2]))
    by = {c: next(iter(A)) for c, A in credit.items() if len(A) == 1 and A <= mine}
    del credit
    rec, gid = {}, {}
    for l in open(DUMP + 'recording', encoding='utf-8'):
        r = l.split('\t', 4)
        a = by.get(int(r[3]))
        if a and not other_take(r[2]):
            for k in keys(r[2]):
                if (a, k) in want:
                    rec[int(r[0])], gid[int(r[0])] = (a, k), r[1]
    med, rel, on = (
        collections.defaultdict(set),
        collections.defaultdict(set),
        collections.defaultdict(collections.Counter),
    )
    for l in open(DUMP + 'track', encoding='utf-8'):
        r = l.split('\t', 4)
        if (n := int(r[2])) in rec:
            med[int(r[3])].add(rec[n])
            on[rec[n]][gid[n]] += 1
    for l in open(DUMP + 'medium', encoding='utf-8'):
        r = l.split('\t', 2)
        if (n := int(r[0])) in med:
            rel[int(r[1])] |= med[n]
    first = {}
    for f, c in (('release_country', 2), ('release_unknown_country', 1)):
        for l in open(DUMP + f, encoding='utf-8'):
            r = l.rstrip('\n').split('\t')
            if (n := int(r[0])) in rel and r[c].isdigit() and int(r[c]) >= 1890:
                for w in rel[n]:
                    first[w] = min(int(r[c]), first.get(w, 9999))
    many = collections.Counter(w for W in rel.values() for w in W)
    return {w: [many[w], y, [g for g, _ in on[w].most_common(3)]] for w, y in first.items()}


def missing(songs, arts, charts):
    """[(song, artist, the original's row, the duet's own recording)]"""
    num = {m: v[0] for m, v in json.load(open(os.path.join(CACHE, 'c1_artists.json'))).items()}
    no = {a: num[r['mb']] for a, r in arts.items() if r.get('mb') in num}
    alone = {
        (s['credits'][0]['artist'], k)
        for s in songs.values()
        if len(s.get('credits', ())) == 1
        for k in keys(s['title'])
    }
    under = collections.defaultdict(set)  # title -> who has it alone: his band has it for the leader
    for a, k in alone:
        under[k].add(arts[a]['name'])
    want = collections.defaultdict(list)
    for i, s in songs.items():
        C = [c['artist'] for c in s.get('credits', ())][:4]
        for a in C if len(C) > 1 else ():
            for k in keys(s['title']) if a in no else ():
                want[no[a], k].append((i, a, (a, k) in alone))
    solo, own, joint = {}, {}, {}
    for l in open(os.path.join(CACHE, 'c2_titles.jsonl'), encoding='utf-8'):
        if (int(l[1 : l.index(',')]), l.split('"', 2)[1]) in want:
            j = json.loads(l)
            with_ = {abs(x) for x in (j[7] if len(j) > 7 else ())}
            for i, a, had in want[j[0], j[1]]:
                if len(with_ & {no.get(c['artist']) for c in songs[i]['credits']}) > 1:
                    own.setdefault(i, j)
                    if not had:
                        joint[j[0], j[1]] = j[2]
                elif not with_ and not had and j[4]:
                    if (i, a) not in solo or j[3] > solo[i, a][3]:
                        solo[i, a] = j
    for w, (n, y, R) in by_one_alone({w for w in joint if any((i, a) not in solo for i, a, _ in want[w])}).items():
        for i, a, had in want[w]:
            if not had and (i, a) not in solo:
                solo[i, a] = [*w, joint[w], n, y, R]
    out = []
    for (i, a), j in solo.items():
        s = songs[i]
        y, name = (s.get('released') or {}).get('year', 0), arts[a]['name']
        early = min((z for z, _ in charts.get(i, ())), default=9999)
        if (
            j[4] <= y - 2
            and (j[3] >= 8 or early <= y - 3)
            and (name, s['title']) not in NOT
            and name not in WRITERS
            and not any(kin(name, n) for k in keys(s['title']) for n in under[k])
            and not any(kin(name, arts[c['artist']]['name']) for c in s['credits'] if c['artist'] != a)
        ):
            out.append((i, a, j, own.get(i)))
    # of two who both sang it before, the one who sang it first
    first = {}
    for x in sorted(out, key=lambda x: (x[2][4], -x[2][3])):
        first.setdefault((x[1], key(songs[x[0]]['title'])), x)
    return sorted(first.values(), key=lambda x: -x[2][3])


def shop(want):
    """(artist, title key) -> Apple's tracks of it: [(alone, date, track)]; and what each track says of itself."""
    out, no = collections.defaultdict(list), re.compile(r'"([^"]+)"')
    names = {norm(n) for n, _ in want}
    for f in ('apple_artists.jsonl', 'apple_artists2.jsonl'):
        for j in lines(f):
            if norm(j.get('n') or '') in names:
                for t in j['t']:
                    if not other_take(t[1]):
                        for k in keys(t[1]):
                            if (norm(j['n']), k) in want:
                                out[norm(j['n']), k].append(t)
    return out


def same(t, u):
    """One title: "Shook Ones, Pt. II" is "Shook Ones, Part II"."""
    f = lambda x: re.sub(r'\b(?:pt|part)\b\.?', 'part', norm(re.sub(r'[(\[][^)\]]*[)\]]', '', x))).replace(' ', '')
    return f(t) == f(u) and not other_take(u)


def at_deezer(name, t, others):
    """The best known track by this artist alone, and the best known one with one of the others."""
    flat = lambda x: norm(x).replace('the ', '').replace(' ', '')  # Run-D.M.C. is RUN DMC there
    n, best, joint, seen = flat(name), None, None, set()
    others = [o.replace(' ', '') for o in others]
    for q in (f'{name} {t}', f'artist:"{name}" track:"{t}"'):
        for r in sorted(deezer('search', RATE, q=q, limit=25) or [], key=lambda r: -r['rank']):
            if r['id'] in seen or not same(t, r['title']) or (best and joint) or len(seen) > 12:
                continue
            seen.add(r['id'])
            who = {flat(c['name']) for c in (deezer(f'track/{r["id"]}', RATE) or {}).get('contributors') or ()}
            if who and all(w in n or n in w for w in who):
                best = best or r
            elif any(o in w or w in o for w in who for o in others) and any(n in w or w in n for w in who):
                joint = joint or r
    return best, joint


def at_apple(name, t, others):
    """The same from Apple's search, which allows about twenty questions a minute."""
    time.sleep(3.2)
    u = 'https://itunes.apple.com/search?' + urllib.parse.urlencode(
        {'media': 'music', 'entity': 'song', 'limit': 25, 'term': f'{name} {t}'}
    )
    try:
        R = json.load(urllib.request.urlopen(u, timeout=25))['results']
    except (OSError, ValueError):
        return None
    flat = lambda x: norm(x).replace('the ', '').replace(' ', '')
    n = flat(name)
    for r in R:
        w, x = flat(r.get('artistName', '')), r.get('trackName', '')
        if (
            (w in n or n in w)
            and w
            and same(t, x)
            and not any(o.replace(' ', '') in w or o in norm(x) for o in others)
            and r.get('previewUrl')
        ):
            return r


def sound():
    """Asks once more for the originals that still lack a sound at Deezer or Apple."""
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r['name'] for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    users = dict.fromkeys((m['mb'] for m in media.values() if m.get('mb')), 0)
    for l in open(os.path.join(CACHE, 'lb_r.tsv'), encoding='utf-8'):
        m, _, u = l.rstrip('\n').split('\t')
        if m in users:
            users[m] = int(u)
    n = collections.Counter()
    for i, s in songs.items():
        C = s.get('credits') or []
        if len(C) != 1 or i != new_id('s', 'alone', C[0]['artist'], key(s['title']).replace(' ', '')):
            continue
        m, name, t = media[i], arts[C[0]['artist']], re.sub(r'\s*[(\[].*$', '', s['title']) or s['title']
        n['originals'] += 1
        others = [
            norm(arts[c['artist']])
            for x in songs.values()
            if len(x['credits']) > 1
            and any(c['artist'] == C[0]['artist'] for c in x['credits'])
            and key(x['title']) == key(s['title'])
            for c in x['credits']
            if c['artist'] != C[0]['artist']
        ]
        if not m.get('dz') and (r := at_deezer(name, t, others)[0]):
            m['dz'] = r['id']
            m['pop'] = fame(r['rank'], users.get(m.get('mb'), 0), 0)
            if r['album'].get('md5_image'):
                m.setdefault('art', 'dz:' + r['album']['md5_image'])
            n['Deezer'] += 1
        if not m.get('ap') and (r := at_apple(name, t, others)):
            m.update(
                {
                    k: v
                    for k, v in (
                        ('ap', r['trackId']),
                        ('art', art_ref(r['artworkUrl100'])),
                        ('prev', prev_ref(r['previewUrl'])),
                    )
                    if v
                }
            )
            n['Apple'] += 1
        if not m.get('dz') and not m.get('ap'):
            print('no sound:', name, '-', s['title'])
    print(dict(n))
    B = collections.defaultdict(list)
    for r in media.values():
        B[r['song'][2]].append(r)
    for b, R in B.items():
        dump(f'{REPO}/data/media/{b}.json', sorted(R, key=lambda r: r['song']))


RATE = Rate(8)


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    charts = collections.defaultdict(list)
    for p in glob.glob(os.path.join(REPO, 'data/links/c/*/*.json')):
        for r in rows(os.path.relpath(p, REPO)):
            y = r['scope'].split(':')[2]
            if r['song'] in songs and y[:4].isdigit():
                charts[r['song']].append((int(y[:4]) + (9 if y.endswith('s') else 0), p))
    L = missing(songs, arts, charts)
    for i, a, j, own in L:
        print(j[3], j[4], arts[a]['name'], '-', j[2], '| had:', (songs[i].get('released') or {}).get('year'),
              [arts[c['artist']]['name'] for c in songs[i]['credits']], sorted({y for y, _ in charts.get(i, ())})[:4], 'own' if own else '')  # fmt: skip
    print(len(L), 'originals')
    if 'write' not in sys.argv:
        return
    users = {}
    need = {m for _, _, j, own in L for m in j[5] + (own[5] if own else [])}
    for l in open(os.path.join(CACHE, 'lb_r.tsv'), encoding='utf-8'):
        m, _, u = l.rstrip('\n').split('\t')
        if m in need:
            users[m] = int(u)
    apple = shop({(norm(arts[a]['name']), k) for _, a, j, _ in L for k in keys(j[2])})
    early, look = {}, {(arts[a]['mb'], k): (i, a) for i, a, j, _ in L for k in keys(j[2])}
    for l in open(os.path.join(CACHE, 'dg_years.tsv'), encoding='utf-8'):
        m, k, y = l.rstrip('\n').split('\t')
        if x := look.get((m, k)):
            early[x] = min(int(y), early.get(x, 9999))
    for m, k, y, _ in lines('old_years.jsonl'):
        if x := look.get((m, k)):
            early[x] = min(y, early.get(x, 9999))
    new, turned = {}, {}
    for i, a, j, own in L:
        s, name, t = songs[i], arts[a]['name'], plain_title(j[2]).replace('’', "'")
        if key(t) == key(s['title']) and not other_take(s['title']):
            t = s['title']
        others = [norm(arts[c['artist']]['name']) for c in s['credits'] if c['artist'] != a]
        n = new_id('s', 'alone', a, key(t).replace(' ', ''))
        if n in songs:
            continue
        y = min(j[4], early.get((i, a), 9999))
        best, joint = at_deezer(name, re.sub(r'\s*[(\[].*$', '', t) or t, others)
        A = apple.get((norm(name), key(t)), [])
        mine = [x for x in A if norm(x[2]) == norm(name)]
        ours = [x for x in A if any(o in norm(x[2]) or o in norm(x[1]) for o in others)]
        m = {'song': n, 'mb': j[5][0]}
        if mine:
            x = min(mine, key=lambda x: (abs(int((x[4] or '9999')[:4]) - y) > 1, A.index(x)))
            m.update({k: v for k, v in (('ap', x[0]), ('art', art_ref(x[7])), ('prev', prev_ref(x[6]))) if v})
        if best:
            m['dz'] = best['id']
            if best['album'].get('md5_image'):
                m.setdefault('art', 'dz:' + best['album']['md5_image'])
        m['pop'] = max(fame(best['rank'] if best else 0, max(users.get(x, 0) for x in j[5]), j[3]), 8)
        had = media[i]
        for f in ('g', 'b'):
            if had.get(f):
                m[f] = had[f]
        # the duet keeps what is its own
        if had.get('mb') in j[5]:
            had.pop('mb')
            if own:
                had['mb'] = own[5][0]
        if had.get('ap') in {x[0] for x in mine}:
            for f in ('ap', 'prev', 'art'):
                had.pop(f, None)
            if ours:
                x = ours[0]
                had.update({k: v for k, v in (('ap', x[0]), ('art', art_ref(x[7])), ('prev', prev_ref(x[6]))) if v})
        if best and had.get('dz') == best['id']:
            had.pop('dz')
        if joint and not had.get('dz'):
            had['dz'] = joint['id']
            if joint['album'].get('md5_image'):
                had.setdefault('art', 'dz:' + joint['album']['md5_image'])
        for f in ('sp', 'yt', 'y2'):
            had.pop(f, None)
        if own or joint:
            had['pop'] = max(8, fame(joint['rank'] if joint else 0, max((users.get(x, 0) for x in own[5]), default=0) if own else 0, own[3] if own else 0))  # fmt: skip
        new[n] = {
            'id': n,
            'title': t,
            'credits': [{'artist': a, 'role': 'main'}],
            'released': {'year': y, 'source': 'musicbrainz'},
            **{k: s[k] for k in ('genre', 'genre_basis') if k in s},
            'added': 'catalogue',
        }
        media[n] = m
        turned[i] = n, y, (s.get('released') or {}).get('year', 0)
        print(m['pop'], had.get('pop'), y, name, '-', t, 'Apple' if 'ap' in m else '', 'Deezer' if 'dz' in m else '', '| the duet:', 'own Apple' if 'ap' in had else '', 'own Deezer' if 'dz' in had else '')  # fmt: skip
    songs.update(new)

    # ---- duets whose original had a song of its own already ----
    alone = {}
    for i, s in songs.items():
        if len(s.get('credits', ())) == 1:
            for k in keys(s['title']):
                alone.setdefault((s['credits'][0]['artist'], k), i)
    for i in charts:
        s = songs[i]
        y = (s.get('released') or {}).get('year', 0)
        if i in turned or len(s['credits']) < 2 or not any(z <= y - 2 for z, _ in charts[i]):
            continue
        for c in s['credits']:
            for k in keys(s['title']):
                o = alone.get((c['artist'], k))
                z = (songs[o].get('released') or {}).get('year', 9999) if o else 9999
                if z <= y - 2:
                    turned.setdefault(i, (o, z, y))

    # ---- the places in charts and lists that were meant for the original ----
    moved = 0
    for p in glob.glob(os.path.join(REPO, 'data/links/**/*.json'), recursive=True):
        R = [json.loads(l.rstrip().rstrip(',')) for l in open(p, encoding='utf-8') if l.startswith('{')]
        hit = 0
        for r in R:
            if (x := turned.get(r.get('song'))) and r.get('scope'):
                kind, *_, y = r['scope'].split(':')
                y = int(y[:4]) + (9 if y.endswith('s') else 0) if kind == 'c' and y[:4].isdigit() else 0
                if kind != 'c' and r['scope'] not in REMIXES or kind == 'c' and y < x[2] - 1:
                    print('  ', r['scope'], r.get('role'), songs[r['song']]['title'], '->', x[1])
                    r['song'] = x[0]
                    hit += 1
        if hit:
            moved += hit
            dump(p, R)
    print(len(new), 'songs added,', moved, 'places moved')
    for d, recs, f in (('songs', songs, 'id'), ('media', media, 'song')):
        B = collections.defaultdict(list)
        for r in recs.values():
            B[r[f][2]].append(r)
        for b, R in B.items():
            dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))


if __name__ == '__main__':
    sound() if 'sound' in sys.argv else main()
