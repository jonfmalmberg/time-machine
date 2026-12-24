"""Puts back songs that an earlier commit had and a rebuild lost, as far as MusicBrainz knows them as that artist's. An artist who loses his
number at Apple in step 5 loses Apple's list of his songs with it, and 20,451 songs went that way on 23 December 2026 before anyone saw it.

python3 35_put_back.py COMMIT [--least=30]            says what would come back; --least takes only songs at least that well known
python3 35_put_back.py COMMIT [--least=30] --write

An artist who is gone altogether comes back with his songs. A song stays away when it is here under another title, when it is another take, and when no
sound is known for it. Run after step 33, then steps 33 and 34 once more. `python3 tests/data.py` says when a rebuild has lost songs."""

import collections, importlib, json, random, subprocess, sys

from common import CACHE, NOTE, REPO, dump, key, keys, norm, other_take, rows

twins, famous = importlib.import_module('33_twins'), importlib.import_module('31_famous_artists')
WRITE = '--write' in sys.argv
COMMIT = next((a for a in sys.argv[1:] if a[0] != '-'), None) or sys.exit(__doc__)
LEAST = int(next((a[8:] for a in sys.argv if a.startswith('--least=')), 0))
git = lambda *a: subprocess.run(['git', *a], cwd=REPO, capture_output=True, text=True, check=True).stdout


def then(folder):
    for f in git('ls-tree', '-r', '--name-only', COMMIT, folder).split():
        for l in git('show', f'{COMMIT}:{f}').splitlines():
            if l.startswith('{'):
                yield json.loads(l.rstrip(','))


moved = json.load(open(f'{REPO}/data/moved.json', encoding='utf-8'))
songs = {s['id']: s for s in rows('data/songs/*.json')}
arts = {a['id']: a for a in rows('data/artists/*.json')}
media = {m['song']: m for m in rows('data/media/*.json')}
number = {mb: v[0] for mb, v in json.load(open(f'{CACHE}/c1_artists.json')).items()}
flat = lambda t: t.replace(' ', '')
have = collections.defaultdict(set)
for s in songs.values():
    for c in s['credits']:
        have[c['artist']] |= {flat(x) for x in keys(s['title'])}

names = {norm(x) for a in arts.values() for x in (a['name'], a.get('alias') or '', *(a.get('also') or ())) if x}
numbers_of = {a['mb'] for a in arts.values() if a.get('mb')}
gone = {
    a['id']: a
    for a in then('data/artists/')
    if a['id'] not in arts
    and a['id'] not in moved['artists']
    and a.get('mb')
    and a['mb'] not in numbers_of
    and norm(a['name']) not in names
}
all_arts = {**gone, **arts}

n, found, need = collections.Counter(), [], collections.defaultdict(set)
for s in then('data/songs/'):
    if s['id'] in songs or s['id'] in moved['songs']:
        continue
    n['lost'] += 1
    t = s['title']
    m, k = twins.SHAPE.match(t), key(t)
    credits = [
        {**c, 'artist': c['artist'] if c['artist'] in all_arts else moved['artists'].get(c['artist'])}
        for c in s['credits']
    ]
    if s.get('added') != 'catalogue':
        n['not from a catalogue'] += 1
    elif other_take(t) or NOTE.search(t) or famous.PIECE.search(t) or m and twins.TAKE.search(m[2]):
        n['another take'] += 1
    elif not credits or not all(c['artist'] for c in credits):
        n['artist gone'] += 1
    elif (
        any(flat(x) in have[credits[0]['artist']] for x in keys(t))
        or m
        and flat(key(m[1])) in have[credits[0]['artist']]
    ):
        n['here under another title'] += 1
    elif all_arts[credits[0]['artist']].get('mb') not in number:
        n['not at MusicBrainz'] += 1
    else:
        a = number[all_arts[credits[0]['artist']]['mb']]
        found.append(({**s, 'credits': credits}, a, k))
        need[a].add(k)

known = set()
for l in open(f'{CACHE}/c2_titles.jsonl', encoding='utf-8'):
    a = int(l[1 : l.index(',')])
    if a in need:
        k = json.loads(l)[1]
        if k in need[a]:
            known.add((a, k))
was = {m['song']: m for m in then('data/media/')}
sound = lambda i: was.get(i, {}).get('prev') or was.get(i, {}).get('dz')
pop = lambda s: was.get(s['id'], {}).get('pop', 0)
n['title not known there'] = sum((a, k) not in known for _, a, k in found)
back = sorted((s for s, a, k in found if (a, k) in known and pop(s) >= LEAST and sound(s['id'])), key=lambda s: -pop(s))
n['back'] = len(back)
print(dict(n))
random.seed(2)
for s in back[:50] + random.sample(back, min(60, len(back))):
    print(
        pop(s),
        ', '.join(all_arts[c['artist']]['name'] for c in s['credits']),
        '|',
        s['title'],
        (s.get('released') or {}).get('year'),
    )

numbers = 0
for a in then('data/artists/'):
    b = arts.get(a['id'])
    if b and a.get('apple') and not b.get('apple') and a.get('mb') == b.get('mb'):
        b['apple'] = a['apple']
        numbers += 1
print(
    'numbers at Apple back',
    numbers,
    '| artists back',
    len({c['artist'] for s in back for c in s['credits']} - arts.keys()),
)

if WRITE:
    seen = set()
    for s in back:
        q = (s['credits'][0]['artist'], key(s['title']))
        if q not in seen:
            seen.add(q)
            songs[s['id']] = s
            media[s['id']] = was[s['id']]
            for c in s['credits']:
                arts.setdefault(c['artist'], all_arts[c['artist']])
    for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
        by = collections.defaultdict(list)
        for r in recs.values():
            by[r[f][2]].append(r)
        for b, L in by.items():
            dump(f'{REPO}/data/{d}/{b}.json', sorted(L, key=lambda r: r[f]))
    print('now', len(songs), 'songs')
