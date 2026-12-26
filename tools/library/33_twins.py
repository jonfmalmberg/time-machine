"""One song under two titles becomes one: "Sweet Dreams" is "Sweet Dreams (Are Made of This)", and "Ice Ice Baby (re-recorded)" gives way
to the record everyone knows. The catalogues keep every pressing, mix and spelling apart, so the best known songs stood twice.

    python3 33_twins.py ask        asks Deezer who is on a recording that stands twice, or that stands under a name two artists have
    python3 33_twins.py            says what it would join
    python3 33_twins.py --write
    python3 33_twins.py bands --write    only the last of the rules, for a library that step 41 has already been through

It compares the songs of one artist, "T (X)" with "T". When X says that this is another take, T stays. Otherwise X is the rest of the name or
the name of a mix, and the better known of the two stays, and what it lacks (sound, video, artwork, an earlier year) comes from the other. Two that lie
more than three years apart are left alone unless one is far better known, because then they may be two songs. A title in its own script with its
reading beside it is the same song as the reading, and so is one whose reading a catalogue gives, and a band's record is not also one by its singer. Two songs with one number at Deezer are one
recording, and it belongs to everyone Deezer names on it. Artists who stand twice become one first, by the words of their names or by hand
(data/same_artist.json). Chart places, genre lists and courses follow, and data/moved.json remembers the old key of everything that was
published before. Run after step 32."""

import collections, concurrent.futures, glob, json, os, re, subprocess, sys
from common import *
from rapidfuzz import fuzz
from roman import bones, bones_of, loose, plain, script

WRITE = '--write' in sys.argv
BANDS = 'bands' in sys.argv
TAKE = re.compile(
    r're-?\s?record|re-?\s?work|\brework|re-?fix|bootleg|sing-?\s?along|shuffle|revisit|reconstruct|re-?load|re-?mi?x|rem/x|remake|revamp|re-?interpret|'
    r're-?imagin|re-?anima|re-?strung|re-?rub|re-?edit|re-?touch|re-?con|mixx|\bmi(?:x|xe|xes)\b|mix\b|ultimix|\bvip\b|\bdub\b|dub\b|\brub\b|\brmx\b|\bcut\b|piano|'
    r'strings?\b|symphon|orchest|\bep\b|\bversi|\bver\b|версия|верс|инструментал|版|\bsped|\bslow(?:ed)?\b|karaoke|\binst\b|instrumental|guitarless|\bcover|'
    r'\btake\b|\bsession|\bstudio|\brecorded|stripped|unplugged|a ?cappella|apella|acoustic|\bdemo\b|\balternat|\bextended|\bbonus|\btribute|\bmash|\bflip\b|'
    r'\benglish\b|\bspanish\b|español|\bjapanese\b|\bkorean\b|\bfrench\b|\bgerman\b|\bitalian\b|\bchinese\b|simlish|\bedition\b|anniversary|\bvs\b|'
    r"anthology|no rap|\bvocals?\b|^main$|^ed$|d&b|drum ?(?:and|&|'?n'?) ?bass|kicks\b|^live|vivo|salsa|bulerías|calypso|"
    r'primera fila|\bat \w+ (?:room|hall)|titoli|générique|end titles?|main titles?|from (?:the )?(?:motion|film|movie)',
    re.I,
)
# What stands beside a title and is no part of it.
TAG = re.compile(
    r'master|\balbum|\bsingle\b|\bradio|digital|\b(?:19|20)\d\d\b|电视剧|電視劇|电影|電影|主題曲|主题曲|插曲|片尾|片頭|守护曲|\bost\b|\btouch$|\bedit',
    re.I,
)
# "Interlude (Rain)" and "Interlude" are two of many.
MANY = re.compile(
    r'^(?:intro|outro|interlude|skit|prelude|untitled|theme|main theme|main title|medley|freestyle|overture|love theme|end credits|finale?|финал|part|pt|'
    r'introduction|ave maria|amen|gloria|raga?|raag|dhun|thumri|alap|taqsim|taksim|peşrev|hora|doina|choro|fado|polka|waltz|march|session|track|bonus|suite|sonata|'
    r'requiem|psalm|solo|jam|blues|improvisation|dialogue|dub|title|titoli|miracles)\W*\d*$',
    re.I,
)
# Two recordings that people know apart, or two pieces: read by hand.
KEEP = {
    'Suerte (Whenever, Wherever)',
    "Bella (She's All I Ever Had)",
    'Dímelo (I Need to Know)',
    'Life Is Simple (Move Your Body)',
    'África Brasil (Zumbi)',
    'The Mirror (Angel of Music)',
}
# Two songs that lead to one recording at Deezer because one of them was looked up wrongly.
APART = {
    'Shine On You Crazy Diamond, Parts VI–IX',
    'Shook Ones',
    "Surfin'",
    '…All',
    'Baby Baby',
    'Macarena Christmas',
    'Luv (sic.), Part 3',
    'Epitome X',
    'Hey (Nah Neh Nah)',
    'Low',
    'Liquid Air',
    'Rei do gado',
}
# A recording at Deezer that is not the one its title makes one think of: this "Bring the Noise" is the remix of 2007, by both.
NOT_ITS = {69170898: 'Public Enemy'}
# A leader and his band are one performer, and a song that stands under a guest alone is the song of both, but for these: a remix that was a
# hit of its own, a version with somebody else, another language, a night on a stage that has a name of its own.
OWN_TAKE = {
    ('Mariah Carey', 'Fantasy'),
    ('Randy Newman', 'You’ve Got a Friend in Me'),
    ('Milton Nascimento', 'Ponta de areia'),
    ('Nat Adderley', 'Work Song'),
    ('Nara Leão', 'Odara'),
    ('Caetano Veloso', 'Odara'),
    ('Os Mutantes', 'Bat Macumba'),
    ('Pitbull', 'Como yo le doy'),
    ('Burna Boy', 'Pull Up'),
    ('Geraldo Azevedo', 'Chorando e cantando'),
    ('Alice Babs', 'Come Sunday'),
    ('Rihanna', 'Talk That Talk'),
    ('John Mayer Trio', 'Gravity'),
    ('John Mayer Trio', 'Daughters'),
    ('John Mayer Trio', 'Vultures'),
    ('John Mayer Trio', 'Something’s Missing'),
    ('Devin Townsend Project', 'Hyperdrive'),
    ('Dave Brubeck', 'The Duke'),
    ('Taylor Swift', 'Babe'),
    ('Crookers', "Day 'n' Nite"),
    ('Mickael Carreira', 'Bailando'),
    ('Andrea Bocelli', 'Musica è'),
}
LANGUAGES = {'EXO-K', 'EXO-M', 'SUPER JUNIOR-M'}  # one song in Korean and in Chinese
# Who is on it besides is a remixer, a composer or a mistake.
NOT_ALSO = {
    'Beautiful',
    "Roman's Revenge",
    'O Saki Saki',
    'Mežrozīte',
    'The Prayer',
    'Pretend',
    "Toca's Miracle",
    'Tempera',
    "Let's Get Loud",
    '5',
    'Wild Is the Wind',
    'A tonga da mironga do kabuletê',
}
SMALL = set(
    'the a an and his her their with feat featuring presents starring of de la le los las les el y e und et as orchestra band orkest orchester orquesta orchestre '
    'group trio quartet quintet sextet ensemble chief dr sir mr mrs prince king'.split()
)
WHOLE = re.compile(
    r',?\s*[(\[]?\b(?:pts?|parts?)\.?\s*(?:1|i)\s*(?:&|and|[-–])\s*(?:2|ii)\b[)\]]?', re.I
)  # both sides of one record
TAIL = re.compile(r"\s*['’]?\b(?:(?:19|20)\d\d|\d\d)\s*$")
OWN = set(
    'JP KR KP CN TW HK MO RU UA BY KZ KG UZ TJ MN BG RS MK GR CY IL IR AF IQ SY LB JO PS EG SA YE KW QA BH AE OM MA DZ TN LY SD TH LA KH MM GE AM IN PK BD LK NP'.split()
)
SHAPE = re.compile(r'^(.{2,}?)\s*[(（]([^)）]{2,})[)）]$')


