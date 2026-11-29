"""The lead's ranking of the styles the tree does not hold (docs/DECISIONS.md D40). A: own record, first, in the
order given (batches of eight). B: own record after A. Everything else stays a search pointer (C).
Each entry: record name -> the terms from the list that it would hold (the first is usually the record itself)."""
A = [
 # batch A1: holes a rock listener meets at once
 ('Hard rock', ['Hard rock','Boogie rock','Occult rock','Swamp rock']),
 ('Blues rock', ['Blues rock','British blues','Punk blues']),
 ('Folk rock', ['Folk rock','British folk rock','Psychedelic folk','Progressive folk','Celtic rock','Rock rural']),
 ('Country rock and southern rock', ['Country rock','Southern rock','Roots rock','Heartland rock','Tropical rock']),
 ('Emo and post-hardcore', ['Emo','Emo pop','Emocore','Midwest emo','Emoviolence','Pop screamo','Post-hardcore','Progressive post-hardcore','Swancore','Easycore','Neon pop punk']),
 ('Nu metal and rap rock', ['Nu metal','Rap metal','Rap rock','Rapcore','Funk metal','Alternative metal','Funk rock']),
 ('Industrial and EBM', ['Industrial','EBM','Industrial rock','Industrial metal','Electro-industrial','Aggrotech','Post-industrial','Power electronics','Martial industrial','Death industrial','Dark electro','Futurepop','Power noise','Industrial hip hop']),
 ('Post-rock and math rock', ['Post-rock','Math rock','Post-metal','Math pop']),
 # batch A2: large audiences, no record
 ('Hardcore techno and gabber', ['Hardcore techno','Gabber','Happy hardcore','Frenchcore','Speedcore','Industrial hardcore','Makina','Jumpstyle','Nu style gabber','Freeform hardcore','Doomcore','Bouncy techno','J-core','Terrorcore','UK hardcore','Uptempo hardcore','Splittercore','Extratone','Flashcore','Acidcore','Deathchant hardcore','Darkcore','Dutch trancecore','Powerstomp']),
 ('Musical theatre', ['Musical']),
 ('New age', ['New age','Neoclassical new age','Celtic new age','Andean new age','Native American new age']),
 ('Easy listening and lounge', ['Easy listening','Lounge','Space age pop','Cocktail Nation','Moogsploitation']),
 ('Hindu devotional song (bhajan and kirtan)', ['Bhajan','Kirtan','Abhang','Stotra','Mantra']),
 ('Nasheed', ['Nasheed']),
 ('Cajun', ['Cajun','Swamp pop']),
 ('Minstrelsy', ['Minstrelsy','Coon song']),
 # batch A3: what an older person from the place would look for
 ('Chinese revolutionary song and model opera', ['Chinese revolutionary opera','Red song']),
 ('Marchinha', ['Marchinha']),
 ('Guarania and Paraguayan polka', ['Guarania','Polka paraguaya','Avanzada']),
 ('Dimotiko (Greek folk song)', ['Dimotiko','Rizitika']),
 ('Chanson québécoise', ['Chanson québécoise','Néo-trad']),
 ('Bhojpuri pop', ['Bhojpuri pop']),
 ('Lambada and carimbó', ['Lambada','Carimbó','Guitarrada']),
 ('Gwo ka', ['Gwo ka']),
 # batch A4
 ('Western swing', ['Western swing','Texas country']),
 ('Steel band', ['Steel band']),
 ('Hi-NRG', ['Hi-NRG']),
 ('Freestyle', ['Freestyle']),
 ('Acid jazz', ['Acid jazz','Nu jazz']),
 ('Alternative country', ['Alternative country','Cowpunk','Gothic country','Red dirt','Cosmic country']),
 ('Smooth jazz', ['Smooth jazz','Crossover jazz']),
 ('Skiffle', ['Skiffle']),
 # batch A5
 ('Boogie-woogie and stride', ['Boogie-woogie','Stride']),
 ('Southern gospel', ['Southern gospel','Country gospel']),
 ('Power pop', ['Power pop']),
 ('Noh and jōruri (Japanese theatre music)', ['Noh','Jōruri','Heikyoku']),
 ('Russian Orthodox church music', ['Russian Orthodox liturgical music','Znamenny chant','Kyivan chant','Valaam chant']),
 ('Tibetan Buddhist chant', ['Tibetan Buddhist chant','Chöd']),
 ('Nhạc tiền chiến (Vietnamese pre-war song)', ['Nhạc tiền chiến']),
 ('Metalcore', ['Metalcore','Mathcore','Melodic metalcore','Progressive metalcore','Electronicore','Nintendocore']),
]
B = [
 ('Quiet storm',[]),('Madchester',[]),('Chiptune',['Chiptune','Bit music','Bitpop']),('New beat',[]),('Moombahton',['Moombahton','Moombahcore']),
 ('US East Coast club (Baltimore, Jersey, Philly)',['Baltimore club','Jersey club','Philly club','Jersey club rap','Philly club rap']),
 ('Footwork and juke',['Footwork','Juke','Ghettotech']),('Hyphy',[]),('Nu disco',[]),('Electroclash',[]),('Breakcore',['Breakcore','Raggacore','Mashcore','Lolicore']),
 ('Drone',['Drone','Drone metal']),('Barbershop',[]),('Jug band',[]),('Parlour music',[]),('Foxtrot',[]),('Bélé',[]),('Arrocha',['Arrocha','Arrochadeira']),('Piseiro',[]),
 ('Brega funk',[]),('Maxixe',[]),('Modinha',['Modinha','Seresta']),('Murga',['Murga','Murga uruguaya']),('Klapa',[]),('Cante alentejano',[]),('Cantu a tenore',['Cantu a tenore','Cantu a chiterra']),
 ('Kecak',[]),('Pinpeat',[]),('Q-pop',[]),('Natya sangeet',[]),('Famo',[]),('Jit',[]),('Gumbe',[]),('Junkanoo',['Junkanoo','Goombay']),('Parang',[]),('Bouyon',[]),('Kaseko',['Kaseko','Kasékò']),
 ('Bandari',[]),('Özgün müzik',[]),('Nova cançó',[]),('Nederbeat and Nederpop',['Nederbeat','Nederpop','Palingsound']),('Liscio',[]),('Canzone neomelodica',[]),('Narodnozabavna glasba',[]),
 ('Polish folk dances',['Mazurka','Krakowiak','Oberek','Kujawiak']),('Guaracha',[]),('Pachanga',[]),('Chicano rap',[]),('Afroswing',[]),('Kaneka',[]),('Raqs baladi',[]),
 ('Spiritual jazz',[]),('Sunshine pop and baroque pop',['Sunshine pop','Baroque pop']),('Salegy',[]),('Sardana',[]),('Rōkyoku',[]),('Shōmyō',[]),('Sanjo and sinawi',['Sanjo','Sinawi']),('Sierreño',[]),
 ('Psychobilly',[]),('Neofolk',['Neofolk','Dark folk','Wyrd folk','Pagan folk']),('Folk metal',['Folk metal','Celtic metal','Medieval metal','Viking rock']),('Gothic metal and symphonic metal',['Gothic metal','Symphonic metal']),
 ('Djent',['Djent','Thall']),('Horrorcore',[]),('UK funky',[]),('Wassoulou',[]),('Timbila',[]),('Cuplé and tonadilla',['Cuplé','Tonadilla']),('Trova yucateca',[]),('Third stream',[]),
 ('Changüí',[]),('Conga',[]),('Noise (harsh noise)',['Noise','Harsh noise','Harsh noise wall']),('Witch house',[]),('Turntablism',[]),('Instrumental hip hop',[]),('Dungeon synth',[]),('Jam band',[]),
]
