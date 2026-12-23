"""When songs of the 78 rpm age were first recorded. MusicBrainz often knows them by a later album only. Two sources say better: the
dates of recording sessions that MusicBrainz keeps with some recordings, and the Internet Archive's collection of 78s, which has the year
of about 160,000 sides (seventeen questions, asked once). Writes old_years.jsonl: [MusicBrainz artist, title key, year, source].
Run after step 10 and before step 20, which takes the year when it is two or more earlier than the one it has.

Needs three tables of the full MusicBrainz export that no other step uses: l_artist_recording, l_place_recording, l_area_recording."""

import collections, os, urllib.error, urllib.parse, urllib.request

from common import *

os.chdir(CACHE)
AGENT = {'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'}
UNTIL = 1965


def fetch():
    q = {'q': 'collection:78rpm AND year:[1890 TO 1965]', 'fields': 'title,creator,year', 'count': 10000}
    n, cursor, out = 0, None, []
    while True:
        u = 'https://archive.org/services/search/v1/scrape?' + urllib.parse.urlencode(
            {**q, **({'cursor': cursor} if cursor else {})}
        )
        for tries in range(6):
            try:
                j = json.load(urllib.request.urlopen(urllib.request.Request(u, headers=AGENT), timeout=180))
                break
            except (urllib.error.URLError, ValueError, TimeoutError) as e:
                print('again', str(e)[:80], flush=True)
                time.sleep(int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 20 * (tries + 1)))
        for r in j['items']:
            c, y = r.get('creator') or [], r.get('year')
            y = y[0] if isinstance(y, list) else y
            if r.get('title') and c and y:
                t = r['title'] if isinstance(r['title'], str) else r['title'][0]
                out.append([t, c if isinstance(c, list) else [c], int(y)])
        cursor = j.get('cursor')
        print(len(out), 'of', j.get('total'), flush=True)
        if not cursor:
            break
        time.sleep(2)
    with open('old_records.jsonl', 'w', encoding='utf-8') as g:
        g.writelines(json.dumps(x, ensure_ascii=False) + '\n' for x in out)


if not os.path.exists('old_records.jsonl'):
    fetch()

KEEP = json.load(open('c1_artists.json'))
gid = {v[0]: m for m, v in KEEP.items()}
OLD = {}


def told(m, k, y, by):
    if 1890 <= y <= UNTIL and y < OLD.get((m, k), (9999,))[0]:
        OLD[(m, k)] = (y, by)


# 1. recording sessions
WHO = set('performer instrument vocal conductor recording'.split()) | {
    'performing orchestra',
    'chorus master',
    'producer',
}
kind = {}
for l in open(DUMP + 'link_type', encoding='utf-8'):
    r = l.split('\t')
    if r[5] == 'recording' and ((r[4] == 'artist' and r[6] in WHO) or r[6] in ('recorded at', 'recorded in')):
        kind[r[0]] = 1
year = {}
for l in open(DUMP + 'link', encoding='utf-8'):
    r = l.split('\t', 9)
    y = r[2] if r[2] != '\\N' else r[5]
    if r[1] in kind and y != '\\N' and 1890 <= int(y) <= UNTIL:
        year[r[0]] = int(y)
print('dated links', len(year), flush=True)
rec = {}
for t in ('l_artist_recording', 'l_place_recording', 'l_area_recording'):
    for l in open(DUMP + t, encoding='utf-8'):
        r = l.split('\t', 4)
        y = year.get(r[1])
        if y:
            i = int(r[3])
            rec[i] = min(y, rec.get(i, 9999))
print('recordings with a session', len(rec), flush=True)
titles = collections.defaultdict(dict)  # name of an artist -> the artist and the titles that are theirs
for j in lines('c2_titles.jsonl'):
    m = gid.get(j[0])
    if not m:
        continue
    y = min((rec[i] for i in j[6] if i in rec), default=0)
    if y:
        told(m, j[1], y, 'musicbrainz')
print('titles dated by a session', len(OLD), flush=True)

# 2. the records themselves
BAND = re.compile(
    r"(?:'s)?\s+(?:(?:and|with|y|et|och|mit|og|e) )?(?:(?:his|her|the|su|sus|seu|son|ses|hans|sein|seine|seinem) )?"
    r'(?:famous |jazz ?|dance |royal |original )*'
    r'(?:orchestra|orch|orchester|orkester|orquesta|band|big band|trio|quartet|quartette|quintet|sextet|ensemble|combo|chorus|gang)\b.*$'
)
short = lambda n: BAND.sub('', n).strip() or n
side = collections.defaultdict(dict)
for t, C, y in lines('old_records.jsonl'):
    t = re.sub(r'^\s*\d{4} hits archive\s*:?\s*|\s*\([^)]*(?:recorded|version|take)[^)]*\)', '', t, flags=re.I)
    t = re.sub(r'^["“\'‘]+|["”\'’]+$', '', t)
    n = norm(C[0])
    for x in {n, short(n)}:
        for q in {core(t), core(re.sub(r'\s+[-–]\s+.*$', '', t))}:
            if len(x) > 3 and q and y < side[x].get(q, 9999):
                side[x][q] = y
print('performers on 78s', len(side), flush=True)
names = {m: {norm(v[1])} for m, v in KEEP.items()}
num = {v[0]: m for m, v in KEEP.items()}
for l in open(DUMP + 'artist_alias', encoding='utf-8'):
    r = l.split('\t', 7)
    m = num.get(int(r[1]))
    if m and r[6] != '2':
        names[m].add(norm(r[2]))
bearers = collections.Counter(x for N in names.values() for x in {y for n in N for y in (n, short(n))})
mine = {m: [x for x in {y for n in N for y in (n, short(n))} if x in side] for m, N in names.items()}
n = 0
for j in lines('c2_titles.jsonl'):
    m = gid.get(j[0])
    for x in mine.get(m, ()):
        y = side[x].get(j[1])
        if y and bearers[x] < 4:
            told(m, j[1], y, 'archive')
            n += 1
print('titles found on a dated 78', n)
with open('old_years.jsonl', 'w', encoding='utf-8') as g:
    g.writelines(json.dumps([m, k, y, by], ensure_ascii=False) + '\n' for (m, k), (y, by) in OLD.items())
print('written', len(OLD), collections.Counter(by for _, by in OLD.values()))
