/* The playlist engine. Given who it is for and where and when they lived, it picks songs from the library and says why.
   It works without any language model; a model, ours or the visitor's own, can choose among the same candidates with more feeling.
   `file(path)` returns a parsed file of the library, or null. */
import { song, made, charted, decadeOf, fold, setHan, bucket, TYPES, NOW, WORDS } from './model.js';
import { lean } from './ear.js';
import { feel, fit, line as way } from './flow.js';

/* What a playlist has taken: the song, and its title with it, so the same title is not sung twice by two singers. */
const titles = new WeakMap();
export const called = s => {
  if (!titles.has(s)) titles.set(s, 't:' + (fold(s.title.replace(/\s*[([（].*$/, '')) || fold(s.title)));
  return titles.get(s);
};
export const note = (used, s) => used.add(s.id).add(called(s));
export const had = (used, s) => used.has(s.id) || used.has(called(s));

/* How much a song heard at an age stays with a person: most between about 10 and 22, little after forty. */
export const bump = a =>
  a < 3
    ? 0.12
    : a < 7
      ? 0.34
      : a < 10
        ? 0.6
        : a < 13
          ? 0.92
          : a <= 20
            ? 1.15
            : a <= 24
              ? 0.95
              : a <= 30
                ? 0.62
                : a <= 40
                  ? 0.36
                  : a <= 50
                    ? 0.16
                    : 0.1;

/* Lists that record an award or a radio jury say less about what people played. China's are of that kind, and there the songs of
   Taiwan and Hong Kong were at least as big, so its own lists count for a third. */
/* Music with a devoted few and no place on the radio. */
const HEAVY = new Set(
  'metal thrash finnishmetal norwegianblackmeta metalcore symphonicmetal progmetal folkmetal industrial gabber hardstyle breakcore japanoise ~metal'.split(
    ' ',
  ),
);
/* Countries whose own music fills the radio: what the neighbours play counts for little there. */
const LARGE = new Set('US GB BR IN JP KR FR DE IT ES MX AR TR EG NG RU ID JM CU GR'.split(' '));
const JURY = { CN: 0.35 };
/* Years in which a country's radio and shops carried no music from its neighbours or the West. */
const CLOSED = { CN: [1950, 1977], KP: [1948, 2100], AL: [1948, 1989], KH: [1975, 1979] };

/* Everyday words that mean a whole family of music, not the one genre of ours that happens to carry the name. */
const RAP =
    'hiphop bongoflava grime trap drill boombap gangsta gfunk southern memphis screw conscious crunk poprap chipmunk melodic cloudrap moderntrap soundcloud emorap ukdrill rage phonk pinoyhiphop frenchhiphop japanesehiphop russianhiphop italianhiphop deutschrap hiplife koreanhiphop turkishhiphop vietnamesehiphop chinesehiphop swedishhiphop norwegianhiphop danishhiphop brazilianhiphop finnishhiphop polishhiphop dutchhiphop trapsoul latintrap edmtrap afroswing ~hiphop',
  CLUB =
    'house techno trance edm eurodance deephouse tropical brostep dubstep jungle bigbeat futurebass electro italodisco hardstyle ukgarage frenchhouse hinrg freestyle gabber footwork jerseyclub indietronica ~dance ~electronic';
const BROAD = {
  jazz: 'jazz swing modjazz bebop gypsyjazz afrocubanjazz fusion nordicjazz capejazz contempjazz vocaljazz smoothjazz acidjazz ~jazz',
  classical: 'classical baroque romantic impression opera modernism ~classical',
  'classical music': 'classical baroque romantic impression opera modernism ~classical',
  latin: 'latinpop salsa son bolero mambo rumba bossa cumbia merengue bachata balada nuevatrova tango ~latin',
  rock: 'rocknroll britbeat softrock folkrock bluesrock hardrock countryrock powerpop psych prog garage glamrock poprock altrock indierock indiepop shoegaze gothrock poppunk emo postrock numetal grunge postpunk britpop rockesp brock jovemguarda russianrock yugoslavrock anatolianpsych turkishrock israelirock polishrock koreanrock chinarock pinoyrock danishrock suomirock australianpubrock zamrock khmerrock groupsounds banglarock iranianrock hunbeat ~rock',
  'classic rock':
    'rocknroll britbeat softrock folkrock bluesrock hardrock countryrock powerpop psych prog garage glamrock',
  'old rock': 'rocknroll britbeat garage surfmusic psych',
  'original rock': 'rocknroll britbeat garage surfmusic psych',
  'hip hop': RAP,
  hiphop: RAP,
  rap: RAP,
  trap: 'trap moderntrap trapsoul latintrap edmtrap',
  soul: 'soul rnb doowop funk neosoul gospel ~rnb',
  'r and b': 'rnb soul crnb hiphopsoul altrnb y2krnb modernrnb neosoul ~rnb',
  rnb: 'rnb soul crnb hiphopsoul altrnb y2krnb modernrnb neosoul ~rnb',
  blues: 'blues chicagoblues boogiewoogie bluesrock rnb ~blues',
  country:
    'country honkytonk nashvillesound outlaw countrypop bluegrass westernswing neotrad altcountry countryrock brocountry ~country',
  folk: 'folkrev indiefolk celticfolk folkrock singersong ~folk',
  reggae: 'reggae rocksteady ska loversrock dancehall ~reggae',
  metal:
    'metal thrash glammetal numetal metalcore symphonicmetal progmetal folkmetal finnishmetal norwegianblackmeta neuedeutscheharte ~metal',
  'heavy metal':
    'metal thrash glammetal numetal metalcore symphonicmetal progmetal folkmetal finnishmetal norwegianblackmeta ~metal',
  punk: 'punk poppunk emo postpunk garage',
  electronic: CLUB + ' ambient triphop idm synthwave downtempo industrial',
  edm: CLUB,
  'dance music': CLUB,
  techno: CLUB,
  pop: 'poprock dancepop teenpop electropop europop synthpop edmpop altpop ~pop',
  'modern pop': 'dancepop teenpop electropop edmpop altpop hyperpop',
  alternative: 'altrock indierock grunge postpunk shoegaze',
  gospel: 'gospel southerngospel contemporarychrist ~gospel',
  worship: 'contemporarychrist gospel hymns southerngospel ~gospel',
  'film music': 'filmscore musical ~soundtrack',
  soundtracks: 'filmscore musical ~soundtrack',
  'childrens songs': 'childrenspop doyo ~kids',
  indie: 'indierock indiepop shoegaze indiefolk altrock postpunk',
  arabic: 'arabpop tarab lebsong shaabi khaleeji rai arabclass dabke',
  african:
    'highlife afrobeat afrobeats rumbacongo mbalax mandepop mbaqanga desertblues juju morna chimurenga amapiano benga makossa',
  caribbean: 'calypso reggae soca zouk kompa son merengue biguine salsa',
  'south american': 'cumbia tango bossa samba mpb vallenato chicha andean argfolk nuevacancion baiao joropo chamame',
  'south america': 'cumbia tango bossa samba mpb vallenato chicha andean argfolk nuevacancion baiao joropo chamame',
  balkan: 'romabrass turbofolk sevdah novokomp balkanfolk manele',
};
/* What people call a style when the tree has another name for it, or several. */
for (const [names, ids] of [
  ['oldies|golden oldies', 'rocknroll doowop rnb britbeat surfmusic brillbuilding soul tinpan'],
  ['dnb|d n b|drum n bass', 'jungle'],
  ['lo fi|lofi|lo fi beats|lofi beats', 'lofihiphop'],
  ['dubstep', 'dubstep brostep'],
  ['drill', 'drill ukdrill'],
  ['rumba', 'rumba rumbacongo rumbaflam'],
  ['cajun', 'cajun zydeco'],
  ['bollywood', 'filmi'],
  [
    'chamber music|orchestral music|symphonic music|string quartets|symphonies|classical piano|piano music|piano pieces|solo piano|quiet piano|calm piano|peaceful piano|relaxing piano|soft piano|gentle piano|violin music|cello music|organ music|concert music',
    'classical baroque romantic impression modernism minimal postminimal ~classical',
  ],
  ['arias|aria|opera arias', 'opera'],
  ['saxophone|saxophones|sax|saxophone music', 'modjazz bebop smoothjazz contempjazz swing'],
  ['accordion|accordions|accordion music', 'musette tango vallenato forro norteno chamame'],
  [
    'spanish guitar|classical guitar|guitar music|solo guitar',
    'flamenco rumbaflam classical romantic impression modernism',
  ],
  ['acoustic|acoustic guitar|acoustic songs|acoustic music', 'singersong folkrev indiefolk folkrock ~folk'],
  ['harmonica|harmonicas', 'blues chicagoblues folkrev'],
  ['banjo|banjos', 'bluegrass country'],
  ['fiddle|fiddles|fiddle music', 'celticfolk bluegrass'],
  ['bagpipes|bagpipe', 'pipeband celticfolk'],
  ['trumpets|trumpet music', 'swing modjazz bebop mariachi'],
  ['sitar', 'hindustani'],
  ['ukulele|ukulele songs', 'hawaiian'],
  ['steel drums|steel pan|steelpan', 'steelband calypso soca'],
  [
    'epic music|movie songs|film songs|songs from films|songs from movies|movie music|movie soundtracks',
    'filmscore musical ~soundtrack',
  ],
  ['funny songs|funny music|comedy songs|comedy|novelty songs|silly songs|parodies', '~comedy'],
  ['choral music|choir music|sacred music', 'renaiss baroque romantic modernism hymns ~classical'],
  ['show tunes|show tune|showtunes|musicals|broadway|musical theater', 'musical'],
  ['film scores|film score|movie scores', 'filmscore ~soundtrack'],
  ['crooners|crooner', 'tinpan vocaljazz'],
  ['torch songs|torch song', 'vocaljazz tinpan chanson'],
  ['lounge|lounge music', 'easylistening exotica bossa vocaljazz downtempo'],
  ['electronica', BROAD.electronic],
  ['boy bands|boy band|boybands', 'teenpop'],
  ['raga|ragas|indian classical|indian classical music', 'hindustani carnatic'],
  ['celtic|celtic music', 'celticfolk celticdance bretonmusic pipeband'],
  ['sea shanties|sea shanty|shanties|shanty', 'celticfolk'],
  [
    'nursery rhymes|nursery rhyme|childrens music|kids songs|songs for kids|songs for children',
    BROAD['childrens songs'],
  ],
  ['protest songs|protest song|protest music', 'folkrev nuevacancion intervencao conscious'],
  ['hymns|hymn', 'hymns spirituals gospel southerngospel'],
  ['corridos|corrido', 'corrido tumbados'],
  ['rancheras|ranchera', 'mariachi'],
  ['waltzes', 'waltz'],
  ['hair metal', 'glammetal'],
  ['prog rock|prog', 'prog'],
  ['rock n roll', 'rocknroll'],
  ['baile funk|funk carioca', 'funkcarioca'],
  ['latin jazz', 'afrocubanjazz'],
  ['fusion', 'fusion jfusion'],
  ['cha cha', 'mambo'],
  ['country pop', 'countrypop'],
])
  for (const n of names.split('|')) BROAD[n] = ids;
/* Other names in the tree that mean something else in a request, or too much. */
const OTHERWISE = new Set(
    `new beat,high energy,full on,jump up,go go,hard bass,chill out,beat music,autonomic,baggy,bandari,bassline,barbershop,belair,bounce,danza,footwork,
    futurism,glitch,halftime,lowercase,march,outrun,punto,stride,expressionism,crossover,dance band,concert band,country soul,tape music,
    process music,modern creative,deep funk,alternative`.split(/,\s*/),
  ),
  /* Words that say how a song is, not what: "love songs" are not the love songs of Zouk. */
  HOW =
    /^(?:love|ballads?|sad|happy|slow|fast|upbeat|good|great|fun|romantic|quiet|loud|famous|popular|new|modern|christmas|carols?|instrumentals?)$/,
  /* A name that also stands with an s: boleros, ghazals. */
  MANY =
    /^(?:bolero|ghazal|polka|tango|samba|fado|cumbia|milonga|mazurka|mambo|bachata|merengue|qawwali|bhajan|foxtrot|madrigal|singer songwriter|girl group|work song|copla|habanera|ragtime song)$/,
  /* The country they drive through, the house the party is in, the baby they rock to sleep. */
  THINGS = [
    / (?:(?:the|this|that|my|our|his|her|their|your|another|every|any|which|what|home|foreign|whole|big|small|new) (?:old )?|(?:cross|wine) )country (?!music |songs? |rock |pop |blues |soul |gospel |and western |hits? |ballads? |singers? |stars? )/g,
    / (?:(?:the|my|our|his|her|their|your|full|open|opera|coffee|tea|beach|tree|lake|summer|farm) house|house (?:party|parties|warming|guests?|work|keeping)) (?!music |songs? |tracks? |classics )/g,
    / (?:parents|grandparents|folks|family|moms?|mums?|mothers?|dads?|fathers?|grandma\w*|grandpa\w*|grannys?|nanas?|aunts?|aunties|uncles?|cousins?|sisters?|brothers?|sons?|daughters?|friends?|neighbou?rs?|boyfriends?|girlfriends?|partners?|wifes?|husbands?|in laws?|boss\w*) (?:s )?house (?!music |songs? |tracks? |classics )/g,
    / (?:my|your|his|her|our|their|the|poor|old|lost) soul (?!music |songs? |classics |singers? |hits? |records? |ballads? |legends? )/g,
    / rock (?:the|my|her|his|our|a|him|them|climbing|bottom|garden) /g,
    / (?:my|our) pop | pop (?:by|in|up|over|quiz) /g,
    / (?:winter|monday|sunday|baby|holiday|january|night) blues /g,
    / jazz (?:up|hands) /g,
  ];
/* Parts of countries that people say they come from. */
const REGIONS = Object.entries({
  IN: 'punjab,kerala,gujarat,bengal,tamil nadu,rajasthan,kashmir',
  IT: 'sicily,sardinia,tuscany,calabria,puglia',
  ES: 'andalusia,catalonia,galicia,basque country',
  FR: 'brittany,normandy,corsica,provence',
  DE: 'bavaria,saxony',
  GR: 'crete',
  CA: 'ontario,alberta,saskatchewan,manitoba,newfoundland,nova scotia,cape breton,new brunswick',
  US: 'texas,louisiana,appalachia,new england',
  CN: 'guangdong,sichuan,yunnan,fujian,hunan,xinjiang,inner mongolia',
  JP: 'okinawa,hokkaido',
  MX: 'yucatan,jalisco,sinaloa',
  BR: 'minas gerais,pernambuco',
  ID: 'sumatra,sulawesi',
}).flatMap(([iso, names]) => names.split(',').map(n => [n, iso]));
/* "Music like Nick Drake", "for fans of Björk": whoever is named is an example of what is wanted. "Songs by ABBA", "the best of Queen": they
   are what is wanted. What stands after such words; whose name it is the library knows (shelf.js, `whose`). */
const LIKE =
    /\b(?:music|songs?|tunes?|tracks?|something|anything|stuff|bands?|groups?|artists?|singers?|musicians?|voices?|sounds?|sounding|feels?|more|playlist|mix|list|people)\s+(?:(?:that|which|who)\s+(?:is|are|sounds?|feels?)\s+)?(?:(?:a (?:bit|little)|more|much|kind of|sort of)\s+)?like\s+|\b(?:similar to|reminiscent of|(?:in|along) the (?:style|vein|spirit|manner|lines|tradition) of|for (?:fans|lovers) of|if (?:you|i|we|they) (?:liked?|loved?))\s+/i,
  BY =
    /\b(?:songs?|music|hits?|ballads?|tunes?|tracks?|records?|classics|best|everything|something|covers?|playlist|mix|list|only|just|nothing but)\b[^.;!?\n]{0,20}?\bby\s+/i,
  OF = /\b(?:best|hits|finest|essentials?|classics|introduction|guide)\b[^.;!?\n]{0,16}?\b(?:of|to|from)\s+/i;
export const whoIn = text => {
  const after = rx => {
    const m = rx.exec(text);
    return m ? text.slice(m.index + m[0].length).split(/[.;!?\n]/)[0] : '';
  };
  const like = after(LIKE),
    by = like ? '' : after(BY);
  return { like, by, of: like || by ? '' : after(OF) };
};
export const XMAS =
  /christmas|x-?mas|\bno[eë]l\b|navidad|\bnatal\b|natale|weihnacht|santa (claus|baby)|jingle|sleigh|mistletoe|rudolph|let it snow|winter wonderland|silent night|drummer boy|wonderful time of the year|feliz ano|クリスマス|聖誕|圣诞|크리스마스|\bjul(en|e)?\b/i;
/* Kinds of songs that people ask for by name, and the words a request has for each. Their names are in TYPES (model.js), the songs in t/….json. */
const KIND = [
    [/\bone.?hit.?wonders?\b|\bonly hits?\b/, 'onehit'],
    [
      /\bgirl.?(?:groups?|bands?)\b|\b(?:all.)?(?:female|women|girl) (?:bands?|groups?)\b|\bbands of (?:women|girls)\b/,
      'girls',
    ],
    [
      /\bnumber.?(?:ones?|1s?)\b(?! (?:fan|friend|mum|mom|dad))|\bno\. ?1s?\b|#1s?\b|\bchart.?toppers?\b|\btopped the charts?\b/,
      'ones',
    ],
    [/\beurovision.{0,20}\bw(?:in|on)|\bw(?:in|on)\w*\b.{0,20}\beurovision/, 'winners'],
    [/\beurovision\b/, 'eurovision'],
    [/\bduets?\b/, 'duets'],
    [/\bjames bond\b|\bbond (?:themes?|songs?|films?|movies?)\b|\b007\b/, 'bond'],
    [/\boscar.?(?:winners?|winning)\b|\bsongs?\b.*\b(?:oscars?|academy awards?)\b/, 'oscars'],
    [/\bgrammy|\bgrammies\b/, 'grammy'],
    [
      /\b(?:tv|television|series|sitcom|cartoon) (?:themes?|theme songs?|tunes?|intros?|songs?)\b|\b(?:songs?|themes?|tunes?) (?:from|of|to) (?:tv|television|series|sitcoms)\b/,
      'tv',
    ],
    [/\b(?:film|movie) (?:themes?|theme songs?)\b|\btheme songs?\b/, 'film'],
    [/\bbanned\b/, 'banned'],
    [/\bnovelty\b|\bparod(?:y|ies)\b/, 'novelty'],
    [/\bdiss (?:tracks?|songs?)\b/, 'diss'],
    [/\banswer (?:songs?|records?)\b/, 'answer'],
    [/\bposthumous\w*\b|\b(?:released|out) after (?:\w+ ){1,3}death\b/, 'after'],
    [/\bworld cup\b/, 'cup'],
    [/\ba.?cappella\b|\bwithout instruments\b/, 'acappella'],
    [/\bfeminis[mt]\w*\b|\bwomen.s (?:day|rights|anthems?)\b|\bgirl power\b/, 'feminist'],
    [/\bmedleys?\b/, 'medley'],
  ],
  kindIn = text => KIND.find(k => k[0].test(String(text || '').toLowerCase()))?.[1];
/* "Songs by women", "female singers from Mali": whoever sings has to be one (`she` beside a song). */
const HERS =
  /\b(?:by|from) (?:only |all |black |young |strong |great )?(?:women|female|ladies)\b|\bby (?:the )?girls\b|\bfemale (?:singers?|voices?|vocals?|vocalists?|artists?|musicians?|rappers?|composers?|songwriters?|fronted|jazz|country|pop|rock|punk|rap)\b|\bwomen (?:singers?|artists?|musicians?|rappers?|composers?|songwriters?|only|who (?:sing|rock|rap)|in (?:music|jazz|rock|punk|country|hip.?hop|rap|metal|soul|blues|folk|pop))\b|\b(?:only|all|just) women\b/i;
/* For a request nobody can read: better than an empty page, as long as it is said that they are for anybody. */
export const ANYBODY = { title: 'For anybody', genres: ['soul', 'soft rock', 'pop', 'folk rock'], energy: [4, 6] };
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s),
  within = (s, Y, by = 0) => !Y || !s?.year || (s.year >= Y[0] - by && s.year <= Y[1] + by);
/* What being well known is worth, by taste. Whoever wants something else is not offered what everybody knows. */
const KNOWN = {
  known: p => p * 0.75,
  mixed: p => p * 0.55 - Math.max(0, p - 88) * 1.5,
  deep: p => p * 0.3 - Math.max(0, p - 72) * 1.6,
};
/* The styles a mood or an occasion asks for when no model is there to think of songs, and its energy at the beginning and the end (flow.js). */
const MOODS = [
  [XMAS, 'Christmas', [], [4, 6]],
  [
    /\b(work ?out|gym|running|runs?(?! (?:away|out|over|through|into|long))|jog\w*|training|lifting|cycling|cardio|marathon)\b/i,
    'Workout',
    ['dance music', 'hip hop', 'hard rock'],
    [6.8, 9],
  ],
  [
    /\b(dinner|cooking|kitchen|wine|supper)\b/i,
    'At the table',
    ['bossa nova', 'vocal jazz', 'soul', 'chanson'],
    [3, 4],
  ],
  [/\b(party|dancing|dance|wedding|birthday)\b/i, 'Dancing', ['disco', 'funk', 'house', 'salsa', 'dance-pop'], [6, 9]],
  [/\b(road ?trip|driving|drive|highway)\b/i, 'On the road', ['classic rock', 'country', 'soul'], [5, 7]],
  [
    /\b(a?sleep\w*|lullab\w*|calm|quiet|relax\w*|chill\w*|study\w*|focus|reading|meditat\w*|yoga|bath|spa|massage)\b/i,
    'Quiet',
    ['ambient', 'classical', 'jazz'],
    [2, 1],
  ],
  [/\b(rainy?|sunday|morning|coffee|breakfast)\b/i, 'Slow morning', ['folk', 'jazz', 'soul'], [2, 4]],
  [/\b(sad|heart ?break|cry|break ?up|lonely)\b/i, 'Heartbreak', ['soul', 'country', 'folk'], [3, 2]],
  [
    /(?<!\b(?:i|we|they|you|who|both|all) (?:really |also |just )?)\b(love|romantic|romance|date|slow dance|valentine\w*)\b/i,
    'Love songs',
    ['soul', 'rnb', 'jazz'],
    [3, 4],
  ],
  [/\b(summer|beach|barbecue|bbq|pool|sunny)\b/i, 'Summer', ['reggae', 'funk', 'bossa nova', 'pop'], [5, 7]],
  [/\b(kids|children|toddlers?|baby)\b/i, 'For children', ["children's songs"], [4, 6]],
  [/\b(happy|feel.?good|cheer\w*|upbeat|good mood)\b/i, 'Good mood', ['soul', 'funk', 'ska', 'dance-pop'], [6, 8]],
  [/\b(angry|anger|rage|furious|loud)\b/i, 'Loud', ['heavy metal', 'punk', 'grunge'], [8, 9]],
  [/\b(late night|midnight|after dark|at night)\b/i, 'Late', ['trip hop', 'neo-soul', 'synth-pop'], [3, 4]],
  [
    /\b(flight|airport|plane|trains?|bus ride|commut\w*|travel\w*|long journey)\b/i,
    'On the way',
    ['soul', 'folk rock', 'indie folk', 'bossa nova'],
    [4, 3],
  ],
  [
    /\b(clean\w*|housework|chores|tidy\w*|laundry|ironing|dishes|painting (?:the|my|our|a)|garden\w*|moving house)\b/i,
    'Hands busy',
    ['soul', 'funk', 'disco', 'classic rock'],
    [6, 8],
  ],
  [
    /\b(camp ?fire|bonfire|camping|fireside|fireplace)\b/i,
    'By the fire',
    ['folk', 'country', 'indie folk', 'folk rock'],
    [4, 2],
  ],
  [/\b(epic|heroic|battle|movie star|main character)\b/i, 'Epic', ['film music'], [5, 8]],
  [/\b(cats?|dogs?|pets?|kittens?|pupp(?:y|ies))\b/i, 'For a pet', ['reggae', 'soft rock', 'classical'], [3, 2]],
  [/\b(winter|snow\w*|autumn|fog\w*)\b/i, 'Cold outside', ['indie folk', 'vocal jazz', 'classical'], [2, 4]],
  [/\b(nostalg\w*|memories|memory lane|throwback)\b/i, 'Looking back', ['soul', 'soft rock', 'doo-wop'], [4, 5]],
  [/\b(walk\w*|hik\w*|stroll\w*)\b/i, 'On foot', ['folk rock', 'soul', 'indie pop'], [4, 6]],
  [/\b(warm night|evening|terrace|balcony|candle\w*)\b/i, 'Evening', ['bossa nova', 'soul', 'vocal jazz'], [3, 4]],
];
/* The hour, the weather and the mood give way to what somebody is doing: "a run in the morning, upbeat". */
const HOUR = new Set(['Slow morning', 'Good mood', 'Evening', 'Cold outside']);
/* Louder than a quiet list may be. An estimate counts only when it is far off. */
export const loud = (n, hush) => {
  const f = hush && feel(n);
  return !!f && f.e > hush + (f.sure ? 0.4 : 1.6);
};
/* What something is played on: [what a request says, the library's files of songs that are (tools/site_data.py), and in the concert hall what a
   title says for it and against it]. The form says it as well as the word there: a nocturne is for piano, and a concerto is no quiet piano. */
const HALL = new Set(
    'classical baroque romantic opera modernism impression renaiss medpoly minimal postminimal ~classical'.split(' '),
  ),
  FULL =
    'symphon|orchest|philharmon|overt[uü]re|ouvert[uü]re|opera|\\bact\\b|\\baria\\b|requiem|\\bmass\\b|choir|chor(?:us|al|ale)?\\b|cantata|passion|ballet|four seasons|te deum|stabat|magnificat',
  SOLO = FULL + '|concerto|quartet|quintet|\\btrio\\b',
  HANDS = Object.fromEntries(
    Object.entries({
      piano: [
        /\bpianos?\b(?! (?:bars?|m[ae]n\b|ballads?|rock\b))/,
        'piano',
        'piano (?!concerto|trio|quartet|quintet)|klavier|nocturne|[ée]tude|pr[ée]lude|impromptu|ballade|polonaise|mazurka|gymnop|gnossienn|goldberg|well.tempered|kinderszenen|tr[äa]umerei|arabesque|consolation|liebestr|without words|ohne worte|clair de lune|f[üu]r elise|sonatin|bagatelle|moments? music|r[êe]verie|invention|barcarolle',
        SOLO + '|violin|cello|viola\\b|flute|oboe|clarinet|trumpet|horn\\b|guitar',
      ],
      quartet: [
        /\bstring quartets?\b/,
        'quartet',
        'quartet|quartett|quatuor \\w+$',
        FULL + '|concerto|piano|guitar|fin du temps',
      ],
      chamber: [
        /\bchamber music\b/,
        'quartet cello violin',
        'sonata|\\btrio\\b|quartet|quintet|sextet|septet|octet|\\bduo\\b|romance|berceuse',
        FULL + '|concerto',
      ],
      symphony: [
        /\bsymphon(?:y|ies|ic)\b/,
        'orchestra',
        '^[^–]*(?:symphon|sinfoni)',
        '\\baria\\b|\\bact\\b|quartet|sonata|nocturne|clair de lune|\\bbwv|\\brv\\b|\\bpsalms',
        true,
      ],
      orchestra: [
        /\borchestral?\b|\borchestras\b/,
        'orchestra',
        'symphon|overt[uü]re|ouvert[uü]re|orchestral|ballet|fanfare|rhapsod',
        '\\baria\\b|nocturne|[ée]tude|quartet|quintet|\\btrio\\b|guitar|sonata|clair de lune|concerto',
      ],
      choir: [
        /\bchoirs?\b|\bchoral\b/,
        'choir',
        'choir|chor(?:us|al)\\b|motet|magnificat|requiem|\\bmass\\b|missa|kyrie|sanctus|agnus|miserere|cantate|o magnum',
        'piano|sonata|quartet|concerto|symphon(?:y|ie) no|guitar|\\baria\\b',
      ],
      violin: [
        /\bviolins?\b/,
        'violin',
        'violin|geige|zigeunerweisen|cs[áa]rd[áa]s|partita',
        'piano sonata|nocturne|cello suite|guitar|choir|\\bact\\b',
      ],
      cello: [
        /\bcellos?\b/,
        'cello',
        'cello|violoncell|the swan|le cygne',
        'piano sonata|nocturne|violin|guitar|choir|\\bact\\b',
      ],
      guitar: [
        /\b(?:spanish|classical|flamenco|solo|instrumental|nylon) guitars?\b|\bguitar (?:music|pieces|solos?|instrumentals?)\b/,
        'guitar',
        'guitar|asturias|recuerdos|capricho|l[áa]grima|aranjuez|cavatina',
        'piano|quartet|symphon|violin|choir|\\bact\\b',
      ],
      organ: [
        /\b(?:church |pipe )?organs?\b/,
        'organ',
        '\\borgan\\b|orgel|\\borgue\\b|toccata',
        'piano|violin|guitar|quartet|\\bact\\b',
      ],
      saxophone: [/\bsax(?:es|ophones?)?\b/, 'saxophone'],
      trumpet: [/\btrumpets?\b/, 'trumpet'],
      trombone: [/\btrombones?\b/, 'trombone'],
      clarinet: [/\bclarinets?\b/, 'clarinet'],
      flute: [/\bflutes?\b/, 'flute'],
      harmonica: [/\bharmonicas?\b/, 'harmonica'],
      accordion: [/\baccordions?\b|\bbandone[oó]ns?\b/, 'accordion'],
      harp: [/\bharps?\b/, 'harp'],
      sitar: [/\bsitars?\b/, 'sitar'],
      oud: [/\bouds?\b/, 'oud'],
      kora: [/\bkoras?\b/, 'kora'],
      banjo: [/\bbanjos?\b/, 'banjo'],
      ukulele: [/\bukuleles?\b/, 'ukulele'],
      pipes: [/\bbagpipes?\b/, 'pipes'],
    }).map(([k, [said, files, yes, no, strict]]) => [
      k,
      {
        said,
        files: files.split(' ').filter(Boolean),
        yes: yes && new RegExp(yes, 'i'),
        no: no && new RegExp(no, 'i'),
        strict, // an orchestra plays more than symphonies: the title has to say so
      },
    ]),
  ),
  handsIn = text => Object.keys(HANDS).filter(h => HANDS[h].said.test(text.toLowerCase()));
/* What people dance to. A song can be loud and fast and still clear the floor, so a part of a list that is for dancing takes its songs from
   these styles. */
const DANCE = new Set(
    `rnb soul funk crnb hiphopsoul y2krnb zydeco boogiewoogie swing danceband acidjazz rocknroll britbeat dancerock madchester neuedeutschewelle
    synthpop dancepop teenpop soulpop electropop edmpop synthrevival europop hyperpop indietronica ~dance ~electronic ~rnb ~latin ~hiphop
    disco italodisco electro house techno miamibass trance jungle ukgarage frenchhouse edm deephouse bigbeat bloghouse brostep ukhouse edmtrap
    tropical rave eurodance discopolo eurobeatandparapar afrohouse italodance hardstyle popcorn budots hinrg freestyle footwork jerseyclub nudisco
    boogie newbeat hardhouse brokenbeat ukfunky futurehouse handsup hardbass moombahton arabelec
    hiphop poprap crunk hyphy bongoflava hiplife kapuka genge afroswing hipco latintrap
    calypso ska soca chutney dancehall reggaeton dembow twotone reggaeesp puntaandpuntarock rkt reparto junkanoo palodemayo kaneka steelband
    bomba merengue rumba son plena mambo kompa bachata salsa boogaloo zouk timba songo meringue biguine colombiansalsa venezuelansalsa
    cadencelypso mizikrasin conga guaracha changui pachanga bouyon kaseko latinpop
    cumbia vallenato chicha tejano champeta villera mexcumbia cuarteto argentinecumbia chileancumbia technocumbia duranguense porro banda
    frevo samba baiao pagode axe maracatu sambarock carimbo marchinha arrocha bregafunk piseiro funkcarioca tecnobrega
    kizomba highlife juju rumbacongo semba mbaqanga afrobeat benga mbalax coupe afrobeats marabi mandepop sega funana maskandi coladeira
    marrabenta bikutsi makossa dansi fuji kidandali ziglibithy kalindula sungura burgerhighlife zouglou zoblazo ndombolo salegy gumbe jit afrorock
    seggae batuku guayla kwaito kuduro amapiano gqom shangaanelectrotso singeli bubblegum
    rai shaabi mahraganat mezwed dabke staifi bandari arabpop khaleeji modernlaiko rabiz turkpop saidimusic
    bhangra bhangra2 punjabipop garbaanddandiyaraa bhojpuri indianpop baila dangdut dangdutkoplo jaipongan kantrum morlam
    kpop citypop yeye popsa toimusic pimba irishshow humppa dansband dansktop changga
    polka turbofolk romabrass celticdance tarantella manele musette rumbaflam sevillanas tanchaz cajun westernswing klezmer oberkrainer`.split(
      /\s+/,
    ),
  ),
  DANCING = /\b(danc\w+|groov\w+|disco|club(?:bing)?|rave|floor|party|parties)\b/i;
/* Styles from around the world, by how lively a part of a list is: calm, in between, for dancing. When a request leaves open where the music
   comes from, they are offered beside the styles somebody thought of, except where those are music for something else (ALONE). */
const WORLD = [
    [4.4, 'bossa chanson bolero fado mpb morna canzone desertblues'],
    [6.4, 'highlife son cumbia reggae samba citypop mbalax rai'],
    [10, 'salsa cumbia afrobeats samba soca zouk rai bhangra'],
  ].map(([e, L]) => [e, L.split(' ')]),
  ALONE = new Set(
    `childrenspop doyo classical baroque romantic opera modernism impression ambient newage drone minimal postminimal filmscore musical vgm metal
    thrash metalcore symphonicmetal progmetal numetal punk poppunk emo grunge hardrock industrial gospel contemporarychrist hymns ~classical ~metal
    ~kids ~gospel ~soundtrack`.split(/\s+/),
  ),
  TONGUE =
    /\b(english|spanish|french|german|italian|portuguese|arabic|hindi|punjabi|mandarin|cantonese|chinese|japanese|korean|russian|ukrainian|polish|turkish|greek|hebrew|persian|dutch|swedish|danish|norwegian|finnish|latin|african|asian|caribbean|nordic|balkan|american|british|irish|scottish|western)\b/i;
/* Languages by the names people use for them, for "songs in French" and "sung in Swahili". */
const TONGUES = {
    en: 'english',
    es: 'spanish|castilian',
    fr: 'french',
    de: 'german',
    it: 'italian',
    pt: 'portuguese',
    nl: 'dutch|flemish',
    sv: 'swedish',
    no: 'norwegian',
    da: 'danish',
    fi: 'finnish',
    is: 'icelandic',
    pl: 'polish',
    cs: 'czech',
    sk: 'slovak',
    hu: 'hungarian',
    ro: 'romanian',
    bg: 'bulgarian',
    sr: 'serbian',
    hr: 'croatian',
    sl: 'slovenian|slovene',
    el: 'greek',
    ru: 'russian',
    uk: 'ukrainian',
    et: 'estonian',
    lv: 'latvian',
    lt: 'lithuanian',
    tr: 'turkish',
    he: 'hebrew',
    ar: 'arabic',
    fa: 'persian|farsi',
    hi: 'hindi',
    pa: 'punjabi',
    ta: 'tamil',
    te: 'telugu',
    bn: 'bengali',
    ur: 'urdu',
    zh: 'chinese|mandarin|cantonese',
    ja: 'japanese',
    ko: 'korean',
    vi: 'vietnamese',
    th: 'thai',
    id: 'indonesian',
    ms: 'malay',
    fil: 'filipino',
    tl: 'tagalog',
    sw: 'swahili',
    zu: 'zulu',
    xh: 'xhosa',
    yo: 'yoruba',
    cy: 'welsh',
    ga: 'irish|gaelic',
    ca: 'catalan',
    eu: 'basque',
    la: 'latin',
  },
  SUNG = new RegExp(
    `\\b(?:in|sing\\w*) (${Object.values(TONGUES).join('|')})(?! (?:restaurant|cafe|café|class|school|style|town|village|bar|pub|film|movie))\\b|\\b(${Object.values(TONGUES).join('|')})(?:[ -]language|[ -]speaking (?:world|countries|artists|singers)| lyrics| words)\\b`,
    'i',
  );
/* "Quiet ones", and nothing that says it should get louder: then no song of the list may be loud. */
const HUSH = /\b(?:quiet|calm|gentle|soft|mellow|peaceful|hushed|soothing|softly|quietly)\b/i,
  ASLEEP = /\b(?:a?sleep\w*|lullab\w*|bedtime|nap)\b/i,
  LOUDER =
    /\b(?:loud\w*|danc\w*|part(?:y|ies)|build\w*|upbeat|energetic|fast\w*|wild|then|later|start\w*|begin\w*|until|ris(?:e|es|ing)|end(?:s|ing)?|bang\w*|soft rock|quiet storm|not (?:too |so )?\w*)\b/i;
/* "Songs about the sea, some in Norwegian" wants a part of them in it. "Some songs in Norwegian" alone wants them all so, and a part only
   where other songs were spoken of before. */
const PARTLY = [
  [/\b(?:a few|a couple|one or two|two or three|an? occasional|now and then|here and there)$/i, 0.2],
  [/\b(?:some|several|part|a part|a third|partly|sometimes|maybe|perhaps|also)$/i, 0.3],
  [/\b(?:half|fifty[- ]fifty)$/i, 0.5],
  [/\b(?:most|mostly|mainly|chiefly|largely|preferably|the majority)$/i, 0.75],
];
const partly = (before, after) => {
  const bare = before.replace(/\s+$/, '').replace(/\s+(?:sung|written|ones)$/i, ''),
    of = bare.replace(/\s+of (?:it|them|these|those|the (?:songs|music|list|playlist))$/i, ''),
    songs = of.replace(/\s+(?:songs?|tracks?|numbers?|music|ones?|things?)$/i, ''),
    said = songs === of || /\b(?:songs?|music|playlist|list|mix|hits|tracks?|ballads|tunes)\b/i.test(songs);
  return (
    (said && PARTLY.find(p => p[0].test(songs))?.[1]) ||
    (/^\s*(?:,|and|or|&|\/|\+|as well as)\s*(?:in )?english\b/i.test(after) ||
    /\benglish\s*(?:,|and|or|&|\/|\+|as well as)\s*$/i.test(before)
      ? 0.5
      : 0)
  );
};
/* The language a request wants the songs to be in: [its code, the word that says so], and how large a part of them, if not all. */
export const tongueOf = text => {
  const t = String(text || ''),
    M = [...t.matchAll(new RegExp(SUNG.source, 'gi'))],
    m = M.find(m => !/^english$/i.test(m[1] || m[2])) || M[0], // "in English and in Arabic" is about Arabic
    w = m && (m[1] || m[2]).toLowerCase(),
    before = m && t.slice(0, m.index);
  if (!w || /\b(?:not|no|nothing|without|never)\b[^.,;]{0,24}$/i.test(before)) return null;
  const part = partly(before, t.slice(m.index + m[0].length));
  return [Object.keys(TONGUES).find(k => TONGUES[k].split('|').includes(w)), w, ...(part ? [part] : [])];
};
/* "songs written by Carole King": the name. */
const MAKER =
  /\b(?:written|composed|penned|produced|songs|music) by ((?:[A-Z][\p{L}'’.-]*|[A-Z]{2,})(?:[ -](?:[A-Z][\p{L}'’.-]*|(?:de|van|von|da|la|del) (?=[A-Z])))*)/u;
