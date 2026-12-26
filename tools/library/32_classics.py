"""The music of the concert hall and the opera: works by composers born between 1000 and 1915 that have an article in ten Wikipedias or more
(Wikidata, CC0), each with the year it was written or first performed, and the recording of it that people play most at Deezer.

    python3 32_classics.py            says what it would add
    python3 32_classics.py --write
    python3 32_classics.py more --write      only what is asked for by name and not there yet; everything else stays as it is

What the list lacks and anyone would look for (Schubert's Ave Maria, Tallis, Hildegard von Bingen) is asked by name: classics_by_name.txt.

A recording belongs to its composer first and to who plays it second. `written` is the year of the work and `work` its number at
Wikidata; the year of the recording is not given. What Wikidata said is kept in wd_works2.json, what Deezer said in asked_classics.json. Run after
step 20. The composers are chosen by hand from Wikidata's list, because it also counts Charlie Chaplin and Henry VIII among them."""

import collections, concurrent.futures as cf, json, re, sys
from common import *

WRITE, MORE = '--write' in sys.argv, 'more' in sys.argv
D = json.load(open(os.path.join(CACHE, 'wd_works2.json'), encoding='utf-8'))
AT = os.path.join(CACHE, 'asked_classics.json')
KEPT = json.load(open(AT, encoding='utf-8')) if os.path.exists(AT) else {}
RATE = Rate(8)

# Known for songs, shows and films, or for something else: their songs are in the library by who sang them.
SONGS = set(
    """Charlie Chaplin|Jean-Jacques Rousseau|Frederick II of Prussia|Henry VIII of England|Muhammad Iqbal|Irving Berlin|Liliʻuokalani|Duke Ellington|
Glenn Miller|Woody Guthrie|Carlos Gardel|Cole Porter|Robert Johnson|Cab Calloway|Richard Rodgers|Charles Trenet|Fats Waller|Jerome Kern|Al Jolson|
Stephen Foster|Harold Arlen|Louis Prima|Hoagy Carmichael|Ma Rainey|W. C. Handy|Bill Monroe|Oscar Hammerstein II|Dimitri Tiomkin|Alex North|
Victor Young|Leroy Anderson|Arthur Crudup|George M. Cohan|Jimmie Davis|Blind Willie Johnson|Joseph Kosma|Adoniran Barbosa|Frank Loesser|
Rezső Seress|Vasily Solovyov-Sedoi|Frederick Loewe|Harry Warren|Jule Styne|Frank Churchill|Eduardo Di Capua|Luigi Denza|Jimmy Van Heusen|
Ary Barroso|James Pierpont|Johann Gottfried Piefke|Ivan Larionov|Vincent Youmans|Matvei Blanter|Alexander Alexandrov|Pierre De Geyter|
Friedrich Silcher|Hermann of Reichenau|Thoinot Arbeau|Vasily Agapkin|Nino Rota|Scott Joplin|Franz Xaver Gruber|Hanns Eisler""".replace(
        '\n', ''
    ).split('|')
)
KIND = re.compile(
    r'musical work|dramatico-musical|ballet|lyrico-musical|group of|opera|programme music|Passion|theme and variation|sinfonia|choreographic|creative works',
    re.I,
)
STAGE = re.compile(r'dramatico-musical|lyrico-musical|opera', re.I)
NOT = re.compile(
    r'remix|karaoke|ringtone|lullab|music box|8-?bit|8d|sped up|slowed|metal version|trap|techno|dubstep|epic|workout|sleep|baby|babies|bébé|\bkinder\b|kinderlied|relax|'
    r'meditat|binaural|432|tutorial|beginner|easy|\blive\b|medley|megamix|mashup|suite for ukulele|kazoo|jazz|rock|electronic|synth|'
    r'\btv\b|theme from|soundtrack|from "|schlaflied|hörspiel',
    re.I,
)
CATALOG = re.compile(
    r'\b(op|bwv|kv|k|rv|hwv|d|hob|woo|sz|bb|s|l|lwv|wwv|trv|th|b|m)\.?\s?(\d+[a-z]?|[ivx]+:\d+)\b', re.I
)
ERA = (
    (1000, 'medpoly'),
    (1400, 'renaiss'),
    (1580, 'baroque'),
    (1710, 'classical'),
    (1777, 'romantic'),
    (1874, 'modernism'),
)
IMPRESSION = {
    'Claude Debussy',
    'Maurice Ravel',
    'Erik Satie',
    'Paul Dukas',
    'Isaac Albéniz',
    'Manuel de Falla',
    'Enrique Granados',
    'Ottorino Respighi',
    'Francisco Tárrega',
    'Joaquín Turina',
    'Federico Mompou',
    'Lili Boulanger',
    'Joseph Canteloube',
    'Frederick Delius',
}
MINIMAL = {
    'Philip Glass',
    'Steve Reich',
    'Terry Riley',
    'Michael Nyman',
    'Gavin Bryars',
    'Arvo Pärt',
    'Henryk Górecki',
    'John Tavener',
}
ROMANTIC = {
    'Alexander Glazunov',
    'Reinhold Glière',
    'Nikolai Medtner',
    'Sergei Bortkiewicz',
    'Erich Wolfgang Korngold',
    'Ernő Dohnányi',
    'Mieczysław Karłowicz',
    'Toivo Kuula',
    'Emīls Dārziņš',
    'Mikalojus Konstantinas Čiurlionis',
    'Jacob Gade',
    'Robert Stolz',
    'Ralph Benatzky',
    'Oskar Nedbal',
    'Eric Coates',
    'Albert Ketèlbey',
    'Roger Quilter',
    'George Butterworth',
    'John Ireland',
    'Samuel Coleridge-Taylor',
    'Agustín Barrios',
    'Manuel Ponce',
    'Luis A. Calvo',
    'Josef Suk',
    'Sergei Rachmaninoff',
    'Franz Lehár',
    'Emmerich Kálmán',
    'Vittorio Monti',
    'Fritz Kreisler',
    'Gustav Holst',
    'Ralph Vaughan Williams',
}
LAST = {
    'Johann Sebastian Bach': 'bach',
    'Ralph Vaughan Williams': 'vaughan williams',
    'Manuel de Falla': 'falla',
    'Johann Strauss II': 'strauss',
    'Johann Strauss I': 'strauss',
    'Christoph Willibald von Gluck': 'gluck',
    'Carl Maria von Weber': 'weber',
    'Franz von Suppè': 'suppe',
    "Emilio de' Cavalieri": 'cavalieri',
    'Tekla Bądarzewska-Baranowska': 'badarzewska',
    'Friedrich von Flotow': 'flotow',
    'Guillaume de Machaut': 'machaut',
    "Eugen d'Albert": 'albert',
}
last = lambda n: LAST.get(n) or norm(n).split()[-1]


