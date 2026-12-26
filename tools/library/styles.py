"""What style a song is, from the tags people gave it and from how Apple Music files it.

Two answers. `fine` is up to three genres of our tree, only where a tag or Apple's own label names one, or where the label and the
country together do ("pop" by an artist from Turkey is Turkish pop). `broad` is one of about twenty plain words (pop, jazz,
hip hop ...), kept for songs that no genre of the tree is known for, so that they can still be found, liked and avoided."""

import collections, json, re, unicodedata

NOW = 2026


def norm(s):
    s = unicodedata.normalize('NFKD', s.casefold().replace('&', ' and ').replace('’', "'"))
    return ' '.join(re.sub(r'[^\w]+', ' ', ''.join(c for c in s if not unicodedata.combining(c))).split())


# ---- plain words, in the languages Apple's stores use ----
BROAD_WORDS = [
    ('metal', r'\bmetal|метал|メタル'),
    ('hiphop', r'hip ?hop|\brap\b|\btrap\b|drill|\bgrime\b|хип|рэп|ヒップホップ|嘻哈|说唱|힙합'),
    ('kids', r'child|kids|enfant|infantil|kinder|дет|キッズ|儿童|bambini|\bbarn'),
    ('holiday', r'christmas|holiday|navidad|noel|weihnacht|クリスマス|рождеств'),
    ('comedy', r'comedy|comedia|humour|spoken|audiobook|podcast'),
    ('gospel', r'christian|gospel|worship|inspira|cristian|ccm|devotional|spiritual'),
    (
        'soundtrack',
        r'soundtrack|musical|colonne sonore|bande origin|banda sonora|サウンドトラック|原声|原聲|film|video ?game|テレビゲーム|\banime|アニメ|bollywood|саундтрек|\bscore',
    ),
    ('jazz', r'jazz|bebop|\bswing\b|ragtime|dixieland|джаз|ジャズ|爵士|big band'),
    (
        'classical',
        r'classical|clasica|klassik|klassisk|classica|classique|opera|baroque|клас|クラシック|古典|orchestr|chamber music|symphon',
    ),
    ('blues', r'\bblues\b|блюз'),
    ('reggae', r'reggae|\bska\b|dancehall|\bdub\b|rocksteady|регги'),
    ('country', r'country|bluegrass|americana|honky|кантри'),
    ('rnb', r'r ?and ?b|r b soul|\bsoul\b|\bfunk\b|motown|соул|r\u0026b'),
    (
        'electronic',
        r'electr|elettr|elektr|электр|エレクトロ|电子|電子|techno|house|trance|dubstep|ambient|downtempo|jungle|drum n bass|drum and bass|idm|breakbeat|industrial|garage\b|synthwave|chillout|lo ?fi',
    ),
    ('dance', r'\bdance\b|danca|танц|ダンス|\bdisco\b|\bedm\b|舞曲'),
    (
        'latin',
        r'latin|salsa|bachata|cumbia|mexic|tropical|urbano|bolero|balada|tango|reggaeton|en espanol|brasil|samba|\bmpb\b|forro|sertanejo|ranchera|merengue',
    ),
    ('folk', r'folk|singer ?songwriter|cantautor|liedermacher|acoustic|фолк|民谣|民謠|フォーク|traditional'),
    (
        'rock',
        r'rock|alternativ|indie|punk|grunge|рок|альтернатив|ロック|オルタナティブ|摇滚|搖滾|另类|另類|goth|emo\b|shoegaze|hardcore',
    ),
    (
        'pop',
        r'\bpop\b|поп|ポップ|流行|\bpopu|schlager|variete|chanson|easy listening|vocal|adult contemporary|ballad|k ?pop|j ?pop|가요|댄스|歌|enka|演歌|trot|visor|schlagers',
    ),
    (
        'world',
        r'world|mundo|monde|welt|afri|afro|arab|indian|india|turk|israeli|asia|europe|caribb|balkan|celtic|hawai|punjabi|tamil|telugu|regional|iran|persian|thai|malay|indo\b|fado|flamenco|klezmer|polka|francophone|キャリ|ワールド|世界',
    ),
]
BROAD_WORDS = [(k, re.compile(p, re.I)) for k, p in BROAD_WORDS]
BROAD = [k for k, _ in BROAD_WORDS]


def plain(label):
    """One broad word for a label, or ''."""
    t = norm(label)
    return next((k for k, p in BROAD_WORDS if p.search(t) or p.search(label)), '')


# ---- labels whose genre in the tree has another name; several where the year decides ----
MAN = {
    'synth pop': 'synthpop',
    'soft rock': 'softrock',
    'aor': 'softrock',
    'motown': 'soul',
    'classic soul': 'soul',
    'dub': 'reggae',
    'new wave': 'synthpop',
    'teen pop': 'teenpop',
    'boy band': 'teenpop',
    'dirty south': 'southern',
    'garage rock': 'garage indierock',
    'post punk': 'postpunk',
    'tropicalia': 'mpb',
    'pop rap': 'poprap',
    'singer songwriter': 'folkrev singersong',
    'singer songwriters': 'folkrev singersong',
    'contemporary folk': 'folkrev singersong',
    'cinematic classical': 'filmscore',
    'film composer': 'filmscore',
    'film score composer': 'filmscore',
    'film soundtrack': 'filmscore',
    'score': 'filmscore',
    'vocal jazz': 'tinpan vocaljazz',
    'traditional pop': 'tinpan vocaljazz',
    'jazz pop': 'vocaljazz',
    'soukous': 'rumbacongo',
    'congolese rumba': 'rumbacongo',
    'mandopop': 'shidaiqu',
    'c pop': 'shidaiqu',
    'folk rock': 'folkrock',
    'classic rock': 'hardrock',
    'indie': 'indierock',
    'indie rock': 'indierock',
    'pop and chart': '',
    'alternative': 'altrock',
    'alternative pop': 'altpop indiepop',
    'art pop': 'artpop',
    'pub rock': 'pubrock australianpubrock',
    'alternative rap': 'abstracthiphop',
    'underground rap': 'abstracthiphop',
    'electronica': 'downtempo',
    'chillout': 'downtempo',
    'chill out': 'downtempo',
    'lounge': 'easylistening downtempo',
    'death metal black metal': 'thrash',
    'black metal': 'thrash',
    'goth rock': 'gothrock',
    'new age': 'newage',
    'musicals': 'musical',
    'original pilipino music': 'opm',
    'indo pop': 'popindo',
    'arabic pop': 'arabpop',
    'french pop': 'varietefrancaise',
    'variete francaise': 'varietefrancaise',
    'turkish pop': 'turkpop',
    'turkish rock': 'turkishrock anatolianpsych',
    'turkish hip hop rap': 'turkishhiphop',
    'children s music': 'childrenspop',
    'childrens music': 'childrenspop',
    'indie pop': 'indiepop',
    'jungle drum n bass': 'jungle',
    'folk pop': 'singersong',
    'prog rock art rock': 'prog',
    'art rock': 'prog',
    'modern dancehall': 'dancehall',
    'rock and roll': 'rocknroll',
    'rock roll': 'rocknroll',
    'christian': 'contemporarychrist',
    'christian and gospel': 'contemporarychrist',
    'bollywood': 'filmi',
    'tamil': 'tamilfilm',
    'アニメ': 'anison',
    'anime': 'anison',
    'テレビゲーム': 'vgm',
    'video game': 'vgm',
    'videogame': 'vgm',
    '廣東歌 香港流行樂': 'cantopop',
    'cantopop hk pop': 'cantopop',
    '華語流行樂': 'shidaiqu',
    '国语流行': 'shidaiqu',
    'post rock': 'postrock',
    'electro swing': 'acidjazz',
    'contemporary r and b': 'crnb hiphopsoul y2krnb altrnb modernrnb',
    'big band': 'swing',
    'doo wop': 'doowop',
    'outlaw country': 'outlaw',
    'honky tonk': 'honkytonk',
    'rai': 'rai',
    'baladas y boleros': 'balada',
    'rock y alternativo': 'rockesp',
    'alternativa y rock en espanol': 'rockesp',
    'pop en espanol': 'latinpop',
    'pop latino': 'latinpop',
    'latin pop': 'latinpop',
    'urbano latino': 'reggaeton latintrap',
    'salsa y tropical': 'salsa',
    'afro pop': 'safropop',
    'afro beat': 'afrobeat',
    'post punk revival': 'indierock',
    'golden age': 'hiphop',
    'golden age hip hop': 'hiphop',
    'german pop': '',
    'german rock': '',
    'hip hop': 'hiphop',
    'k pop': 'kpop',
    'j pop': 'jpop',
    'v pop': 'vpop',
    'hebrew': '',
    'israeli': 'israelipop',
    'southern gospel': 'southerngospel',
    'new wave of british heavy metal': 'metal',
    'dance pop': 'dancepop',
    'dance and electronica': '',
    'rock and indie': 'indierock',
    'psychedelic': 'psych',
    'experimental': '',
    'instrumental hip hop': 'instrhiphop',
    'lo fi': 'lofihiphop',
    'celtic': 'celticfolk',
    'soundtrack': '',
    'latin': '',
    'vocal': '',
    'world': '',
    'pop': '',
    'rock': '',
    'folk': '',
    'electronic': '',
}