export const makerOf = text => {
  const m = MAKER.exec(String(text || ''));
  return m && /written|composed|penned|produced/.test(m[0]) ? m[1].replace(/[.,]+$/, '') : '';
};
/* Whose own-language songs cross the border, where the neighbours of tools/site_data.py do not all understand each other: a Swede grew up
   with songs from Norway and Denmark and hardly with one from Finland. Songs in English cross everywhere. Whoever is not named here hears
   all neighbours. */
const HEARS = Object.fromEntries(
  `SE:NO DK,NO:SE DK,DK:SE NO,FI:SE,IS:DK NO SE,FO:DK IS NO,GL:DK,RU:UA BY,UA:RU BY,BY:RU UA,KZ:RU KG UZ,KG:RU KZ UZ,MD:RU UA,EE:RU,LV:RU,LT:RU,
   AM:RU,GE:RU,UZ:RU TJ KZ,TM:RU UZ,MN:RU,KE:TZ UG,UG:KE TZ,TZ:KE,RW:BI TZ UG,BI:RW TZ,SS:UG KE,ET:ER,ER:ET,SO:DJ,DJ:SO,ZA:,ZM:ZA ZW,ZW:ZA ZM,
   MW:ZA ZM ZW,NA:ZA,BW:ZA,LS:ZA,SZ:ZA,IN:PK,PK:IN,BD:IN,NP:IN,LK:IN,BT:IN,MV:IN,TH:,LA:TH,TR:,AZ:TR,IR:,AF:IR TJ,TJ:IR AF,IT:,MT:IT,MU:RE,
   RE:MU,SC:MU RE,MG:RE,KM:RE MG,KR:,AU:NZ,NZ:AU WS TO,WS:NZ TO,TO:NZ WS,FJ:NZ AU,PG:AU SB,NC:PF,PF:NC`
    .split(',')
    .map(x => x.trim().split(':')),
);

