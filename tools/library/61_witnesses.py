"""Takes a genre from artists for whom no witness is left. Run after songs were added, before steps 56, 62 and 34.

    python3 61_witnesses.py            says which artists would lose what, and which have a second witness
    python3 61_witnesses.py --write

Three ways of reading gave labels that nobody would give:
- step 26 takes who plays a genre from Wikidata and from the genre's own article, and an article also names those who came after, or who only
  live there. Scorpions and Rammstein stood under the rock of East Germany, and every rock band of Indonesia under Qasidah;
- a wide word such as "latin" or "folk" was read as the one of its genres that was alive in the singer's country (TOO_WIDE in styles.py);
- a tag met the name of another genre: "golden age" the golden age of Sudanese song, and "post-punk revival" the one of Minsk.

Such a label stays when somebody else says so too: people who have the artist in a list of the genre, listeners' tags or the shelf at Discogs, or
the genre's story, which was written from its article by reading it. What Wikidata says of an artist counts by itself, unless all else he plays is
far away on the tree; then it needs the same."""

import collections, importlib, json, os, re, sys
from common import *
from styles import TOO_WIDE, Styles, norm as norm_

WRITE = '--write' in sys.argv
SHARE = 0.08  # of the people who have an artist in any list, so many must have him in a list of this genre
# Links that say the truth though nobody else does: read by eye among those that would go
SURE = {
    'nigerianreggae': {'Majek Fashek', 'Ras Kimono'},
    'sufikafi': {'Abida Parveen'},
    'maskandi': {'Busi Mhlongo'},
    'rautalanka': {'Laika & the Cosmonauts'},
    'danceband': {'Vera Lynn'},
    'quebecsong': {'Karkwa', 'Kate & Anna McGarrigle'},
    'alte': {'Nonso Amadi', 'Show Dem Camp'},
    'palodemayo': {'Dimensión Costeña'},
    'kidandali': {'Radio & Weasel'},
    'technocumbia': {'Fito Olivares'},
    'dansi': {'Remmy Ongala'},
    'cadencelypso': {'The Swingin’ Stars of Dominica'},
    'coladeira': {'Simentera'},
    'joik': {'Frode Fjellheim', 'Sverre Kjelsberg'},
    'rumbacongo': {'Les Bantous de la Capitale'},
    'sufirock': {'Kailash Kher'},
    'batuku': {'Elida Almeida'},
    'klapa': {'Klapa s mora'},
    'guarania': {'Berta Rojas'},
    'tsugaru': {'三橋美智也'},
    'rokyoku': {'三波春夫'},
    'makossa': {'Francis Bebey'},
    'gnawa': {'Malika Zarra', 'Majid Bekkas'},
    'songo': {'Los Van Van'},
    'rai': {'Biyouna'},
    'pubrock': {'Wreckless Eric'},
    'hunnu': {'The HU', 'Uuhai'},
    'weimarcabaret': {'Marlene Dietrich', 'Max Raabe', 'Palast Orchester mit seinem Sänger Max Raabe'},
    'salsa': {'Michi Sarmiento'},
    'indiefolk': {'Dan Mangan', 'Bahamas', 'The Low Anthem', 'Blaudzun', 'Taken by Trees', 'Julia Stone'},
    'folkrev': {'Hootenanny Singers'},
    # Composers, whom listeners only call "classical"; the players and singers of the same pieces are of no such school
    'baroque': set('Dietrich Buxtehude|Heinrich Biber|Benedetto Marcello|Giovanni Battista Pergolesi'.split('|')),
    'classical': set(
        'Joseph Bologne Chevalier de Saint-Georges|Étienne Méhul|Thomas Arne|Carl Friedrich Abel|Antonio Soler'.split(
            '|'
        )
    ),
    'romantic': set(
        'Ralph Vaughan Williams|Alexander Scriabin|Johann Strauss II|Johann Strauss I|Léo Delibes|Fritz Kreisler|Stanisław Moniuszko|Mauro Giuliani'
        '|Hugo Wolf|Fernando Sor|Edouard Lalo|Anatoly Lyadov|Mily Alexeyevich Balakirev|John Field|Johan Svendsen|Johan Halvorsen'
        '|Ignacy Jan Paderewski|Hugo Alfvén|Hubert Parry|Christian Sinding|Carl Reinecke'.split('|')
    ),
    'opera': {'Johann Strauss II', 'Emmerich Kálmán'},
    'impression': set(
        'Isaac Albéniz|Ottorino Respighi|Francisco Tárrega|Manuel de Falla|Enrique Granados|Paul Dukas|Lili Boulanger'.split(
            '|'
        )
    ),
    'modernism': set(
        'Dmitri Shostakovich|George Gershwin|Francis Poulenc|Samuel Barber|Olivier Messiaen|Heitor Villa-Lobos|Carl Orff|György Ligeti|Anton Webern'
        '|Toru Takemitsu|Percy Grainger|Karol Szymanowski|Florence Price|Edgard Varèse|Zoltán Kodály|Silvestre Revueltas|Peter Warlock'
        '|Fikret Amirov|Darius Milhaud|Alberto Ginastera|Xian Xinghai|William Grant Still|Reinhold Glière|Peter Sculthorpe|Manuel Ponce|Gerald Finzi'
        '|Fela Sowande|Dmitry Kabalevsky|Ahmet Adnan Saygun|Krzysztof Penderecki|Arthur Honegger|Chen Gang|Agustín Barrios|Kosaku Yamada'.split(
            '|'
        )
    ),
    'minimal': {'John Tavener', 'Pauline Oliveros'},
    'postminimal': set(
        'Library Tapes|Anne Müller|Gavin Bryars|Karl Jenkins|Joby Talbot|Ola Gjeilo|Philip Sheppard|Andrea Vanzo|Atli Örvarsson'.split(
            '|'
        )
    ),
}
GL = importlib.import_module('51_genre_lists')
T = importlib.import_module('56_their_genre')
G, L = GL.G, GL.L