# ---- the plain words "pop", "rock" and "hip hop" beside a country: its own kind, from the year it began ----
HOME = {
    'pop': {
        'HK': [(1974, 'cantopop'), (1900, 'shidaiqu')],
        'TW': [(1900, 'shidaiqu')],
        'CN': [(1900, 'shidaiqu')],
        'SG': [(1900, 'shidaiqu')],
        'JP': [(1990, 'jpop'), (1930, 'kayokyoku')],
        'KR': [(1992, 'kpop'), (1985, 'koreanballad')],
        'VN': [(1995, 'vpop'), (1963, 'nhactre')],
        'TR': [(1965, 'turkpop')],
        'IR': [(1955, 'iranpop')],
        'GR': [(1981, 'modernlaiko'), (1955, 'laiko')],
        'EG': [(1980, 'arabpop')],
        'LB': [(1980, 'arabpop'), (1950, 'lebsong')],
        'SY': [(1980, 'arabpop')],
        'JO': [(1980, 'arabpop')],
        'IQ': [(1980, 'arabpop')],
        'TN': [(1985, 'arabpop')],
        'MA': [(1985, 'arabpop')],
        'KW': [(1965, 'khaleeji')],
        'SA': [(1965, 'khaleeji')],
        'AE': [(1970, 'khaleeji')],
        'BH': [(1970, 'khaleeji')],
        'QA': [(1970, 'khaleeji')],
        'OM': [(1970, 'khaleeji')],
        'PK': [(1966, 'pakistanipop')],
        'PH': [(2018, 'ppop'), (1970, 'opm')],
        'ID': [(1965, 'popindo')],
        'MY': [(1963, 'malaypop')],
        'TH': [(1960, 'string')],
        'RU': [(1988, 'popsa'), (1955, 'estrada')],
        'UA': [(1965, 'ukrainianpop')],
        'PL': [(1956, 'polishpop')],
        'RO': [(1945, 'muzicausoara')],
        'HR': [(1950, 'yugopop')],
        'RS': [(1950, 'yugopop')],
        'BA': [(1950, 'yugopop')],
        'SI': [(1950, 'yugopop')],
        'MK': [(1950, 'yugopop')],
        'FR': [(1966, 'varietefrancaise'), (1900, 'chanson')],
        'IT': [(1925, 'canzone')],
        'UZ': [(1985, 'uzbekpop')],
        'KZ': [(2014, 'qpop')],
        'IL': [(1970, 'israelipop')],
        'ES': [(1984, 'latinpop'), (1957, 'spanish1960slights')],
        'MX': [(1984, 'latinpop'), (1960, 'balada')],
        'AR': [(1984, 'latinpop'), (1958, 'nuevaola')],
        'CO': [(1984, 'latinpop'), (1960, 'balada')],
        'CL': [(1984, 'latinpop'), (1958, 'nuevaola')],
        'PE': [(1984, 'latinpop')],
        'VE': [(1984, 'latinpop'), (1960, 'balada')],
        'PR': [(1984, 'latinpop'), (1960, 'balada')],
        'EC': [(1984, 'latinpop')],
        'UY': [(1984, 'latinpop')],
        'GT': [(1984, 'latinpop')],
    },
    'rock': {
        'TR': [(1997, 'turkishrock'), (1966, 'anatolianpsych')],
        'RU': [(1965, 'russianrock')],
        'BR': [(1980, 'brock')],
        'AR': [(1965, 'rockesp')],
        'MX': [(1965, 'rockesp')],
        'CL': [(1965, 'rockesp')],
        'CO': [(1965, 'rockesp')],
        'UY': [(1965, 'rockesp')],
        'PE': [(1965, 'rockesp')],
        'VE': [(1965, 'rockesp')],
        'ES': [(1965, 'rockesp')],
        'IL': [(1967, 'israelirock')],
        'PL': [(1959, 'polishrock')],
        'HU': [(1962, 'hunbeat')],
        'RO': [(1962, 'romanianrock')],
        'RS': [(1968, 'yugoslavrock')],
        'HR': [(1968, 'yugoslavrock')],
        'BA': [(1968, 'yugoslavrock')],
        'SI': [(1968, 'yugoslavrock')],
        'MK': [(1968, 'yugoslavrock')],
        'FI': [(1972, 'suomirock')],
        'DK': [(1966, 'danishrock')],
        'PH': [(1970, 'pinoyrock')],
        'ID': [(1970, 'indonesianrock')],
        'MY': [(1980, 'malaysianrock')],
        'BD': [(1972, 'banglarock')],
        'CN': [(1985, 'chinarock')],
        'KR': [(1962, 'koreanrock')],
        'IR': [(1965, 'iranianrock')],
    },
    'hiphop': {
        'FR': [(1983, 'frenchhiphop')],
        'JP': [(1985, 'japanesehiphop')],
        'RU': [(1989, 'russianhiphop')],
        'IT': [(1988, 'italianhiphop')],
        'DE': [(1988, 'deutschrap')],
        'AT': [(1990, 'deutschrap')],
        'CH': [(1990, 'deutschrap')],
        'KR': [(1993, 'koreanhiphop')],
        'TR': [(1995, 'turkishhiphop')],
        'KZ': [(1995, 'kazakhhiphop')],
        'MA': [(1996, 'moroccanhiphop')],
        'VN': [(1996, 'vietnamesehiphop')],
        'IR': [(1998, 'iranianhiphop')],
        'CN': [(1998, 'chinesehiphop')],
        'TW': [(1998, 'chinesehiphop')],
        'GR': [(1987, 'greekhiphop')],
        'RS': [(1990, 'exyuhiphop')],
        'HR': [(1990, 'exyuhiphop')],
        'BA': [(1990, 'exyuhiphop')],
        'RO': [(1991, 'romanianhiphop')],
        'SE': [(1984, 'swedishhiphop')],
        'NO': [(1984, 'norwegianhiphop')],
        'DK': [(1988, 'danishhiphop')],
        'BR': [(1988, 'brazilianhiphop')],
        'FI': [(1983, 'finnishhiphop')],
        'PL': [(1990, 'polishhiphop')],
        'NL': [(1986, 'dutchhiphop')],
        'PH': [(1980, 'pinoyhiphop')],
    },
}
# words that mean one of the three above and nothing more
AS_POP = 'pop,schlager and pop,ポップ,поп,流行樂,流行,mainstream pop,pop ballad,ballad'.split(',')
AS_ROCK = 'rock,рок,ロック,摇滚,搖滾,pop rock,alternative rock,alternative,альтернатива,alternativa,alternativt,オルタナティブ,alternativ,hard rock,indie rock'.split(
    ','
)
AS_HIPHOP = 'hip hop,rap,hip hop rap,hiphop rap,хип хоп,trap,pop rap,alternative rap,ヒップホップ ラップ,hiphop'.split(
    ','
)