def names_of(w):
    """What the work may be called on a record, the most telling names first."""
    own = {'dramatico-musical work': ('it', 'de', 'fr', 'en', 'ru', 'es')}.get(
        next(iter(w['k']), ''), ('en', 'de', 'fr', 'it', 'es', 'la')
    )
    L = (
        [w['l']]
        + [n for g in own for l, n in w.get('names', []) if l == g]
        + [n for l, n in w.get('names', []) if l.endswith('*')]
    )
    out = []
    for n in L:
        n = re.sub(
            r'\s*\([^)]*\)|\s+(?:de|von|di|by|of)\s+(?:J\. ?S\. ?)?(?:Bach|Beethoven|Mozart|Haydn|Chopin|Schubert|Brahms|Tchaïkovski|Tschaikowski|Mahler|Schumann)\b.*$',
            '',
            n,
        ).strip()
        n = norm(CATALOG.sub('', n))
        for n in (
            n,
            re.sub(
                r'\b(concerto|suite|invention|sonata|fantasia|caprice|nocturne|prelude|ballade|dance|song)s\b', r'\1', n
            ),
        ):  # Brandenburg Concerto No. 3
            if len(n) > 3 and n not in out:
                out.append(n)
    return out[:14]


def cats(w):
    return {
        (a.lower().rstrip('v') if a.lower() == 'kv' else a.lower(), b.lower())
        for l, n in w.get('names', []) + [['en', w['l']]]
        for a, b in CATALOG.findall(n)
    }


def tracks(q):
    if q not in KEPT:
        KEPT[q] = [
            [r['id'], r['title'], r['artist']['name'], r['album']['title'], r['rank'], r['album'].get('md5_image')]
            for r in deezer('search', RATE, q=q, limit=60, order='RANKING') or []
            if r.get('readable', True) and r.get('preview')
        ]
    return KEPT[q]


