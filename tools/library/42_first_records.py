"""The first records: songs recorded before 1926, whole, from the Internet Archive. In the United States a recording is free a hundred years
after it came out, so on 1 January 2027 those of 1926 join them (set LAST to 1926 then and run the step again). The Archive has some
66,000 sides of that age, which libraries and collectors copied from the shellac. Those that MusicBrainz knows too, under the same artist
and title, come into the library: they have been thought worth publishing again, and two catalogues agree on who plays. A song that is
here already gets the Archive's recording as one more way to hear it.

    python3 42_first_records.py ask        the list of sides (seven questions), then the files of the chosen ones, to ia_sides.json and
                                           ia_said.json
    python3 42_first_records.py            says what it would add
    python3 42_first_records.py --write    after it: 25_whole_songs.py write

The address of a sound is https://archive.org/download/ and what `ia` in data/media/ says."""

import array, collections, concurrent.futures as cf, json, re, sys, time, urllib.parse, urllib.request
from common import *
from styles import Styles
from add_artists import clean, flat, titles

LAST = 1925
SIDES, FILES = os.path.join(CACHE, 'ia_sides.json'), os.path.join(CACHE, 'ia_said.json')
AGENT = {'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'}
RATE = Rate(3)
# "John McCormack, tenor with orchestra" is John McCormack, and "Dardanella - Fox Trot" is Dardanella.
VOICE = re.compile(
    r'[,;(]?\s*\b(?:tenor|soprano?|baritone?|bass|contralto|alto|mezzo[- ]soprano|violin(?:ist)?|piano|comedian|with orchestra|avec|mit)\b.*$',
    re.I,
)
SORT = re.compile(
    r'\s*[\-–(\[;:]+\s*(?:fox[- ]?trot|one[- ]?step|two[- ]?step|waltz|march|tango|foxtrot|shimmy|medley|novelty|comic|descriptive|ballad|'
    r'introducing|intro\b|from|take \d|part \d|\d{4})[^()\[\]]*[)\]]?\s*$',
    re.I,
)
# Where MusicBrainz does not know where a player is from: these made their records in the United States, with bands and singers of theirs.
AMERICAN = re.compile(
    r'victor|columbia|edison|brunswick|okeh|gennett|emerson|vocalion|cameo|perfect|paramount|banner|regal|zon-?o-?phone|operaphone|'
    r'little wonder|aeolian|lyric|black swan|starr|federal|arto|cardinal|claxtonola|harmony|domino|oriole|puritan|puretone|lincoln|grey gull|'
    r'path[eé] (?:actuelle|freres|frères)|talk-?o-?photo|busy bee|leeds|american|globe|medallion|triangle|clover|bell|national',
    re.I,
)
# How the Archive files a side, in the words our genres go by. What it calls popular music is the pop of its country and year.
KINDS = {
    'popular music': 'pop', 'fox trot': 'pop', 'one step': 'pop', 'dance': 'pop', 'novelty': 'pop', 'sheet music': 'pop', 'comic song': 'pop',
    'oldtime': 'early country', 'old time': 'early country', 'country': 'early country', 'traditional country': 'early country',
    'ragtime jazz and more': 'jazz', 'blues': 'early blues', 'hawaiian': 'hawaiian slack key and steel guitar', 'musical theater': 'musical theatre',
    'march': '', 'acoustic': '', 'acoustic recording': '', 'late acoustic': '', 'electric': '', 'electrical recording': '',
}  # fmt: skip
SPIRITUAL = re.compile(r'jubilee|tuskegee|hampton|dinwiddie|fisk|southern four|roland hayes', re.I)
KNOWN_AS = {'pop': 'tin pan alley'}  # in the United States of those years: the songs of the publishers in New York
# Songs that mock a people by the names of that time were a large part of the first records. They are not music anybody asks this site for.
INSULT = re.compile(
    r'\b(?:n[i1]gg\w*|coons?|dark(?:y|ey|ies|eys)|pickanin\w*|piccanin\w*|chinks?|chinam[ae]n|ching|japs?|sheen(?:y|ies)|dagos?|wops?|'
    r'mammy.s (?:little )?(?:coal|pumpkin)\w*|sambo|rastus|alabama coon|zulu|hottentot|injuns?|squaws?|redskins?|bandanna|hebrew|yid|cannibal)\b',
    re.I,
)
# Statesmen, actors and storytellers made records too, and some sides are filed under who wrote them. This is a site of music and of those
# who play it.
SPOKEN = re.compile(r'\b(?:speech|spoken|monolog(?:ue)?|recitation|address|sermon|talking|oration|politic\w*)\b', re.I)
SPEAKERS = re.compile(
    r'william jennings bryan|thomas (?:a\.? )?edison|\btaft\b|roosevelt|cal stewart|uncle josh|digby bell|len spencer|nat wills|will rogers|roy atwell|monroe silver|joe hayman|fred duprez|'
    r'sarah bernhardt|harry e\. humphrey|gilbert girard|kipling|irving berlin|ket[eè]lbey|julian rose',
    re.I,
)
PRODIGIES = re.compile(r'heifetz|черкасский|cherkassky|elman|menuhin|novaes|flagstad', re.I)
# "John Kirby and His Orchestra", "Swing and Sway With Sammy Kaye": the one who leads.
LEADS = re.compile(
    r'^(?:swing and sway with )?(.+?)(?:[’\']s?)?(?: (?:(?:and|&|with) (?:his|her|the)|y su|et son) .+)?$', re.I
)
# Whoever wrote the music stands beside whoever plays it, and MusicBrainz files the music of the concert hall under him.
WROTE = re.compile(r'\b(?:composer|songwriter|lyricist|librettist)\b', re.I)