# Genres made all over the world; every other one belongs to its own country and its neighbours.
WORLD_LANES = set(
    'rockt metalt punkindie jazzt anglopop ambientt downtempo idmt retrowave noise elecart discot houset technot electrot ukbass festbass rnbt hiphopt popsong angloamfolk countryt westart hymnody bluest jamaican'.split()
)
NOT_WORLD = set(
    'finnishmetal norwegianblackmeta neuedeutscheharte neuedeutschewelle ruspostpunk discopolo popcorn budots israelipsytrance bretonmusic romanianfolk australiancountrya australianpubrock hunnu cajun celticfolk celticdance zarzuela nigerianreggae mento danceband countryirish pubrock junkanoo'.split()
)


WIDE = set(
    'pop rock folk jazz blues country dance electronic electronica classical latin soul cool modern classic club marches songs song music dub hard industrial traditional gothic power mountain comedy chart party easy light mainstream urban regional desi greek hebrew turkish'.split()
)


# How a shop files a record as a whole says little about its style when it is one of these.
VAGUE = {'holiday', 'soundtrack', 'kids', 'comedy', 'world', 'pop', 'gospel'}


# Chanson is sung in French. An artist's tags bring it to everything he sang, "All by Myself" and "These Boots Are Made for Walkin'" included.
FRENCH = {'chanson', 'quebecsong', 'varietefrancaise'}
ENGLISH = re.compile(
    r"\b(?:the|you|your|my|and|for|is|are|with|love|loved|don[’'´]t|can[’'´]t|i[’'´]m|i|it[’'´]s|we|this|that|of|to|be|by|when|what|where|how|"
    r'night|heart|world|will|never|baby|one|time|song|back|down|only|falling|think|twice|taking|chances?|high|deep|mountain|against|fire|new|day|'
    r'come|life|home|girl|boy|man|woman|good|say|tell|want|need|take|give|let|get|know|feel|dreams?|light|dance|wild|sweet|black|white|rain|sun|'
    r'summer|eyes|people|street|road|water|river|immortality|ashes|from|must|been)\b',
    re.I,
)
IN_FRENCH = re.compile(
    r'\b(?:le|la|les|des?|du|une?|et|je|tu|ils?|elles?|nous|vous|mon|ma|mes|ton|ta|que|qui|pour|dans|sur|avec|est|pas|quand|comme|sans|'
    r"amour|toi|moi|chanson|formidable|bonjour|merci|pardon|destin|dansons|vole|voyage|filles?|heures|paris|chante\w*)\b|\b[ldjcqnstm][’']|[éèêàçùîôœ]",
    re.I,
)


def in_french(songs, media, arts, shown=()):
    """Takes chanson and the Quebec song from what is sung in English: by its title, or because most of what the artist sings is. What is
    left without a style is filed under the pop of its country."""
    n, L, tongue = 0, {}, collections.defaultdict(collections.Counter)
    for i, m in media.items():
        if i in songs and songs[i]['credits'] and FRENCH & set(m.get('g', ())):
            t = songs[i]['title']
            L[i] = 'fr' if IN_FRENCH.search(t) else 'en' if ENGLISH.search(t) else ''
            if m.get('lang') in ('en', 'fr') or m.get(
                'wordless'
            ):  # what was heard or written about counts more than how a title looks
                L[i] = 'fr' if m.get('lang') == 'fr' else 'en'
            tongue[songs[i]['credits'][0]['artist']][L[i]] += 1
    for i, said in L.items():
        a, m = songs[i]['credits'][0]['artist'], media[i]
        if said == 'fr' or not said and tongue[a]['en'] <= 2 * tongue[a]['fr']:
            continue
        stay = [g for g in m['g'] if g not in FRENCH or (i, g) in shown]
        if stay != m['g']:
            m['g'] = stay or (['varietefrancaise'] if arts.get(a, {}).get('country') in ('FR', 'BE') else ['poprock'])
            n += 1
    return n


DANCED = set('dancepop electropop eurodance house edm techno trance europop popcorn'.split())


def after_its_time(songs, media, arts, shown=()):
    """Two labels that stay on songs from long after. Discogs files any pop single of 1987 one can dance to under disco, "Bad" and "Man in the
    Mirror" among them, and gives it to a ballad of 2012 because its singer also made "Treasure": from 1984 to 1999 it goes where there is another
    label, and after that from slow and quiet songs. And Romania's easy music ended with the radio orchestras in 1990. What came after it is
    popcorn when people dance to it, and no manele, which other singers sing."""
    n, dance, of = 0, collections.Counter(), collections.Counter()
    year = lambda s: (s.get('released') or {}).get('year') or 0
    who = lambda s: s['credits'][0]['artist'] if s['credits'] else None
    for i, m in media.items():
        if i in songs and m.get('g') and arts.get(who(songs[i]), {}).get('country') in ('RO', 'MD'):
            of[who(songs[i])] += 1
            dance[who(songs[i])] += bool(DANCED & set(m['g']))
    for i, m in media.items():
        if i not in songs or not m.get('g'):
            continue
        g, y, a = m['g'], year(songs[i]), who(songs[i])
        stay = [x for x in g if (i, x) in shown]
        if 'disco' in g and 'disco' not in stay and (1984 <= y < 2000 or y >= 2000 and 0 < (m.get('energy') or 0) < 5):
            g = [x for x in g if x != 'disco'] or (['dancepop'] if y < 2000 else g)
        if y >= 1996 and 'muzicausoara' in g and 'muzicausoara' not in stay:
            danced = DANCED & set(g) or dance[a] >= 0.3 * of[a]
            g = [x for x in g if x != 'muzicausoara' and not (danced and x == 'manele' and x not in stay)]
            if danced and y >= 2006 and 'popcorn' not in g:
                g = ['popcorn', *g][:3]
            g = g or ['poprock']
        if g != m['g']:
            m['g'] = g
            n += 1
    return n