def tidy(t, c):
    """ "Symphony No. 5, Op. 67 : Beethoven: Symphony No. 5, Op. 67: I. Allegro" is the work, the composer, and both again."""
    t = re.sub(r'\s*\[\d+\];?', '', plain_title(t).split(' : ')[-1])
    t = re.sub(
        r'^(?:Strauss\b[^:]{0,20}|(?:Johann|Josef|Jos|J|Jr|Sr)\.?\s?(?:II|I|Jr\.?|Sr\.?)?|Franck, C)\s*:\s*', '', t
    )
    t = re.sub(r'^(?:JS|J\.? ?S\.?|WA) / (?:Orch|Arr)\.? [^:]{3,20}:\s*', '', t)
    t = re.sub(
        r'^(?:Traditional|I{1,3}\.)\s*:?\s+(?=[A-Z])', '', re.sub(r'^([^:/]{3,20}) / Arr\.? [^:]{3,20}:', r'\1:', t)
    )
    t = re.sub(rf',? \(?(?:by )?{re.escape(c.split()[-1])}\)?$', '', t, flags=re.I) if len(t.split()) > 2 else t
    m = re.match(r'([^:]{3,30}?),?\s*:\s+', t)
    if (
        m
        and '(' not in m[1]
        and set(norm(m[1]).split()) <= set(norm(c).split()) | {'j', 's', 'w', 'a', 'l', 'van', 'f', 'g', 'p', 'i'}
        and last(c).split()[-1] in norm(m[1]).split()
    ):
        t = t[m.end() :]  # "Prætorius: Musae Sioniae"
    t = re.sub(
        r'\((?:[A-Z][\w’\'.-]+ ){1,3}[A-Z][\w’\'.-]+\)$', lambda m: '' if t[: m.start()][-1:].isalnum() else m[0], t
    )  # "No. 2(Seunghye Hong)"
    t = re.sub(
        rf'^[^:]{{0,24}}\b{re.escape(c.split()[-1] if not c.endswith((" I", " II")) else "Strauss")}(?: II| I|, J\.? ?S\.?|, JS)?\s*[:,–-]\s*',
        '',
        t,
        flags=re.I,
    )
    t = re.sub(
        r'\s*[(\[](?:arr|transcr?|orch|ed|rev|completed|reconstr|recorded|excerpt|featured|version|concert|live|from|official|remaster)\b[^)\]]*[)\]]',
        '',
        t,
        flags=re.I,
    )
    t = re.sub(r',? (?:CD|WD|SC|H\.|M\.|CG|K(?=\d\d?\b)|Wq\.|Z\.|CWV|P\.|TH|MWV|R\.) ?[A-Z]?\d+[a-z]?\b', '', t)
    t = re.sub(r'\s+', ' ', t).strip(' -–:,') or t
    t = (
        re.sub(rf"^(?:{re.escape(c)}|{re.escape(c.split()[-1])})(?:'s|’s)?\s+(?=[A-Z])", '', t)
        if not re.match(r'\S+ I+\b', t)
        else t
    )
    a, _, b = t.partition(': ')
    if b and (bare := lambda x: ' '.join(norm(CATALOG.sub('', x)).split()))(a) == bare(b):
        return a  # the same name on both sides of the colon
    return (
        t if t.count('(') == t.count(')') else re.sub(r'\s*\)$', '', t) if ')' in t else re.sub(r'\s*\([^(]*$', '', t)
    )


def part_of(t, c):
    """Which movement or number a title means: what follows the last colon, or stands in quotation marks. Nothing if it is the whole work."""
    t = tidy(t, c)
    q = re.findall(r'["“«]([^"”»]{4,})["”»]', t)
    p = q[-1] if q and ':' in t else t.rsplit(': ', 1)[1] if ': ' in t else ''
    return frozenset(
        x
        for x in norm(re.sub(r'\([^)]*\)', '', p)).split()
        if len(x) > 2 and x not in ('major', 'minor', 'flat', 'sharp', 'act', 'scene', 'aria', 'the', 'and')
    )


TEMPO = set(
    """allegro allegretto andante andantino adagio presto prestissimo largo larghetto lento moderato molto vivace vivo con brio moto sostenuto
    cantabile menuetto menuet minuet scherzo finale rondo rondeau non troppo assai poco piu ma tempo prelude overture ouverture introduction
    maestoso grave espressivo grazioso variation variations theme tema first second third movement iii op no nr book major minor flat sharp
    symphony sonata piano concerto quartet string violin cello orchestra trio nocturne nocturnes etude etudes prelude preludes waltz waltzes
    impromptu suite in the of and for a act scene aria arie air recitative recitativo recit chorus coro chor choral chorale part pt book bwv hwv rv kv
    hob woo wwv concierto danza dance elegy elegie romance romanza berceuse barcarolle ballade serenade serenata toccata fantasia
    polonaise mazurka rhapsody march marche quintet sextet octet concert tango gavotte gavota minueto vals valse""".split()
)


def alike(p, q):
    return p == q or bool(p and q) and len(p & q) >= 0.5 * min(len(p), len(q))


LASTS = {last(x[0]).split()[-1] for w in D['works'].values() for x in w['c'].values() if x[0] not in SONGS}
NUMBER = re.compile(
    r'\b(?:symphony|sonata|concerto|quartet|quintet|trio|rhapsody|ballade|scherzo|partita|suite)(?: in [a-h](?: flat| sharp)?(?: major| minor)?)? no (\d+)\b'
)
SEEN = collections.Counter()  # how often a performer turns up: an orchestra in hundreds of searches, "Beeth Moz" in two
ODD = re.compile(
    r'samba|bossa|tango|guitar version|piano version|\barr\b|arranged|transc|for harp|for guitar|variation$|excerpt|trailer|theme|\bafter\b|/ orch',
    re.I,
)
OF = {
    'Nessun dorma': 'Turandot',
    "Libiamo ne' lieti calici": 'La traviata',
    'La donna è mobile': 'Rigoletto',
    'Ride of the Valkyries': 'Die Walküre',
}
AVOID = set(
    map(
        str.strip,
        """orquesta sinfonica de hamhung|beeth moz|cosmicfruit|the great kat|classic hertz|index finger|cha medical center|
    cyberchambermusic|hamada takasi|renato tagliabue|instrumental music factory|the cathedral 대성당|gerardo taube horowitz|
    carlo diminico|hana|jyoze|canon pachelbel|carmina burana|musique triste|roe deers""".replace('\n', '').split('|'),
    )
)
OWN = {
    'bwv': 'bach',
    'hwv': 'handel',
    'rv': 'vivaldi',
    'hob': 'haydn',
    'wwv': 'wagner',
    'kv': 'mozart',
    'twv': 'telemann',
}
# Composers without a work in ten Wikipedias: a title that begins with their name is theirs, whoever else is on the record.
OTHERS = re.compile(
    r'(?:^| : )(?:(?:[A-Z][\w.-]*,? ){0,2})(?:Keiser|Telemann|Buxtehude|Hasse|Torelli|Hummel|Rott|Manfredini|Locatelli|Geminiani|Albinoni|'
    r'Marcello|Reinecke|Rubinstein|Frahm|Anon\w*): '
)