/* "Songs about trains": one word, or two where the second says more of it, as in "leaving home", but not in "rain for". */
const ABOUT =
  /\b(?:songs?|tracks|music)\s+(?:about|on)\s+((?:the|an?|my|our|your|his|her|their)\s+)?(\p{L}{3,20}(?:\s(?!(?:for|from|and|with|without|that|when|while|which|but|the|after|before|during|sung|made|not|all|into|only|please)\b)\p{L}{3,20})?)/iu;
/* Words of a request, and the theme that Wikipedia's categories about such things were gathered under (tools/library/themes.txt). */
const MEANS = [
  [/\b(?:lonel\w*|alone|solitude|homesick\w*|missing (?:home|some\w+))\b/, 'lonely'],
  [/\b(?:heart ?(?:break|ache|broken)\w*|break ?ups?|breaking up|lost love|goodbyes?|divorce)\b/, 'heartache'],
  [/\b(?:cheat\w*|unfaithful\w*|affairs?|jealous\w*)\b/, 'cheating'],
  [/\b(?:friends?|friendship)\b/, 'friends'],
  [/\b(?:famil\w+|mothers?|m[ou]ms?|fathers?|dads?|sons?|daughters?|parents?|sisters?|brothers?|grand\w+)\b/, 'family'],
  [/\b(?:childhood|growing up|teen\w*|youth|school\w*|graduat\w+|coming of age)\b/, 'youth'],
  [/\b(?:nostalgi\w*|memor\w+|the past|growing old|old age|looking back|time passing)\b/, 'past'],
  [
    /\b(?:roads?|driving|cars?|trucks?|trains?|travel\w*|journeys?|planes?|flying|highways?|leaving|motorc\w+)\b/,
    'road',
  ],
  [/\b(?:sea|oceans?|sail\w*|beach\w*|rivers?|surf\w*|islands?|boats?|ships?)\b/, 'sea'],
  [/\b(?:rain\w*|storms?|weather|snow|wind|sun|sunshine|thunder)\b/, 'weather'],
  [/\b(?:summer|winter|autumn|fall|spring|seasons?|september|october|november|december)\b/, 'seasons'],
  [/\b(?:nature|flowers?|trees?|forests?|mountains?|gardens?|the environment|climate)\b/, 'nature'],
  [/\b(?:nights?|sleep\w*|dreams?|dreaming|insomnia|midnight)\b/, 'night'],
  [/\b(?:danc\w+)\b/, 'dance'],
  [/\b(?:part(?:y|ies)|drink\w*|alcohol|beer|wine|whisk\w+|bars?|hangovers?)\b/, 'party'],
  [/\b(?:drugs?|addiction|cocaine|heroin|weed|smoking)\b/, 'drugs'],
  [/\b(?:music|songs|guitars?|radio|rock and roll|singing)\b/, 'music'],
  [/\b(?:work\w*|jobs?|money|poor|poverty|rich|factory|miners?|mining|gambling)\b/, 'work'],
  [/\b(?:wars?|peace|soldiers?|army|vietnam)\b/, 'war'],
  [/\b(?:protest|freedom|justice|racism|civil rights|politic\w*|revolution|feminis\w*|equality|slavery)\b/, 'protest'],
  [/\b(?:death|dying|dead|grief|griev\w*|loss|mourning|funerals?)\b/, 'death'],
  [/\b(?:crimes?|murders?|prison|jail|outlaws?|killers?|gangsters?|robber\w*)\b/, 'crime'],
  [/\b(?:god|jesus|faith|religio\w*|heaven|angels?|prayers?|the devil|hell)\b/, 'faith'],
  [/\b(?:self|confidence|strength|empower\w*|independen\w+|survival|not giving up|fame)\b/, 'self'],
  [/\b(?:depress\w*|anxiety|mental \w+|madness)\b/, 'mind'],
  [/\b(?:space|the moon|moon|stars?|planets?|astronauts?|aliens?)\b/, 'space'],
  [/\b(?:sports?|football|soccer|baseball|boxing|running|olympics?|hockey)\b/, 'sport'],
  [/\b(?:food|eating|cooking|coffee|fruit|tea)\b/, 'food'],
  [/\b(?:animals?|birds?|dogs?|cats?|horses?|wolves|butterfl\w+)\b/, 'animals'],
  [/\b(?:marriage|weddings?|falling in love|kiss\w*|romance)\b/, 'love'],
];
export const dances = s => (s.tags || []).slice(0, 2).some(g => DANCE.has(g));
/* Film scores, symphonies, metal: only where somebody asked for them (`own`). */
export const alone = (s, own = []) => (s.tags || []).slice(0, 2).some(g => ALONE.has(g) && !own.includes(g));
const WANTED =
  /,?\s+(?:and\s+|but\s+)?(?:more|add|include|give|but|please|(?:i|he|she|they|we)\s+(?:do(?:es)?\s+)?(?:likes?|loves?|wants?|needs?|enjoys?|prefers?))\b/i;
/* Names of styles, or halves of their double names, that mean something else in a request: a string quartet, somebody from Baltimore. */
const DULL =
  'dance,marches,cool,rhythm,roll,drum,bass,guitar,power,gothic,abstract,conscious,irish,kazakh,arabic,balkan,juke,stride,via,noh,chopped,screwed,uk,ottoman,chorales,court music,praise music,the call to prayer,golden age,work songs,classical song,folk choirs,the song movement,regional pop,army troupe song,model opera,club rap,mood music,music hall,string,baltimore,new music,brass bands'.split(
    ',',
  );
const TENS = ['twenties', 'thirties', 'forties', 'fifties', 'sixties', 'seventies', 'eighties', 'nineties'],
  SOUNDS =
    /^(songs?|music|hits?|ballads?|tunes?|classics|records|singers?|artists?|musicians?|bands?|groups?|duets?|women|themes?|winners?|wonders?|one-hit|number|pop|rock|rap|hip-hop|jazz|folk|disco|soul|oldies|karaoke|party|night|evening|dinner|mix|playlist)$/i,
  DECADES = new RegExp(`\\b((?:19|20)\\d0)['’]?s\\b|(?<!\\d)['’]?([2-9]0)['’]?s\\b|\\b(${TENS.join('|')})\\b`, 'gi');
/* Asked for something other than the songs everybody knows. */
const FRESH =
  /thousand times|hundred times|too (often|many times)|overplayed|not the usual|no(thing| obvious| cliches?)? (obvious|usual|cliche)|hidden gems?|deep cuts?|lesser.known|obscure|underrated|never heard|(haven.?t|have not) heard|discover/i;
/* A year may open a span or close it: "nothing older than 2010", "since 1990", "1980 or later"; "before 1960", "up to 1975". */
const NOT = '(?:nothing|none|not|no|never)(?: anything| songs?| music)?',
  FROM_IT = new RegExp(
    `(?:${NOT} (?:older|earlier|from before) than|${NOT} before|(?<!${NOT} )(?:newer|later|younger) than|(?<!${NOT} |the day |hours )\\bafter|\\bsince|\\bstarting (?:in|from|with)|\\bpost-?)\\s*$`,
    'i',
  ),
  UP_TO_IT = new RegExp(
    `(?:${NOT} (?:newer|later|younger) than|${NOT} after|(?<!${NOT} )(?:older|earlier) than|(?<!${NOT} )\\bbefore|\\buntil|\\btill|\\bup to|\\bpre-?)\\s*$`,
    'i',
  ),
  AND_ON = /^\s*(?:(?:and|or) (?:later|after|newer|younger|up|on|onwards?)\b|onwards?\b|on\b(?! )|\+)/i,
  AND_BACK = /^\s*(?:and|or) (?:earlier|before|older)\b/i;