def one(x):
    return x if isinstance(x, list) else [x] if x else []


def get(u):
    for i in range(6):
        RATE.wait()
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=AGENT), timeout=180))
        except (OSError, ValueError) as e:
            time.sleep(int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 10 * (i + 1)))


def sides():
    q = {'q': f'collection:78rpm AND year:[1890 TO {LAST}] AND mediatype:audio', 'count': 10000}
    q['fields'] = 'identifier,title,creator,year,downloads,subject'
    out, cursor = [], None
    while True:
        j = get(
            'https://archive.org/services/search/v1/scrape?'
            + urllib.parse.urlencode({**q, **({'cursor': cursor} if cursor else {})})
        )
        for r in j['items']:
            if r.get('title') and r.get('creator') and one(r.get('year')):
                out.append(
                    [
                        r['identifier'],
                        one(r['title'])[0],
                        one(r['creator']),
                        int(one(r['year'])[0]),
                        r.get('downloads') or 0,
                        one(r.get('subject')),
                    ]
                )
        cursor = j.get('cursor')
        print(len(out), 'of', j.get('total'), flush=True)
        if not cursor:
            json.dump(out, open(SIDES, 'w', encoding='utf-8'), ensure_ascii=False)
            return


def players(c):
    """The names a side may be filed under, from the first of its makers: the others wrote it."""
    x = VOICE.sub('', c[0]).strip(' .,;')
    if re.match(r'^[^,]+, [^,]+$', x):
        x = ' '.join(reversed(x.split(', ')))
    return [
        y
        for y in dict.fromkeys([x, *re.split(r'\s+(?:and|&|with|et|und|e|y|assisted by)\s+|/|;', x)])
        if len(flat(y)) > 3
    ]