def find(w, c):
    """The best known recordings of a work: one, or up to six numbers of a well-known opera, ballet or cycle."""
    N, K, sur = names_of(w), cats(w), last(c)
    no = (re.search(r'\bno (\d+)\b', norm(w['l'])) or [0, ''])[1]
    want = [f'{sur} {n}' for n in dict.fromkeys([norm(w['l'])] + N[:2])][:3]
    got = {}
    for i, q in enumerate(want):
        if i and got:
            break
        for t in tracks(q):
            title, hay = norm(t[1]), f' {norm(t[1])} {norm(t[2])} {norm(t[3])} '
            if (
                t[2].startswith('THE CATHEDRAL')
                or {norm(x) for x in [t[2], *(KEPT.get(f'#{t[0]}') or [[]])[0]]} & AVOID
                or NOT.search(t[1] + ' ' + t[3])
                or NOT.search(t[2])
                or f' {sur} ' not in hay
                or len(t[1]) > 130
            ):
                continue
            k2 = {
                (a.lower().rstrip('v') if a.lower() == 'kv' else a.lower(), b.lower()) for a, b in CATALOG.findall(t[1])
            }
            if (
                any(OWN[a.lower()] != sur.split()[-1] for a in re.findall(r'\b(BWV|HWV|RV|Hob|WWV|KV|TWV)\b', t[1]))
                or OTHERS.search(t[1])
                and not OTHERS.search(c + ': ')
            ):
                continue
            named = any(re.search(rf'(?:^| ){re.escape(n)}(?: |$)(?!\d)', title) for n in N)
            other = {norm(x).split()[-1] for x in re.findall(r'(?:^| : )([^:]{2,24}): ', t[1]) if norm(x)}
            if other & LASTS and sur.split()[-1] not in other:
                continue  # "Beethoven: Symphony No. 7" on a record with Haydn
            if no and (m := NUMBER.search(title)) and m[1] != no:
                continue
            if K and k2 and not (K & k2) and any(a in {x for x, _ in K} for a, _ in k2):
                continue  # another work of the same name: a different number in the catalogue
            if named or (K & k2):
                got.setdefault(norm(CATALOG.sub('', t[1])).replace(sur, '').strip(), t)
    good = lambda t: (
        (t[4] or 0)
        * (1 if SEEN[t[2]] >= 12 else 0.55)
        * (0.35 if ODD.search(t[1]) else 1)
        * (0.4 if sur.split()[-1] in norm(t[2]).split() else 1)
    )
    L = sorted(got.values(), key=lambda t: -good(t))
    out, parts = [], []
    for t in L:
        p = part_of(t[1], c)
        p = frozenset() if p <= set(' '.join(N).split()) | {'produced'} else p  # "Boléro: Boléro"
        if parts and (not p or any(alike(p, q) for q in parts)):
            continue
        parts.append(p)
        out.append(t)
        if len(out) >= (6 if w['n'] >= 50 else 4 if w['n'] >= 34 else 2 if w['n'] >= 22 else 1) or (
            not p and not STAGE.search(' '.join(w['k'])) and 'ballet' not in w['k']
        ):
            break
    return out


def other_names(w, title):
    """What people call it, for the search: "Moonlight Sonata", "Für Elise", "Para Elisa". Names that stand in the title already are left out."""
    have, out = norm(title), []
    for l, n in sorted(
        [['en', w['l']]] + w.get('names', []), key=lambda x: (x[0].rstrip('*') != 'en', x[0].endswith('*'))
    ):
        n = re.sub(r'\s*\([^)]*\)', '', n).strip()
        k = norm(CATALOG.sub('', n))
        if (
            3 < len(k)
            and len(n) <= 48
            and k not in have
            and not any(k == norm(x) for x in out)
            and not re.fullmatch(r'(?:symphonie|sinfonia|sinfonie|sinfon[ií]a) n\S* \d+.*', k)
        ):
            out.append(n)
    return out[:10]