def no_words(songs, media, shown=()):
    """The rap of a country is known by its words. A beat without any is instrumental hip hop, and since the 2010s, when it is quiet, lo-fi."""
    of = {g for L in HOME['hiphop'].values() for _, g in L} - {'japanesehiphop'}
    n = 0
    for i, m in media.items():
        if i in songs and m.get('wordless') and of & set(m.get('g') or ()):
            y = (songs[i].get('released') or {}).get('year') or 0
            left = [g for g in m['g'] if g not in of or (i, g) in shown]
            m['g'] = left or ['lofihiphop' if y >= 2013 and 0 < (m.get('energy') or 0) < 6 else 'instrhiphop']
            n += 1
    return n


RAP_TAG = re.compile(r'hip.?hop|\brap|\btrap\b(?! soul)|rapper|grime|drill|crunk')
SONG_TAG = re.compile(r'r&b|rnb|soul|pop|dance|funk|disco|rock|reggae|latin|house|electro')


def not_rap(songs, media, arts, dump, shown=()):
    """Discogs keeps R&B on its shelf for hip hop, so "All of Me" by John Legend was hip hop here. Where the shops file a song under something
    else, and its singer is no rapper, neither to the shops nor to those who tag artists at MusicBrainz, hip hop is taken from it. `dump` is
    the folder of MusicBrainz' tables."""
    filed, mine = collections.defaultdict(collections.Counter), collections.defaultdict(list)
    for i, m in media.items():
        if i in songs and songs[i]['credits'] and m.get('b'):
            a = songs[i]['credits'][0]['artist']
            filed[a][m['b']] += 1
            if (
                'hiphop' in m.get('g', ())
                and m['b'] in ('rnb', 'pop', 'dance', 'soundtrack')
                and (i, 'hiphop') not in shown
            ):
                mine[a].append(i)
    number = {arts[a]['mb']: a for a in mine if arts.get(a, {}).get('mb')}
    who = {}
    for l in open(dump + 'artist', encoding='utf-8'):
        r = l.split('\t', 2)
        if r[1] in number:
            who[r[0]] = number[r[1]]
    tag = {r[0]: r[1] for r in (l.split('\t', 2) for l in open(dump + 'tag', encoding='utf-8'))}
    votes = collections.defaultdict(lambda: [0, 0])
    for l in open(dump + 'artist_tag', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[0] in who and int(r[2]) > 0:
            for k, test in enumerate((RAP_TAG, SONG_TAG)):
                if test.search(tag[r[1]]):
                    votes[who[r[0]]][k] = max(votes[who[r[0]]][k], int(r[2]))
    n = 0
    for a, L in mine.items():
        most = filed[a].most_common(1)[0][0]
        rap, song = votes[a]
        if most == 'rnb' and rap <= song or most == 'pop' and rap < song:
            for i in L:
                media[i]['g'] = [g for g in media[i]['g'] if g != 'hiphop']
                if not media[i]['g']:
                    del media[i]['g']
                n += 1
    return n


RNB = {
    'crnb': 'new jack swing',
    'hiphopsoul': '',
    'y2krnb': '',
    'altrnb': 'alternative r&b',
    'modernrnb': 'contemporary r&b',
}


def rnb_of_its_time(songs, media, arts, dump, discogs, shown=()):
    """Listeners have one word for forty years of music, contemporary R&B, and the tree has a branch for each stretch of it. A song stood on
    several: "Hello" by Lionel Richie (1984) under new jack swing, "All of Me" (2013) under Y2K R&B. Now each stands where its year puts it.
    New jack swing and alternative R&B also need somebody who says so, of the recording or of its singer: MusicBrainz' listeners, one for every
    four who call him anything else, or Discogs (`discogs`: artist, styles). A slow song before 1992 is quiet storm. What came after 2010 and nobody
    calls alternative is modern R&B; so is a song without a genre that the shops file as R&B, when its singer is known for contemporary R&B."""
    tag = {r[1]: r[0] for r in (l.split('\t', 2) for l in open(dump + 'tag', encoding='utf-8'))}
    number = {tag[t]: g for g, t in RNB.items() if t}
    said = collections.defaultdict(set)
    for name in ('artist', 'recording'):
        has, most = collections.defaultdict(dict), collections.Counter()
        for l in open(dump + name + '_tag', encoding='utf-8'):
            r = l.split('\t', 3)
            if int(r[2]) > 0:
                if r[1] in number:
                    has[r[0]][number[r[1]]] = int(r[2])
                most[r[0]] = max(most[r[0]], int(r[2]))
        for l in open(dump + name, encoding='utf-8'):
            r = l.split('\t', 2)
            for g, w in has.get(r[0], {}).items():
                if 4 * w >= most[r[0]]:
                    said[r[1]].add(g)
    for l in open(discogs, encoding='utf-8'):
        a, s = l.rstrip('\n').split('\t')
        n = {k: int(v) for k, v in (x.rsplit(':', 1) for x in s.split('|'))}
        if n.get('New Jack Swing', 0) >= 0.1 * sum(n.values()):
            said[a].add('crnb')
        if n.get('Contemporary R&B', 0) + n.get('RnB/Swing', 0) >= 0.25 * sum(n.values()):
            said[a].add('modernrnb')
    n, by_hand = 0, {i for i, _ in shown}
    for i, m in media.items():
        G = m.get('g') or []
        y = (songs[i].get('released') or {}).get('year') if i in songs else 0
        if not G and (y or 0) > 2010 and m.get('b') == 'rnb' and songs[i]['credits']:
            if i not in by_hand and 'modernrnb' in said[arts.get(songs[i]['credits'][0]['artist'], {}).get('mb')]:
                m['g'] = ['modernrnb']
                n += 1
            continue
        if not y or not RNB.keys() & set(G) or any((i, g) in shown for g in RNB):
            continue
        e = m.get('energy')
        his = said[m.get('mb')].union(*(said[arts.get(c['artist'], {}).get('mb')] for c in songs[i]['credits'][:3]))
        fits = {
            'crnb': 'crnb' in his and 1986 <= y <= 1997 and (e or 5) >= 4.6,
            'hiphopsoul': 1990 <= y <= 2003,
            'y2krnb': 1997 <= y <= 2010,
            'altrnb': 'altrnb' in his and y >= 2009,
            'modernrnb': y > 2010 and 'altrnb' not in G,
        }
        rest = [g for g in G if g not in RNB]
        new = [g for g in G if fits.get(g, True)]
        if not RNB.keys() & set(new):
            slow = (e or 5) < 5.2 or e < 6.4 and {'contempjazz', 'smoothjazz', 'sophistipop', 'softrock'} & set(rest)
            to = (
                'quietstorm'
                if 1974 <= y < 1992 and slow
                else 'boogie'
                if 1979 <= y < 1989 and not rest and (e or 0) >= 6.4 and m.get('b') in ('rnb', 'dance')
                else ''
                if y < 1990
                else 'hiphopsoul'
                if 1990 <= y < 1998
                else 'y2krnb'
                if 1998 <= y <= 2010
                else 'modernrnb'
            )
            if to and to not in new:
                new.insert(min(next(k for k, g in enumerate(G) if g in RNB), len(new)), to)
        if new != G:
            n += 1
            m['g'] = new
            if not new:
                del m['g']
                if m.get('b') in (None, 'pop', 'hiphop'):
                    m['b'] = 'rnb'
    return n


def out_of_place(songs, media, arts, shown=()):
    """Names that shops and listeners use more widely than the tree does. "Classic rock" stood for British beat, and with it "Oye Como Va" and
    Lou Reed: beat is the music of the sixties, and in North America it has other names. "Afropop" is South African here, and Mory Kanté is
    from Guinea. Boogie is the dance music after disco here, and not the boogie of rock bands."""
    n = 0
    for i, m in media.items():
        G = m.get('g') or []
        if i not in songs or not {'britbeat', 'safropop', 'boogie'} & set(G):
            continue
        y = (songs[i].get('released') or {}).get('year') or 0
        cc = arts.get(songs[i]['credits'][0]['artist'], {}).get('country')
        new = list(G)
        if (
            'britbeat' in G
            and (i, 'britbeat') not in shown
            and (cc in ('US', 'CA', None) or y and not 1958 <= y <= 1969)
        ):
            new.remove('britbeat')
            if not new:
                e, b = m.get('energy') or 5, m.get('b')
                new = [
                    'soul'
                    if b == 'rnb' and 1959 <= y <= 1978
                    else 'rocknroll'
                    if 0 < y < 1965
                    else 'softrock'
                    if y >= 1966 and e < 5
                    else 'poprock'
                ]
        if (
            'boogie' in G
            and (i, 'boogie') not in shown
            and m.get('b') not in ('rnb', 'dance', 'electronic', 'hiphop', None)
        ):
            if not {'disco', 'funk', 'soul', 'electro', 'nudisco'} & set(G):
                new.remove('boogie')
        if (
            'safropop' in G
            and (i, 'safropop') not in shown
            and cc not in ('ZA', 'ZW', 'BW', 'LS', 'SZ', 'NA', 'MZ', 'ZM', 'MW')
        ):
            new = [
                'mandepop' if g == 'safropop' else g
                for g in new
                if g != 'safropop' or cc in ('GN', 'ML', 'SN', 'BF', 'GM', 'CI')
            ]
        if new != G:
            n += 1
            m['g'] = list(dict.fromkeys(new))
            if not new:
                del m['g']
    return n


GAME = re.compile(
    r'video ?game|\bvgm\b|\bgam(?:e|ing)\b|chip ?(?:tune|music|style)|\bbit ?(?:pop|core|punk)|8.?bit|final fantasy|nintendo',
    re.I,
)
FILM = re.compile(r'\bfilm|\bscores?\b|cinematic|stage & screen|movie|\btv\b', re.I)


def games_and_films(songs, media, arts, dump, shown=()):
    """Game music is what is written for games, and what sounds like their old machines. A composer whom MusicBrainz' listeners know for films
    goes to film scores ("Married Life", "The Avengers"), and a pop song that was once heard in a game is no game music."""
    mine = collections.defaultdict(list)
    for i, m in media.items():
        if 'vgm' in m.get('g', ()) and i in songs and (i, 'vgm') not in shown:
            mine[songs[i]['credits'][0]['artist']].append(i)
    number = {arts[a]['mb']: a for a in mine if arts.get(a, {}).get('mb')}
    who = {}
    for l in open(dump + 'artist', encoding='utf-8'):
        r = l.split('\t', 2)
        if r[1] in number:
            who[r[0]] = number[r[1]]
    tag = {r[0]: r[1] for r in (l.split('\t', 2) for l in open(dump + 'tag', encoding='utf-8'))}
    T = collections.defaultdict(dict)
    for l in open(dump + 'artist_tag', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[0] in who and int(r[2]) > 0:
            T[who[r[0]]][tag[r[1]]] = int(r[2])
    n = 0
    for a, L in mine.items():
        most = max(T[a].values(), default=0)
        game = [w for t, w in T[a].items() if GAME.search(t)]
        film = max((w for t, w in T[a].items() if FILM.search(t) and not GAME.search(t)), default=0)
        g = max(game, default=0)
        for i in L:
            m = media[i]
            rest = [x for x in m['g'] if x != 'vgm']
            if m.get('b') == 'soundtrack' and film and film >= g and arts[a].get('country') != 'JP':
                new = rest if 'filmscore' in rest else [*rest, 'filmscore']
            elif g and 5 * g >= most:
                new = m['g'] if g == most or not rest or m.get('b') == 'soundtrack' else [*rest, 'vgm']
            elif m.get('b') == 'soundtrack' and not rest:
                new = m['g']  # nobody says anything of its composer: whoever called the song game music knew it
            else:
                new = rest
            if new != m['g']:
                n += 1
                m['g'] = new
                if not new:
                    del m['g']
    return n


def of_their_artist(songs, media, originals):
    """An original that the library first had as a later duet or remix (step 41) came with the genres of that one: "Forever Young" by Alphaville
    was EDM. It takes those that its artist's other songs of the time have."""
    his = collections.defaultdict(list)
    first = {s['credits'][0]['artist'] for i, s in songs.items() if i in originals}
    year = lambda s: (s.get('released') or {}).get('year') or 0
    for i, s in songs.items():
        if s['credits'] and s['credits'][0]['artist'] in first and i not in originals and media.get(i):
            his[s['credits'][0]['artist']].append((year(s), media[i]))
    n = 0
    for i in originals:
        L, y, m = his[songs[i]['credits'][0]['artist']], year(songs[i]), media.get(i)
        near = [x for z, x in L if z and y and abs(z - y) <= 12]
        L = near if len(near) > 4 else [x for _, x in L]
        of, filed = collections.Counter(), collections.Counter(x['b'] for x in L if x.get('b') not in (None, 'holiday'))
        for x in L:
            of.update({g: 3 - k for k, g in enumerate(x.get('g', ())[:3])})
        if not m or sum(bool(x.get('g')) for x in L) < 5:
            continue
        top = of.most_common(1)[0][1]
        G = [g for g, w in of.most_common(2) if w >= 0.6 * top]
        # what it has stays where its artist plays that too
        g = [x for x in m.get('g', ()) if of[x] >= 0.3 * top] or G
        b = filed.most_common(1)[0][0] if filed else m.get('b')
        if g != m.get('g') or b != m.get('b'):
            m['g'] = g
            if b:
                m['b'] = b
            n += 1
    return n


def drop_odd(media, least=40, share=0.005):
    """Takes away genres that do not go with how the song is filed as a whole: hip hop for "A Bar Song (Tipsy)", trance for "Glamorous".
    They come from tags given to an artist who also does something else, or who shares a name with somebody. A genre is odd for a song filed
    as country when fewer than one in two hundred songs of that genre are filed so. A song whose genres are all odd keeps them, because then
    it is the filing that is doubtful. Returns how many songs changed."""
    of, both = collections.Counter(), collections.Counter()
    for m in media:
        if m.get('b') and m.get('g'):
            of.update(m['g'])
            both.update((m['b'], g) for g in m['g'])
    n = 0
    for m in media:
        if m.get('b') and len(m.get('g', ())) > 1 and m['b'] not in VAGUE:
            G = [g for g in m['g'] if of[g] < least or both[m['b'], g] >= share * of[g]]
            if G and len(G) < len(m['g']):
                m['g'] = G
                n += 1
    return n


# Known for one song in such a style, and for other things besides.
NOT_ONLY = {'龚琳娜', 'Kutumba', 'Vilayat Khan', 'Theodora'}


def only_style(songs, media, arts, thin=40):
    """In a genre with few songs, an artist all of whose labelled songs are of it plays nothing else: the songs nobody labelled get it too.
    Lists made by hand name one song of Matoub Lounès as Kabyle song, and the other nineteen are no less so."""
    label = lambda k: {g for g in (*media.get(k, {}).get('g', ()), songs[k].get('genre')) if g}
    size, seen, plays, bare = (
        collections.Counter(),
        collections.Counter(),
        collections.defaultdict(collections.Counter),
        collections.defaultdict(list),
    )
    for k, s in songs.items():
        if s['credits'] and k in media:
            a, G = s['credits'][0]['artist'], label(k)
            size.update(G)
            plays[a].update(G)
            if G:
                seen[a] += 1
            else:
                bare[a].append(k)
    n = 0
    for a, L in bare.items():
        G = [g for g, c in plays[a].items() if c == seen[a] and size[g] < thin]
        if G and arts[a]['name'] not in NOT_ONLY:
            for k in L:
                media[k]['g'] = [min(G, key=lambda g: size[g])]
                n += 1
    return n


REMIXED = set(
    'house deephouse hardhouse trance techno jungle bigbeat eurodance ukgarage edm breakcore hardstyle gabber dubstep brostep rave'.split()
)


def remixed(songs, media, shown, least=6, share=0.25):
    """A single carries its remixes, and the catalogues file it by them: house for "Easy Lover", trance for "Beautiful Day". Such a label goes from
    a song that a shop does not file as dance music, when fewer than one in four of the artist's songs carry one. `shown` holds the songs
    that stand for a genre on its page, as (song, genre): those keep it."""
    who = {k: s['credits'][0]['artist'] for k, s in songs.items() if s['credits']}
    of, own = collections.Counter(), collections.Counter()
    for k, m in media.items():
        if m.get('g'):
            of[who.get(k)] += 1
            own[who.get(k)] += bool(REMIXED & set(m['g']) or songs.get(k, {}).get('genre') in REMIXED)
    n = 0
    for k, m in media.items():
        a = who.get(k)
        if not m.get('g') or m.get('b') in ('dance', 'electronic', None) or of[a] < least or own[a] >= share * of[a]:
            continue
        G = [g for g in m['g'] if g not in REMIXED or (k, g) in shown]
        if len(G) < len(m['g']):
            m.pop('g')
            if G:
                m['g'] = G
            n += 1
    return n


def afrobeats(songs, media, arts):
    """Afrobeat is Fela Kuti's music of the 1970s; Afrobeats is what Lagos and Accra have danced to since about 2008. People tag one for the
    other, and give the first to anything African with horns. Whoever has songs of the second kind has no songs of the first. It stays with
    artists from Nigeria and its neighbours, unless they play highlife or juju far more often, and with bands from overseas who play little else."""
    HOME = set('NG GH BJ TG'.split())
    AFRICA = HOME | set(
        'CI SN ML CM CD KE UG TZ RW ZA ZM ZW SL LR GM GA CG BF GN AO MZ NE MR BI ET SD CV GW MG ZR'.split()
    )
    who = {k: s['credits'][0]['artist'] for k, s in songs.items() if s['credits']}
    new = collections.Counter(who.get(k) for k, m in media.items() if 'afrobeats' in m.get('g', ()))
    of, own, other = collections.Counter(), collections.Counter(), collections.Counter()
    for k, m in media.items():
        a, G = who.get(k), set(m.get('g', ())) | {songs.get(k, {}).get('genre')}
        of[a] += len(G - {None}) > 0
        own[a] += 'afrobeat' in G
        other[a] += bool(G & {'highlife', 'juju', 'fuji', 'apala', 'griot', 'agbadza'})
    n = 0
    for k, m in media.items():
        G = m.get('g') or []
        if 'afrobeat' not in G:
            continue
        a, y = who.get(k), (songs[k].get('released') or {}).get('year') or 0
        c = arts.get(a, {}).get('country')
        if 'afrobeats' in G or new[a] and (y >= 2005 or not y):
            L = ['afrobeats'] + [g for g in G if g not in ('afrobeat', 'afrobeats')]
        elif (
            (c in AFRICA and c not in HOME)
            or (c in HOME and other[a] > 2 * own[a])
            or (c not in AFRICA and own[a] < 0.5 * of[a])
        ):
            L = [g for g in G if g != 'afrobeat']
        else:
            continue
        m['g'] = L
        n += 1
    return n


CONCERT = {
    'gregorian',
    'medpoly',
    'renaiss',
    'baroque',
    'classical',
    'romantic',
    'impression',
    'modernism',
    'opera',
    'zarzuela',
    'minimal',
}


GOSPEL_AT = {'BR': 'braziliangospel', **dict.fromkeys('ZA ZW LS BW SZ ZM MW MZ NA'.split(), 'afgospel')}


def gospel_at_home(songs, media, arts, shown=()):
    """Brazil and the south of Africa have a gospel of their own, and the shops file it as gospel. Whoever asks for gospel or worship in English does
    not mean that one, and whoever asks for Brazilian gospel should find it."""
    n = 0
    for i, s in songs.items():
        m = media.get(i)
        own = GOSPEL_AT.get(arts.get(s['credits'][0]['artist'], {}).get('country')) if s['credits'] else None
        G = m.get('g', []) if m else []
        if own and {'gospel', 'contemporarychrist'} & set(G) and not any((i, g) in shown for g in G):
            m['g'] = list(dict.fromkeys(own if g in ('gospel', 'contemporarychrist') else g for g in G))
            n += 1
    return n


HALL_WORDS = set(
    """op opus no nr n in the a an of and for from des der die das de la le les el il lo i ii iii iv v vi vii viii ix x xi xii major minor flat sharp dur moll
    maj min major act scene movement mov mvt part pt bwv kv k rv hwv d hob woo sz s l wwv trv arr arranged by version live remastered remaster orchestra
    piano violin cello strings orchestral allegro andante adagio largo presto vivace moderato lento molto con moto ma non troppo assai un poco""".split()
)


# Titles that many have written: a name without a composer
MANY_WROTE = {
    frozenset(x.split())
    for x in 'love theme|pie jesu|immolation scene|hark herald angels sing|ave maria|agnus dei|te deum|stabat mater|dies irae|in bleak midwinter|bleak midwinter|kyrie eleison|main theme'.split(
        '|'
    )
}
FOR_THE_STAGE = set(
    'Giacomo Puccini|Giuseppe Verdi|Vincenzo Bellini|Gaetano Donizetti|Gioachino Rossini|Ruggero Leoncavallo|Pietro Mascagni|Umberto Giordano'
    '|Francesco Cilea|Alfredo Catalani|Jacques Offenbach|Franz Lehár|Charles Gounod|Giacomo Meyerbeer|Léo Delibes|Ambroise Thomas'.split(
        '|'
    )
)
MINIMALISTS = set(
    'Philip Glass|Philip Glass Ensemble|Steve Reich|Steve Reich and Musicians|Terry Riley|Michael Nyman|John Adams|Arvo Pärt|Wim Mertens|Meredith Monk'
    '|Julius Eastman|Charlemagne Palestine|Moondog|Glenn Branca|Kronos Quartet|Gavin Bryars|John Tavener|Henryk Górecki|La Monte Young|Tony Conrad'
    '|Pauline Oliveros|David Borden|Louis Andriessen|Nico Muhly|Bang on a Can All-Stars|Penguin Cafe Orchestra|Uakti|Bruce Brubaker|Michael Riesman'
    '|Lubomyr Melnyk|Mivos Quartet|Paul Hillier|Synergy Vocals|Midori Takada|Daniel Wohl|Barbara Borden|Colin Currie'.split(
        '|'
    )
)
MINIMAL_NAMES = (
    r'\b(Glass|Reich|Riley|Nyman|P[äa]rt|G[óo]recki|Tavener|Adams)\b|Electric Counterpoint|Spiegel im Spiegel'
)


def composer_of(songs, media, arts):
    """Who wrote a piece that is filed under those who play it: his school, by his name in the title, or by the piece, when the library has it under
    its composer. A performer's own label says nothing of it: "The Ride of the Valkyries" was minimal music, because an orchestra is so many things."""
    school, many, pieces = (
        collections.defaultdict(collections.Counter),
        collections.Counter(),
        collections.defaultdict(set),
    )

    def line(t):
        t = re.sub(r'\([^)]*\)|\[[^\]]*\]', ' ', t)
        return frozenset(w for w in norm(t).split() if w not in HALL_WORDS and not w.isdigit() and len(w) > 1)

    for i, s in songs.items():
        g = media.get(i, {}).get('g') or []
        if s.get('work') and s['credits'] and g and g[0] in CONCERT:
            a = s['credits'][0]['artist']
            school[a][g[0]] += 1
            many[a] += 1
            for t in {s['title'], re.split(r'[:–]', s['title'])[-1]}:
                L = line(t)
                if len(L) > 1 and L not in MANY_WROTE:
                    pieces[L].add((a, g[0]))
    by_name = collections.defaultdict(list)
    for a, n in many.items():
        w = norm(arts[a]['name']).split()
        if (
            n > 1
            and len(w) > 1
            and len(w[-1]) > 3
            and w[-1] not in ('price', 'field', 'still', 'wolf', 'carter', 'cage', 'adams', 'glass', 'reich', 'young')
        ):
            by_name[w[-1]].append((n, a))
    name = {w: max(L)[1] for w, L in by_name.items() if len(L) == 1 or sorted(L)[-1][0] > 3 * sorted(L)[-2][0]}
    out = {}
    for i, s in songs.items():
        m = media.get(i)
        if not m or m.get('b') != 'classical' or s.get('work') or not s['credits']:
            continue
        if any(c['artist'] in many for c in s['credits']):
            continue
        W = norm(s['title']).split()
        who = {name[w] for w in W if w in name}
        if len(who) == 1:
            a = who.pop()
            L = [g for g, _ in school[a].most_common()]
            out[i] = (next((g for g in L if g != 'opera'), L[0]), a)
            continue
        for t in (s['title'], re.split(r'[:–]', s['title'])[-1]):
            P = pieces.get(line(t), ())
            if len({a for a, _ in P}) == 1:
                a, g = next(iter(P))
                out[i] = (g, a)
                break
    return out


def of_its_composer(songs, media, arts):
    """The genre of a piece is its composer's. What is left of minimal music after that stays with those who are known for it."""
    n = [0, 0]
    for i, (g, a) in composer_of(songs, media, arts).items():
        old = media[i].get('g') or []
        if 'classicalcrossover' in old:
            continue
        new = ['opera', 'romantic'] if arts[a]['name'] in FOR_THE_STAGE else ['opera'] if 'opera' in old else [g]
        if old != new:
            media[i]['g'] = new
            media[i].pop('g_by', None)
            n[0] += 1
    for i, m in media.items():
        s = songs.get(i)
        if not s or 'minimal' not in (m.get('g') or []) or s.get('work') or m.get('g_by') == 'artist':
            continue
        if not any(MINIMALISTS & {arts[c['artist']]['name']} for c in s['credits']) and not re.search(
            MINIMAL_NAMES, s['title']
        ):
            m['g'] = [g for g in m['g'] if g != 'minimal']
            if not m['g']:
                del m['g']
            n[1] += 1
    return n


def off_the_shelf(songs, media, arts):
    """A song filed as classical whose artist's others stand elsewhere: Bryan Adams beside a tenor, a film score, The Jam."""
    of = collections.defaultdict(collections.Counter)
    for i, m in media.items():
        if m.get('b') and i in songs and songs[i]['credits']:
            of[songs[i]['credits'][0]['artist']][m['b']] += 1
    n = 0
    for i, m in media.items():
        s = songs.get(i)
        if m.get('b') != 'classical' or not s or s.get('work') or not s['credits']:
            continue
        if re.search(
            r'orchest|philharmon|symphon|choir|quartet|ensemble', arts[s['credits'][0]['artist']]['name'], re.I
        ):
            continue
        c = of[s['credits'][0]['artist']]
        rest = [(k, x) for k, x in c.most_common() if k != 'classical']
        own = {'postminimal', 'filmscore', 'modernism', 'minimal'} & set(m.get('g') or [])
        if own and rest and rest[0][0] != 'soundtrack':
            continue  # what is composed for the piano stays where it is, whoever wrote it
        if (
            rest
            and sum(c.values()) >= 8
            and c['classical'] < 0.2 * sum(c.values())
            and not set(m.get('g') or []) & {'baroque', 'classical', 'romantic', 'impression', 'renaiss'}
        ):
            m['b'] = rest[0][0]
            n += 1
    return n


def concert_only(songs, media):
    """Takes the genres of the concert hall away from everything else. People tag a love song "romantic", a quiet one "minimal" and a tenor's
    pop record "opera". Such a genre stays when the record is filed as classical, and for film music and the like only with artists who
    record classical music as well. Film scores and what came after minimalism are treated the same way, a little less strictly."""
    of, cl, st = collections.Counter(), collections.Counter(), collections.Counter()
    who = {k: s['credits'][0]['artist'] for k, s in songs.items()}
    for k, m in media.items():
        if k in who and m.get('b'):
            of[who[k]] += 1
            cl[who[k]] += m['b'] == 'classical'
            st[who[k]] += m['b'] in ('classical', 'soundtrack')
    n = 0
    for k, m in media.items():
        b, a = m.get('b'), who.get(k)
        if not m.get('g') or not b or b == 'classical' or not a or songs[k].get('work'):
            continue
        G = [
            g
            for g in m['g']
            if not (g in CONCERT and (b not in ('world', 'soundtrack', 'folk', 'holiday') or cl[a] < 0.25 * of[a]))
            and not (
                g in ('postminimal', 'filmscore')
                and b != 'soundtrack'
                and (b in ('rock', 'metal', 'rnb', 'dance', 'hiphop') or st[a] < 0.2 * of[a])
            )
        ]
        if len(G) < len(m['g']):
            n += 1
            m.pop('g')
            if G:
                m['g'] = G
    return n


# Words that mean a hundred genres. Each was read as the one of its genres that happened to be alive in a singer's country and year: "latin" as
# reggaeton for Buena Vista Social Club, "folk" as bluegrass for Karel Kryl of Prague, "classical" as minimal music for Itzhak Perlman.
TOO_WIDE = set(
    'latin|folk|electronic|metal|classical|western classical|modern classical|contemporary classical|jazz|j rock|asian rock|latin rock|edm|breaks'
    '|breakbeat|cabaret|trap|afro jazz|avant garde jazz|islamic religious music|islamic modal music'.split('|')
)
# Where such a word does mean one thing: (genre, countries, first year, last year)
AT_HOME = {
    'folk': [
        ('argfolk', 'AR', 0, 9999),
        ('balkanfolk', 'BG RS MK BA ME XK AL', 0, 9999),
        ('romfolk', 'RO MD', 0, 9999),
        ('russfolk', 'RU', 0, 9999),
        ('turkfolk', 'TR', 0, 9999),
        ('folkrev', 'US CA GB IE AU NZ', 1955, 1972),
        ('singersong', 'US CA GB IE AU NZ', 1988, 9999),
    ],
    'jazz': [
        ('jazz', 'US', 1915, 1932),
        ('swing', 'US CA', 1933, 1946),
        ('bebop', 'US CA', 1947, 1954),
        ('modjazz', 'US CA', 1955, 1969),
        ('ethiojazz', 'ET', 1965, 9999),
    ],
}


class Styles:
    def __init__(self, repo, rows):
        L = json.load(open(repo + '/data/genres.json', encoding='utf-8'))
        self.G = {g['id']: g for g in L}
        self.world = {
            i
            for i, g in self.G.items()
            if g['tradition'] in WORLD_LANES
            and i not in NOT_WORLD
            and not re.search(r'hiphop$', i.replace('hiphop', '', 1) and i or '')
        } | {'hiphop', 'lofihiphop', 'instrhiphop', 'abstracthiphop', 'christianhiphop', 'freeimprov'}
        self.direct = collections.defaultdict(set)
        self.loose = {}
        for g in L:
            for nm in [g['name']] + (g.get('aliases') or []) + (g.get('subgenres') or []):
                self.direct[norm(nm)].add(g['id'])
                self.direct[norm(re.sub(r'\(.*?\)', '', nm))].add(g['id'])
                for q in re.findall(r'\(([^)]+)\)', nm):
                    if len(q) > 3 and q[0].islower():
                        self.direct[norm(q)].add(g['id'])
        # "Mariachi and ranchera" is found by either word, unless the word is a genre of its own or too wide to mean this one
        for g in L:
            nm = re.sub(r'\(.*?\)', '', g['name'])
            for q in re.split(r'\s+and\s+|,|/', nm) if g['id'] != 'rocknroll' else []:
                q = norm(q)
                if len(q) > 2 and q not in WIDE and not self.direct.get(q):
                    self.direct[q].add(g['id'])
        for k, v in MAN.items():
            self.direct[norm(k)] = {i for i in v.split() if i in self.G}
        self.direct.pop('', None)
        for g in json.load(open(repo + '/data/groups.json', encoding='utf-8')):
            k = norm(g['name'])
            if not self.direct.get(k) and g.get('kind') != 'near':
                self.loose[k] = [x for x in g['genres'] if x in self.G]
        for k in TOO_WIDE:
            self.loose.pop(k, None)
        self.home = {}
        for kind, words in (('pop', AS_POP), ('rock', AS_ROCK), ('hiphop', AS_HIPHOP)):
            for w in words:
                self.home[norm(w)] = kind
        self.P = collections.defaultdict(dict)
        for r in rows:
            if len(r['place']) == 2 and r.get('from') is not None:
                o = self.P[r['genre']].setdefault(r['place'], [9999, -9999])
                o[0] = min(o[0], r['from'])
                o[1] = max(o[1], r.get('to') or NOW)

    def fits(self, g, cc, y):
        """How well a genre goes with a country and a year; 0 when it had not begun."""
        d = self.G[g]
        f = 1.0
        if y:
            if y < d['began'] - 3:
                return 0
            if d.get('ended') and y > d['ended'] + 12:
                f *= 0.45
        if cc:
            p = self.P.get(g, {})
            if d['origin'].get('country') == cc:
                f *= 1.5
            elif cc in p:
                f *= 1.15 if not y or p[cc][0] - 4 <= y <= p[cc][1] + 12 else 0.6
            else:
                f *= 0.85 if g in self.world else 0.4
        return f

    def own(self, kind, cc, y):
        """The country's own pop, rock or hip hop in that year."""
        return next((g for a, g in HOME[kind].get(cc, []) if (not y or y >= a) and g in self.G), '')

    def votes(self, tags, cc, y):
        S = collections.Counter()
        top = max((n for _, n in tags), default=1) or 1
        for t, n in tags:
            k = norm(t)
            w = 0.35 + 0.65 * n / top
            own = self.own(self.home[k], cc, y) if k in self.home else ''
            if own:
                S[own] += w * 1.2
            if k == 'jazz' and y and y >= 1980:
                S['contempjazz'] += w * self.fits('contempjazz', cc, y)
                continue
            if self.direct.get(k):
                if own and self.home[k] != 'rock':
                    continue
                F = [(self.fits(g, cc, y), g) for g in self.direct[k]]
                F = [x for x in F if x[0] > 0]
                if len(F) > 1:
                    b = max(f for f, _ in F)
                    F = [x for x in F if x[0] >= b * 0.6]
                for f, g in F:
                    S[g] += w * f / len(F) ** 0.5
            elif k in AT_HOME:
                for g, where, since, till in AT_HOME[k]:
                    if cc in where.split() and since <= (y or since) <= till:
                        S[g] += w * 0.7 * self.fits(g, cc, y)
            elif k in self.loose:
                F = [(self.fits(g, cc, y), g) for g in self.loose[k]]
                F = [x for x in F if x[0] >= 1]
                if len(F) == 1:
                    S[F[0][1]] += w * 0.7 * F[0][0]
        return S

    def fine(self, tags, atags, cc, y, apple=''):
        """At most three genres. The song's own tags come first, then the artist's, then Apple's label."""
        S = self.votes(tags, cc, y)
        A = self.votes([x for x in atags if x[1] >= 0.4 * max(n for _, n in atags)] if atags else [], cc, y)
        w = 0.45 if S else 0.7
        for g, v in A.items():
            S[g] += v * w
        if apple:
            for g, v in self.votes([(apple, 1)], cc, y).items():
                S[g] += v * (0.35 if S else 0.6)
        L = S.most_common(4)
        return [g for g, v in L if v >= 0.3 and v >= L[0][1] * 0.4][:3] if L else []

    def broad(self, tags, atags, apple=''):
        if apple and plain(apple):
            return plain(apple)
        for T in (tags, atags):
            C = collections.Counter()
            for t, n in T:
                k = plain(t)
                if k:
                    C[k] += n
            if C:
                return C.most_common(1)[0][0]
        return ''