def chosen():
    """The songs both catalogues know: {(MusicBrainz number, title key): {title, year, sides: [identifier], id, who}}."""
    L = [r for r in json.load(open(SIDES, encoding='utf-8')) if r[3] <= LAST]
    want = {flat(n) for r in L for n in players(r[2])}
    hit, rec = collections.defaultdict(set), {}
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 14)
        if not WROTE.search(r[13]):
            for x in (r[2], ' '.join(reversed(r[3].split(', ')))):
                if flat(x) in want:
                    hit[flat(x)].add(int(r[0]))
    for l in open(DUMP + 'artist_alias', encoding='utf-8'):
        r = l.split('\t', 3)
        if flat(r[2]) in want:
            hit[flat(r[2])].add(int(r[1]))
    H = set().union(*hit.values())
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        n = int(l.split('\t', 1)[0])
        if n in H:
            r = (l.rstrip('\n').split('\t') + [''] * 4)[:8]
            born = int(r[4]) if r[4].isdigit() else 0
            if born <= 1912 and not r[2].startswith('['):
                rec[n] = {
                    'mb': r[1],
                    'cc': r[3].split('-')[0],
                    'name': r[2],
                    'names': {r[2]},
                    'person': r[6] == '1',
                    'born': born,
                    'ended': int(r[5]) if r[5].isdigit() else 0,
                }
    T, out = titles(set(rec)), {}
    for i, title, c, y, d, subject in L:
        t = title
        while SORT.sub('', t) not in ('', t):
            t = SORT.sub('', t)
        best = None
        for n in {n for p in players(c) for n in hit.get(flat(p), ()) if n in T}:
            for k in keys(clean(t)):
                x = T[n].get(k.replace(' ', ''))
                if x and (not best or x[1] > best[2][1]):
                    best = n, k.replace(' ', ''), x
        if best:
            n, k, x = best
            rec[n]['names'] |= {p for p in players(c) if n in hit.get(flat(p), ())}
            o = out.setdefault(
                (n, k),
                {'title': x[0], 'year': y, 'known': x[1], 'id': x[3], 'sides': [], 'who': rec[n], 'subject': set()},
            )
            o['year'] = min(o['year'], y, *([x[2]] if x[2] >= 1890 else []))
            o['sides'].append([i, d])
            o['subject'] |= {s for s in subject if len(s) < 40}
    # a date somebody mistyped: whoever leads was a child, or nobody else recorded that title until ten years later
    lead = {i: flat(LEADS.match(o['who']['name'])[1]) for i, o in out.items() if not o['who']['person']}
    births, first, by, Y = collections.defaultdict(list), {}, collections.defaultdict(set), array.array('H')
    credit, began = (
        {},
        {},
    )  # and the first year of anything an artist played, where MusicBrainz knows the record itself and not a reissue
    N = {n for n, _ in out}
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        if int(r[2]) in N:
            credit.setdefault(r[0], int(r[2]))
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = l.rstrip('\n').split('\t')
        if len(r) > 6 and r[6] == '1' and r[4].isdigit() and int(r[4]) and flat(r[2]) in set(lead.values()):
            births[flat(r[2])].append(int(r[4]))
    Y.frombytes(open(os.path.join(CACHE, 'rec_year.bin'), 'rb').read())
    T = {k for _, k in out}
    for l in open(DUMP + 'recording', encoding='utf-8'):
        r = l.split('\t', 4)
        y = Y[int(r[0])]
        if y >= 1890 and (a := credit.get(r[3])):
            began[a] = min(y, began.get(a, y))
        if 1890 <= y <= 1960 and (k := key(r[2]).replace(' ', '')) in T:
            first[k] = min(y, first.get(k, y))
            by[k].add(r[3])
    for i, o in out.items():
        b, w = births.get(lead.get(i)), o['who']
        o['doubt'] = bool(
            b
            and min(b) > o['year'] - 17
            or w['person']
            and w['born'] > o['year'] - 18
            and not PRODIGIES.search(w['name'])
            or not w['person']
            and w['born'] > o['year']
            or began.get(i[0], 9999) <= 1950
            and o['year'] < began[i[0]] - 9
            or len(by[i[1]]) > 3
            and o['year'] < first[i[1]] - 9
        )
    for o in out.values():  # the Archive's own copies are cleaned and play evenly; then the one most people chose
        o['sides'].sort(key=lambda s: (not s[0].startswith('78_'), -s[1]))
    return out