SMALL = set('in of the from for a and la le il de no op'.split())
# Whom a surname means by itself: the composer with most to their name. Names that are also first names, words or somebody else's count for nobody.
FIRST = {}
for w in D['works'].values():
    for q, x in w['c'].items():
        if x[0] not in SONGS:
            k, n = last(x[0]).split()[-1], D['composers'].get(q, {}).get('n', 0)
            FIRST[k] = max(FIRST.get(k, (0, '')), (n, x[0]))
for k in """williams price still field bridge ireland gould anderson hill carter cage bonds riley adam alain arnold thomas martin young smith
    leo leroy franz albert ernst grand smyth bull hall engel klein haas hill robles castro calvo plaza soro wolf berg blow king marx cole simon
    stone taylor moore clarke brown white green black ross edwards gluck rose long day may benjamin harrison glass reich adams jenkins""".split():
    if k not in ('gluck', 'glass', 'reich', 'wolf', 'berg'):
        FIRST[k] = (0, '')


def theirs(t, c):
    """Whether a record says that it is by this composer: the whole name, or the surname where it can only be them."""
    hay, k = f' {norm(t[1])} {norm(t[2])} {norm(t[3])} ', last(c).split()[-1]
    return f' {norm(c)} ' in hay or (FIRST.get(k) or (0, ''))[1] == c and f' {last(c)} ' in hay


PLAYS = re.compile(r'\b(?:conducts?|plays?|spielt|dirigiert|joue|toca|dirige)\b', re.I)
POOR = re.compile(
    r'healing|introduction to|\bteil \d|kapitel|\bband \d|hörbuch|audiobook|\bvariation\b|\bsamba\b|\bremix|\bfor kids\b|ambient',
    re.I,
)
ASKED = set(
    'barriere stolzel rachmaninov tchaikowsky tschaikowsky tchaikovski skrjabin haendel schostakowitsch prokofjew moussorgsky strawinsky'.split()
)  # everyone asked for by name: a title that begins with one of them is not by another


def number(title):
    """What tells two pieces of one composer apart: the numbers in their catalogues, which of an opus, and which movement."""
    return (
        {(a.lower().rstrip('v') if a.lower() == 'kv' else a.lower(), b.lower()) for a, b in CATALOG.findall(title)},
        frozenset(re.findall(r'\bno\.? ?(\d+)', title.lower())),
        tuple(re.findall(r'(?:^|[ :])([IVX]+)[.:]', title)),
    )


def by_word(piece, c):
    """The best known recording of a piece asked by name: every word of the name is in the title, and the composer is on the record."""
    sur = last(c)
    P = [x for x in norm(re.sub(r'\([^)]*\)', '', piece)).split() if x not in SMALL]
    # "Symphony No. 2" and "Dreams" are by many, and some of them conduct: the composer stands in the title, or alone on the record
    plain = len(P) < 2 or all(x in TEMPO or x.isdigit() or len(x) == 1 for x in P)
    K = {(a.lower(), b.lower()) for a, b in CATALOG.findall(piece)}
    got = {}
    for q in dict.fromkeys([f'{sur} {norm(piece)}', f'{sur} {" ".join(P)}']):
        if got:
            break
        for t in tracks(q):
            H = f' {norm(t[1])} '
            if (
                t[2].startswith('THE CATHEDRAL')
                or {norm(x) for x in [t[2], *(KEPT.get(f'#{t[0]}') or [[]])[0]]} & AVOID
                or NOT.search(t[1] + ' ' + t[3])
                or NOT.search(t[2])
                or len(t[1]) > 130
                or not theirs(t, c)
                or plain
                and f' {sur} ' not in f' {norm(t[1])} '
                and (
                    f' {sur} ' not in f' {norm(t[3])} '
                    or PLAYS.search(t[3])
                    or (LASTS | ASKED) & set(norm(t[3]).split()) - set(sur.split())
                )
                or len(re.findall(r'\bNo\.? ?\d', t[1])) > 3
                or POOR.search(t[1])
                and not POOR.search(piece)
            ):
                continue
            if (
                any(OWN[a.lower()] != sur.split()[-1] for a in re.findall(r'\b(BWV|HWV|RV|Hob|WWV|KV|TWV)\b', t[1]))
                or OTHERS.search(t[1])
                and not OTHERS.search(c + ': ')
            ):
                continue
            other = {norm(x).split()[-1] for x in re.findall(r'(?:^| : )([^:]{2,24}): ', t[1]) if norm(x)}
            if other & (LASTS | ASKED) and sur.split()[-1] not in other:
                continue
            k2 = {(a.lower(), b.lower()) for a, b in CATALOG.findall(t[1])}
            if K and k2 and not K & k2 and {x for x, _ in K} & {x for x, _ in k2}:
                continue  # Op. 6 No. 8 is not Op. 8 No. 6
            if all(re.search(rf' {re.escape(x)}(?:s|e|es|n)? ' if len(x) > 3 else rf' {re.escape(x)} ', H) for x in P):
                got.setdefault(norm(CATALOG.sub('', t[1])).replace(sur, '').strip(), t)
    good = lambda t: (
        (t[4] or 0)
        * (1 if SEEN[t[2]] >= 12 else 0.55)
        * (0.35 if ODD.search(t[1]) else 1)
        * (0.4 if sur.split()[-1] in norm(t[2]).split() else 1)
    )
    return sorted(got.values(), key=lambda t: -good(t))[:1]