ROMAN = {'i': 1, 'ii': 2, 'iii': 3, 'iv': 4, 'v': 5, 'vi': 6, 'vii': 7, 'viii': 8, 'ix': 9, 'x': 10}
PART = re.compile(r',?\s*[(\[]?\b(?:part|pt)\.?\s*([ivx]+|\d+|one|two)\b[)\]]?', re.I)


def spelt(t):
    """(how a title is spelt, roughly, its numbers, which part it is, what stands in brackets): "The Never Ending Story" and "Neverending Story"
    are one, "Synchronicity" I and II are two."""
    m = PART.search(t)
    part = m and (
        ROMAN.get(m[1].lower()) or {'one': 1, 'two': 2}.get(m[1].lower()) or (int(m[1]) if m[1].isdigit() else 0)
    )
    t = PART.sub('', t)
    b = [x for x in re.findall(r'[(\[]([^)\]]*)[)\]]', t)]
    u = norm(re.sub(r'[ʻʼ‘’\'`´ʹ"“”.,!?…¡¿*]', '', re.sub(r'\s*[(\[][^)\]]*[)\]]', ' ', t)))
    n = tuple(
        str(ROMAN.get(w, w))
        for w in u.split()
        if w in ROMAN and w not in ('i', 'x') or w.isdigit() or w == 'i' and u.split()[-1] == 'i'
    )
    w = re.sub(r'(\w)\1+', r'\1', re.sub(r'\b(?:and|n|the)\b', '', u))
    return re.sub(r'[\W_]+', '', w), n, part, tuple(sorted(norm(x) for x in b if norm(x)))


TRACKS = os.path.join(CACHE, 'deezer_tracks.json')


def ask(need):
    """Keeps what Deezer says about recordings: title, and everyone who made them, by number."""
    kept = json.load(open(TRACKS, encoding='utf-8')) if os.path.exists(TRACKS) else {}
    need = sorted((z for z in need if z and str(z) not in kept), key=int)
    print(len(need), 'to ask', flush=True)
    rate = Rate(6)

    def one(z):
        r = deezer(f'track/{z}', rate)
        who = r and [(c['id'], c['name'], c.get('role')) for c in r.get('contributors') or []]
        return z, r and {
            't': r.get('title'),
            'a': r['artist']['name'],
            'i': r['artist']['id'],
            'c': who,
            'isrc': r.get('isrc'),
            'y': (r.get('release_date') or '')[:4],
        }

    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        for n, (z, r) in enumerate(pool.map(one, need), 1):
            kept[str(z)] = r
            if n % 500 == 0 or n == len(need):
                json.dump(kept, open(TRACKS + '.new', 'w', encoding='utf-8'), ensure_ascii=False)
                os.replace(TRACKS + '.new', TRACKS)
                print(n, flush=True)


# What may stand before or behind a name and says nothing of who it is.
BESIDE = set(
    'the le la les el los las grupo group band orquesta orchestra orchestre ensemble trio ustad pandit dr sir de y su and his official'.split()
)


def same_words(arts, two):
    """Names no catalogue knows that are made of the words of one that MusicBrainz has: Puzić Meho is Meho Puzić, Noriko Awaya is 淡谷のり子,
    Grupo Kazzabe is Kazzabe. Two words or more, and no country that speaks against it; one word, or one with a "Grupo" before it, only
    where both are from one country. `two` are those who look alike and are not."""
    words = lambda x: frozenset(norm(x).split())
    bare = lambda x: words(x) - BESIDE or words(x)
    full, less = collections.defaultdict(set), collections.defaultdict(set)
    for a in arts.values():
        if a.get('mb'):
            for x in {a['name'], a.get('alias') or '', *(a.get('also') or ())} - {''}:
                full[words(x)].add(a['id'])
                less[bare(x)].add(a['id'])
    out = []
    for a in arts.values():
        if a.get('mb'):
            continue
        cc = a.get('country')
        w, b = words(a['name']), bare(a['name'])
        same = [
            x
            for x in full[w]
            if arts[x].get('country') == cc and cc or len(w) > 1 and not (cc and arts[x].get('country'))
        ]
        same = same or [x for x in less[b] if cc and arts[x].get('country') == cc]
        same = [x for x in same if [a['name'], arts[x]['name']] not in two]
        if len(same) == 1 and sum(map(len, b)) > 4:
            out.append((same, [a['id']]))
    return out