def side(i):
    """One side as the Archive describes it: {files: [[name, seconds]] that a browser plays, the cleaned copy first, image: the photograph of
    its label, by: who performs, wrote: whether it names a writer, date, label, language, kind}."""
    j = get('https://archive.org/metadata/' + i)
    if not j:
        return None
    m, F = j.get('metadata') or {}, []
    for f in j.get('files', ()):
        if 'MP3' in (f.get('format') or '') and '64Kbps' not in f['format'] and not f['name'].startswith('_78_'):
            n = f.get('length') or '0'
            s = sum(float(x) * 60**k for k, x in enumerate(reversed(n.split(':')))) if re.match(r'^[\d:.]+$', n) else 0
            F.append([f['name'], round(s), 'restored' in f['name'].lower()])
    P = [
        f['name']
        for f in j.get('files', ())
        if f['name'].lower().endswith(('.jpg', '.jpeg')) and 'humb' not in f['name']
    ]
    image = min(P, key=lambda x: (not x.endswith('_itemimage.jpg'), 'label' not in x, len(x)), default='')
    d = ' '.join(one(m.get('description')))
    said = lambda w: re.sub(
        r'<[^>]+>', '', (re.search(rf'<b>{w}s?:</b>(.*?)</?(?:p|br|b)\b', d, re.S) or ['', ''])[1]
    ).strip()
    o = {
        'files': [x[:2] for x in sorted(F, key=lambda x: not x[2])],
        'image': image,
        'by': said('Performer'),
        'wrote': said('Writer'),
    }
    return o | {
        a: ' '.join(one(m.get(b)))[:80]
        for a, b in (('date', 'date'), ('label', 'publisher'), ('language', 'language'), ('kind', 'genre'))
    }