def composers():
    """(composer as Wikidata or MusicBrainz knows them, piece) for every line of classics_by_name.txt."""
    Q = {norm(x[0]): (c, x[0], x[1]) for w in D['works'].values() for c, x in w['c'].items()}
    L = [l.strip().split(': ', 1) for l in open('classics_by_name.txt', encoding='utf-8') if l.strip() and l[0] != '#']
    ASKED.update(last(a).split()[-1] for a, _ in L)
    want = {norm(a) for a, _ in L} - set(Q)
    rows_, num = collections.defaultdict(list), {}
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = (l.rstrip('\n').split('\t') + [''])[:8]
        num[r[0]] = r
        if norm(r[2]) in want:
            rows_[norm(r[2])].append(r)
    for l in open(DUMP + 'artist_alias', encoding='utf-8'):
        r = l.split('\t', 4)
        if norm(r[2]) in want and r[1] in num:
            rows_[norm(r[2])].append(num[r[1]])
    age = lambda r: int(r[4]) if r[4].lstrip('-').isdigit() else 0
    out = []
    for a, P in L:
        k = norm(a)
        if k in Q:
            c = Q[k]
        else:
            R = sorted((r for r in rows_[k] if 900 < age(r) < 1965), key=lambda r: (norm(r[2]) != k, age(r)))
            if not R:
                print('not known:', a)
                continue
            r = R[0]
            known_ = next((q for q, x in D['composers'].items() if r[1] in x['mb']), None)
            if known_ and (n := next((x for w in D['works'].values() for y, x in w['c'].items() if y == known_), None)):
                out += [((known_, n[0], n[1]), p.strip()) for p in P.split(';') if p.strip()]  # Gluck and von Gluck
                continue
            c = ('mb:' + r[1], a, age(r))
            D['composers'][c[0]] = {'mb': [r[1]], 'dz': [], 'iso': [r[3]] if r[3] else [], 'n': 0, 'b': r[4], 'd': r[5]}
        out += [(c, p.strip()) for p in P.split(';') if p.strip()]
    return out