def one_artist(songs, arts, moved, tracks, number):
    """Artists who stand twice: the songs of the second go to the first, and its name is kept as another name. Some are written down by hand in
    data/same_artist.json. The others are names a chart or a list brought, unknown to MusicBrainz: made of the same words (same_words), or
    with songs that Deezer files under the very number it has for the one artist of that name MusicBrainz knows."""
    by, named, of = (
        collections.defaultdict(list),
        collections.defaultdict(list),
        collections.defaultdict(collections.Counter),
    )
    for a in arts.values():
        by[a['name'], a.get('mb') or ''].append(a['id'])
        named[norm(a['name'])].append(a['id'])
    for i, s in songs.items():
        for c in s['credits']:
            for n, name, _ in (tracks.get(str(number(i))) or {}).get('c') or ():
                if norm(name) == norm(arts[c['artist']]['name']):
                    of[c['artist']][n] += 1
    hand = json.load(open(REPO + '/data/same_artist.json', encoding='utf-8'))
    pairs = [
        (by.get(tuple(r['keep']), ()), [a for g in r['gone'] for a in by.get(tuple(g), ())]) for r in hand['pairs']
    ]
    for L in named.values():
        a, b = [x for x in L if arts[x].get('mb')], [x for x in L if not arts[x].get('mb')]
        if a and b:
            for y in b:
                same = [x for x in a if of[x] and of[y] and of[x].most_common(1)[0][0] == of[y].most_common(1)[0][0]]
                if len(same) == 1:
                    pairs.append((same, [y]))
    pairs += same_words(arts, hand['two'])
    to = {}
    for keep, gone in pairs:
        keep = [a for a in keep if a in arts]
        gone = [a for a in gone if a in arts and a not in keep]
        if keep:
            for a in gone:
                to[a] = keep[0]
                k, g = arts[keep[0]], arts[a]
                also = {
                    x for x in (g['name'], g.get('alias'), *(g.get('also') or ())) if x and norm(x) != norm(k['name'])
                }
                if also:
                    k['also'] = sorted(set(k.get('also') or ()) | also)
                for f in ('country', 'city', 'born', 'mb', 'apple', 'spotify', 'deezer', 'youtube'):
                    if g.get(f) and not k.get(f):
                        k[f] = g[f]
                del arts[a]
    for s in songs.values():
        if any(c['artist'] in to for c in s['credits']):
            seen, C = set(), []
            for c in s['credits']:
                c = {**c, 'artist': to.get(c['artist'], c['artist'])}
                if c['artist'] not in seen:
                    seen.add(c['artist'])
                    C.append(c)
            s['credits'] = C
    for x, y in to.items():
        moved['artists'][x] = y
    for x, y in moved['artists'].items():
        moved['artists'][x] = to.get(y, y)
    return to


VOWELLESS = set('EG LB SY IQ JO PS SA AE KW BH QA OM YE LY TN DZ MA SD IR AF IL MR'.split())
PRESS = re.compile(r'\s*[(\[]?\b(?:remasteris\w*|remaster\w*|version|original|digital|(?:19|20)\d\d)[)\]]?\s*$', re.I)
PIECE = re.compile(
    r'\d|\b(?:[IVX]+|pt|part|vol|no|live)\b|improvis|ta[kq]s[ie]+m|tak?s[ie]m|avaz|m[ao]ww?a+l|تقسيم|تقاسيم|موال|آواز'
)


def sounds(r, s):
    """A reading as everybody would spell it the same: Juugo and Jyugo, Kissu and Kisu."""
    r = re.sub(r'[^a-z0-9]', '', plain(r).lower())
    for a, b in (('jy', 'j'), ('sy', 'sh'), ('ty', 'ch'), ('zy', 'j'), ('tu', 'tsu'), ('ttsu', 'tsu')):
        r = r.replace(a, b)
    return re.sub(r'(.)\1+', r'\1', loose(r, s))


def said_alike(reading, other, s, y0, y1):
    """Whether a title in Latin letters is the one whose reading is given. The numbers in them have to be the same."""
    a, b = sounds(reading, s), sounds(re.split(r'\s*[(\[〜～]', other)[0] or other, s)
    if min(len(a), len(b)) < 5 or re.findall(r'\d+', reading) != re.findall(r'\d+', other):
        return False
    if fuzz.ratio(a, b) >= 88:
        return True
    short, long = sorted((a, b), key=len)
    return (
        len(short) >= 8 and long.startswith(short) and len(short) > 0.55 * len(long) and (y0 == y1 or not (y0 and y1))
    )


def as_heard(t):
    """A Latin spelling of an Arabic, Persian or Hebrew title with the differences between spellings taken out: El Atlal, Al Atlaal."""
    t = re.sub(r'\b(?:al|el|il|l)\b[\s-]*', '', t, flags=re.I).lower()
    t = plain(t.replace('ou', 'u').replace('oo', 'u').replace('ee', 'i'))
    for a, b in (('e', 'a'), ('o', 'u'), ('y', 'i'), ('q', 'k'), ('dj', 'j'), ('g', 'j')):
        t = t.replace(a, b)
    return re.sub(r'(.)\1+', r'\1', t)


