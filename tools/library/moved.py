"""Writes data/moved.json: what became of the songs and artists that were published under another key, so that shared links, playlists
and hearts still open. Run after a change to the library and before the commit; it compares with what was committed before.

python3 tools/library/moved.py [commit ...]      default HEAD"""

import collections, json, os, subprocess, sys

from common import REPO, keys, norm, rows

git = lambda *a: subprocess.run(['git', *a], cwd=REPO, capture_output=True, text=True, check=True).stdout


def then(commit, folder):
    for f in git('ls-tree', '-r', '--name-only', commit, folder).split():
        for l in git('show', f'{commit}:{f}').splitlines():
            if l.startswith('{'):
                yield json.loads(l.rstrip(','))


path = os.path.join(REPO, 'data', 'moved.json')
moved = json.load(open(path)) if os.path.exists(path) else {'songs': {}, 'artists': {}}
arts = {a['id']: a for a in rows('data/artists/*.json')}
songs = {s['id']: s for s in rows('data/songs/*.json')}
names = lambda a: {norm(x) for x in [a.get('name'), a.get('alias'), *(a.get('also') or [])] if x}
by_name, by_mb = collections.defaultdict(list), {}
count = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
for a in arts.values():
    for n in names(a):
        by_name[n].append(a['id'])
    if a.get('mb'):
        by_mb[a['mb']] = a['id']
of = collections.defaultdict(dict)
titled = collections.defaultdict(list)
for s in songs.values():
    for k in keys(s['title']):
        titled[k].append(s['id'])
        for c in s['credits']:
            of[c['artist']].setdefault(k, s['id'])


def by_title(title, who):
    """The song of that title by one of the artists a joint name was made of: "Disco Lines & Tinashe" are two artists today."""
    W = f' {norm(who)} '
    for k in keys(title):
        for i in titled.get(k, ()):
            for c in songs[i]['credits']:
                for n in names(arts[c['artist']]):
                    if len(n) > (3 if n.isascii() else 1) and (f' {n} ' in W or len(W) > 6 and W in f' {n} '):
                        return i
    return None


def now(a):
    """Whom an artist of an earlier version is today: the same key, the same MusicBrainz artist, or the same name."""
    if a['id'] in arts:
        return [a['id']]
    if a.get('mb') in by_mb:
        return [by_mb[a['mb']]]
    return sorted({i for n in names(a) for i in by_name.get(n, ())}, key=lambda i: -count[i])


lost = []
for commit in sys.argv[1:] or ['HEAD']:
    A = {a['id']: a for a in then(commit, 'data/artists/')}
    for i, a in A.items():
        if i not in arts and (n := now(a)):
            moved['artists'][i] = n[0]
    for s in then(commit, 'data/songs/'):
        if s['id'] in songs:
            continue
        who = [n for c in s['credits'] if c['artist'] in A for n in now(A[c['artist']])]
        to = next((of[w][k] for w in who for k in keys(s['title']) if k in of[w]), None)
        to = to or by_title(s['title'], ' '.join(A[c['artist']]['name'] for c in s['credits'] if c['artist'] in A))
        if to:
            moved['songs'][s['id']] = to
        elif s['id'] not in moved['songs']:  # step 33 may have said where it went
            lost.append(s['title'])
for kind, L in (('songs', songs), ('artists', arts)):  # one that moved twice points at where it is now
    M = moved[kind]
    for k in list(M):
        for _ in range(9):
            if M[k] in L or M[k] not in M:
                break
            M[k] = M[M[k]]
        if k in L or M[k] not in L:
            del M[k]
    moved[kind] = dict(sorted(M.items()))
json.dump(moved, open(path, 'w', encoding='utf-8'), indent=0)
print(
    'moved:',
    len(moved['songs']),
    'songs and',
    len(moved['artists']),
    'artists; without a successor',
    len(lost),
    lost[:20],
)