def year_of(w, born, died):
    """The first performance, or when it was written, or when it was published, in that order. Nothing later than the year after the composer's
    death: Bizet's symphony was first played in 1935 and is not of 1935."""
    y = w.get('y', {})
    for f in ('first', 'inception', 'published'):
        v = y.get(f)
        round_ = v in (1700, 1750, 1800, 1850, 1900, 2000) and not any(
            0 < abs(v - x) <= 3 for x in y.values()
        )  # "the 1850s", not a year
        if v and not round_ and born + 8 <= v <= (died or 2000) + 1:
            return v
    return 0


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    mine = lambda k, x: (
        (x.get('work') and k == new_id('s', 'work', x['work'], norm(x['title'])))
        or k == new_id('s', 'piece', x['credits'][0]['artist'], norm(x['title']))
    )
    if not MORE:
        for k in [
            k
            for k, x in songs.items()
            if x.get('genre_basis') == 'given' and x.get('added') == 'catalogue' and mine(k, x)
        ]:
            del songs[k], media[k]  # a rerun rebuilds what an earlier run added
    by_mb = {r['mb']: a for a, r in arts.items() if r.get('mb')}
    by_name = collections.defaultdict(list)
    n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
    for a, r in arts.items():
        for x in {norm(r['name']), norm(r.get('alias', ''))} - {''}:
            by_name[x].append(a)
    have_dz = {m['dz']: k for k, m in media.items() if m.get('dz')}
    CS = {c['id'] for c in json.load(open(REPO + '/data/countries.json'))}
    NAMED = composers()
    mbs = {m for p in D['composers'].values() for m in p['mb']}
    info = {}
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = (l.rstrip('\n').split('\t') + [''])[:8]
        if r[1] in mbs:
            info[r[1]] = r
    todo = []
    for q, w in D['works'].items():
        C = [(c, *x) for c, x in w['c'].items() if x[0] not in SONGS]
        if (
            not C
            or not any(KIND.search(k) for k in w['k'])
            or any(
                'anthem' in k or k in ('song', 'single', 'hymn', 'Christian hymn', 'Christmas carol') for k in w['k']
            )
        ):
            continue
        c = max(C, key=lambda x: D['composers'].get(x[0], {}).get('n', 0))
        if D['composers'].get(c[0], {}).get('n', 0) < 20:
            continue
        todo.append((q, w, c))
    todo.sort(
        key=lambda x: (any(STAGE.search(k) for k in x[1]['k']), -x[1]['n'])
    )  # an aria known by itself before the opera it is from
    print(len(todo), 'works', len({c[0] for _, _, c in todo}), 'composers')
    with cf.ThreadPoolExecutor(8) as ex:
        MORE or list(ex.map(lambda x: find(x[1], x[2][1]), todo))
        list(ex.map(lambda x: by_word(x[1], x[0][1]), NAMED))
        SEEN.update(a for q, T in KEPT.items() if q[0] != '#' for a in {t[2] for t in T})
        F = [[] for _ in todo] if MORE else list(ex.map(lambda x: find(x[1], x[2][1]), todo))
        G = list(ex.map(lambda x: by_word(x[1], x[0][1]), NAMED))
        picked = {t[0] for L in F + G for t in L}

        def more(i):
            if f'#{i}' not in KEPT:
                d = deezer(f'track/{i}', RATE) or {}
                KEPT[f'#{i}'] = [[c['name'] for c in d.get('contributors', [])], d.get('isrc')]

        list(ex.map(more, picked))
    keep_json(AT, KEPT)
    print(
        len(NAMED),
        'pieces asked by name;',
        'not found:',
        '; '.join(f'{c[1]}: {p}' for (c, p), L in zip(NAMED, G) if not L),
    )
    todo += [('', {'l': p, 'n': 20, 'k': []}, c) for c, p in NAMED]
    F += G
    OLD = {norm(x[0]) for w in D['works'].values() for x in w['c'].values() if x[1] < 1870}
    his = collections.defaultdict(list)  # composer -> their works with a year, to date a piece by the work it is from
    for v, w, (c, _, born) in todo:
        if v and (y := year_of(w, born, int(D['composers'][c].get('d') or 0))):
            his[c].append((v, y, [x for x in names_of(w)[:8] if len(x) > 5 and ' ' in x or len(x) > 7], cats(w)))
    used, added, by_c, none, told = set(), [], collections.Counter(), [], collections.defaultdict(list)
    titles = collections.defaultdict(
        list
    )  # composer -> what their pieces are called, to see whether one asked by name is there
    there = collections.defaultdict(list)
    if MORE:
        for s in songs.values():
            r = arts[s['credits'][0]['artist']]
            for x in {norm(r['name']), norm(r.get('alias', ''))} - {''}:
                titles[x].append(f' {norm(s["title"])} {norm(" ".join(s.get("also", [])))} ')
                there[x].append(number(s['title']))
    for (q, w, (c, cname, born)), L in zip(todo, F):
        p = D['composers'][c]
        if not L and q:
            none.append(f'{cname}: {w["l"]}')
        died = int(p.get('d') or 0)
        y0 = year_of(w, born, died)
        P = [x for x in norm(re.sub(r'\([^)]*\)', '', w['l'])).split() if x not in SMALL]
        if not q and any(all(f' {x}' in h for x in P) for h in titles[norm(cname)]):
            continue  # "Moonlight Sonata" is there as the Sonata No. 14
        for t in L:
            y = y0
            if not y:  # an aria is as old as its opera
                hay = norm(t[1] + ' ' + t[3] + ' ' + OF.get(w['l'], ''))
                y = next(
                    (
                        year_of(v, born, died)
                        for _, v, (d, _, _) in todo
                        if d == c
                        and any(STAGE.search(k) for k in v['k'])
                        and any(re.search(rf'\b{re.escape(x)}\b', hay) for x in names_of(v)[:4] if len(x) > 4)
                    ),
                    0,
                )
            if not q:
                hay, k2 = (
                    norm(t[1]),
                    {
                        (a.lower().rstrip('v') if a.lower() == 'kv' else a.lower(), b.lower())
                        for a, b in CATALOG.findall(t[1])
                    },
                )
                q, y = next(
                    (
                        (v, z)
                        for v, z, N, K in his[c]
                        if K & k2 or not (K and k2) and any(re.search(rf'\b{re.escape(x)}\b(?! \d)', hay) for x in N)
                    ),
                    ('', 0),
                )
            if t[0] in used:
                continue
            k = number(t[1])
            if MORE and any(k[0] & x[0] and k[1:] == x[1:] for x in there[norm(cname)]):
                continue  # the same movement of the same work is there under another name
            there[norm(cname)].append(k)
            used.add(t[0])
            m = next((x for x in p['mb'] if x in by_mb), None)
            a = by_mb[m] if m else None
            if not a:
                m = next((x for x in p['mb'] if x in info), p['mb'][0] if p['mb'] else None)
                a = new_id('a', m or c)
                r = info.get(m, [''] * 8)
                cc = next((x for x in [r[3], *p['iso']] if x in CS), None)
                arts[a] = {
                    'id': a,
                    'name': cname,
                    **({'mb': m} if m else {}),
                    **({'country': cc} if cc else {}),
                    'born': born,
                    **({'ended': died} if died else {}),
                    'person': True,
                    'added': 'catalogue',
                }
                if r[2] and norm(r[2]) != norm(cname) and not latin(r[2]):
                    arts[a]['alias'] = r[2]
                if m:
                    by_mb[m] = a
                by_name[norm(cname)].append(a)
            who = [
                y.strip()
                for x in dict.fromkeys(KEPT.get(f'#{t[0]}', [[t[2]]])[0] + [t[2]])
                for y in re.split(r'[/|]' if '/' in x or '|' in x else ', ' if x.count(', ') > 1 else r'\Z(?!\Z)', x)
            ]
            who = [
                x
                for x in dict.fromkeys(who)
                if last(cname) not in norm(x).split() and norm(x) != 'various artists' and norm(x) not in OLD
            ]
            who = [x for x in who if sum(norm(y) in norm(x) for y in who) < 3]  # "A and B" beside A and B
            P = []
            for x in who[:3]:
                b = max(by_name.get(norm(x), []), key=lambda i: n[i], default=None)
                if not b:
                    b = new_id('a', 'name', 'classic', norm(x))
                    arts[b] = {'id': b, 'name': x, 'added': 'catalogue'}
                    by_name[norm(x)].append(b)
                if b != a and b not in P:
                    P.append(b)
            title = tidy(t[1], cname)
            asked = [x for x in norm(re.sub(r'\([^)]*\)', '', w['l'])).split() if x not in SMALL]
            if not w['k'] and sum(f' {x}' in f' {norm(title)}' for x in asked) * 2 < len(asked):
                title = plain_title(t[1]).replace(' : ', ': ')  # the name of the work went with the composer's
            part = part_of(t[1], cname)
            line = frozenset(
                x
                for x in part or norm(CATALOG.sub('', title)).split()
                if x not in TEMPO and not x.isdigit() and len(x) > 1
            )
            if len(line) > 1 and any(alike(line, x) for x in told[cname]):
                continue  # "Nessun dorma" is in Turandot
            told[cname].append(line)
            titles[norm(cname)].append(f' {norm(title)} {norm(" ".join(other_names(w, title)))} ')
            if any(STAGE.search(k) for k in w['k']) and len(title) > 40:
                title = re.sub(r'\s*\([^)]*\)\s*$', '', title)  # who sings it, in the terms of the plot
            g = (
                'opera'
                if any(STAGE.search(k) for k in w['k']) and cname not in ('Johann Sebastian Bach',)
                else 'impression'
                if cname in IMPRESSION
                else 'minimal'
                if cname in MINIMAL
                else 'romantic'
                if cname in ROMANTIC
                else next(e for b, e in reversed(ERA) if born >= b)
            )
            old = have_dz.get(t[0])
            s = old or (new_id('s', 'work', q, norm(title)) if q else new_id('s', 'piece', a, norm(title)))
            if s in songs and not old:
                continue
            if old:
                if q:
                    songs[s]['work'] = q
                songs[s].pop('written', None)
                if y:
                    songs[s]['written'] = y
                songs[s]['also'] = other_names(w, songs[s]['title'])
                if songs[s]['credits'][0]['artist'] != a:  # the composer first
                    songs[s]['credits'] = [{'artist': a, 'role': 'main'}] + [
                        {**x, 'role': 'with'} for x in songs[s]['credits'] if x['artist'] != a
                    ]
                media[s]['g'] = [g] + [x for x in media[s].get('g', []) if x != g][:2]
                continue
            songs[s] = {
                'id': s,
                'title': title,
                'credits': [{'artist': a, 'role': 'main'}] + [{'artist': b, 'role': 'with'} for b in P],
                **({'written': y} if y else {}),
                **({'work': q} if q else {}),
                **({'also': o} if (o := other_names(w, title)) else {}),
                'genre': g,
                'genre_basis': 'given',
                'added': 'catalogue',
            }
            r = min((t[4] or 0) / 1000, 999)
            media[s] = {
                'song': s,
                'pop': max(12, min(88, round(24 + r * 0.055 + w['n'] * 0.2))),
                'dz': t[0],
                **({'art': 'dz:' + t[5]} if t[5] else {}),
                'g': [g],
                'b': 'classical',
            }
            by_c[cname] += 1
            added.append(
                (
                    media[s]['pop'],
                    cname,
                    title,
                    y,
                    [arts[b]['name'] for b in P],
                    w['l'] if w.get('names') else '* ' + w['l'],
                )
            )
    added.sort(key=lambda x: -x[0])
    print(
        len(added),
        'recordings of',
        len({x[1] for x in added}),
        'composers; without a year',
        sum(1 for x in added if not x[3]),
        '; no recording found',
        len(none),
    )
    print(by_c.most_common(60))
    for x in added:
        print(*x, sep=' | ')
    print('NONE', none)
    used_ = {c['artist'] for s in songs.values() for c in s['credits']}
    for a in [a for a, r in arts.items() if a not in used_ and r.get('added') == 'catalogue']:
        del arts[a]
    if WRITE:
        for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
            B = collections.defaultdict(list)
            for r in recs.values():
                B[r[f][2]].append(r)
            for b, R in B.items():
                dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))


if __name__ == '__main__':
    main()