def main():
    songs = {s['id']: s for s in rows('data/songs/*.json')}
    media = {m['song']: m for m in rows('data/media/*.json')}
    arts = {a['id']: a for a in rows('data/artists/*.json')}
    M = json.load(open(REPO + '/data/moved.json', encoding='utf-8'))
    number = lambda i: media.get(i, {}).get('dz')
    shared = collections.defaultdict(list)
    for a in arts.values():
        shared[norm(a['name'])].append(a['id'])
    shared = {x: set(L) for x, L in shared.items() if x and len(L) > 1}
    twice = {z for z, n in collections.Counter(m['dz'] for m in media.values() if m.get('dz')).items() if n > 1}
    if 'ask' in sys.argv:
        two = set().union(*shared.values())
        return ask({number(i) for i, s in songs.items() if any(c['artist'] in two for c in s['credits'])} | twice)
    kept = json.load(open(TRACKS, encoding='utf-8')) if os.path.exists(TRACKS) else {}
    one = one_artist(songs, arts, M, kept, number)
    print('artists who stood twice', len(one))
    pop = lambda i: media.get(i, {}).get('pop', 0)
    year = lambda i: (songs[i].get('released') or {}).get('year') or 0
    to, title, take = {}, {}, set()
    last = [False]  # whether the last of the rules is at work

    def root(x):
        while x in to:
            x = to[x]
        return x

    def join(x, y, name=None, other=False):
        x, y = root(x), root(y)
        if x == y or BANDS and not last[0]:
            return False
        to[x] = y
        if other:
            take.add(x)
        if name:
            title[y] = name
        return True

    of = collections.defaultdict(lambda: collections.defaultdict(list))
    for i, s in songs.items():
        if s['credits'] and not s.get('work'):
            of[s['credits'][0]['artist']][key(s['title'])].append(i)
    n, ex = collections.Counter(), collections.defaultdict(list)

    def told(why, x, y):
        n[why] += 1
        ex[why].append(
            (
                pop(y),
                arts[songs[y]['credits'][0]['artist']]['name'],
                songs[x]['title'],
                year(x),
                pop(x),
                songs[y]['title'],
                year(y),
                pop(y),
            )
        )

    # ---- written down by hand in data/same_song.json ----
    last[0] = True
    for r in json.load(open(REPO + '/data/same_song.json', encoding='utf-8')):
        A_ = {a for a, x in arts.items() if norm(x['name']) == norm(r['artist'])}
        T_ = {key(t).replace(' ', '') for t in (r['title'], *r['also'])}
        L = sorted(
            (i for a in A_ for k, X in of[a].items() if k.replace(' ', '') in T_ for i in X), key=lambda i: -pop(i)
        )
        for x in L[1:]:
            if join(x, L[0], r['title']):
                told('by hand', x, L[0])
        if L and r.get('year'):
            songs[L[0]]['released'] = {'year': r['year'], 'source': 'by hand' if r['also'] else 'musicbrainz'}
    last[0] = False
    # ---- the same title twice under one first artist ----
    for a, T in of.items():
        for k, L in T.items():
            if k and len(L) > 1:
                L = sorted(L, key=lambda i: -pop(i))
                for x in L[1:]:
                    t = SHAPE.match(songs[x]['title'])
                    last[0] = songs[x]['credits'] == songs[L[0]]['credits']
                    if last[0] or not (year(x) and year(L[0])) or abs(year(x) - year(L[0])) < 4:
                        if join(x, L[0], other=bool(t and TAKE.search(t[2]))):
                            told('same title', x, L[0])
    last[0] = False
    # ---- the same title in Arabic, Persian or Hebrew letters and in Latin ones, which everybody writes in his own way: انت عمري, Enta Omri, Anta Oumri ----
    last[0] = True
    for a, T in of.items():
        if arts[a].get('country') not in VOWELLESS and script(arts[a]['name']) not in ('ar', 'he'):
            continue
        F = collections.defaultdict(list)
        for i in (i for L in T.values() for i in L if i not in to):
            for h in {x for t in (songs[i]['title'], *(songs[i].get('also') or ())) for x in halves(t)}:
                if PIECE.search(h):
                    continue
                h = PRESS.sub('', h)
                if latin(h):
                    f = as_heard(h)
                    F['l' + f].append((i, f))
                    F['b' + bones(h).replace('j', 'g')].append((i, f))
                else:
                    F['b' + bones_of(h)].append((i, ''))
        for k, L in F.items():
            L = sorted({(-pop(i), i, f) for i, f in L})
            for _, x, f in L[1:]:
                _, y, g = L[0]
                late = max(year(x), year(y)) > (arts[a].get('ended') or 9999)
                if x == y or len(k) < 5 or year(x) and year(y) and abs(year(x) - year(y)) > 4 and not late:
                    continue
                # the title in its own letters stays, and none with "remastered" behind it
                name = min(
                    (title.get(y, songs[y]['title']), songs[x]['title']),
                    key=lambda t: (latin(t), bool(PRESS.search(t))),
                )
                if (k[0] == 'l' or not (f and g) or fuzz.ratio(f, g) >= 62) and join(x, y, name):
                    told('in two scripts', x, y)
    # ---- the same title in its own letters and in Latin ones, by the reading a catalogue gives for it: 真夏の通り雨, Manatsu No Tooriame ----
    for a, T in of.items():
        L = [i for X in T.values() for i in X if i not in to]
        own = [i for i in L if media.get(i, {}).get('rom') and not latin(songs[i]['title'])]
        other = [i for i in L if latin(songs[i]['title'])] if own else []
        for x in own:
            s, r = script(songs[x]['title']), media[x]['rom']
            t = SHAPE.match(songs[x]['title'])
            name = t[1] if t and TAKE.search(t[2]) else songs[x]['title']  # 前前前世 (movie ver.)
            for y in other:
                if y in to or not said_alike(r, songs[y]['title'], s, year(x), year(y)):
                    continue
                best, less = sorted((x, y), key=lambda i: -pop(i))
                t = SHAPE.match(songs[y]['title'])
                if join(less, best, title.get(best) or name, other=bool(t and TAKE.search(t[2]))):
                    told('by its reading', less, best)
                    if x in to:
                        break
    last[0] = False
    # ---- the same makers in another order ----
    same = collections.defaultdict(list)
    for i, s in songs.items():
        if i not in to and len(s['credits']) > 1 and not s.get('work'):
            same[frozenset(c['artist'] for c in s['credits']), key(s['title'])].append(i)
    for L in same.values():
        L.sort(key=lambda i: -pop(i))
        for x in L[1:]:
            if join(x, L[0]):
                told('same makers', x, L[0])
    # ---- a song that came in under a guest although its own artist has it ----
    by = collections.defaultdict(list)
    for i, s in songs.items():
        for c in s['credits']:
            by[c['artist'], key(s['title'])].append(i)
    for i, s in songs.items():
        if i in to or len(s['credits']) < 2:
            continue
        a = s['credits'][0]['artist']
        if i != new_id('s', 'famous', a, key(s['title']).replace(' ', '')):
            continue
        L = [
            j
            for c in s['credits'][1:]
            for j in by[c['artist'], key(s['title'])]
            if j != i and songs[j]['credits'][0]['artist'] == c['artist']
        ]
        if L:
            j = max(L, key=pop)
            if join(i, j, other=True):
                told('under a guest', i, j)
    # ---- the same song under two artists of one name: "Mercy" by Duffy, and by another Duffy ----
    size = {a: sum(sorted((pop(i) for L in T.values() for i in L), reverse=True)[:5]) for a, T in of.items()}
    who = lambda i, x: {c[0] for c in (kept.get(str(number(i))) or {}).get('c') or () if norm(c[1]) == x}
    for x, L in shared.items():
        T = collections.defaultdict(list)
        for a in L:
            if a in arts:
                for k, X in of[a].items():
                    T[k].extend(X)
        for k, X in T.items():
            X = [i for i in X if i not in to]
            if len({songs[i]['credits'][0]['artist'] for i in X}) < 2:
                continue
            late = lambda i: bool(
                year(i) and (arts[songs[i]['credits'][0]['artist']].get('ended') or 9999) < year(i) - 1
            )
            X.sort(key=lambda i: (late(i), -pop(i), -size[songs[i]['credits'][0]['artist']]))
            for i in X[1:]:
                j = X[0]
                same = (
                    number(i)
                    and number(i) == number(j)
                    or who(i, x) & who(j, x)
                    or not (who(i, x) and who(j, x))
                    and year(i)
                    and abs(year(i) - year(j)) <= 1
                )
                if same and join(i, j):
                    told('under a namesake', i, j)
    # ---- a song under the wrong one of two artists of one name: "Some Nights" by Fun of Finland ----
    short = {a['mb'][:8]: i for i, a in arts.items() if a.get('mb')}
    his = collections.defaultdict(list)  # all of an artist's songs, those as a guest too
    for i, s in songs.items():
        if i not in to:
            for c in s['credits']:
                his[c['artist']].append(i)
    maybe = []
    hand = json.load(open(REPO + '/data/same_name.json', encoding='utf-8'))
    stay = {(key(tt), short.get(x)) for tt, x in hand['stay']}
    for tt, x, y in hand['songs']:
        maybe += [
            (i, short.get(x), short.get(y), 'by hand')
            for i in his.get(short.get(x), ())
            if key(songs[i]['title']) == key(tt)
        ]
    for x, L in shared.items():
        L = [a for a in L if a in arts]
        mine = {a: collections.Counter(no for i in his[a] for no in who(i, x)) for a in L}
        for no in set().union(*mine.values()) if mine else ():
            a, *rest = sorted(L, key=lambda a: -mine[a][no])
            if mine[a][no] >= 3 and all(3 * mine[b][no] <= mine[a][no] for b in rest):
                maybe += [(i, b, a, '') for b in rest for i in his[b] if who(i, x) == {no}]
    numbers = {m: v[0] for m, v in json.load(open(os.path.join(CACHE, 'c1_artists.json'), encoding='utf-8')).items()}
    need = {numbers.get(arts[a].get('mb')) for _, b, a, _ in maybe if a and b for a in (a, b)}
    listed = set()
    for l in open(os.path.join(CACHE, 'c2_titles.jsonl'), encoding='utf-8'):
        no = int(l[1 : l.index(',')])
        if no in need:
            listed.add((no, json.loads(l)[1]))

    def lived(a, i):
        """The year of the song lies in the artist's time."""
        y, r = year(i), arts[a]
        return not y or not (
            r.get('born') and y < r['born'] + (8 if r.get('person') else -1) or r.get('ended') and y > r['ended'] + 4
        )

    for i, a, b, why in [] if BANDS else maybe:
        if not a or not b or i in to or not any(c['artist'] == a for c in songs[i]['credits']):
            continue
        k = key(songs[i]['title'])
        if (k, a) in stay:
            continue
        at_a, at_b = ((numbers.get(arts[z].get('mb')), k) in listed for z in (a, b))
        few = len(his[a]) <= 6
        if why or lived(b, i) and (at_b and not at_a or not lived(a, i) or few and at_a and at_b):
            j = next((j for j in his[b] if j != i and j not in to and key(songs[j]['title']) == k), None)
            n["the other one's song"] += 1
            ex["the other one's song"].append(
                (
                    pop(i),
                    arts[a]['name'],
                    arts[a].get('country'),
                    songs[i]['title'],
                    year(i),
                    arts[b]['name'],
                    arts[b].get('country'),
                    why,
                )
            )
            if j:
                join(i, j)
            else:
                for c in songs[i]['credits']:
                    if c['artist'] == a:
                        c['artist'] = b
                his[b].append(i)
                of[songs[i]['credits'][0]['artist']][k].append(i)
    # ---- who is in which band ----
    nr, band = {}, collections.defaultdict(set)
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = l.split('\t', 2)
        nr[r[0]] = r[1]
    here = {a['mb']: i for i, a in arts.items() if a.get('mb')}
    member = set()
    for l in open(DUMP + 'link', encoding='utf-8'):
        r = l.split('\t', 2)
        if r[1] == '103':
            member.add(r[0])
    for l in open(DUMP + 'l_artist_artist', encoding='utf-8'):
        r = l.split('\t', 4)
        if r[1] in member and (a := here.get(nr.get(r[2]))) and (b := here.get(nr.get(r[3]))):
            band[a].add(b)
    # ---- one number at Deezer is one recording: everyone named on it made it ----
    names = lambda a: {norm(x) for x in (arts[a]['name'], arts[a].get('alias'), *(arts[a].get('also') or ())) if x}
    for i, s in songs.items():
        if s['credits'] and arts[s['credits'][0]['artist']]['name'] == NOT_ITS.get(number(i)):
            media[i].pop('dz')

    def plain(t):
        t = re.sub(r'\s[-–]\s.*$', '', WHOLE.sub('', t))
        return TAIL.sub('', re.sub(r'\s*[(\[][^)\]]*[)\]]\s*$', '', t)) or t

    def kin(x, y):
        """One is the other, or plays in it, or leads it: "Dion" and "Dion & the Belmonts"."""
        for a in (c['artist'] for c in songs[x]['credits']):
            for b in (c['artist'] for c in songs[y]['credits']):
                if b in band[a] or a in band[b] or names(a) & names(b):
                    return True
                m, n = norm(arts[a]['name']), norm(arts[b]['name'])
                if len(m) > 3 and len(n) > 3 and (f' {m} ' in f' {n} ' or f' {n} ' in f' {m} '):
                    return True
        return False

    X = collections.defaultdict(list)
    for i in songs:
        if number(i) in twice and i not in to and songs[i]['credits']:
            X[number(i)].append(i)
    not_his, first = [], {}
    for z, L in X.items():
        r = kept.get(str(z)) or {}
        on = {norm(c[1]) for c in r.get('c') or ()} | {norm(r.get('a') or '')} - {''}
        made = lambda i: any(names(c['artist']) & on for c in songs[i]['credits'])
        group = lambda i: any(
            c['artist'] in band[d['artist']] for j in L for d in songs[j]['credits'] for c in songs[i]['credits']
        )
        fits = lambda i: max(
            fuzz.ratio(a.replace(' ', ''), b.replace(' ', ''))
            for a in keys(songs[i]['title'])
            for b in (key(r.get('t') or ''), key(plain(r.get('t') or '')))
        )
        L.sort(key=lambda i: (-made(i), -(pop(i) + (fits(i) >= 88) * 8), not group(i)))
        y = L[0]
        for x in L[1:]:
            if root(x) == root(y):
                continue
            a, b = songs[y]['title'], songs[x]['title']
            p, q = (norm(plain(v).replace('×', 'x')) for v in (a, b))
            alike = max(fuzz.ratio(v.replace(' ', ''), w.replace(' ', '')) for v, w in ((p, q), (norm(a), norm(b))))
            common = {c['artist'] for c in songs[x]['credits']} & {c['artist'] for c in songs[y]['credits']}
            apart = abs(year(x) - year(y)) if year(x) and year(y) else 0
            (_, n1, p1, _), (_, n2, p2, _) = (spelt(WHOLE.sub('', TAIL.sub('', v)).replace('×', 'x')) for v in (a, b))
            n1, n2 = set(n1) - {'2', '4'}, set(n2) - {'2', '4'}  # "4" may be "for"
            sequel = lambda v: bool(re.search(r'\b(?:II+|[2-9])$', WHOLE.sub('', v)))
            other = {a, b} & APART or p1 and p2 and p1 != p2 or n1 != n2 or sequel(a) != sequel(b)
            again = TAIL.search(b) or re.search(r'\bver\b|\bversion\b|\bremix|reloaded|revisited|instrumental', b, re.I)
            begins = p.startswith(q) or q.startswith(p)
            same = (
                p == q
                or alike >= 88
                or alike >= 80
                and min(len(p), len(q)) > 7
                or (begins or alike >= 62)
                and apart <= 5
                or latin(a) != latin(b)
            )
            if not other and same and (common or kin(x, y)):
                if join(x, y, other=bool(again) or apart > 5):
                    told('one recording', x, y)
                    if not again and 0 < year(x) < year(y):
                        first[y] = songs[x]['released']
                    home = arts[songs[y]['credits'][0]['artist']].get('country') in OWN
                    if (
                        home
                        and latin(a)
                        and not latin(b)
                        or p == norm(b) != norm(a)
                        and TAIL.search(re.sub(r'[()\[\]]', '', a))
                    ):
                        title[y] = b
            elif not other and same and made(x) and made(y) and apart <= 3:
                have = {c['artist'] for c in songs[y]['credits']}
                rank = [norm(c[1]) for c in r.get('c') or ()]
                if join(x, y):
                    told('made together', x, y)
                    C = songs[y]['credits'] + [c for c in songs[x]['credits'] if c['artist'] not in have]
                    at = lambda c: min((rank.index(v) for v in names(c['artist']) if v in rank), default=99)
                    songs[y]['credits'] = sorted(C, key=at)
            else:
                not_his.append(x)
                told('has a number that is not its own', x, y)
    for x in [] if BANDS else not_his:
        media[x].pop('dz', None)
    for y, r in first.items():
        songs[root(y)]['released'] = r
    # ---- the band's record under the name of one of its members: "Sweet Dreams" by Annie Lennox, of the same year ----
    for i, s in songs.items():
        if i in to or len(s['credits']) != 1 or s['credits'][0]['artist'] not in band:
            continue
        k = key(s['title'])
        for b in band[s['credits'][0]['artist']]:
            for j in of[b].get(k, ()):
                if (
                    j != i
                    and pop(j) >= pop(i) + 8
                    and year(j)
                    and year(j) <= year(i) <= year(j) + 1
                    and join(i, j, other=True)
                ):  # Frida's own "Fernando" came before ABBA's
                    told("under a member's name", i, j)
    # ---- a leader and his band are one performer: "Fire" by Jimi Hendrix and by The Jimi Hendrix Experience ----
    # ---- and a song under one of its two singers is the song of both: "Hard" by Young Jeezy is Rihanna's ----
    last[0] = True
    bare = {a: norm(re.sub(r"['’]s?(?=\s|$)", '', x['name'])) for a, x in arts.items()}  # Charlie Parker's Ree Boppers
    W = {a: {w for w in n_.split() if w not in SMALL and len(w) > 1} for a, n_ in bare.items()}
    inside = lambda X, Y: any(
        len(bare[a].split()) > 1
        and f' {bare[a]} ' in f' {bare[b]} '
        or len(bare[b].split()) > 1
        and f' {bare[b]} ' in f' {bare[a]} '
        for a in X
        for b in Y
    )
    called = {norm(x['name']) for x in arts.values()}
    pair = {
        a
        for a, x in arts.items()
        if sum(norm(v) in called for v in re.split(r'\s(?:&|and|y|e|und|et|con|with|\+)\s', x['name'], flags=re.I)) > 1
    }
    apart_ = {(norm(a), key(t)) for a, t in OWN_TAKE}
    at_ = lambda i: (
        {('yt', v) for v in (media[i].get('yt'), *(media[i].get('y2') or ())) if v}
        | {(k, media[i][k]) for k in ('sp', 'dz', 'ap') if media[i].get(k)}
    )
    T = collections.defaultdict(list)
    for i, s in songs.items():
        if i not in to and s['credits'] and not s.get('work') and i in media and not MANY.match(s['title']):
            T[key(s['title'])].append(i)
    both, led = {}, set()
    for k, L in T.items():
        if not k or not 1 < len(L) < 400:
            continue
        L.sort(key=lambda i: (-pop(i), i))
        for n_, x in enumerate(L):
            if any(
                (norm(arts[c['artist']]['name']), k) in apart_ or arts[c['artist']]['name'] in LANGUAGES
                for c in songs[x]['credits']
            ):
                continue
            for y in L[:n_]:
                if root(x) == root(y):
                    continue
                X_, Y_ = ({c['artist'] for c in songs[z]['credits']} for z in (x, y))
                shared_ = {v[0] for v in at_(x) & at_(y)}
                gap = abs(year(x) - year(root(y))) if year(x) and year(root(y)) else None
                # one recording at MusicBrainz, or one track at a service, in the same year: it belongs to everyone it was found under
                one_ = shared_ & {'ap', 'dz'} or media[x].get('mb') and media[x]['mb'] == media[y].get('mb')
                if one_ and (gap or 0) <= 1:
                    if join(x, y):
                        told('one recording', x, y)
                        both[x] = y
                    continue
                if X_ < Y_ or Y_ < X_:
                    if original(songs[x]) or original(songs[y]):
                        continue
                    if gap == 0 or shared_ - {'yt'} and (gap or 0) <= 1:
                        if join(x, y):
                            told('under one of its singers', x, y)
                            both[x] = y
                    continue
                X_, Y_ = X_ - Y_, Y_ - X_  # the others on it are the same
                w, v = (set().union(*(W[a] for a in Z)) for Z in (X_, Y_))
                (lo, _), (hi, B) = sorted(((w, X_), (v, Y_)), key=lambda z: len(z[0]))
                if not lo or not lo <= hi or len(lo) < 2 and lo != hi and not inside(X_, Y_):
                    continue
                if any(W[a] and not W[a] & lo for a in B):  # somebody else sings along
                    continue
                if lo == hi and len(lo) < 2 or (X_ | Y_) & pair and lo != hi:
                    fits_ = gap == 0 or shared_ and (gap or 0) <= 3
                else:
                    fits_ = (gap or 0) <= 2
                full = (
                    songs[x]['title']
                    if norm(songs[x]['title']).startswith(norm(songs[y]['title']) + ' with ')
                    else None
                )
                if fits_ and join(x, y, full):
                    told('the leader and his band', x, y)
                    led.add(x)
    last[0] = False
    # ---- "T (X)" and "T" ----
    P = []
    for a, T in of.items():
        for k, L in T.items():
            for i in L:
                m = SHAPE.match(songs[i]['title'])
                if not m or MANY.match(m[1].strip()) or songs[i]['title'] in KEEP:
                    continue
                for half, side in ((m[1], 'outer'), (m[2], 'inner')):
                    for j in T.get(key(half), ()):
                        if j != i:
                            P.append((max(pop(i), pop(j)), i, j, m[1], m[2], side))
    P.sort(key=lambda p: (-p[0], p[1], p[2]))
    for _, i, j, T, X, side in P:
        if root(i) == root(j) or MANY.match(songs[j]['title'].strip()):
            continue
        y, z = year(i), year(j)
        near, far = not (y and z) or abs(y - z) <= 3, abs(y - z) if y and z else 0
        if side == 'outer':
            if re.search(r'\bp(?:ar)?t\.? ?(?:\d|[ivx]+\b)|^\d+$', X, re.I):
                continue
            if TAKE.search(X):
                if join(i, j, other=True):
                    told('another take', i, j)
            elif near and pop(i) >= pop(j):
                if join(j, i, songs[j]['title'] if TAG.search(X) and not TAKE.search(songs[j]['title']) else None):
                    told('its full name', j, i)
            elif near or pop(i) < pop(j) - 8:
                if join(i, j, other=not near):
                    told('known by the shorter name', i, j)
        elif not latin(T) and latin(X) and (near or far <= 4):
            home = arts[songs[i]['credits'][0]['artist']].get('country') in OWN
            x, y_ = (i, j) if pop(j) > pop(i) else (j, i)
            if join(x, y_, songs[i]['title'] if home else songs[j]['title']):
                told('its reading', x, y_)
        elif (
            latin(T)
            and latin(X)
            and (y == z or not (y and z))
            and not TAKE.search(X)
            and {c['artist'] for c in songs[i]['credits']} == {c['artist'] for c in songs[j]['credits']}
        ):
            x, y_ = (i, j) if pop(j) >= pop(i) else (j, i)
            if join(x, y_):
                told('its other name', x, y_)
    # ---- the same but for an article, a letter or a sign ----
    by = collections.defaultdict(list)
    for i, s in songs.items():
        if s['credits'] and not s.get('work') and i not in to:
            k, *rest = spelt(s['title'])
            if len(k) > 3:
                by[s['credits'][0]['artist'], k].append((i, rest))
    for L in by.values():
        L.sort(key=lambda x: -pop(x[0]))
        for x, (nx, px, bx) in L[1:]:
            for y, (ny, py, by_) in L:
                if x == y or root(x) == root(y) or pop(y) < pop(x):
                    break
                if (
                    nx != ny
                    or (px or 1) != (py or 1)
                    or bx
                    and by_
                    and bx != by_
                    or MANY.match(songs[x]['title'])
                    or any(re.fullmatch(r'\d\d?', z) for z in (*bx, *by_))
                ):
                    continue
                a, b = year(x), year(y)
                near = not (a and b) or abs(a - b) <= 3
                if (near or pop(x) < pop(y) - 15) and join(x, y, other=not near or bool(bx and TAKE.search(bx[0]))):
                    told('spelt another way', x, y)
                    break
    # ---- a new recording by the old artist, and the old one is not here: it goes by the song's name, without the year of the new one ----
    alone = []
    for i, s in {} if BANDS else songs.items():
        t = re.sub(r'\s*[(（\[]\s*re-?\s?record(?:ed|ing)?\b[^)）\]]*[)）\]]', '', s['title'], flags=re.I).strip()
        if i not in to and t and t != s['title']:
            alone.append((i, t))
    if alone:
        nm = lambda i: arts[songs[i]['credits'][0]['artist']]['name']
        Y, _ = known([(nm(i), key(t)) for i, t in alone])
        for i, t in alone:
            title[i] = t
            f = Y.get((norm(nm(i)), key(t)))
            songs[i].pop('released', None)
            if f:
                songs[i]['released'] = {'year': f, 'source': 'musicbrainz'}
    print(dict(n), '; re-recordings that keep the plain name', len(alone))
    import random

    random.seed(7)
    for why, L in ex.items():
        L.sort(key=lambda x: -x[0])
        print('##', why, len(L))
        for x in L if 'all' in sys.argv else L[:12] + random.sample(L[12:], min(30, len(L[12:]))):
            print('   ', x)
    # an original of step 41 has the genres of the remix it was found under; those of the other entry are its own
    borrowed = {root(x) for x in to if original(songs[root(x)])}
    # ---- everyone who is on it, unless it is the leader beside his own band ----
    for x, y in both.items():
        r = root(y)
        C, D = songs[r]['credits'], songs[x]['credits']
        have = {c['artist'] for c in C}
        new = [c for c in D if c['artist'] not in have]
        if (
            new
            and songs[r]['title'] not in NOT_ALSO
            and not any(
                W[c['artist']] & W[a] or a in band[c['artist']] or c['artist'] in band[a] for c in new for a in have
            )
        ):
            print(
                '    credits',
                songs[r]['title'],
                [arts[c['artist']]['name'] for c in C],
                '->',
                [arts[c['artist']]['name'] for c in D],
            )
            songs[r]['credits'] = C + new
    # ---- what stays takes what it lacks ----
    for x in to:
        r = root(x)
        a, b, m, o = songs[r], songs[x], media.setdefault(r, {'song': r}), media.get(x, {})
        y, z = year(r), year(x)
        if x in take:
            continue
        if z and (
            not y
            or a['released'].get('source') == 'deezer'
            and b['released'].get('source') != 'deezer'
            and 0 < y - z <= 3
        ):
            a['released'] = b['released']  # the year of the better known one was looked at closely in step 20
        if z and y and 0 < y - z <= 2 and x in led:
            a['released'] = b['released']
        for f in ('genre', 'genre_basis'):
            if not a.get(f) and b.get(f):
                a[f] = b[f]
        for f in ('prev', 'dz', 'yt', 'sp', 'ap', 'art', 'mb', 'g', 'b', 'rom', 'whole'):
            if not m.get(f) and o.get(f):
                m[f] = o[f]
        if r in borrowed and o.get('g') and not original(b):
            m.update({f: o[f] for f in ('g', 'b') if o.get(f)})
        m['pop'] = max(m.get('pop', 0), o.get('pop', 0))
    for i, t in title.items():
        songs[root(i)]['title'] = t
    # ---- a title that reads differently is kept as another name, so that the search still finds the song by it ----
    for x in to:
        r = songs[root(x)]
        a, b = r['title'], songs[x]['title']
        p, q = norm(plain(a)), norm(plain(b))
        if not r.get('work') and (latin(a) != latin(b) or not (p in q or q in p or fuzz.ratio(p, q) >= 75)):
            r['also'] = list(dict.fromkeys([*r.get('also', []), b]))[:4]
    if not WRITE:
        return
    for x in to:
        del songs[x]
        media.pop(x, None)
    left = {c['artist'] for s in songs.values() for c in s['credits']}
    left |= {
        c['artist'] if isinstance(c, dict) else c
        for r in json.load(open(REPO + '/data/releases.json', encoding='utf-8'))
        for c in r['credits']
    }
    gone = [a for a in arts if a not in left]
    for a in gone:
        del arts[a]
    print('artists without a song now', len(gone))
    for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
        B = collections.defaultdict(list)
        for r in recs.values():
            B[r[f][2]].append(r)
        for b, R in B.items():
            dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))
    follow = 0
    for f in glob.glob(REPO + '/data/links/c/*/*.json') + glob.glob(REPO + '/data/links/g/*.json'):
        L = [json.loads(l.strip().rstrip(',')) for l in open(f, encoding='utf-8') if l.strip().startswith('{')]
        O, ch = {}, 0
        for r in L:
            if r.get('song') in to:
                r['song'] = root(r['song'])
                ch += 1
            q = (
                r.get('song') or r.get('release') or json.dumps(r),
                r['scope'],
                r['role'] if r['scope'][0] == 'g' else '',
            )
            if q not in O or (r.get('rank') or 999) < (O[q].get('rank') or 999):
                O[q] = r
        if ch:
            follow += ch
            dump(f, list(O.values()))
    if one:
        p = REPO + '/data/releases.json'
        R = json.load(open(p, encoding='utf-8'))
        for r in R:
            r['credits'] = [
                {**c, 'artist': one.get(c['artist'], c['artist'])} if isinstance(c, dict) else one.get(c, c)
                for c in r['credits']
            ]
        dump(p, R)
    for f in glob.glob(REPO + '/data/course*.json'):
        t = open(f, encoding='utf-8').read()
        u = re.sub(r'"id": ?"([0-9a-z]{10})"', lambda m: m[0].replace(m[1], root('s_' + m[1])[2:]), t)
        if u != t:
            open(f, 'w', encoding='utf-8').write(u)
    out = set()
    published = subprocess.run(
        ['git', 'rev-list', '-n', '25', 'dev', '--', 'data/songs'], cwd=REPO, capture_output=True, text=True
    ).stdout.split()
    for c in ('main', *published):
        r = subprocess.run(
            ['git', 'grep', '-h', '-o', '"id": *"s_[0-9a-z]*"', c, '--', 'data/songs'],
            cwd=REPO,
            capture_output=True,
            text=True,
        )
        out |= {x.split('"')[3] for x in r.stdout.splitlines()}
    for x in to:
        if x in out:
            M['songs'][x] = root(x)
    for x, y in M['songs'].items():
        M['songs'][x] = root(y)
    json.dump(M, open(REPO + '/data/moved.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1, sort_keys=True)
    print('joined', len(to), '; list entries that follow', follow, '; old keys remembered', sum(x in out for x in to))


if __name__ == '__main__':
    main()
