"""When and where an artist was born and died, who was in a band and when, and who belongs to whose family, out of MusicBrainz (public domain).

    python3 52_artist_facts.py            counts, and shows some
    python3 52_artist_facts.py write      writes data/people/

A record: {"artist", "born": "1917-10-04", "in": town, "died", "at": town, "members": [[name, our artist or "", from, to]], "bands": [the same],
"kin": [[what the other is to them, our artist, "m", "f" or ""]]}. A band has "born" and "in" for when and where it began, and "died" for its end. Of a family
only those are named who make music themselves and are in the library: the others are nobody's business."""

import collections, os, sys
from common import *

FAMILY = {  # link type: what the second is to the first, and the first to the second
    'parent': ('child', 'parent'),
    'sibling': ('sibling', 'sibling'),
    'married': ('spouse', 'spouse'),
    'teacher': ('pupil', 'teacher'),
}


def date(y, m, d):
    """As much of a day as is known: 1917-10-04, 1917-10 or 1917. The boys' choir of Regensburg is of 0975."""
    if y == '\\N' or int(y) < 1:
        return ''
    return f'{int(y):04}' + (f'-{int(m):02}' + (f'-{int(d):02}' if d != '\\N' else '') if m != '\\N' else '')


def main():
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    ours = {r['mb']: a for a, r in arts.items() if r.get('mb')}
    town, sort, up = {}, {}, {}
    for l in open(DUMP + 'area', encoding='utf-8'):
        r = l.split('\t', 4)
        town[r[0]], sort[r[0]] = r[2], r[3]
    for l in open(DUMP + 'l_area_area', encoding='utf-8'):
        r = l.split('\t', 4)
        up.setdefault(r[3], []).append(r[2])

    def city(i):
        """The town a quarter belongs to: somebody died in New York, not in "Upper West Side"."""
        for _ in range(4):
            if sort.get(i) != '5':
                break
            i = next((u for u in up.get(i, ()) if sort.get(u) in ('3', '4', '5')), None) or i
        return town.get(i, '')

    num, out, sex = {}, {}, {}
    for l in open(DUMP + 'artist', encoding='utf-8'):
        i, gid, rest = l.split('\t', 2)
        a = ours.get(gid)
        if not a:
            continue
        r = rest.rstrip('\n').split('\t')
        num[i] = a
        sex[i] = {'1': 'm', '2': 'f'}.get(r[10], '')
        born, died = date(*r[2:5]), date(*r[5:8])
        if died and died[:4] < born[:4]:
            died = ''
        out[a] = {k: v for k, v in (('born', born), ('in', city(r[15])), ('died', died), ('at', city(r[16]))) if v}
    kind = {}
    for l in open(DUMP + 'link_type', encoding='utf-8'):
        r = l.split('\t')
        if r[4] == r[5] == 'artist':
            kind[r[0]] = r[6]
    want = {k for k, n in kind.items() if n in FAMILY or n == 'member of band'}
    link = {}
    for l in open(DUMP + 'link', encoding='utf-8'):
        r = l.split('\t', 10)
        if r[1] in want:
            link[r[0]] = (kind[r[1]], date(*r[2:5])[:4], date(*r[5:8])[:4])
    L, need = [], set()
    for l in open(DUMP + 'l_artist_artist', encoding='utf-8'):
        r = l.rstrip('\n').split('\t')
        k = link.get(r[1])
        if k and (r[2] in num or r[3] in num):
            L.append((k, r[2], r[3], int(r[6]) if r[6].isdigit() else 0))
            need |= {r[2], r[3]}
    name = {i: arts[a]['name'] for i, a in num.items()}
    for l in open(DUMP + 'artist', encoding='utf-8'):
        i, _, n, _ = l.split('\t', 3)
        if i in need and i not in name:
            name[i] = n
    M, B, K = collections.defaultdict(dict), collections.defaultdict(dict), collections.defaultdict(dict)
    for (n, a, z), x, y, order in L:
        if n == 'member of band':
            # somebody who left and came back is there from the first year to the last
            for T, me, other in ((M, y, x), (B, x, y)):
                if me in num:
                    o = T[num[me]].get(other)
                    s = [w for w in (a, o and o[0]) if w]
                    e = '' if o and not o[1] or not z else max(z, o[1] if o else z)
                    T[num[me]][other] = (min(s) if s else '', e, order)
        else:
            for me, other, w in ((x, y, FAMILY[n][0]), (y, x, FAMILY[n][1])):
                if me in num:
                    K[num[me]].setdefault(other, w)
    say = lambda i: [name.get(i, ''), num.get(i, '')]
    for a, r in out.items():
        for f, T in (('members', M), ('bands', B)):
            if T.get(a):
                r[f] = [
                    [*say(i), s, e]
                    for i, (s, e, o) in sorted(T[a].items(), key=lambda x: (x[1][0] or '9999', x[1][2], x[0]))
                    if name.get(i)
                ][:24]
        if K.get(a):
            kin = [
                [w, num[i], sex[i]]
                for i, w in sorted(K[a].items(), key=lambda x: (x[1], x[0]))
                if i in num and num[i] != a
            ]
            if kin:
                r['kin'] = kin[:12]
    return arts, {a: r for a, r in out.items() if r}


if __name__ == '__main__':
    arts, out = main()
    print(
        len(out),
        'artists;',
        {f: sum(1 for r in out.values() if f in r) for f in ('born', 'in', 'died', 'at', 'members', 'bands', 'kin')},
    )
    by = {r['name']: a for a, r in arts.items()}
    for n in (
        'Violeta Parra',
        'ABBA',
        'The Beatles',
        'John Lennon',
        'Los Jaivas',
        'Fela Kuti',
        'Ravi Shankar',
        'Björk',
        'Teresa Teng',
        'Marvin Gaye',
    ):
        a = next((a for a, r in arts.items() if n in (r['name'], r.get('alias')) and a in out), None)
        print(n, json.dumps(out.get(a), ensure_ascii=False)[:700])
    if 'write' in sys.argv:
        D = os.path.join(REPO, 'data/people')
        os.makedirs(D, exist_ok=True)
        for f in os.listdir(D):
            os.remove(os.path.join(D, f))
        T = collections.defaultdict(list)
        for a, r in out.items():
            T[a[2]].append({'artist': a, **r})
        for b, R in T.items():
            dump(f'{D}/{b}.json', sorted(R, key=lambda r: r['artist']))