def main():
    KEPT = json.load(open(FILES, encoding='utf-8')) if os.path.exists(FILES) else {}
    if 'ask' in sys.argv and not os.path.exists(SIDES):
        sides()
    C = chosen()
    print(len(C), 'songs both the Archive and MusicBrainz know, by', len({n for n, _ in C}), 'artists', flush=True)
    if 'ask' in sys.argv:
        ask = [i for i in (o['sides'][0][0] for o in C.values()) if 'image' not in KEPT.get(i, ())]
        with cf.ThreadPoolExecutor(4) as ex:
            for n, (i, F) in enumerate(zip(ask, ex.map(side, ask))):
                if F is not None:
                    KEPT[i] = F
                if n % 200 == 199:
                    print(n + 1, 'of', len(ask), flush=True)
                    json.dump(KEPT, open(FILES, 'w', encoding='utf-8'), ensure_ascii=False)
        json.dump(KEPT, open(FILES, 'w', encoding='utf-8'), ensure_ascii=False)
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    mine, have, CS = (
        {a['mb']: i for i, a in arts.items() if a.get('mb')},
        {},
        {c['id'] for c in json.load(open(REPO + '/data/countries.json'))},
    )
    for i, s in songs.items():
        for c in s['credits']:
            for k in keys(s['title']):
                have.setdefault((c['artist'], k.replace(' ', '')), i)
    ST, n, added = Styles(REPO, rows('data/presence.json')), collections.Counter(), []
    for (_, k), o in C.items():
        said, w = KEPT.get(o['sides'][0][0]) or {'files': []}, o['who']
        F = [f for f in said['files'] if 45 <= f[1] <= 330]
        if INSULT.search(o['title']) or INSULT.search(w['name']):
            n['an insult'] += 1
            continue
        if w['ended'] and w['ended'] < o['year'] - 1 or w['born'] and w['person'] and w['born'] > o['year'] - 10:
            n['not alive then'] += 1
            continue
        if o['doubt']:
            n['with a doubtful date'] += 1
            print('doubt:', w['name'], '|', o['title'], '|', o['year'])
            continue
        if SPEAKERS.search(w['name']) or any(SPOKEN.search(x) for x in (*o['subject'], said.get('kind', ''))):
            n['spoken'] += 1
            print('spoken:', w['name'], '|', o['title'])
            continue
        if not F or len(said['files']) > 3:
            n['no file, or a whole collection'] += 1
            continue
        if said['wrote'] and not said['by'] or said['by'] and not any(flat(p) in flat(said['by']) for p in w['names']):
            n['under whoever wrote it'] += 1
            continue
        a, ia = mine.get(w['mb']), o['sides'][0][0] + '/' + F[0][0]
        # its sleeve is the label of the record itself: "ia:" and the side, and the name of the picture where it is not the usual one
        side_, image = o['sides'][0][0], said.get('image') or ''
        art = f'ia:{side_}' + ('' if image == side_ + '_itemimage.jpg' else '/' + image) if image else ''
        i = have.get((a, k)) if a else None
        if i:
            y = (songs[i].get('released') or {}).get('year')
            if y and y > LAST + 1:
                n['here, as a later recording'] += 1
                continue
            media[i]['ia'] = ia
            if art and not media[i].get('art'):
                media[i]['art'] = art
            if not y or y > 1930:
                songs[i]['released'] = {'year': o['year'], 'source': 'archive'}
                n['with a better year'] += 1
            n['here already'] += 1
            continue
        if not a:
            a = new_id('a', w['mb'])
            home = w['cc'] if w['cc'] in CS else ''
            if (
                not home
                and AMERICAN.search(said['label'])
                and said['language'].lower() in ('', 'english', 'eng', 'en', 'instrumental')
            ):
                home = 'US'
            arts[a] = {
                'id': a,
                'name': w['name'],
                'mb': w['mb'],
                **({'country': home} if home else {}),
                'added': 'asked',
            }
            arts[a] |= {f: w[f] for f in ('born', 'ended') if w[f]} | ({'person': True} if w['person'] else {})
            mine[w['mb']] = a
            n['artists'] += 1
        i = new_id('s', 'archive', a, k)
        cc = arts[a].get('country') or ''
        tags = [(KINDS.get(norm(s), s), 1) for s in {*o['subject'], said['kind']}]
        if SPIRITUAL.search(w['name']):
            tags = [('spirituals and work songs', 1)]
        plain = sorted({t for t in tags if t[0]})
        tags = [(KNOWN_AS.get(t, t) if cc == 'US' else t, n) for t, n in plain]
        g, b = ST.fine(tags, [], cc, o['year']), ST.broad(plain, [])
        songs[i] = {
            'id': i,
            'title': re.sub(r'\s*\[[^\]]*\]$', '', o['title']) or o['title'],
            'credits': [{'artist': a, 'role': 'main'}],
            'released': {'year': o['year'], 'source': 'archive'},
            'added': 'asked',
        }
        media[i] = {
            'song': i,
            'mb': o['id'],
            'pop': min(30, 8 + 2 * o['known']),
            'ia': ia,
            **({'art': art} if art else {}),
            **({'g': g} if g else {}),
            **({'b': b} if b else {}),
        }
        have[a, k] = i
        added.append(i)
        n[cc or 'nowhere'] += 1
    print(len(added), 'new songs;', dict(n.most_common()))
    print(sorted(collections.Counter(songs[i]['released']['year'] for i in added).items()))
    import random

    random.seed(3)
    for i in random.sample(added, min(70, len(added))):
        a = arts[songs[i]['credits'][0]['artist']]
        print(
            a.get('country'),
            a['name'],
            '|',
            songs[i]['title'],
            '|',
            songs[i]['released']['year'],
            media[i].get('g'),
            media[i].get('b'),
            media[i]['pop'],
        )
    if '--write' in sys.argv:
        for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
            B = collections.defaultdict(list)
            for r in recs.values():
                B[r[f][2]].append(r)
            for b, R in B.items():
                dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))


if __name__ == '__main__':
    main()