def kin():
    """{genre: the genres one and two steps from it on the tree}"""
    nb = collections.defaultdict(set)
    for r in json.load(open(REPO + '/data/parentage.json', encoding='utf-8')):
        nb[r['from']].add(r['to'])
        nb[r['to']].add(r['from'])
    return nb, {g: {g} | nb[g] | {y for x in nb[g] for y in nb[x]} for g in G}


FILM = {'film composer', 'film score composer', 'film composers', 'original score', 'cinematic classical'}
# Genres that a wide word spilt over their neighbours: Sabaton under the metal of Finland, Madredeus under Latin pop
SPILT = set(
    'ostrock visualkei reggaeton latinpop finnishmetal neuedeutscheharte norwegianblackmeta salsa grime turkfolk'.split()
)
SPILT_FAR = set('ostrock visualkei finnishmetal neuedeutscheharte norwegianblackmeta'.split())
# The name of a genre, or a part of it, that people write when they mean another: only artists from these countries keep the label
ONLY = {
    'sudanesepopularson': {'SD', 'SS'},
    'ruspostpunk': set('RU BY UA KZ KG UZ LT LV EE MD GE AM AZ'.split()),
}


def tags_of(num):
    """{artist: [(tag, how many)]}, and the shelves alone: what listeners wrote beside his name at MusicBrainz, and the shelves his records stand on at Discogs."""
    who, tags, shelf = {}, collections.defaultdict(list), collections.defaultdict(list)
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 2)
        if r[1] in num:
            who[r[0]] = num[r[1]]
    tag = {r[0]: r[1] for r in (l.split('\t', 2) for l in open(DUMP + 'tag', encoding='utf-8'))}
    for l in open(DUMP + 'artist_tag', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[0] in who and int(r[2]) > 0:
            tags[who[r[0]]].append((tag[r[1]], int(r[2])))
    for l in open(os.path.join(CACHE, 'dg_styles.tsv'), encoding='utf-8'):
        i, X = l.rstrip('\n').split('\t')
        if i in num:
            shelf[num[i]] = [(x.rsplit(':', 1)[0], int(x.rsplit(':', 1)[1])) for x in X.split('|')]
            tags[num[i]] += shelf[num[i]]
    return tags, shelf


# So wide that people have no lists of them, or name them something else
BROAD = set(
    'poprock altrock softrock indierock indiepop dancepop electropop poprap hiphop singersong folkrock rocknroll altpop'
    ' classical baroque romantic opera modernism impression holiday'.split()
)
KIN = [
    x.split()
    for x in (
        'jazz swing|swing tinpan|contempjazz vocaljazz|contempjazz modjazz|folkrev folkrock|soul rnb|downtempo triphop|downtempo acidjazz'
        '|downtempo indietronica|downtempo newage|downtempo ambient|ambient berlinschool|ambient newage|ambient postminimal|ambient idm'
        '|ambient shoegaze|hardrock bluesrock|hardrock metal|hardrock glammetal|hardrock grunge|hardrock softrock'
    ).split('|')
]


# Read by eye: labels of artists whose lists only name the music of their country, so that nobody there could have contradicted them
WRONG = {
    'abstracthiphop': ['Ali Sethi'],
    'amapiano': ['R2Bees', 'Yemi Alade'],
    'bhajan': ['Alka Yagnik', 'Asha Bhosle'],
    'bluegrass': ['Dolly Parton', 'Hugo', 'Michael Martin Murphey'],
    'bluesrock': ['Chet Atkins'],
    'bossa': ['Jeanette'],
    'britpop': ['Take That'],
    'cloudrap': ['P!nk'],
    'contempjazz': [
        'Ablaye Cissoko',
        'Adnan Sami',
        'Afro-Cuban All Stars',
        'Amira Medunjanin',
        'Antibalas',
        'Ballaké Sissoko',
        'Besh o droM',
        'Black Coffee',
        'Can Bonomo',
        'Dengue Fever',
        "Fat Larry's Band",
        'Iyaz',
        'José Luis Perales',
        'Kayah',
        'Kraak & Smaak',
        'Mousse T.',
        'Nivea',
        'Otis Taylor',
        'Robbie Dupree',
        'Rokia Traoré',
        'SUD',
        'Владимир Кузьмин',
    ],
    'cumbia': ['Alfredo Zitarrosa'],
    'dancehall': ['Erphaan Alves'],
    'disco': ['中原めいこ'],
    'downtempo': [
        'AlunaGeorge',
        'Anggun',
        'Black',
        'Chicane',
        'Daniel Bélanger',
        'Duke Dumont',
        'Ewan McGregor',
        'Fluke',
        'Go_A',
        'Grace',
        'JXL',
        'Lisa Stansfield',
        'Loona',
        'Mylo',
        'Nicole Kidman',
        'OceanLab',
        'Olly Alexander',
        'Paul Hardcastle',
        'S. Carey',
        'Saint Etienne',
        'Sonny Fodera',
        'The Beloved',
        'White Town',
        'York',
        'Étienne de Crécy',
    ],
    'emo': ['Blood Orange'],
    'folkrev': [
        'Axel Bauer',
        'Chrisye',
        'Edip Akbayram',
        'Guillermo Portabales',
        'Michel Delpech',
        'Miguel Mateos/ZAS',
        'Minako Yoshida',
        'Nelson Gonçalves',
        'יהודית רביץ',
        'שלמה ארצי',
        '中原めいこ',
    ],
    'funk': ['Rita Lee'],
    'fusion': ['Baden Powell', 'ጌታቸው፡መኩሪያ'],
    'gospel': [
        'Betty Wright',
        'Billy Preston',
        'Charlie Rich',
        'Donny Hathaway',
        'Elvis Presley',
        'Etta James',
        'Jerry Lee Lewis',
        'Johnnie Taylor',
        'Little Richard',
        'Lou Rawls',
        'Lucky Peterson',
        'Mario Winans',
        'Melba Moore',
        'Nina Simone',
        'Otis Redding',
        'Pat Boone',
        'Ray Charles',
        'Solomon Burke',
        'Stephanie Mills',
        'The Manhattan Transfer',
        'The Pointer Sisters',
        'Wanda Jackson',
    ],
    'gothrock': ['-M-', 'Nautilus Pompilius'],
    'hardrock': [
        'Ace',
        'Badfinger',
        'David Essex',
        'John Lennon',
        'Marmalade',
        'Pilot',
        'The Beatles',
        'The Kinks',
        'Wizzard',
    ],
    'hindustani': ['Harrdy Sandhu'],
    'house': ['Tanghetto'],
    'hyperpop': ['Ali Sethi'],
    'indiefolk': ['Loreena McKennitt', 'Secret Garden'],
    'industrial': ['Uverworld'],
    'laiko': ["Aphrodite's Child", 'Demis Roussos'],
    'latinpop': [
        'Bajofondo',
        'Bebel Gilberto',
        'Charly García',
        'Daniela Mercury',
        'El Bebeto',
        'Liberación',
        'Los Pericos',
        'Rubén Blades',
        'Tito Nieves',
    ],
    'mariachi': ['Justo Betancourt', 'Paulina Rubio', 'Silvio Rodríguez'],
    'modernlaiko': ['Demis Roussos'],
    'mpb': ['Asa de Águia'],
    'newage': ['Karan Aujla'],
    'numetal': [
        'Aaron Lewis',
        'Everlast',
        'Ghostemane',
        'N.E.R.D.',
        'O Rappa',
        'OMI',
        'Professor Green',
        'Red Hot Chili Peppers',
        'Run-D.M.C.',
        'Talisman',
        'Vanilla Ice',
        'YUNGBLUD',
    ],
    'postrock': ['TV on the Radio'],
    'psych': ['Bombino', 'Lucio Battisti', 'Tinariwen'],
    'salsa': ['Don Miguelo'],
    'samba': ['Fagner', 'Zé Ramalho'],
    'shoegaze': ['AURORA'],
    'suomirock': ['Finntroll'],
    'symphonicmetal': ['Ария'],
    'synthpop': [
        '999',
        'Buzzcocks',
        "Des'ree",
        'East 17',
        'Jennifer Paige',
        'Londonbeat',
        'Madness',
        'Skids',
        'Television',
        'The Adverts',
        'The Members',
        'The Only Ones',
        'The Ruts',
    ],
    'techno': ['Fenua'],
    'thrash': ['Ария'],
    'triphop': ['Shantel'],
    'varietefrancaise': ['Disiz'],
    'vocaljazz': ['Lamp'],
}


# Countries whose singer-songwriters have a name and a page of their own
SONGWRITERS = {
    'IT': 'cantautori',
    'DE': 'liedermacher',
    'AT': 'liedermacher',
    'NL': 'kleinkunst',
    'BR': 'mpb',
    'CU': 'nuevatrova',
}


def songwriters(songs, media, arts, U, all_, shown):
    """Fabrizio De André stood under the folk revival of New York, because "singer-songwriter" is one word for both. What such a singer sings in
    English stays, and one whom people do put beside Bob Dylan."""
    n = 0
    for k, m in media.items():
        if k not in songs or m.get('lang') == 'en' or m.get('wordless'):
            continue
        a, y = songs[k]
        own = SONGWRITERS.get(arts[a].get('country', ''))
        for g in ('folkrev', 'singersong') if own else ():
            if (
                g in (m.get('g') or ())
                and (k, g) not in shown
                and T.alive(own, y, 15)
                and U.get(a, {}).get(g, 0) < 0.1 * max(10, all_.get(a, 0))
            ):
                m['g'] = list(dict.fromkeys(own if x == g else x for x in m['g']))
                n += 1
    print('songwriters put under the name their country has for them:', n)


def unsaid(songs, media, arts, U, all_, makers, V, of_song, nb, ST, shown):
    """What none of the many say who have somebody in their lists: 158 people have David Guetta in lists of a genre, and not one in a list of
    variété française; 160 have Johnny Cash, and nobody under gospel. The same for a single song that ten people have in such lists. A song's own
    tags are believed, and so is a neighbour on the tree that they do name."""
    near = collections.defaultdict(set, {g: set(x) for g, x in nb.items()})
    for a, b in KIN:
        near[a].add(b)
        near[b].add(a)
    size, n = collections.Counter(), collections.defaultdict(collections.Counter)
    for k, m in media.items():
        if k in songs:
            size[songs[k][0]] += 1
            n[songs[k][0]].update(m.get('g') or ())
    never = collections.defaultdict(set)
    for a, C in n.items():
        H = U.get(a, {})
        # who has him in a list of his country's own music says nothing about his style
        N = all_.get(a, 0) - max([u for g, u in H.items() if g not in ST.world], default=0)
        never[a] |= {g for g in C if arts[a]['name'] in WRONG.get(g, ())}
        for g, c in C.items() if N >= 20 else ():
            if (
                g not in BROAD
                and makers.get(g, 0) >= 15
                and H.get(g, 0) <= 0.015 * N
                and not any(H.get(x, 0) >= 0.04 * N for x in near[g])
            ):
                never[a].add(g)
    ask = {}
    for k, m in media.items():
        if k not in songs or len(m.get('g') or ()) < 1:
            continue
        H = V.get(k, {})
        N = of_song.get(k, 0) - max([u for g, u in H.items() if g not in ST.world], default=0)
        out = {g for g in m['g'] if g in never.get(songs[k][0], ()) and not H.get(g)}
        if N >= 10:
            out |= {
                g
                for g in m['g']
                if g not in BROAD
                and makers.get(g, 0) >= 15
                and not H.get(g)
                and not any(H.get(x, 0) >= 0.04 * N for x in near[g])
            }
        out = {g for g in out if (k, g) not in shown}
        if out:
            ask[k] = out
    own = collections.defaultdict(set)
    for r in lines('songs_mb.jsonl'):
        if r['s'] in ask:
            for t, _ in r.get('tags') or ():
                own[r['s']].update(ST.direct.get(norm_(t), ()))
    c, seen = collections.Counter(), collections.defaultdict(collections.Counter)
    for k, out in ask.items():
        out -= own[k]
        m, a = media[k], songs[k][0]
        left = [g for g in m['g'] if g not in out]
        if not out:
            continue
        if not left:  # the only label: what the lists say of the song, then of the artist
            y, cc = songs[k][1], arts[a].get('country', '')
            for H, N, least in ((V.get(k, {}), of_song.get(k, 0), 0.25), (U.get(a, {}), all_.get(a, 0), 0.15)):
                left = (
                    left
                    or [
                        g
                        for g, u in sorted(H.items(), key=lambda x: -x[1])[:2]
                        if u >= max(3, least * N) and T.home(ST, g, cc) and T.alive(g, y) and g not in out
                    ][:1]
                )
        if not left:
            c['nothing else is known'] += 1
            continue
        c['labels'] += len([g for g in m['g'] if g in out])
        seen[a].update(g for g in m['g'] if g in out)
        m['g'] = left
        m.pop('g_by', None)
    print('nobody says:', dict(c), len(seen), 'artists')
    if '--all' in sys.argv:
        for a, C in sorted(seen.items(), key=lambda x: -all_.get(x[0], 0)):
            print(
                '-',
                arts[a]['name'],
                arts[a].get('country', ''),
                f'of {size[a]},',
                all_.get(a, 0),
                'people:',
                dict(C.most_common(5)),
            )


def main():
    U, all_, makers, V, of_song = T.lists_say()
    # {song: (its first artist, its year)}, and of an artist only what is asked here: the whole library would take four gigabytes
    songs = {
        r['id']: (r['credits'][0]['artist'], (r.get('released') or {}).get('year') or 0)
        for r in rows('data/songs/*.json')
        if r['credits']
    }
    arts = {r['id']: {x: r[x] for x in ('name', 'mb', 'country') if r.get(x)} for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    nb, near = kin()
    shown = {(r['song'], r['scope'][2:]) for r in rows('data/links/g/*.json') if r.get('song')}
    of = {a['mb']: i for i, a in arts.items() if a.get('mb')}
    pairs = collections.defaultdict(dict)  # {artist: {genre: "article" or "wikidata"}}
    for m, g, how in lines('genre_artists.jsonl'):
        if m in of and g in G and (how == 'wikidata' or g not in pairs[of[m]]):
            pairs[of[m]][g] = how
    has = collections.defaultdict(lambda: collections.defaultdict(list))  # {artist: {genre: songs}}
    size, years = collections.Counter(), collections.defaultdict(list)
    for k, m in media.items():
        if k in songs and m.get('g') and not m.get('g_by'):
            a, y = songs[k]
            size[a] += 1
            years[a].append(y)
            for g in m['g']:
                has[a][g].append(k)
    tags, shelf_of = tags_of({arts[a]['mb']: a for a in has if arts[a].get('mb')})
    ST = Styles(REPO, rows('data/presence.json'))
    wide = {
        k: [x for x in g['genres'] if x in ST.G]
        for g in json.load(open(REPO + '/data/groups.json', encoding='utf-8'))
        for k in [norm_(g['name'])]
        if k in TOO_WIDE and not ST.direct.get(k) and g.get('kind') != 'near'
    }
    story = {
        g: key(' '.join(str(s.get(x) or '') for x in ('hook', 'before', 'who', 'why', 'after')))
        for g, s in json.load(open(REPO + '/data/stories.json', encoding='utf-8')).items()
    }

    gone, kept, n = collections.defaultdict(list), collections.defaultdict(list), 0
    bare = 0
    why_of, films = {}, 0
    became = collections.defaultdict(collections.Counter)
    gone_of = collections.defaultdict(set)
    for a, H in has.items():
        cc = arts[a].get('country', '')
        said = {g for t, _ in tags[a] for g in ST.direct.get(norm_(t), ())}
        words = {norm_(t) for t, _ in tags[a]}
        broad = {
            g
            for k in words & (set(wide) | {'contemporary folk'})
            for g in wide.get(k, ('folkrev', 'indiefolk', 'singersong'))
        }
        if broad:  # what else the same words say, in his first year, his middle one and his last
            Y = sorted(y for y in years[a] if y) or [0]
            for y in {Y[0], Y[len(Y) // 2], Y[-1]}:
                said |= set(ST.votes(tags[a], cc, y))
        for g, K in H.items():
            how = pairs.get(a, {}).get(g)
            strangers = how == 'wikidata' and not any(
                x in near[g] for x, X in H.items() if x != g and len(X) >= 0.2 * size[a]
            )
            why = (
                'n'
                if g in ONLY and cc not in ONLY[g]
                else 'a'
                if how == 'article' and g not in ST.world
                else 'w'
                if strangers and g not in ST.world
                else 'b'
                if g in broad and how != 'wikidata' and len(K) >= 0.5 * size[a]
                else 'x'
                if g in SPILT
                and not how
                and tags[a]
                and len(H) > 1
                and (g in SPILT_FAR or len(K) >= max(4, 0.4 * size[a]))
                and g
                not in {ST.own(k, cc, y) for k in ('pop', 'rock', 'hiphop') for y in (0, min(years[a]), max(years[a]))}
                else ''
            )
            if not why:
                continue
            u = U.get(a, {}).get(g, 0)
            by = (
                ''
                if why == 'n'
                else 'read'
                if arts[a]['name'] in SURE.get(g, ())
                else f'lists {u}/{all_.get(a, 0)}'
                if u >= 2 and u >= SHARE * all_.get(a, 0) or u and all_.get(a, 0) <= 6
                else 'tags'
                if g in said
                else 'story'
                if len(key(arts[a]['name'])) > 3 and key(arts[a]['name']) in story.get(g, '')
                else ''
            )
            if by:
                kept[g].append((len(K), arts[a]['name'], by))
                continue
            gone[g].append((len(K), arts[a]['name'], why))
            gone_of[a].add(g)
            why_of[a, g] = why
        lost = gone_of.get(a, set())
        # what a film composer wrote for films is film music, whatever else the wide words had made of it
        if cc != 'JP' and (words & FILM or [t for t, _ in shelf_of[a][:2] if t == 'Score']):
            for k in {k for K in H.values() for k in K}:
                m = media[k]
                if (
                    m.get('b') == 'soundtrack'
                    and not {'vgm', 'filmi', 'tamilfilm', 'musicals'} & set(m['g'])
                    and not [g for g in m['g'] if (k, g) in shown]
                ):
                    new = ['filmscore'] + [g for g in m['g'] if g in said and g != 'filmscore'][:1]
                    films += new != m['g']
                    m['g'] = new
        for k in {k for g in lost for k in H[g]}:
            left = [x for x in media[k]['g'] if x not in lost or (k, x) in shown]
            # the last label: what else he plays most. With nothing else known the song has none, and step 56 asks the lists for one
            left = left or [x for x, _ in sorted(H.items(), key=lambda x: -len(x[1])) if x not in lost][:1]
            left = left or [x for x in ST.fine([], tags[a], cc, songs[k][1]) if x not in lost][:2]
            # one that only a link or Wikidata gives is better than none; one that a wide word gave is not
            left = left or [x for x in media[k]['g'] if why_of[a, x] in 'aw'][:2]
            n += len(media[k]['g']) - len(left)
            became[a][' '.join(left)] += 1
            if left:
                media[k]['g'] = left
            else:
                media[k].pop('g')
                bare += 1
    unsaid(songs, media, arts, U, all_, makers, V, of_song, nb, ST, shown)
    songwriters(songs, media, arts, U, all_, shown)
    for g in sorted(gone, key=lambda g: -sum(x[0] for x in gone[g])):
        A, B = sorted(gone[g], reverse=True), sorted(kept.get(g, []), reverse=True)
        print(
            f'{g}: {sum(x[0] for x in A)} songs of {len(A)} go:',
            ', '.join(f'{x[1]} {x[0]}{x[2]}' for x in A[: 14 if '--all' not in sys.argv else 999]),
        )
        if B:
            print('     stay:', ', '.join(f'{x[1]} {x[0]} ({x[2]})' for x in B[:10]))
    print(
        n,
        'labels taken from',
        len(gone_of),
        'artists;',
        sum(map(len, kept.values())),
        'have a second witness;',
        bare,
        'songs are left without a genre;',
        films,
        'are film music',
    )
    if '--all' in sys.argv:
        for a, C in sorted(became.items(), key=lambda x: -sum(x[1].values())):
            print(
                '=',
                arts[a]['name'],
                arts[a].get('country', ''),
                dict(C.most_common(4)),
                'without',
                ' '.join(gone_of[a]),
            )
    if WRITE:
        out = collections.defaultdict(list)
        for m in media.values():
            out[m['song'][2]].append(m)
        for b, M in out.items():
            dump(f'{REPO}/data/media/{b}.json', sorted(M, key=lambda m: m['song']))


if __name__ == '__main__':
    main()