/* New songs, and not New York, New Year, new wave or new to me. */
const RECENT =
  /\b(?:modern|recent|newer|latest|contemporary|current|today['’]?s|new)\s+(?!york|orleans|year|zealand|jersey|england|mexico|delhi|wave|age|jack|romantic|to\b)/i;
/* Music without singing, and a tempo in beats or steps a minute. */
const WORDLESS =
    /\binstrumentals?\b|\b(?:without|no|not? any)(?: any| the)? (?:words|lyrics|singing|vocals?|voices?|singers?)\b|\bnobody (?:sings|singing)\b/i,
  BEATS = /\b(\d{2,3})(?:\s*(?:to|-|–)\s*(\d{2,3}))?\s*(?:bpm|(?:beats|steps)(?: per| a)? minute|spm)\b/i;
/* What a song loses because nobody has a sound of it, or only half a minute: of two that fit as well, the one that plays whole goes first. */
const unheard = s => (s.yt || s.sv & 8 ? 0 : s.prev || s.dz || s.ap ? 3 : 14);

/* The other names of a style, folded. */
const others = g =>
  (g.also ||= String(g.alias || '')
    .split('|')
    .map(fold)
    .filter(Boolean));
/* The names of the tree, folded once and searched as one text: a request asks for hundreds of words. */
class Names {
  constructor(G) {
    this.name = new Map();
    this.also = new Map();
    this.had = new Map();
    const row = (g, L) => L.map(x => ` ${x} \t${g.id}\n`).join('');
    for (const g of [...G].sort((a, b) => b.n - a.n)) {
      const f = fold(g.name);
      if (!this.name.has(f)) this.name.set(f, g);
      for (const a of others(g)) if (!this.also.has(a)) this.also.set(a, g);
    }
    this.G = Object.fromEntries(G.map(g => [g.id, g]));
    this.A = G.map(g => row(g, [fold(g.name)])).join('');
    this.B = G.map(g => row(g, others(g))).join('');
  }
  /* the one with most songs of those in whose names the words stand */
  best(T, w) {
    let g = null;
    for (let i = T.indexOf(w); i >= 0; i = T.indexOf(w, i + 1)) {
      const a = T.indexOf('\t', i) + 1,
        x = this.G[T.slice(a, T.indexOf('\n', a))];
      if (!g || x.n > g.n) g = x;
    }
    return g;
  }
  find(f) {
    if (!this.had.has(f))
      this.had.set(
        f,
        this.name.get(f) ||
          this.best(this.A, ' ' + f + ' ') ||
          this.also.get(f) ||
          (f.length > 4 && this.best(this.B, f.includes(' ') ? ' ' + f + ' ' : ' ' + f + ' \t')) ||
          null,
      );
    return this.had.get(f);
  }
}
export class Kitchen {
  constructor(file) {
    this.file = file;
    this.D = new Map();
  }
  async core() {
    if (!this.C) {
      const [c, h, t] = await Promise.all(['core.json', 'han.json', 'towns.json'].map(f => this.file(f)));
      setHan(h?.pairs);
      c.towns = t || c.cities; // name, country, latitude, longitude, older names
      c.cty = Object.fromEntries(
        c.countries.map(r => [r[0], { id: r[0], name: r[1], region: r[2], n: r[5], years: r[6], the: r[7] }]),
      );
      c.gen = Object.fromEntries(
        c.genres.map(r => [
          r[0],
          {
            id: r[0],
            name: r[1],
            family: r[2],
            began: r[3],
            ended: r[4],
            where: r[7],
            cc: r[8],
            parents: r[9],
            n: r[10],
            alias: r[14] || '',
          },
        ]),
      );
      c.group = {};
      for (const g in c.near || {})
        if (c.near[g][1].includes(' ')) for (const i of c.near[g][1].split(' ')) c.group[i] = g; // one country alone has no neighbours here
      this.C = c;
    }
    return this.C;
  }
  decade(iso, d) {
    const k = iso + d;
    if (!this.D.has(k)) {
      if (this.D.size > 90) this.D.delete(this.D.keys().next().value); // the Worker has little memory
      this.D.set(k, this.file(`c/${iso}/${d}.json`));
    }
    return this.D.get(k);
  }
  place(iso) {
    return this.C.cty[iso];
  }

  /* ---- finding places, genres and years in words ---- */
  findPlace(q) {
    const f = fold(q);
    if (!f) return null;
    const c = this.C,
      up = String(q).trim().toUpperCase();
    if (c.cty[up]) return { iso: up, name: c.cty[up].name };
    const alias = {
      usa: 'US',
      us: 'US',
      america: 'US',
      'united states of america': 'US',
      uk: 'GB',
      england: 'GB',
      britain: 'GB',
      scotland: 'GB',
      wales: 'GB',
      korea: 'KR',
      'south korea': 'KR',
      'north korea': 'KP',
      holland: 'NL',
      uae: 'AE',
      czechia: 'CZ',
      congo: 'CD',
      zaire: 'CD',
      'ivory coast': 'CI',
      burma: 'MM',
      persia: 'IR',
      ussr: 'RU',
      'soviet union': 'RU',
      yugoslavia: 'RS',
      'mainland china': 'CN',
      'british columbia': 'CA',
      bc: 'CA',
      quebec: 'CA',
      california: 'US',
      texas: 'US',
      hawaii: 'US',
      bali: 'ID',
      scandinavia: 'SE',
      ...Object.fromEntries(REGIONS),
    };
    if (alias[f])
      return {
        iso: alias[f],
        name: c.cty[alias[f]].name,
        local:
          /british|bc|quebec|california|hawaii|england|scotland|wales|bali/.test(f) || REGIONS.some(r => r[0] === f)
            ? q.trim()
            : '',
      };
    for (const r of c.countries) if (fold(r[1]) === f) return { iso: r[0], name: r[1] };
    for (const r of c.towns)
      if (fold(r[0]) === f || r[4]?.some(n => fold(n) === f)) return { iso: r[1], name: c.cty[r[1]]?.name, city: r[0] };
    for (const r of c.countries) {
      const n = fold(r[1]);
      if (n.length > 4 && ((n.includes(f) && f.length > 4) || (' ' + f + ' ').includes(' ' + n + ' ')))
        return { iso: r[0], name: r[1] };
    }
    for (const w of f.split(' ').filter(x => x.length > 4))
      for (const r of c.towns) if (fold(r[0]) === w) return { iso: r[1], name: c.cty[r[1]]?.name, city: r[0] };
    return null;
  }
  findGenre(q) {
    const f = fold(q);
    if (!f) return null;
    if (this.C.gen[q]) return this.C.gen[q];
    const N = (this.NA ||= new Names(Object.values(this.C.gen)));
    return N.find(f);
  }
  /* A word for a style, as everything it covers: "jazz" is swing and bebop too, "rap" is all of hip hop. */
  findStyle(q) {
    const f = fold(q)
        .replace(/\b(music|style|styles|songs?|tracks?|stuff|the|some|any|old|classic)\b/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
      one = f.replace(/(?<=\w{3}[^s])s$/, ''),
      k = [fold(q), f, one].find(x => BROAD[x]);
    if (k) {
      const all = BROAD[k].split(' ').filter(i => i[0] === '~' || this.C.gen[i]);
      return { id: all[0], name: k.replace(/^./, c => c.toUpperCase()), all };
    }
    const g = !HOW.test(f) && (this.findGenre(f) || (one !== f && this.findGenre(one)) || this.findGenre(q));
    if (!g) return null;
    /* "house" is deep house and French house too, but "funk" is not the funk of Rio */
    const kin = Object.values(this.C.gen).filter(
      x => x.id !== g.id && x.family === g.family && f && (' ' + fold(x.name) + ' ').includes(' ' + f + ' '),
    );
    return { id: g.id, name: g.name, all: [g.id, ...kin.map(x => x.id)] };
  }
  /* Styles in plain words, in the form a plan keeps them. */
  styled(words) {
    const S = (words || []).map(w => this.findStyle(w) || this.within(w)).filter(Boolean);
    return S.length
      ? {
          genres: [...new Set(S.map(s => s.id))],
          styles: Object.fromEntries(S.map(s => [s.id, s.all])),
          named: Object.fromEntries(S.map(s => [s.id, s.name])),
        }
      : null;
  }
  /* "OPM love songs", "classic Motown soul": the style inside a longer phrase. */
  within(q) {
    const t = ' ' + fold(q) + ' ',
      w = this.words().find(w => t.includes(' ' + w + ' '));
    return w ? this.findStyle(w) : null;
  }
  /* The words by which a request may name a style: the wide ones, the names of the tree with their other names, and the parts of a double
     name, such as "Soul and Motown". The longest come first, so that "soft rock" is not taken for rock. */
  words() {
    if (!this.WO) {
      const G = Object.values(this.C.gen).filter(g => g.n > 5),
        plain = g => g.name.replace(/\s*\([^)]*\)/g, ''),
        W = new Set([...Object.keys(BROAD), ...G.flatMap(g => [fold(g.name), fold(plain(g))])]);
      for (const g of G) {
        const P = plain(g).split(/\s+and\s+|,\s*|\s*\/\s*/),
          its = p => p && this.findGenre(p)?.id === g.id;
        if (P.length > 1)
          for (const p of [...P, ...P.slice(1).map((x, i) => P[i] + ' and ' + x)].map(fold)) if (its(p)) W.add(p);
        for (const p of P) if (p.includes('-') && fold(p.replace(/-/g, '')) === g.id) W.add(g.id); // K-pop and kpop
        /* "Greek pop" is a country and a style already */
        for (const a of others(g))
          if (a.includes(' ') ? !this.nation(a.split(' ')[0]) : a.length > 4 || a === 'goth')
            if (!OTHERWISE.has(a) && its(a)) W.add(a);
      }
      for (const w of [...W]) if (MANY.test(w)) W.add(w + 's');
      this.WO = [...W].filter(w => w.length > 2 && !DULL.includes(w)).sort((a, b) => b.length - a.length);
    }
    return this.WO;
  }
  /* What someone does not want, in their own words: "not a fan of modern pop or hip hop" is two styles and a year. */
  dislikes(text, born) {
    const out = { genres: [], names: [], after: 0, not: [], at: [] },
      re =
        /(?:\bno\b|\bnot\b(?! (?:enough|only|just)\b)|n[’']t\b|\bnever\b|\bwithout\b|\bless\b|\bfewer\b|\bhates?\b|\bdislikes?\b|\bavoid\b|\b(?:tired|sick) of\b|\bnothing\b|\brather than\b|\binstead of\b)([^.;!?\n]{2,140})/gi,
      words = this.words();
    let m;
    while ((m = re.exec(String(text || '')))) {
      /* "no more ballads" is no ballads; "less rap, more soul" is less rap */
      const said = m[1].replace(/^\s+more\s+(?!than\b|of\b)/i, ' ').split(WANTED)[0];
      let s = ' ' + fold(said) + ' ';
      if (/^ (more|too much|enough) (of|than) /.test(s)) continue;
      const from = m.index + m[0].length - m[1].length;
      out.at.push([from, from + (said.length < m[1].length ? m[1].indexOf(said) + said.length : m[1].length)]);
      const last =
        /^\s*(?:songs? |music |anything )?(?:from )?(?:(?:newer|later|younger) than|after)\s+((?:19|20)\d\d)\b/i.exec(
          said,
        );
      if (last) {
        out.after = +last[1];
        continue;
      }
      /* years they do not want: "nothing from the eighties". "80s pop" shuts out the years and leaves pop, "90s eurodance" the other way round */
      if (!/\b(?:older|earlier|newer|later|younger|before|after|until|since)\b/i.test(said))
        for (const x of said.matchAll(DECADES)) {
          const next = fold(said.slice(x.index + x[0].length)).split(' ')[0];
          if (BROAD[next]) s = s.replace(' ' + next + ' ', ' . ');
          else if (words.includes(next)) continue;
          const a = x[1] ? +x[1] : x[2] ? 1900 + +x[2] : 1920 + 10 * TENS.indexOf(x[3].toLowerCase());
          if (!out.not.some(q => q[0] === a)) {
            out.not.push([a, a + 9]);
            out.names.push(`the ${a}s`);
          }
        }
      if (/ (modern|new|recent|current|todays|contemporary|newer) /.test(s))
        out.after = born ? Math.max(1985, Math.min(2000, born + 50)) : 2000;
      for (const w of words)
        if (s.includes(' ' + w + ' ')) {
          const g = this.findStyle(w);
          s = s.replace(' ' + w + ' ', ' . ');
          if (g) {
            out.genres.push(...g.all);
            out.names.push(w);
          }
        }
    }
    out.genres = [...new Set(out.genres)];
    return out;
  }
  /* Styles a model read out of a request, without the wide ones it made of a narrow one: "modern pop" is not all of pop. */
  narrow(words, names) {
    return (words || [])
      .map(w => String(w).slice(0, 40).toLowerCase())
      .filter(w => !names.some(n => n.endsWith(' ' + w)));
  }
  /* Adds what a review says is not wanted to what is known already. */
  refuse(o, text, more = {}) {
    const a = o.dislikes || { genres: [], names: [], after: 0 },
      b = this.dislikes(text, o.born),
      said = this.narrow(more.genres, [...a.names, ...b.names]),
      liked = new Set(Object.values(o.styles || {}).flat()),
      G = [...a.genres, ...b.genres, ...said.flatMap(w => this.findStyle(w)?.all || [])].filter(g => !liked.has(g)),
      Y = [a.after, b.after, +more.after || 0].filter(y => y > 1900);
    o.dislikes = {
      not: [...(a.not || []), ...b.not].slice(-8),
      genres: [...new Set(G)].slice(0, 80),
      names: [...new Set([...a.names, ...b.names, ...said])].slice(0, 8),
      after: Y.length ? Math.min(...Y) : 0,
    };
    return o;
  }
  /* Reads a plain request without a model: a birth year, places, years, genres, who it is for. */
  read(text) {
    const t = ' ' + String(text || '') + ' ',
      b = { text: String(text || '').trim(), legs: [], genres: [] },
      m = /\b(?:born(?: in)?|b\.)\s*(?:in\s+)?(?:[a-z ,]{0,30}?)((?:18|19|20)\d\d)\b/i.exec(t);
    if (m) b.born = +m[1];
    const who =
      /\b(?:[Ff]or|[Aa]bout)\s+(my\s+[\p{L}' -]{2,24}?|[A-Z][\p{L}'-]+(?:\s[A-Z][\p{L}'-]+)?)(?=[,.;:!?]|\s(?:who|born|from|and|with|on|at|to|she|he|they)\b|\s*$)/u.exec(
        t,
      );
    if (who) b.for = who[1].trim();
    const no = this.dislikes(t, b.born),
      off = i => no.at.some(q => i >= q[0] && i < q[1]), // inside what they do not want
      /* a mood right after such a word: "nothing sad", "not a party" */
      denied = m => {
        const i = t.search(m[0]);
        return no.at.some(
          ([a, z]) => i >= a && i < z && !t.slice(a, i).includes(',') && t.slice(a, i).trim().split(/\s+/).length < 4,
        );
      };
    const Y = [],
      ry =
        /\b((?:18|19|20)\d\d)(s)?(?:\s*(?:to|until|till|-|–|through)\s*((?:18|19|20)?\d\d|now|today|present)(s)?)?/gi;
    let x;
    while ((x = ry.exec(t))) {
      const a = +x[1];
      if (a === b.born && /born/i.test(t.slice(Math.max(0, x.index - 24), x.index))) continue;
      let z = x[3]
        ? /now|today|present/i.test(x[3])
          ? NOW
          : +(x[3].length === 2 ? x[1].slice(0, 2) + x[3] : x[3])
        : a;
      if (x[2] && !x[3]) z = a + 9;
      else if (x[4]) z += 9;
      const was = t.slice(Math.max(0, x.index - 32), x.index),
        then = t.slice(x.index + x[0].length, x.index + x[0].length + 16);
      if (!x[3] && (UP_TO_IT.test(was) || AND_BACK.test(then))) {
        const end = /(?:older|earlier) than|before|pre-?\s*$/i.test(was) ? a - 1 : Math.max(a, z);
        Y.push([Math.max(1900, end - 29), end, x.index]);
      } else if (!x[3] && (FROM_IT.test(was) || AND_ON.test(then))) Y.push([a, NOW, x.index, true]);
      else if (!off(x.index)) Y.push([a, Math.max(a, z), x.index]);
    }
    const rs = /\b(?:the\s+)?(?:early |late |mid[- ]?)?['’]?([2-9]0)['’]?s\b/gi;
    while ((x = rs.exec(t))) {
      const a = 1900 + +x[1];
      if (!Y.some(y => Math.abs(y[2] - x.index) < 5) && !off(x.index)) Y.push([a, a + 9, x.index]);
    }
    /* "the seventies", and not "in her seventies" */
    const rw = new RegExp(`(?<!\\b(?:my|your|his|her|our|their)\\s+)\\b(${TENS.join('|')})\\b`, 'gi');
    while ((x = rw.exec(t))) {
      const a = 1920 + 10 * TENS.indexOf(x[1].toLowerCase());
      if (!Y.some(y => Math.abs(y[2] - x.index) < 12) && !off(x.index)) Y.push([a, a + 9, x.index]);
    }
    const lately =
      /\b(?:last|past) (\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty) years\b/i.exec(t);
    if (lately && !Y.length) {
      const n =
        +lately[1] ||
        {
          two: 2,
          three: 3,
          four: 4,
          five: 5,
          six: 6,
          seven: 7,
          eight: 8,
          nine: 9,
          ten: 10,
          fifteen: 15,
          twenty: 20,
          thirty: 30,
        }[lately[1].toLowerCase()];
      Y.push([NOW - n, NOW, lately.index]);
    }
    const P = [],
      f = ' ' + fold(t) + ' ';
    if (!this.PL) {
      const names = (this.PL = []);
      for (const r of this.C.countries) names.push([fold(r[1]), r[0], '']);
      for (const r of this.C.towns)
        for (const n of [r[0], ...(r[4] || [])]) if (n.length > 3) names.push([fold(n), r[1], r[0]]);
      for (const [n, i] of [
        ['usa', 'US'],
        ['america', 'US'],
        ['england', 'GB'],
        ['scotland', 'GB'],
        ['uk', 'GB'],
        ['korea', 'KR'],
        ['holland', 'NL'],
        ['british columbia', 'CA'],
        ['quebec', 'CA'],
        ['california', 'US'],
        ['hawaii', 'US'],
        ...REGIONS,
      ])
        names.push([n, i, '']);
      names.sort((a, b) => b[0].length - a[0].length);
    }
    const taken = [];
    for (const [n, i, c] of this.PL) {
      const at = f.indexOf(' ' + n + ' ');
      if (at < 0 || taken.some(q => at < q[1] && at + n.length > q[0])) continue;
      if (/ (?:no|nothing|not|none|without|less|fewer|never)(?: \w+){0,2} from(?: the)? $/.test(f.slice(0, at + 1)))
        continue;
      if (n === 'america' && / (?:latin|south|central|north) $/.test(f.slice(0, at + 1))) continue;
      taken.push([at, at + n.length]);
      P.push([at, i, c, at + n.length]);
    }
    P.sort((a, b) => a[0] - b[0]);
    b.places = P.map(p => f.slice(p[0] + 1, p[3] + 1).trim()); // the words that named them
    /* "Salvador, Bahia" is one place: a second name straight after a town of the same country only says where that is */
    for (let k = P.length - 1; k > 0; k--)
      if (P[k - 1][2] && P[k][1] === P[k - 1][1] && P[k][0] === P[k - 1][3] + 1) P.splice(k, 1);
    const at = [];
    for (const p of P) {
      const twin = b.legs.findIndex(
        (l, i) => l.place === p[1] && (l.city === p[2] || !l.city || !p[2]) && Math.abs(at[i] - p[0]) < 40,
      );
      if (twin >= 0) {
        if (p[2] && !b.legs[twin].city) b.legs[twin].city = p[2];
        continue;
      }
      if (b.legs.some(l => l.place === p[1] && (l.city || '') === p[2])) continue;
      b.legs.push({ place: p[1], ...(p[2] ? { city: p[2] } : {}) });
      at.push(p[0]);
    }
    /* "Filipino love songs", "French music": a country named by its people */
    if (!b.legs.length && !b.born) {
      const w = t.match(/\p{L}[\p{L}'’-]*/gu) || [],
        kind = (i, k) => this.words().includes(fold(w.slice(i, i + k).join(' ')));
      w.forEach((x, i) => {
        if (/^(no|not|less|fewer|without|nothing|never|latin|south|central|north)$/i.test(w[i - 1]) || kind(i, 2))
          return; // "French house" is a style
        if (!w.slice(i + 1, i + 4).some(y => SOUNDS.test(y)) && !kind(i + 1, 1) && !kind(i + 1, 2)) return;
        const p = x.length > 3 && !/^english$/i.test(x) && this.nation(x);
        if (p && !b.legs.some(l => l.place === p.iso)) {
          b.legs.push({ place: p.iso });
          b.places.push(fold(x));
        }
      });
    }
    Y.sort((a, b) => a[2] - b[2]);
    if (b.legs.length && Y.length) {
      /* in a life "in Leeds since 1985" says when it began, and the next place or the listener's age when it ended */
      if (b.born) for (const y of Y) if (y[3]) y[1] = 0;
      if (Y.length === b.legs.length)
        b.legs.forEach((l, i) => {
          l.from = Y[i][0];
          l.to = Y[i][1];
        });
      else if (b.born && Y.length < b.legs.length) {
        /* each year belongs to the place named nearest to it */ for (const y of Y) {
          let k = 0,
            best = 1e9;
          at.forEach((p, i) => {
            const d = Math.abs(p - y[2]) + (p > y[2] ? 12 : 0);
            if (d < best) {
              best = d;
              k = i;
            }
          });
          b.legs[k].from = y[0];
          if (y[1] > y[0]) b.legs[k].to = y[1];
        }
      } else
        for (const l of b.legs) {
          l.from = Math.min(...Y.map(y => y[0]));
          l.to = Math.max(...Y.map(y => y[1]));
        }
    } else if (Y.length) b.years = [Math.min(...Y.map(y => y[0])), Math.max(...Y.map(y => y[1]))];
    /* "back in Vancouver since": a place they came from, once more */
    const home =
        /\bback (?:in|to|home in|home to) (\p{Lu}[\p{L}' .-]*?)(?=\s+(?:since|in|from|after|ever)\b|\s*[,.;!?]|\s*$)/u.exec(
          t,
        ),
      again = home && this.findPlace(home[1]),
      last = b.legs.at(-1);
    if (again && last?.from && last.place + (last.city || '') !== again.iso + (again.city || '')) {
      const y = +(/^\D{0,24}((?:19|20)\d\d)/.exec(t.slice(home.index + home[0].length)) || [])[1] || 0;
      b.legs.push({
        place: again.iso,
        ...(again.city ? { city: again.city } : {}),
        from: Math.max(last.from, y || last.to || last.from),
        to: NOW,
      });
    }
    {
      let rest = f.replace(/ (african|afro) american /g, ' . ');
      if (!/ romantic (era|period|age|composers?|symphon\w+|piano) /.test(f)) rest = rest.replace(/ romantic /g, ' . '); // songs for two
      for (const x of THINGS) rest = rest.replace(x, ' . ');
      for (const w of this.words())
        if (rest.includes(' ' + w + ' ')) {
          rest = rest.replaceAll(' ' + w + ' ', ' . ');
          if (!no.names.includes(w) && b.genres.length < 5) b.genres.push(w);
        }
    }
    if (!b.born && !b.for && !/\b(my|her|his|their|our)\b|danced|listen|heard|hits?\b|charts?\b/i.test(t))
      b.mix = 'home';
    const len = /\b(\d{1,3})\s*(?:songs|tracks)\b/i.exec(t);
    if (len) b.length = +len[1];
    if (FRESH.test(t)) b.taste = 'deep';
    /* "no modern pop" does not ask for what is new */
    const wanted = no.at.reduce((s, [a, z]) => s.slice(0, a) + ' '.repeat(z - a) + s.slice(z), t);
    if (!b.years && !b.born && RECENT.test(wanted)) b.years = [NOW - 10, NOW];
    if (!b.years && !b.legs.length && !b.born && /\boldies\b/i.test(t)) b.years = [1950, 1972];
    const love =
      /\b(?:loves?|likes?|adores?|fans? of|listens? to|listened to|favou?rites?(?: (?:are|is|were|was))?|grew up on|crazy about)\s+([^.;!?\n]{3,160})/gi;
    b.artists = [];
    while ((x = love.exec(t)))
      for (const a of x[1].split(/\s*,\s*(?:and\s+)?|\s+and\s+|\s*&\s*/))
        if (
          /^(?:the )?(?:\d+ )?\p{Lu}/u.test(a.trim()) &&
          a.trim().split(/\s+/).length <= 5 &&
          !/\b(music|styles?|songs?|genres?|classical|jazz|latin)\b/i.test(a)
        )
          b.artists.push(a.trim());
    /* "her Swedish and Canadian family", "his father came from Punjab", "my mom is Chilean" */
    const fam =
        /\b(\p{L}+)\s+(?:immigrant\s+)?(?:parents|family|mother|father|m[ou]m|dad|grand\w+|roots|descent|heritage)\b|\b(?:parents|family|mother|father|m[ou]m|dad|grand\w+|wife|husband)(?:'s (?:side|family))?\s+(?:(?:is|was|are|were|came|come|comes)\s+)?(?:originally\s+)?(?:from\s+(?:the\s+)?(\p{Lu}[\p{L}-]+(?:\s\p{Lu}[\p{L}-]+)?)|(\p{L}{4,}))/gu,
      root = (p, note) =>
        p && !b.roots.some(r => r.place === p.iso) && b.roots.push({ place: p.iso, note: note.trim() });
    b.roots = [];
    while ((x = fam.exec(t))) {
      if (x[2]) root(this.findPlace(x[2]) || this.findPlace(x[2].split(' ')[0]), x[0]);
      else {
        const and = /(\p{L}+)(?:\s+and\s+|\s*[-–/]\s*|\s+)$/u.exec(t.slice(0, x.index)),
          p = this.nation(x[1] || x[3]);
        if (!p && x[1]) fam.lastIndex = x.index + x[1].length; // "her mom is Swedish": once more, from "mom"
        if (p && x[1] && and && this.nation(and[1])) root(this.nation(and[1]), and[1]);
        root(p, x[0]);
      }
    }
    b.legs = b.legs.filter(l => l.from || !b.roots.some(r => r.place === l.place) || b.legs.length === 1);
    /* "Songs about the sea for my father, who sailed out of Bergen": a place beside a subject says where the songs come from only when it is
       said so, "from Brazil" */
    const about = !b.born && ABOUT.exec(t);
    if (about && b.legs.length) {
      const from = P.filter(
        p =>
          / (?:songs?|music|hits|\p{L}+) from (?:the )?$/u.test(f.slice(0, p[0] + 1)) &&
          !/ (?:who|whose|is|was|came|comes) (?:\p{L}+ )?from (?:the )?$/u.test(f.slice(0, p[0] + 1)),
      );
      if (from.length) b.only = [...new Set(from.map(p => p[1]))];
      b.legs = [];
    }
    /* "Jazz for a dinner", "Bollywood dance hits": what it is for says how lively, and the styles are the ones named. Where it names two
       moments, a style goes to the one it stands nearest to, and "then" lies far between them. */
    /* "Italian songs for a dinner" is an occasion and says where its music comes from; "Lagos in 1972" is a place and a time. */
    const land =
      !b.born && !b.for && !b.roots.length && b.legs.length && b.legs.every(l => !l.from || l.to - l.from > 8);
    if ((!b.legs.length || land) && !b.born && (b.genres.length || land) && !b.artists.length && !XMAS.test(t)) {
      const bare = b.genres.reduce((s, w) => s.replaceAll(' ' + w + ' ', ' ' + '.'.repeat(w.length) + ' '), f),
        turns = [...f.matchAll(/ (?:then|turns?|into|until|before|after|ends?|finally|later) /g)].map(m => m.index),
        far = (a, z) => Math.abs(a - z) + 1000 * turns.filter(i => i > Math.min(a, z) && i < Math.max(a, z)).length,
        M = MOODS.map(m => [bare.search(m[0]), m])
          .filter(m => m[0] >= 0 && !denied(m[1]))
          .sort((a, b) => a[0] - b[0])
          .filter(([, m], i, L) => L.length < 2 || !HOUR.has(m[1]))
          .slice(0, 3),
        near = g => {
          const at = f.indexOf(' ' + g + ' ');
          return M.reduce((a, m) => (far(m[0], at) < far(a[0], at) ? m : a), M[0]);
        };
      if (M.length)
        b.sections = M.map(m => {
          const own = b.genres.filter(g => near(g) === m);
          return { title: m[1][1], genres: own.length ? own : b.genres, energy: m[1][3] };
        });
      /* "Choir music", "solo piano": one part, so that what it is played on counts. "Funny songs" are one part too: they are no branch of the
         tree that a list could walk through. */
      if (
        !M.length &&
        b.genres.length &&
        !land &&
        (handsIn(t).length || b.genres.every(g => BROAD[g] && !/(?:^| )[^~]/.test(BROAD[g])))
      )
        b.sections = [{ title: cap(b.genres[0]), genres: b.genres }];
      if (M.length && land) {
        b.only = [...new Set(b.legs.map(l => l.place))];
        if (b.legs[0].from) b.years = [b.legs[0].from, b.legs[0].to];
        b.legs = [];
      }
    }
    /* "old hymns for Christmas morning", "jazz for Christmas": songs for Christmas, in those styles */
    if (!b.legs.length && !b.born && !b.artists.length && b.genres.length && !b.sections && XMAS.test(t))
      b.sections = [{ title: 'Christmas', genres: b.genres }];
    if (!b.legs.length && (about || !b.only) && !b.born && (about || !b.genres.length) && !b.artists.length) {
      /* the moods it names, in its own order: "dinner that turns into dancing" */
      const M = MOODS.map(m => [t.search(m[0]), m])
        .filter(m => m[0] >= 0 && !denied(m[1]))
        .sort((a, b) => a[0] - b[0]);
      if (about) {
        b.subject = about[2].toLowerCase();
        b.words = b.subject.split(' ').flatMap(w => [w, w.replace(/s$/, '')]);
        b.sections = [
          {
            title: `About ${(about[1] || '').toLowerCase()}${b.subject}`,
            ...(b.genres.length ? { genres: b.genres } : {}),
          },
        ];
      } else {
        /* "a run in the morning, upbeat" is one thing; "a slow morning that turns into dancing" is two */
        const steps = /\b(then|turns?|into|until|before|after|ends?|finally|first|starts?)\b/i.test(t),
          main = M.filter(([, m]) => !HOUR.has(m[1]));
        b.sections = (steps || !main.length ? M : main)
          .slice(0, 3)
          .map(([, m]) => ({ title: m[1], genres: m[2], energy: m[3] }));
      }
    }
    /* "songs about New York" */
    const on = P.find(p =>
      / (?:songs?|tracks|music|hits|anthems|playlist) (?:about|on) (?:the )?$/.test(f.slice(0, p[0] + 1)),
    );
    if (on && !b.born) {
      b.subject = on[2] || this.C.cty[on[1]].name;
      b.words = [f.slice(on[0], on[3] + 1).trim()];
      b.sections = [{ title: `About ${this.C.cty[on[1]].the && !on[2] ? 'the ' : ''}${b.subject}` }];
      b.legs = [];
      delete b.only;
      if (fold(b.for || '') === b.words[0]) delete b.for;
    }
    /* "One-hit wonders of the eighties", "Eurovision songs from Sweden", "duets for a dinner"; and "songs by women", where nothing else is said.
       "Number ones in Japan in 1985" is a place and a time. */
    if (HERS.test(t) && !b.genres.length)
      b.genres = /\brappers?\b/i.test(t) ? ['hip hop'] : /\bcomposers?\b/i.test(t) ? ['classical'] : [];
    const kind =
      kindIn(t) ||
      (HERS.test(t) && !b.sections?.length && !b.legs.length && !b.genres.length && !b.only && !b.artists.length
        ? 'women'
        : '');
    if (kind && !b.born && !b.roots.length && !(kind === 'ones' && b.legs.length)) {
      if (b.legs.length) {
        b.only = [...new Set(b.legs.map(l => l.place))];
        if (b.legs[0].from) b.years = [b.legs[0].from, b.legs[0].to || b.legs[0].from];
        b.legs = [];
      }
      if (kind === 'girls') b.genres = b.genres.filter(g => !/\bgirl\b/.test(g)); // they are a style of 1962, too
      b.subject = TYPES[kind].toLowerCase();
      b.words = [];
      b.type = kind;
      if (!b.sections?.length) b.sections = [{ title: TYPES[kind], ...(b.genres.length ? { genres: b.genres } : {}) }];
    }
    /* Nothing in it that a rule knows. A list for somebody is another matter, since it takes their years and places. */
    if (
      !b.sections?.length &&
      !b.legs.length &&
      !b.roots.length &&
      !b.genres.length &&
      !b.artists.length &&
      !b.born &&
      !b.for &&
      !b.only &&
      !b.years &&
      !XMAS.test(t) &&
      !tongueOf(t) &&
      !makerOf(t)
    ) {
      b.lost = true;
    }
    return b;
  }
  /* "Swedish" is Sweden, "Chilean" is Chile: enough of the common ones, and the rest by how the word begins. */
  nation(w) {
    const f = fold(w),
      M = {
        dutch: 'NL',
        french: 'FR',
        english: 'GB',
        british: 'GB',
        irish: 'IE',
        scottish: 'GB',
        welsh: 'GB',
        german: 'DE',
        swiss: 'CH',
        danish: 'DK',
        polish: 'PL',
        czech: 'CZ',
        greek: 'GR',
        spanish: 'ES',
        turkish: 'TR',
        chinese: 'CN',
        cantonese: 'HK',
        filipino: 'PH',
        filipina: 'PH',
        thai: 'TH',
        iraqi: 'IQ',
        persian: 'IR',
        american: 'US',
        portuguese: 'PT',
        norwegian: 'NO',
        finnish: 'FI',
        argentine: 'AR',
        austrian: 'AT',
        australian: 'AU',
        nigerian: 'NG',
        dominican: 'DO',
        slovak: 'SK',
        malaysian: 'MY',
        korean: 'KR',
        congolese: 'CD',
        guinean: 'GN',
        indian: 'IN',
        punjabi: 'IN',
        tamil: 'IN',
        gujarati: 'IN',
        bengali: 'BD',
        quebecois: 'CA',
        catalan: 'ES',
        basque: 'ES',
        hawaiian: 'US',
        burmese: 'MM',
        khmer: 'KH',
      };
    if (M[f]) return { iso: M[f] };
    /* words that begin like a country and name none: "romantic" is not Romanian, "Arabic" not only Saudi */
    if (/^(romantic|arabic|arabian|african|asian|christian|republican|democratic|germanic|united)$/.test(f))
      return null;
    if (f.length < 5 || !/(an|ian|ese|ish|ic|i)$/.test(f)) return null;
    const r = this.C.countries.find(r =>
      fold(r[1])
        .split(' ')
        .some(n => n.length > 3 && n.slice(0, 4) === f.slice(0, 4) && Math.abs(n.length - f.length) < 5),
    );
    return r ? { iso: r[0] } : null;
  }
  /* Fills in what a request leaves out, and keeps every value inside its limits. */
  plan(b) {
    const o = {
      text: String(b.text || '').slice(0, 1200),
      for: String(b.for || '').slice(0, 60),
      born: +b.born > 1890 && +b.born <= NOW ? +b.born : 0,
      length: Math.max(6, Math.min(100, Math.round(+b.length || 30))),
      genres: [],
      taste: ['known', 'mixed', 'deep'].includes(b.taste) ? b.taste : 'mixed',
      mix: ['home', 'both', 'charts'].includes(b.mix) ? b.mix : 'both',
      avoid: (b.avoid || []).map(x => String(x).slice(0, 80)).slice(0, 30),
      include: (b.include || []).map(x => String(x).slice(0, 120)).slice(0, 30),
      artists: [...new Set((b.artists || []).map(x => String(x).slice(0, 60).trim()).filter(Boolean))].slice(0, 12),
      roots: (b.roots || [])
        .map(r => {
          const p = this.findPlace(r?.place || '') || this.nation(r?.place || '');
          return p && { place: p.iso, note: String(r.note || '').slice(0, 80) };
        })
        .filter(Boolean)
        .slice(0, 3),
      title: String(b.title || '').slice(0, 80),
      skip: (b.skip || []).map(x => String(x).slice(0, 24)).slice(-400),
      ...(b.likes
        ? {
            likes: {
              artists: (b.likes.artists || []).map(x => String(x).slice(0, 60)).slice(0, 12),
              genres: (b.likes.genres || []).filter(g => this.C.gen[g]).slice(0, 6),
            },
          }
        : {}),
    };
    o.styles = {};
    o.named = {};
    for (const w of (b.genres || []).slice(0, 8)) {
      const g = BROAD[fold(w)] || !this.C.gen[w] ? this.findStyle(w) : { id: w, name: this.C.gen[w].name, all: [w] };
      if (!g || o.genres.includes(g.id) || o.genres.length > 5) continue;
      o.genres.push(g.id);
      o.styles[g.id] = g.all;
      o.named[g.id] = g.name;
    }
    const no = b.dislikes || {},
      D0 = this.dislikes(b.text, o.born),
      said = (no.genres || []).filter(w => this.C.gen[w] || this.narrow([w], D0.names).length),
      DG = [
        ...D0.genres,
        ...said.flatMap(w => (BROAD[fold(w)] || !this.C.gen[w] ? this.findStyle(w)?.all || [] : [w])),
      ],
      liked = new Set(Object.values(o.styles).flat());
    o.dislikes = {
      genres: [...new Set(DG)].filter(g => !liked.has(g)).slice(0, 80),
      names: [
        ...new Set([
          ...D0.names,
          ...(no.names || []),
          ...said.filter(w => !this.C.gen[w]).map(w => String(w).slice(0, 40).toLowerCase()),
        ]),
      ].slice(0, 8),
      after: +no.after > 1900 ? +no.after : D0.after,
      not: D0.not,
    };
    o.xmas = XMAS.test(o.text) || /holiday|carol/i.test(o.text);
    const span = y => (y && y.length && +y[0] > 1800 ? [+y[0], +(y[1] || y[0])].sort((p, q) => p - q) : null),
      Y = span(b.years);
    /* A list that follows no life: a mood, an occasion, a subject. Its sections stand in the order they play. With a subject every song
       must be about it, and the library says which songs are. */
    const about = b.kind !== 'life' && !b.legs?.length;
    o.subject = about ? String(b.subject || '').slice(0, 40) || (o.xmas ? 'Christmas' : '') : '';
    o.words = o.subject
      ? [...new Set([...(b.words || []), ...(b.sections || []).flatMap(s => s.words || [])].map(w => fold(w)))]
          .filter(w => w.length > 2)
          .slice(0, 10)
      : [];
    /* the countries that every song has to come from, in a list that follows no life */
    o.only =
      b.kind === 'life'
        ? []
        : (Array.isArray(b.only) ? b.only : [])
            .map(x => (this.C.cty[x] ? x : (this.findPlace(String(x)) || this.nation(String(x)))?.iso))
            .filter((x, i, L) => x && L.indexOf(x) === i)
            .slice(0, 4);
    /* "songs in Spanish" are Mexico's as well as Spain's */
    const [tongue, word, part] = (b.kind !== 'life' && !o.born && tongueOf(o.text)) || [];
    if (part && tongue !== 'en') {
      o.partly = { tongue, part, name: cap(word), cc: this.nation(word)?.iso || '' };
      if (o.only.length === 1 && o.only[0] === o.partly.cc) o.only = []; // the others come from elsewhere
    } else if (tongue && tongue !== 'en') {
      const n = this.nation(word)?.iso;
      o.tongue = tongue;
      o.only = o.only.filter(c => c !== n);
      if (b.legs?.every(l => l.place === n)) b.legs = [];
      if (!b.legs?.length && !b.sections?.length) b.sections = [{ title: `In ${cap(word)}`, genres: b.genres }];
    }
    const maker = b.kind !== 'life' && !o.born && makerOf(o.text);
    if (maker) {
      o.maker = maker;
      if (!b.legs?.length && !b.sections?.length) b.sections = [{ title: `By ${maker}`, genres: b.genres }];
    }
    o.sections = (b.kind === 'life' ? [] : b.sections || [])
      .slice(0, 6)
      .map(s => ({
        title: cap(String(s.title || '').slice(0, 44)) || 'Songs',
        feel: String(s.feel || '')
          .replace(/[.\s]+$/, '')
          .slice(0, 90),
        share: Math.max(1, Math.min(9, +s.share || 1)),
        ...(way(s.energy) ? { energy: way(s.energy) } : {}),
        years: span(s.years) || Y,
        songs: [
          ...new Set(
            (s.songs || []).map(x =>
              String(x)
                .slice(0, 120)
                .replace(/\s*\((19|20)\d\d\)\s*$/, ''),
            ),
          ),
        ].slice(0, 70),
        ...(this.styled((s.genres || []).slice(0, 5)) || { genres: [], styles: {}, named: {} }),
      }))
      .filter(s => s.songs.length || s.genres.length || o.subject || o.only.length || o.tongue || o.maker);
    if (b.kind !== 'life' && !o.born && !LOUDER.test(o.text) && (HUSH.test(o.text) || ASLEEP.test(o.text))) {
      o.hush = ASLEEP.test(o.text) ? 3 : 4.4;
      for (const s of o.sections) if (s.energy) s.energy = s.energy.map(e => Math.min(e, o.hush - 0.4));
    }
    /* What it is to be played on, said of one part or of the whole. Said of the whole, it holds for a list of one part, and leans the parts of
       a longer one that way: a dinner with cello and then dancing. */
    if (b.kind !== 'life' && !o.born) {
      const all = handsIn(o.text),
        own = o.sections.map(s =>
          o.sections.length > 1 ? handsIn([s.title, s.feel, ...Object.values(s.named)].join(' ')) : all,
        );
      o.sections.forEach((s, i) => {
        if (own[i].length) s.hands = own[i];
        else if (all.length && !own.some(L => L.length)) Object.assign(s, { hands: all, soft: true });
      });
    }
    for (const s of o.sections)
      if (
        !o.subject &&
        DANCING.test([s.title, s.feel, o.sections.length > 1 ? '' : o.text].join(' ')) &&
        !(s.energy && Math.max(...s.energy) < 5) &&
        (!s.genres.length || Object.values(s.styles).some(L => L.some(g => DANCE.has(g))))
      )
        s.dance = true;
    /* whether it is left open where the music comes from */
    if (
      o.sections.length &&
      !o.genres.length &&
      !o.artists.length &&
      !o.only.length &&
      !o.tongue &&
      !o.maker &&
      !TONGUE.test(o.text)
    ) {
      const r = this.read(o.text);
      if (!r.legs.length && !r.genres.length && !r.roots.length) o.open = true;
    }
    let L = (b.legs || [])
      .map(l => {
        const p = this.findPlace(l.place || '') || this.findPlace(l.city || '');
        return (
          p && {
            place: p.iso,
            city: String(l.city || p.city || p.local || '').slice(0, 40),
            from: +l.from || 0,
            to: +l.to || 0,
            note: String(l.note || '').slice(0, 160),
          }
        );
      })
      .filter(Boolean)
      .slice(0, 14);
    const lo = o.born ? Math.max(1900, o.born) : 0;
    if (o.born && L.length > 1 && L.every(l => !l.from && !l.to)) {
      const end = Math.min(NOW, o.born + 36),
        k = (end - lo) / L.length;
      L.forEach((l, i) => {
        l.from = Math.round(lo + k * i);
        l.to = i === L.length - 1 ? end : Math.round(lo + k * (i + 1));
      });
    }
    L.forEach((l, i) => {
      if (!l.from && !l.to && Y) {
        l.from = Y[0];
        l.to = Y[1];
      }
      if (!l.from) l.from = i ? L[i - 1].to || lo || 1960 : lo || (Y ? Y[0] : 1960);
      if (!l.to)
        l.to =
          L[i + 1]?.from ||
          (o.born
            ? Math.min(NOW, Math.max(l.from + 5, o.born + 32))
            : Math.min(NOW, l.from === 1960 ? NOW : l.from + 9));
      if (l.to < l.from) [l.from, l.to] = [l.to, l.from];
      l.from = Math.max(1900, Math.min(NOW, l.from));
      l.to = Math.max(l.from, Math.min(NOW, l.to));
    });
    if (o.sections.length) L = [];
    if (HERS.test(o.text)) o.she = true;
    /* music without singing, and so many beats a minute: only when the request says so */
    if (b.plays || WORDLESS.test(o.text)) o.plays = true;
    const beats = BEATS.exec(o.text) || [],
      pace = [+(b.pace?.[0] || beats[1] || 0), +(b.pace?.[1] || beats[2] || b.pace?.[0] || beats[1] || 0)];
    if (pace[0] >= 40 && pace[1] <= 240) o.pace = pace;
    if (!L.length && !o.sections.length && !o.genres.length && (Y || o.born))
      L = [
        {
          place: 'US',
          city: '',
          from: Y ? Y[0] : o.born + 5,
          to: Y ? Y[1] : Math.min(NOW, o.born + 32),
          note: '',
          guess: true,
        },
      ];
    o.legs = L;
    if (Y) o.years = Y;
    return o;
  }

  /* ---- candidates ---- */
  tasteOf(o) {
    this.TT ||= new WeakMap();
    if (!this.TT.has(o))
      this.TT.set(o, {
        yes: new Set(
          Object.values(o.styles || {})
            .flat()
            .concat(o.genres),
        ),
        no: new Set(o.dislikes?.genres || []),
        after: o.dislikes?.after || 0,
        shut: y => !!y && !!o.dislikes?.not?.some(q => y >= q[0] && y <= q[1]),
        old: null,
      });
    return this.TT.get(o);
  }
  /* The artists of someone's youth: whoever was heard or made music where they lived when they were 10 to 26. */
  async youth(o) {
    const T = this.tasteOf(o);
    if (T.old || !o.born) return T.old || new Set();
    const A = new Set();
    for (const l of o.legs) {
      const a = Math.max(l.from, o.born + 10),
        z = Math.min(l.to, o.born + 26);
      for (let d = decadeOf(a); a <= z && d <= decadeOf(z); d += 10) {
        const f = await this.decade(l.place, d);
        if (f)
          for (let y = Math.max(a, d); y <= Math.min(z, d + 9); y++) {
            for (const s of charted(f, y, { want: 40 })) s.aids.forEach(i => A.add(i));
            for (const s of made(f, y, { near: 0, want: 14 })) s.aids.forEach(i => A.add(i));
          }
      }
    }
    return (T.old = A);
  }
  /* Past their early forties most people stay with what they love: the styles they like, and new records by the artists of their youth. */
  late(l, o) {
    return !!o.born && (l.from + l.to) / 2 - o.born >= 42;
  }
  /* New records in the styles they love, and the classics of concert music, which belong to no year. Rock and pop are left to the
     artists they know: what is filed there today is not what they mean by it. */
  async tastePool(l, o) {
    const out = new Map();
    for (const id of o.genres)
      for (const g of o.styles?.[id] || [id]) {
        const G = this.C.gen[g];
        if (!G || G.family === 'rock' || G.family === 'westpop') continue;
        const F = await this.file(`g/${g}.json`);
        for (const t of F?.s || []) {
          const s = song(t),
            old = G.family === 'chant' && s.year && s.year < 1930;
          if (!s.year || out.has(s.id) || (!old && (s.year < l.from - 2 || s.year > l.to))) continue;
          const v = this.suit(22 + s.pop * 0.42, s, o.born + 40, o);
          if (v > -500)
            out.set(s.id, {
              s,
              y: old ? l.from : s.year,
              v: old ? v + 6 : v,
              why: `${o.named?.[id] || G.name}, ${s.year}`,
              far: 4,
            });
        }
      }
    return [...out.values()].sort((a, b) => b.v - a.v).slice(0, 160);
  }
  /* The hundred songs that stand most often in the lists people make of a country's own music. */
  async kept(place) {
    if (!this.C.loved?.[place]) return new Set();
    return new Set(((await this.file(`o/${place}.json`))?.s || []).map(t => t[0]));
  }
  /* The towns on our map within two hours of where someone lived: that scene was in the clubs and on the local radio. */
  async scene(l) {
    if (!l.city) return null;
    this.SC ||= new Map();
    const k = l.place + l.city;
    if (!this.SC.has(k)) {
      const f = fold(l.city),
        all = this.C.cities.filter(r => r[1] === l.place),
        at = all.find(r => fold(r[0]) === f) || this.C.towns.find(r => r[1] === l.place && fold(r[0]) === f),
        km = r => 111 * Math.hypot(r[2] - at[2], (r[3] - at[3]) * Math.cos((at[2] * Math.PI) / 180));
      this.SC.set(k, at ? all.filter(r => km(r) < 130).map(r => r[0]) : null);
    }
    return this.SC.get(k);
  }
  /* What every candidate's worth is adjusted by: the genres asked for, the listener's age that year, how familiar it may be, their taste. */
  suit(v, s, y, o) {
    const T = this.tasteOf(o);
    if (o.she && !s.she) return -999;
    if (s.tags.some(x => T.no.has(x)) || (!o.xmas && (XMAS.test(s.title) || s.tags.includes('~holiday')))) return -999;
    if (T.shut(s.year || y)) return -999;
    const own = s.tags.some(x => T.yes.has(x));
    if (T.after && y > T.after && !own && !s.aids.some(a => T.old?.has(a))) return -999;
    if (T.yes.size) v += o.born ? (own ? 16 : -3) : own ? 30 : -26;
    if (o.born && s.tags.some(x => HEAVY.has(x) && !T.yes.has(x))) v -= 16;
    if (o.born) v *= 0.45 + 0.62 * bump(y - o.born);
    if (o.taste === 'known') v += (s.pop - 50) * 0.5;
    else if (o.taste === 'deep') v -= Math.max(0, s.pop - 55) * 0.8;
    if (o.likes) {
      if (s.genres.some(x => o.likes.genres.includes(x))) v += 9;
      if (o.likes.artists.length && s.artist.split(', ').some(a => o.likes.artists.includes(a))) v += 12;
    }
    if (o.ear) v += lean(o.ear, s, y, this.C); // what they said was theirs, and what was not
    return v - unheard(s);
  }
  why(s, c, l, born) {
    const the = (this.C.cty[l.place]?.the ? 'the ' : '') + (this.C.cty[l.place]?.name || ''),
      age = born ? c.y - born : 0;
    const w =
      c.weeks > 1
        ? `No. 1 in ${the} for ${c.weeks} weeks, ${c.y}`
        : c.peak === 1
          ? `No. 1 in ${the}, ${c.y}`
          : c.rank && c.rank <= 10
            ? `Top ten in ${the}, ${c.y}`
            : c.rank
              ? `On the charts in ${the}, ${c.y}`
              : s.cc === l.place
                ? `${c.town ? 'From ' + c.town : (c.kept ? 'Loved in ' : 'From ') + the}, ${s.year || 'year not known'}`
                : `Heard in ${the}, ${c.y}`;
    return born && age >= 4 && age <= 45 && (s.year || c.rank) ? `${w} · age ${age}` : w;
  }
  async pool(l, o) {
    const out = new Map(),
      D = [];
    for (let d = decadeOf(l.from); d <= decadeOf(l.to); d += 10) D.push(this.decade(l.place, d));
    const F = await Promise.all(D),
      av = o.avoid.map(fold).filter(Boolean),
      near = new Map();
    for (const t of (await this.scene(l)) || [])
      for (const d of F) for (const i of d?.t?.[t] || []) near.set(d.s[i][0], t);
    const kept = await this.kept(l.place);
    const put = (s, c) => {
      const f = fold(s.title + ' ' + s.artist);
      if (av.some(a => f.includes(a))) return;
      if (near.has(s.id)) c = { ...c, town: near.get(s.id), v: c.v + 13 };
      if (kept.has(s.id)) c = { ...c, kept: true, v: c.v + 8 };
      const v = this.suit(c.v, s, c.y, o),
        q = out.get(s.id);
      if (v < -500) return;
      if (!q || v > q.v) out.set(s.id, { ...c, s, v, at: l.place, why: this.why(s, c, l, o.born) });
    };
    F.forEach((d, i) => {
      if (!d) return;
      const d0 = decadeOf(l.from) + i * 10;
      for (let y = Math.max(l.from, d0); y <= Math.min(l.to, d0 + 9); y++) {
        if (o.mix !== 'home')
          for (const s of charted(d, y, { want: 45 }))
            put(s, {
              y,
              rank: s.rank,
              weeks: s.weeks,
              peak: s.peak,
              v:
                66 -
                s.rank * 0.75 +
                Math.min(12, s.weeks * 1.3) +
                s.pop * 0.24 +
                (s.cc === l.place ? 7 : 0) -
                (s.year && y - s.year > 4 ? 18 : 0), // an old song that came back, for a film or a feast
            });
        if (o.mix !== 'charts')
          for (const s of made(d, y, { near: 0, want: 40 })) put(s, { y, v: 20 + s.score * 0.62 });
      }
    });
    const L = [...out.values()].sort((a, b) => b.v - a.v);
    /* the whole country's favourites do not crowd out the town: its six best are among the first thirty */
    if (near.size && L.length > 30) {
      const bar = L[24].v;
      L.filter(c => c.town && c.v > bar - 45)
        .slice(0, 6)
        .forEach((c, i) => (c.v = Math.max(c.v, bar + 1 - i / 10)));
      L.sort((a, b) => b.v - a.v);
    }
    return L;
  }
  /* What the neighbours were playing, and what the whole world was, for a place without charts of its own in those years. */
  async around(l, o, g, own) {
    const D = [],
      home = this.C.group[l.place];
    for (let d = Math.max(1900, decadeOf(l.from)); d <= decadeOf(l.to); d += 10) D.push(this.file(`r/${g}/${d}.json`));
    const out = new Map(),
      av = o.avoid.map(fold).filter(Boolean),
      nm = i => (this.C.cty[i]?.the ? 'the ' : '') + (this.C.cty[i]?.name || i);
    const hears = g === 'world' ? undefined : HEARS[l.place];
    const put = (t, y, v, why) => {
      const s = song(t),
        f = fold(s.title + ' ' + s.artist);
      if (own.has(s.id) || av.some(a => f.includes(a))) return;
      if (hears !== undefined && s.own !== 2 && s.cc !== l.place && !hears.includes(s.cc)) return;
      v = this.suit(v, s, y, o);
      if (v < -500) return;
      const age = o.born ? y - o.born : 0,
        q = out.get(s.id);
      if (!q || v > q.v)
        out.set(s.id, {
          s,
          y,
          v,
          why: age >= 4 && age <= 45 && o.born ? `${why} · age ${age}` : why,
          far: home && this.C.group[s.cc] === home ? 1 : 2,
        });
    };
    for (const d of await Promise.all(D))
      if (d) {
        for (const [i, y, rank, n, top] of d.f)
          if (y >= l.from && y <= l.to)
            put(
              d.s[i],
              y,
              g === 'world'
                ? 40 - rank * 0.5 + Math.min(14, n) + d.s[i][10] * 0.15
                : 28 - rank * 0.4 + Math.min(24, n * 6) + (d.s[i][10] || 0) * 0.2,
              n > 3 ? `A hit in ${n} countries, ${y}` : `On the charts in ${nm(top)}, ${y}`,
            );
        if (g !== 'world')
          for (const [i, y, pop] of d.h)
            if (y >= l.from && y <= l.to) put(d.s[i], y, 16 + pop * 0.62, `From ${nm(d.s[i][11])}, ${y}`);
      }
    return [...out.values()];
  }
  async widePool(l, o, n) {
    /* how many of them a list can take: two by one artist */
    const fit = L => {
      const by = new Map();
      for (const c of L) by.set(c.s.artist, Math.min(2, (by.get(c.s.artist) || 0) + 1));
      return [...by.values()].reduce((a, b) => a + b, 0);
    };
    const late = this.late(l, o);
    if (late || this.tasteOf(o).after) await this.youth(o);
    let L = await this.pool(l, o);
    const span = l.to - l.from + 1,
      heard = (new Set(L.filter(c => c.rank).map(c => c.y)).size / span) * (JURY[l.place] || 1);
    /* years with charts of their own need no help; the fewer there are, the more the neighbours and the world count */
    const shut = CLOSED[l.place] || [0, 0],
      open = c => c.y < shut[0] || c.y > shut[1];
    if (o.mix !== 'home' && heard < 0.7) {
      const own = new Set(L.map(c => c.s.id)),
        g = this.C.group?.[l.place],
        W = (await this.around(l, o, 'world', own)).filter(open),
        wide = new Map(W.map(c => [c.s.id, c]));
      for (const c of g ? (await this.around(l, o, g, own)).filter(open) : []) {
        const w = wide.get(c.s.id);
        if (w) w.v = Math.max(w.v, c.v) + 4;
        else L.push({ ...c, v: c.v - 6 - 10 * heard });
      }
      for (const c of W) L.push({ ...c, v: c.v - 8 - 16 * heard });
    }
    /* too few: earlier years, never later ones, since nobody danced in 1965 to a song from 1974 */
    for (const w of [2, 5, 9, 14]) {
      if (fit(L) >= n * 1.6) break;
      const have = new Set(L.map(c => c.s.id)),
        M = await this.pool({ ...l, from: Math.max(1900, l.from - w) }, o);
      for (const c of M) if (!have.has(c.s.id)) L.push({ ...c, v: c.v - 14 - w });
    }
    /* people who move as grown-ups keep up with the music of home */
    const home = this.homeOf(l, o);
    if (home) {
      const own = new Set(L.map(c => c.s.id));
      for (const c of await this.pool({ ...l, place: home }, { ...o, mix: 'both' }))
        if (!own.has(c.s.id)) L.push({ ...c, v: c.v - 6, far: 3 });
    }
    if (fit(L) < n * 1.2 && o.mix === 'home' && this.C.group?.[l.place]) {
      const own = new Set(L.map(c => c.s.id));
      for (const c of await this.around(l, o, this.C.group[l.place], own)) L.push({ ...c, v: c.v - 24 });
    }
    if (fit(L) < n * 1.2 && !['US', 'GB'].includes(l.place)) {
      const have = new Set(L.map(c => c.s.id));
      for (const p of ['US', 'GB'])
        for (const c of await this.pool({ ...l, place: p }, { ...o, mix: 'charts' }))
          if (!have.has(c.s.id)) {
            have.add(c.s.id);
            L.push({
              ...c,
              v: c.v - 34,
              why: `A hit in ${p === 'US' ? 'the United States' : 'the United Kingdom'}, ${c.y}`,
              far: 2,
            });
          }
    }
    if (late) {
      const T = this.tasteOf(o),
        own = new Set(L.map(c => c.s.id));
      for (const c of L) {
        if (c.s.aids.some(a => T.old.has(a))) c.v += 22;
        else if (!c.s.tags.some(g => T.yes.has(g))) c.v -= 22;
      }
      for (const c of await this.tastePool(l, o)) if (!own.has(c.s.id)) L.push(c);
      /* with enough of what they love at hand, the hits of the day are left out altogether */
      const good = L.filter(c => c.far >= 3 || c.s.aids.some(a => T.old.has(a)) || c.s.tags.some(g => T.yes.has(g)));
      if (good.length >= n * 3) L = good;
    }
    const yes = this.tasteOf(o).yes;
    if (yes.size) for (const c of L) c.own = c.s.tags.some(x => yes.has(x));
    return L.sort((a, b) => b.v - a.v);
  }
  /* Where someone who moved at fourteen or later spent the years that count most, when that is another country than this one. */
  homeOf(l, o) {
    if (!o.born) return '';
    const came = o.legs.find(x => x.place === l.place && x.to >= l.from);
    if (!came || came.from - o.born < 14) return '';
    const W = {};
    for (const x of o.legs)
      for (let y = x.from; y <= Math.min(x.to, l.from); y++) W[x.place] = (W[x.place] || 0) + bump(y - o.born);
    const best = Object.keys(W).sort((a, b) => W[b] - W[a])[0];
    return best && best !== l.place ? best : '';
  }
  /* A shorter list to choose from: the best, spread over years and artists, with the place itself, its neighbours, the world and the listener's old home all present. */
  shortlist(pool, n, { used = new Set(), artists = new Map(), cap = 2 } = {}) {
    const G = [0, 1, 2, 3, 4].map(k => pool.filter(c => (c.far || 0) === k)),
      jury = JURY[pool.find(c => !c.far)?.at] ? 1 : 0;
    let part =
      !G[1].length && !G[2].length
        ? [1, 0, 0]
        : !G[1].length
          ? [0.6, 0, 0.4]
          : jury
            ? [0.4, 0.45, 0.15]
            : LARGE.has(pool.find(c => !c.far)?.at)
              ? [0.64, 0.08, 0.28]
              : [0.45, 0.28, 0.27];
    part = G[3].length ? [...part.map(x => x * 0.7), 0.3] : [...part, 0];
    part = G[4].length ? [...part.map(x => x * 0.55), 0.45] : [...part, 0];
    const u = new Set(used),
      a = new Map(artists),
      out = [];
    /* styles the listener named come first: at least two songs in five, where there are that many */
    if (pool.some(c => c.own)) {
      out.push(
        ...this.pick(
          pool.filter(c => c.own),
          Math.round(n * 0.4),
          { used: u, artists: a, cap },
        ),
      );
      part = part.map(x => (x * (n - out.length)) / n);
    }
    for (const k of [0, 1, 2, 3, 4])
      if (part[k]) out.push(...this.pick(G[k], Math.round(n * part[k]), { used: u, artists: a, cap }));
    if (out.length < n) out.push(...this.pick(pool, n - out.length, { used: u, artists: a, cap }));
    return out.sort((x, y) => x.y - y.y);
  }
  /* A chapter without a model's help: the short list is the choice, and what it took is noted. */
  take(pool, n, { used, artists, cap }) {
    const P = this.shortlist(pool, n, { used, artists, cap });
    for (const p of P) {
      const a = p.s.aids[0] || p.s.artist;
      note(used, p.s);
      artists.set(a, (artists.get(a) || 0) + 1);
    }
    return P;
  }
  async genrePool(id, o) {
    const plain = id[0] === '~',
      [g, more] = await Promise.all([
        this.file(plain ? `w/${id.slice(1)}.json` : `g/${id}.json`),
        !plain && this.C.gen[id]?.n > 120 ? this.file(`more/${id}.json`) : null, // the less played ones, by decade
      ]),
      name = plain ? WORDS[id.slice(1)] || '' : this.C.gen[id]?.name;
    if (!g) return [];
    const key = new Set(g.key || []),
      Y = o.years,
      av = o.avoid.map(fold),
      T = this.tasteOf(o);
    /* how much the people who love the genre agree on a song counts as much as how often it is played */
    const fit = Object.fromEntries((g.fit || []).map((f, i) => [g.s[i][0], f])),
      all = [...(g.s || []), ...(more?.s || [])].map(song),
      slack = Y && all.filter(s => s.year && within(s, Y)).length < 12 ? 2 : 0; // the years asked for, and those around them where there are few
    return all
      .filter(
        s =>
          !s.tags.some(x => T.no.has(x)) &&
          !T.shut(s.year) &&
          (!o.she || s.she) &&
          (o.xmas || !XMAS.test(s.title)) &&
          within(s, Y, slack) &&
          !av.some(a => a && fold(s.title + ' ' + s.artist).includes(a)),
      )
      .map(s => ({
        s,
        y: s.year || this.C.gen[id]?.began || 0,
        v:
          (key.has(s.id) ? 44 : 8) +
          (g.fit ? s.pop * 0.3 + (fit[s.id] || 0) * 0.3 : s.pop * 0.55) +
          2 * this.plays(s, o.hands, o.soft) -
          unheard(s),
        why: key.has(s.id)
          ? `A defining ${name} record${s.year ? ', ' + s.year : ''}`
          : `${name}${s.year ? ', ' + s.year : ''}`,
      }))
      .sort((a, b) => b.v - a.v);
  }

  /* How many songs each section gets. */
  shares(o) {
    const sum = o.sections.reduce((a, s) => a + s.share, 0),
      N = o.sections.map(s => Math.max(2, Math.round((o.length * s.share) / sum)));
    for (let k = N.reduce((a, b) => a + b, 0) - o.length; k; k -= Math.sign(k))
      N[N.indexOf(Math.max(...N))] -= Math.sign(k);
    return N;
  }
  /* What can go into one section of a list without a life: the songs that were thought of by name, as far as they exist (`found`), then the
     best of its styles. */
  async sectionPool(sec, o, found) {
    const known_ = sec.hands ? await this.played(sec.hands) : [],
      out = this.sifter(o, sec.energy, sec.dance, sec.hands, sec.soft),
      also_ = o.partly && (await this.speaks(o)),
      /* with the styles that were asked for, which `offer` stays with, and which songs are in the language some should be in */
      list = () => {
        for (const s of also_?.best || [])
          if (within(s, sec.years))
            out.put(s, 4 + known(s.pop) + (own.length ? (s.genres.some(g => own.includes(g)) ? 8 : -8) : 0));
        const all = out.list(),
          /* what is played on it, and nothing else, where there is enough of that */
          those = sec.hands && !sec.soft ? all.filter(x => x.named || this.plays(x.s, sec.hands) > 0) : [];
        return Object.assign(those.length > 1.5 * o.length ? those : all, { own }, also_ && { quota: also_.quota });
      },
      known = KNOWN[o.taste],
      most = Math.floor(30 / o.sections.length), // files: a room may ask for fifty things at a time
      own = [...new Set(sec.genres.flatMap(g => sec.styles[g] || [g]))],
      lively = sec.energy ? (sec.energy[0] + sec.energy[1]) / 2 : 0,
      wide =
        o.open && !o.subject && lively && (sec.dance || lively <= 6.4) && !own.some(g => ALONE.has(g))
          ? (sec.dance && lively > 5 ? WORLD[2] : WORLD.find(w => lively <= w[0]))[1]
          : [],
      also = [...(sec.dance ? ['disco', 'funk', 'soul', 'dancepop'] : []), ...wide].filter(g => !own.includes(g)),
      S = [...own.slice(0, Math.max(3, most - also.length)), ...also].slice(0, most);
    /* where every song has to come from one country, that country's own songs of all years are the pool */
    const from = s => !o.only?.length || o.only.includes(s?.cc),
      /* "French songs" are first of all those in French */
      tongue = s => (o.only?.length ? [0, 2, -12][s.own || 0] : 0);
    /* where every song has to be in one language, or by one writer, the songs known to be so are the pool, wherever they come from */
    const his = o.maker ? await this.madeBy(o.maker) : [],
      said = his.length > 11 ? his : o.tongue && (await this.sungIn(o.tongue)),
      ids = said && new Set(said.map(s => s.id));
    found.forEach((s, i) =>
      out.put(
        s,
        70 -
          i * 0.5 +
          (s?.pop || 0) * 0.1 -
          (within(s, sec.years) ? 0 : 40) -
          (from(s) ? 0 : 60) -
          (!ids || ids.has(s?.id) || (!his.length && s?.own === 1) ? 0 : 50),
        'named',
      ),
    );
    /* "music like Nick Drake": songs by those who stand beside him in people's lists, and by himself (room.js, `whom`) */
    for (const [s, v] of o.company?.songs || []) if (from(s) && within(s, sec.years)) out.put(s, v + known(s.pop));
    const [early, late] = o.company?.span || [0, 9999],
      then = s => (s.year && (s.year < early || s.year > late) ? 24 : 0);
    if (said?.length > 11) {
      for (const s of said)
        if (from(s) && within(s, sec.years))
          out.put(s, 10 + known(s.pop) + (own.length ? (s.genres.some(g => own.includes(g)) ? 8 : -18) : 0));
      return list();
    }
    if (o.only?.length) {
      const [a, z] = sec.years || [1950, NOW],
        L = await Promise.all(o.only.map(place => this.pool({ place, from: a, to: z }, { ...o, mix: 'home' })));
      for (const c of L.flat())
        if (from(c.s))
          out.put(
            c.s,
            8 +
              known(c.s.pop) +
              (own.length ? (c.s.genres.some(g => own.includes(g)) ? 6 : -22) : 0) +
              (this.C.gen[c.s.genres[0]]?.cc === c.s.cc ? 8 : 0) +
              tongue(c.s),
          );
    }
    for (const s of known_)
      if (from(s) && within(s, sec.years))
        out.put(
          s,
          (sec.soft ? 0 : 8) +
            known(s.pop) +
            (own.length ? (s.genres.some(g => own.includes(g)) ? 8 : -10) : 0) +
            tongue(s),
        );
    /* A song's genres stand in the order of how sure they are: one that is of this style first of all fits better than one that also is. */
    const sure = s => {
      const i = s.genres.findIndex(g => S.includes(g));
      return i === 0
        ? sec.genres.includes(s.genres[0])
          ? 12
          : also.includes(s.genres[0])
            ? 6
            : 8
        : i === 1
          ? -4
          : i > 1
            ? -12
            : 0;
    };
    for (const L of await Promise.all(
      S.map(g => this.genrePool(g, { ...o, years: sec.years, genres: sec.genres, hands: sec.hands, soft: sec.soft })),
    ))
      for (const c of L)
        if (from(c.s))
          out.put(c.s, 6 + known(c.s.pop) + sure(c.s) + tongue(c.s) - then(c.s) - (sec.years && !c.s.year ? 22 : 0));
    return list();
  }
  /* The songs known to be played on an instrument: a sax by a saxophonist, a piano by whoever plays it or by what the piece is. */
  async played(hands) {
    this.HS ||= {};
    const F = [...new Set(hands.flatMap(h => HANDS[h].files))],
      L = await Promise.all(F.map(async f => ((await this.file(`i/${f}.json`))?.s || []).map(song)));
    F.forEach((f, i) => (this.HS[f] ||= new Set(L[i].map(s => s.id))));
    return L.flat();
  }
  /* What that is worth: 14 for a song that is, 26 less in the concert hall for what is played on something else, and less for the rest. */
  plays(s, hands, soft) {
    if (!hands?.length) return 0;
    const hall = s.tags?.some(g => HALL.has(g)),
      t = `${s.title} – ${s.artist}`,
      f = feel(s.feel),
      is = hands.some(h => !HANDS[h].strict && HANDS[h].files.some(i => this.HS?.[i]?.has(s.id)));
    if (hall && hands.every(h => HANDS[h].no?.test(t))) return soft ? 0 : is ? -6 : -26;
    if (is || (hall && hands.some(h => HANDS[h].yes?.test(t)))) return 14;
    if (soft) return 0;
    return hall && f?.sure && !f.plays && !hands.includes('choir') ? -16 : -8;
  }
  /* The songs somebody wrote or produced. */
  async madeBy(name) {
    const k = fold(name).replace(/ /g, '-');
    return ((await this.file(`b/${bucket(k)}.json`))?.[k]?.s || []).map(song);
  }
  /* The best known songs in a language. */
  async sungIn(tongue) {
    return ((await this.file(`l/${tongue}.json`))?.s || []).map(song);
  }
  /* Where a part of the songs should be in a language: the best known in it, and how `offer` tells them. */
  async speaks({ partly: p }) {
    const best = await this.sungIn(p.tongue),
      ids = new Set(best.map(s => s.id));
    return {
      best,
      quota: { is: s => s.said === p.tongue || ids.has(s.id) || (s.own === 1 && s.cc === p.cc), part: p.part },
    };
  }
  /* The songs that Wikipedia files under a subject: `sure` those about it by name ("trains", "New York City"), `near` those of the theme it
     belongs to. */
  async filed(subject) {
    const kind =
      Object.keys(TYPES).find(k => TYPES[k].toLowerCase() === String(subject || '').toLowerCase()) || kindIn(subject);
    if (kind) return { kind, sure: ((await this.file(`t/${kind}.json`))?.s || []).map(song), abroad: [], near: [] };
    const T = (this.AB ||= (await this.file('t/index.json')) || {}),
      f = fold(subject || ''),
      one = w => T[w] || T[w + 's'] || T[w.replace(/s$/, '')] || T['the ' + w],
      hit = f && (one(f) || T[Object.keys(T).find(k => k.startsWith(f + ' '))] || f.split(' ').map(one).find(Boolean)),
      theme = MEANS.find(m => m[0].test(f))?.[1],
      get = async n => (n ? ((await this.file(`t/${n}.json`))?.s || []).map(song) : []),
      sure = await get(hit?.[0]),
      ids = new Set(sure.map(s => s.id)),
      /* and those that name it in another language: "chuva", "雨" */
      asked = String(subject || '').toLowerCase(),
      named = (T['@'] || []).find(([, r]) => new RegExp(r).test(asked))?.[0],
      N = named && (await this.file(`t/in-${named}.json`)),
      abroad = (N?.s || []).map((s, i) => ({ ...song(s), said: N.l[i] })).filter(s => !ids.has(s.id));
    for (const s of abroad) ids.add(s.id);
    return { sure, abroad, near: (await get(theme)).filter(s => !ids.has(s.id)) };
  }
  /* What can go into a list about a subject: every song the library has on it. Songs of the years asked for come first; when there are few
     of them, the nearest years help out, and `from` says how far back the list had to go. */
  async subjectPool(o, found, lines) {
    const out = this.sifter(o),
      known = KNOWN[o.taste],
      filed = o.xmas ? { sure: [], near: [], abroad: [] } : await this.filed(o.subject),
      /* those of the wider theme only where there are few on the subject itself: a list about trains needs no song about cars */
      wide = filed.sure.length + filed.abroad.length + lines.length < 5 * o.length ? filed.near : [],
      told = new Set([...filed.sure, ...filed.abroad, ...wide].map(s => s.id)),
      xmas = o.xmas ? ((await this.file('w/holiday.json'))?.s || []).map(song) : [],
      A = [...xmas, ...filed.sure, ...filed.abroad, ...lines, ...wide],
      Y = o.years,
      need = o.length * (filed.kind ? 1.1 : 2.4); // few songs are the only hit of somebody
    let from = Y?.[0] || 0;
    if (Y) {
      const n = f => A.filter(s => s.year >= f && s.year <= Y[1]).length;
      while (from > 1900 && n(from) < need) from -= 3;
    }
    /* A song thought of by name may only seem to be about it: when the title does not say so, whoever chooses is told. */
    const says = s =>
        (o.xmas && s.tags?.includes('~holiday')) || told.has(s.id) || o.words.some(w => fold(s.title).includes(w)),
      sure = new Set(filed.sure.map(s => s.id)),
      near = new Set(filed.near.map(s => s.id)),
      /* the styles that were asked for beside it */
      own = new Set(o.sections.flatMap(s => Object.values(s.styles || {}).flat())),
      styled = s => (!own.size || !s.tags ? 0 : s.tags.some(t => own.has(t)) ? (filed.kind ? 40 : 14) : -10),
      /* and the countries they should come from: the others only where there are too few */
      away = s => (o.only?.length && !o.only.includes(s.cc) ? 60 : 0);
    found.forEach(
      (s, i) =>
        s &&
        out.put(s, 74 - i * 0.4 - (within(s, Y) ? 0 : 40) - (says(s) ? 0 : 25) - away(s), says(s) ? 'named' : 'maybe'),
    );
    for (const s of A)
      if (!Y || (s.year >= from && s.year <= Y[1]))
        out.put(
          s,
          (sure.has(s.id) ? 32 : near.has(s.id) ? 16 : 24) +
            known(s.pop) +
            styled(s) -
            away(s) -
            (Y && s.year < Y[0] ? Math.min(24, (Y[0] - s.year) * 1.5) : 0),
        );
    /* where some should be in a language and too few of these are about it, others in it that suit the mood help out */
    const said = o.partly && (await this.speaks(o));
    if (said && A.filter(s => said.quota.is(s)).length < 2 * o.length * o.partly.part)
      for (const s of said.best) if (within(s, Y)) out.put(s, 2 + known(s.pop) + styled(s), 'maybe');
    /* "from Brazil" is kept to: sooner a shorter list than one with others in it */
    const all = out.list(),
      /* and a style that was named, where there are enough of it: "duets from Bollywood" */
      mine = own.size ? all.filter(x => styled(x.s) > 0) : [],
      L = mine.length >= (filed.kind ? 1 : 2.5) * o.length ? mine : all,
      home = o.only?.length && !o.partly ? L.filter(x => o.only.includes(x.s.cc)) : [],
      n = new Set(home.map(x => called(x.s))).size,
      kept = n >= Math.max(8, 0.4 * o.length);
    return {
      pool: Object.assign(kept ? home : L, { own: [...own] }, said && { quota: said.quota }),
      few: kept && n < o.length ? n : 0,
      from: Y && from < Y[0] ? from : 0,
    };
  }
  sifter(o, energy, dance, hands, soft) {
    const out = new Map(),
      T = this.tasteOf(o),
      av = o.avoid.map(fold).filter(Boolean),
      heard = s => this.plays(s, hands, soft);
    return {
      put(s, v, how) {
        if (
          !s ||
          out.has(s.id) ||
          (o.she && !s.she && !how) || // of a name the model came up with it may know better than we
          s.tags?.some(x => T.no.has(x) && !(o.xmas && x === '~holiday')) ||
          T.shut(s.year) ||
          av.some(a => fold(s.title + ' ' + s.artist).includes(a)) ||
          (!o.xmas && (XMAS.test(s.title) || s.tags?.includes('~holiday')))
        )
          return;
        out.set(s.id, {
          s,
          y: s.year || 0,
          v:
            v -
            unheard(s) +
            fit(s.feel, { energy, pace: o.pace, plays: o.plays }) +
            heard(s) -
            (dance && !dances(s) ? 30 : 0) -
            (loud(s.feel, o.hush) ? 45 : 0),
          why: '',
          named: !!how,
          maybe: how === 'maybe',
        });
      },
      list: () => [...out.values()].sort((a, b) => b.v - a.v),
    };
  }

  /* Songs for a mood, from all over: each further one from the same country, decade or style, or by the same artist, counts less. `have`
     is what stands there already. With `fair` a country has as large a part as among the best of what there is: a list of country songs
     needs none from Finland. `quota` says of which songs there must be a part: "some in Norwegian". */
  offer(L, n, { used, artists, cap = 9, energy, have = [], fair, own = [], quota } = {}) {
    const out = [],
      seen = new Map(),
      home = new Map(),
      kinds = s => ['c' + s.cc, 'd' + ((s.year / 10) | 0), 'g' + s.genres[0], 'a' + (s.aids[0] || s.artist)],
      count = s => {
        for (const w of kinds(s)) seen.set(w, (seen.get(w) || 0) + 1);
      },
      part = Math.max(1, n / 10),
      /* a list spreads over kinds of music, but over those that were asked for: twenty songs of forró are not one kind too often */
      asked = own.filter(g => L.some(x => x.s.genres[0] === g)),
      kind = g => {
        const k = x => seen.get('g' + x) || 0;
        return asked.length ? (asked.includes(g) ? k(g) - Math.min(...asked.map(k)) : k(g) + 3 * part) : k(g);
      },
      rest = L.slice(0, 900)
        .filter(x => !used || !had(used, x.s))
        .map(x => (energy ? { ...x, v: x.v + fit(x.s.feel, { energy }) } : x));
    for (const x of have) count(x.s);
    if (fair || asked.length) {
      const top = [...rest].sort((a, b) => b.v - a.v).slice(0, Math.max(40, 4 * n));
      for (const x of top) home.set(x.s.cc, (home.get(x.s.cc) || 0) + (n + have.length) / top.length);
    }
    let told = quota ? have.filter(x => quota.is(x.s)).length : 0;
    while (out.length < n && rest.length) {
      const due =
        quota &&
        told < Math.round((out.length + have.length + 1) * quota.part) &&
        rest.some(
          x => quota.is(x.s) && (!used || (!had(used, x.s) && (artists.get(x.s.aids[0] || x.s.artist) || 0) < cap)),
        );
      let b = -1,
        bv = -1e9;
      for (let i = 0; i < rest.length; i++) {
        if (due && !quota.is(rest[i].s)) continue;
        const s = rest[i].s,
          k = x => seen.get(x) || 0,
          v =
            rest[i].v -
            (7 * Math.max(0, k('c' + s.cc) - (home.get(s.cc) || 0)) +
              4 * k('d' + ((s.year / 10) | 0)) +
              4 * kind(s.genres[0])) /
              part -
            30 * k('a' + (s.aids[0] || s.artist));
        if (v > bv) {
          bv = v;
          b = i;
        }
      }
      const x = rest.splice(b, 1)[0],
        s = x.s,
        a = s.aids[0] || s.artist;
      if (used) {
        if (had(used, s) || (artists.get(a) || 0) >= cap) continue;
        note(used, s);
        artists.set(a, (artists.get(a) || 0) + 1);
      }
      out.push(x);
      if (quota?.is(s)) told++;
      count(s);
    }
    return out;
  }

  /* ---- choosing ---- */
  /* Takes the best while spreading over years, artists and sounds, then puts them in the order they were lived. */
  pick(L, n, { used = new Set(), artists = new Map(), cap = 2, spread = true } = {}) {
    const out = [],
      yr = new Map(),
      gn = new Map(),
      span = L.length ? Math.max(1, Math.max(...L.map(x => x.y)) - Math.min(...L.map(x => x.y)) + 1) : 1,
      per = Math.max(1, n / span),
      rest = L.slice(0, 700);
    while (out.length < n && rest.length) {
      let b = -1,
        bv = -1e9;
      for (let i = 0; i < rest.length; i++) {
        const c = rest[i],
          s = c.s,
          a = s.aids[0] || s.artist;
        if (had(used, s) || (artists.get(a) || 0) >= cap) continue;
        const v =
          c.v -
          (spread ? ((15 * (yr.get(c.y) || 0)) / per) * (per < 1 ? 0.8 : 1) : 0) -
          (5 * (gn.get(s.genres[0]) || 0)) / Math.max(1, n / 6) -
          20 * (artists.get(a) || 0);
        if (v > bv) {
          bv = v;
          b = i;
        }
      }
      if (b < 0) break;
      const c = rest.splice(b, 1)[0],
        a = c.s.aids[0] || c.s.artist;
      out.push(c);
      note(used, c.s);
      artists.set(a, (artists.get(a) || 0) + 1);
      yr.set(c.y, (yr.get(c.y) || 0) + 1);
      if (c.s.genres[0]) gn.set(c.s.genres[0], (gn.get(c.s.genres[0]) || 0) + 1);
    }
    out.sort((a, b) => a.y - b.y || b.v - a.v);
    for (let i = 1; i < out.length; i++)
      if (out[i].s.artist === out[i - 1].s.artist && out[i + 1]) [out[i], out[i + 1]] = [out[i + 1], out[i]];
    return out;
  }
  /* Splits a life into chapters, longer legs into two or three, and gives each its share of the songs. */
  chapters(o) {
    const C = [];
    for (const l of o.legs) {
      const len = l.to - l.from + 1,
        k = o.legs.length > 5 || len <= 9 ? 1 : len <= 20 ? 2 : Math.min(4, Math.ceil(len / 10));
      for (let i = 0; i < k; i++) {
        const a = l.from + Math.round((len * i) / k),
          z = i === k - 1 ? l.to : l.from + Math.round((len * (i + 1)) / k) - 1;
        C.push({ ...l, from: a, to: z });
      }
    }
    const w = C.map(c => {
        let s = 0;
        for (let y = c.from; y <= c.to; y++) s += o.born ? bump(y - o.born) : 1;
        return Math.max(0.6, Math.pow(s, 0.8));
      }),
      W = w.reduce((a, b) => a + b, 0);
    let left = o.length;
    C.forEach((c, i) => {
      c.n = Math.max(1, Math.round((o.length * w[i]) / W));
      left -= c.n;
    });
    for (let i = 0; left !== 0 && C.length; i = (i + 1) % C.length) {
      const s = Math.sign(left);
      if (C[i].n + s >= 1) {
        C[i].n += s;
        left -= s;
      } else if (C.every(c => c.n <= 1)) break;
    }
    for (let i = 0; i < C.length - 1;) {
      const a = C[i],
        b = C[i + 1];
      if (
        a.place === b.place &&
        (a.city || '') === (b.city || '') &&
        (a.n < 3 || b.n < 3) &&
        a.n + b.n <= 8 &&
        b.from - a.to <= 1
      ) {
        a.to = b.to;
        a.n += b.n;
        C.splice(i + 1, 1);
      } else i++;
    }
    C.forEach((c, i) => {
      c.id = 'c' + (i + 1);
      const p0 = c.city || this.place(c.place).name,
        was = C.slice(0, i).findLastIndex(x => (x.city || this.place(x.place).name) === p0),
        back = was >= 0 && was < i - 1 && C.slice(was + 1, i).some(x => (x.city || this.place(x.place).name) !== p0),
        p =
          back &&
          !C.slice(0, i).some((x, j) => j > was && x.title?.startsWith('Back')) &&
          (C[i - 1].city || this.place(C[i - 1].place).name) !== p0
            ? 'Back in ' + p0
            : p0;
      c.title =
        o.born && c.from >= o.born
          ? c.from === c.to
            ? `${p}, age ${c.from - o.born}`
            : `${p}, age ${Math.max(0, c.from - o.born)} to ${c.to - o.born}`
          : `${p}, ${c.from === c.to ? c.from : `${c.from} to ${c.to}`}`;
    });
    return C;
  }
  async cook(o, { on } = {}) {
    const C = this.chapters(o),
      used = new Set(o.skip),
      artists = new Map(),
      cap = o.length > 45 ? 3 : 2,
      out = [];
    if (!C.length && o.genres.length) {
      const per = Math.ceil(o.length / o.genres.length);
      for (const [i, g] of o.genres.entries()) {
        const L = (await Promise.all((o.styles?.[g] || [g]).map(x => this.genrePool(x, o))))
            .flat()
            .sort((a, b) => b.v - a.v),
          P = this.pick(L, Math.min(per, o.length - out.length), { used, artists, cap: 2 });
        const ch = {
          id: 'c' + (i + 1),
          title: o.named?.[g] || this.C.gen[g].name,
          place: o.styles?.[g]?.length > 1 ? '' : this.C.gen[g].cc || '',
          from: P[0]?.y || 0,
          to: P[P.length - 1]?.y || 0,
          genre: g,
        };
        C.push(ch);
        P.forEach(c => out.push({ ...c, ch: ch.id }));
        on?.(ch, P);
      }
      return { chapters: C, picks: out, pools: {} };
    }
    const pools = {};
    for (const c of C) {
      const L = (pools[c.id] = await this.widePool(c, o, c.n)),
        P = this.take(L, c.n, { used, artists, cap });
      for (const p of P) out.push({ ...p, ch: c.id });
      on?.(c, P);
    }
    /* a quiet place gives its spare songs to the chapters that have more to offer */
    let short = o.length - out.length;
    for (const c of [...C].sort((a, b) => pools[b.id].length - pools[a.id].length)) {
      if (short <= 0) break;
      const P = this.pick(pools[c.id], Math.min(short, 8), { used, artists, cap: cap + 1 });
      P.forEach(p => out.push({ ...p, ch: c.id }));
      short -= P.length;
    }
    const at = Object.fromEntries(C.map((c, i) => [c.id, i]));
    out.sort((a, b) => at[a.ch] - at[b.ch] || a.y - b.y);
    return { chapters: C, picks: out, pools };
  }
}
/* A song as a playlist keeps it: complete, so the list still works when the library changes. */
export const line = (c, extra = {}) => ({
  id: c.s.id,
  ch: c.ch,
  y: c.y,
  why: c.why,
  s: [
    c.s.id,
    c.s.title,
    c.s.artist,
    c.s.aids,
    c.s.year,
    c.s.tags || c.s.genres,
    c.s.art,
    c.s.prev,
    c.s.dz,
    c.s.yt,
    c.s.pop,
    c.s.cc,
    c.s.sv || 0,
    c.s.feel || 0,
  ],
  ...extra,
});
