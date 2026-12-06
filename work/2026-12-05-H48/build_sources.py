"""Writes sources.json: every claim behind genres.proposed.json, quotes copied from the raw page text read on 2026-12-05."""
import json
R = '2026-12-05'
W = 'https://en.wikipedia.org/wiki/'
def c(field, url, quote, artist=None, title=None, kind='def', song=None):
    d = {'kind': kind, 'field': field, 'artist': artist, 'title': title, 'url': url, 'quote': quote, 'read': R}
    if song: d['song'] = song
    return d
S = {
 'poprock': [
  c('definition.sound, name', W+'Pop_rock', 'Pop rock (also typeset as pop/rock) is rock music with greater emphasis on professional songwriting and recording craft, and less emphasis on attitude than standard rock music.'),
  c('began, parentage', W+'Pop_rock', 'Originating in the late 1950s as an alternative to normal rock and roll, early pop rock was influenced by the beat, arrangements, and original style of rock and roll (and sometimes doo-wop).'),
  c('parentage (child softrock)', W+'Pop_rock', 'Derivative forms Indie pop Britpop soft rock'),
  c('definition.sound', 'https://de.wikipedia.org/wiki/Pop-Rock', 'Instrumente sind hauptsächlich elektrische Gitarren, E-Bass und Schlagzeuge, elektronische Instrumente werden meist begleitend eingesetzt.'),
  c('definition.sound', 'https://de.wikipedia.org/wiki/Pop-Rock', 'Eine Eigenschaft von Pop-Rock-Stücken ist der Wechsel eher balladenhafter Strophen mit rockigeren Refrains.'),
  c('line against softrock', W+'Soft_rock', 'smoothed over the edges of singer-songwriter and pop rock, relying on simple, melodic songs with big, lush productions'),
  c('line against softrock: softrock after 1985', W+'Soft_rock', "Mr. Big's 1992 single \"To Be with You\" was a number one hit in at least twelve countries."),
  c('song moves', W+'Watermelon_Sugar', 'Genre Pop rock funk-pop', 'Harry Styles', 'Watermelon Sugar', 'song', 's_pg8fp61yna'),
  c('song stays in softrock', W+'(Everything_I_Do)_I_Do_It_for_You', 'Genre Soft rock', 'Bryan Adams', '(Everything I Do) I Do It for You', 'song', 's_hnqgg95y1w'),
  c('song stays in softrock', W+'Cracklin%27_Rosie', 'Genre Soft rock, pop', 'Neil Diamond', "Cracklin' Rosie", 'song', 's_rrcxqd39wq'),
  c('song: pop ballad', 'https://en.wikipedia.org/wiki/Solitaire_(Neil_Sedaka_song)', '"Solitaire" is a ballad composed by Neil Sedaka with lyrics by Phil Cody', 'Clay Aiken', 'Solitaire', 'song', 's_qb2y1pa5z7'),
  c('subgenres', W+'Pop_rock', 'Subgenres Power pop jangle pop'),
 ],
 'greekhiphop': [
  c('name, definition', W+'Greek_hip_hop', 'is a music genre, also known as the music of the streets derived from the American hip hop culture'),
  c('began', W+'Greek_hip_hop', 'The earliest indications of the localized genre date back to 1987 the Maxi-single Deejays\'s with the group FF.C, though native language albums did not appear until the mid-1990s.'),
  c('began, first album', 'https://el.wikipedia.org/wiki/Ελληνικό_χιπ_χοπ', 'Ο πρώτος Ελληνικός δίσκος της μουσικής χιπχόπ ήταν το Εν+Τάξει των O.P.A. που κυκλοφόρησε το 1990.'),
 ],
 'exyuhiphop': [
  c('began, regional scene', W+'Serbian_hip_hop', 'all together starting the first hip-hop scene in Serbia and the former Yugoslavia'),
  c('trap era', W+'Serbian_hip_hop', 'In 2014, there was a new invasion of trap music.'),
  c('regional reach', W+'Serbian_hip_hop', 'While this sound was nothing new in Serbia, being popularized by Jala Brat and Buba Corelli'),
  c('name, definition', W+'Croatian_hip_hop', 'Croatian hip hop is a genre of music, and a culture that covers a variety of styles of hip hop music made in Croatia.'),
  c('began', W+'Croatian_hip_hop', 'In 1992 Ugly Leaders released the first Croatian hip hop album'),
  c('regional reach', W+'Croatian_hip_hop', 'became a household name not only in Croatia but also in Serbia and Bosnia and Herzegovina'),
 ],
 'romanianhiphop': [
  c('began', W+'Romanian_hip_hop', 'Romanian hip hop was developed in the early 1990s, when American rappers hit the European charts.'),
  c('origin', W+'Romanian_hip_hop', "Most notable Romanian hip hop artists come from Bucharest, Romania's capital and largest city and most notable trap from Craiova and Bucharest."),
  c('trap era', W+'Romanian_hip_hop', 'In 2015, trap music was popularized in Romania by the group Șatra B.E.N.Z.'),
  c('trap era; song moves (Ian)', W+'Romanian_hip_hop', 'rappers such as Ian, Azteca, Amuly, Oscar and a stylistically changed Nane gained massive popularity, making trap the main musical current of the new generation', 'Bogdan DLP and Ian', 'Roma', 'song', 's_mqzmw3w670'),
 ],
 'swedishhiphop': [
  c('began, origin', W+'Swedish_hip_hop', 'Swedish hip-hop originated in the cities of Stockholm and Malmö in the first half of the 1980s.'),
  c('first record in Swedish', W+'Swedish_hip_hop', 'In 1984, Jan Fex, from Lund, released an album, "Utanför mitt liv", on Mercury Records with the first contemporary R&B, rap and EDM songs in Swedish'),
  c('name, definition', 'https://sv.wikipedia.org/wiki/Svensk_hiphop', 'Svensk hiphop är en musikgenre som kännetecknas av hiphop med en koppling till Sverige, genom språket eller artisten själv.'),
  c('subgenres', 'https://sv.wikipedia.org/wiki/Svensk_hiphop', 'Genren omfattar flera undergenrer, som svensk gangsterrap.'),
 ],
 'norwegianhiphop': [
  c('began', 'https://snl.no/norsk_hiphop', 'kan 10. juli 1984 betraktes som den mytologiske startdatoen for norsk hiphop'),
  c('artists; song moves (Undergrunn)', 'https://snl.no/norsk_hiphop', 'Viktige aktører i norsk hiphop er blant andre Karpe, Lars Vaular, Tommy Tee, Undergrunn', 'Undergrunn', 'Tenke sjæl', 'song', 's_heywyr2wg5'),
  c('began, language', W+'Music_of_Norway', 'Hip-hop came to Norway in the summer of 1984 with the movie Beat Street that was shown in Norwegian cinemas.'),
  c('language', W+'Music_of_Norway', 'In the early 21st century, many artists started to use Norwegian instead of English, and at the same time rapping in different Norwegian dialects started to become more commonplace.'),
 ],
 'danishhiphop': [
  c('name, definition', 'https://lex.dk/dansk_rap', 'Dansk rapmusik er optrædender eller indspilninger, som indeholder rap (improviseret eller forberedt) over et beat, af danske artister og oftest på dansk.'),
  c('began', 'https://lex.dk/dansk_rap', 'udgivelsen af de første danske rapalbum med grupperne MC Einar (Den Nye Stil, 1988) og Rockers By Choice (Opråb! Til Det Danske Folk, 1989)'),
  c('language', W+'European_hip-hop', 'Unlike in many other countries, hip-hop in Danish has been as successful, if not more so, than English-language acts locally.'),
 ],
 'brazilianhiphop': [
  c('began, origin', W+'Brazilian_hip-hop', 'The first Brazilian hip hop album Hip Hop, Cultura De Rua ("Hip Hop, Street Culture") was released in September 1988 on the Paralelo label'),
  c('origin', W+'Brazilian_hip-hop', 'Emerging in the late 1980s in São Paulo, particularly around São Bento railway station'),
  c('subgenre trap', 'https://pt.wikipedia.org/wiki/Rap_no_Brasil', 'O trap foi um dos estilos que teve maior crescimento nos últimos anos dentro do cenário brasileiro do rap'),
  c('subgenre trap, sound', 'https://pt.wikipedia.org/wiki/Rap_no_Brasil', 'Beats e samples agressivos além do uso frequente de autotune'),
 ],
 'childrenspop': [
  c('name, definition', W+'Children%27s_music', "Children's music or kids' music is music composed and performed for children."),
  c('parentage', W+'Children%27s_music', 'led to the creation of a number of songs aimed at children'),
  c('began', W+'Children%27s_music', "The first popular Disney song was 'Minnie's Yoo Hoo' (1930)"),
  c('recorded industry', W+'Children%27s_music', 'Throughout the 1930s, 1940s, and 1950s record companies continued to produce albums for children.'),
  c('definition.sound', 'https://es.wikipedia.org/wiki/Música_infantil', 'Su letra tiende a ser simple y repetitiva, facilitando su comprensión y memorización.'),
  c('specialist artists', 'https://es.wikipedia.org/wiki/Música_infantil', 'han surgido numerosos artistas especializados en producir música y espectáculos audiovisuales dirigidos específicamente al público infantil'),
  c('song moves', 'https://es.wikipedia.org/wiki/Parchís_(grupo_musical)', 'Parchís fue un grupo musical infantil español', 'Parchís', 'El baile de los pajaritos', 'song', 's_dq2g968zfg'),
 ],
 'nasheed': [
  c('name, definition', W+'Nasheed', 'is a work of Islamic vocal music, popular throughout the Muslim world and partially coincident with hymns, that is either sung a cappella or with instruments'),
  c('modern form', W+'Nasheed', 'A new generation of nasheed artists use a wide variety of musical instruments in their art. Many new nasheed artists are non-Arabs and sing in different languages.'),
  c('began (modern, mass market)', W+'Raihan', 'is a Malaysian nasheed group, originally composed of five members, that became popular in Malaysia with the release of their debut album Puji-Pujian in October 1996'),
  c('song moves', W+'Sami_Yusuf', 'Its feature song, Al-Mu\'allim, became a hit in the Middle East, North Africa, and South-East Asia', 'Sami Yusuf', 'Al-Muallim', 'song', 's_wd8vtgefhc'),
 ],
 'conga': [
  c('name, definition', 'https://en.wikipedia.org/wiki/Conga_(music)', 'The term conga refers to the music groups within Cuban comparsas and the music they play.'),
  c('began', 'https://en.wikipedia.org/wiki/Conga_(music)', '"Tumba" is mentioned in connection with mamarrachos (summer festivals in Santiago de Cuba) as early as 1847'),
  c('into popular music; children', 'https://en.wikipedia.org/wiki/Conga_(music)', 'The music of the congas has become a genre itself, being introduced into Cuban popular music in the early 20th century'),
  c('children', 'https://en.wikipedia.org/wiki/Conga_(music)', 'also having an influence on modern genres such as salsa and songo'),
  c('definition.sound', 'https://de.wikipedia.org/wiki/Conga_(Karnevalsrhythmus)', 'Dazu wird vor allem in Santiago de Cuba auch die Corneta China, ein Holzblasinstrument, gespielt.'),
  c('name', 'https://de.wikipedia.org/wiki/Conga_(Karnevalsrhythmus)', 'Conga ist ein kubanischer Karnevalsrhythmus.'),
 ],
 'bubblegumpop': [
  c('name, definition, parentage', W+'Bubblegum_music', 'originating in the United States in the late 1960s, that evolved from garage rock, novelty songs, and the Brill Building sound'),
  c('began', W+'Bubblegum_music', 'Bubblegum is generally traced to the success of the 1968 songs "Simon Says" by the 1910 Fruitgum Company and "Yummy Yummy Yummy" by the Ohio Express.'),
  c('ended', W+'Bubblegum_music', 'Bubblegum failed to maintain its chart presence after the early 1970s due in part to changing trends in the industry.'),
  c('began', 'https://de.wikipedia.org/wiki/Bubblegum', 'Im Dezember 1967 begannen die Musikproduzenten Jerry Kasenetz und Jeff Katz, simple musikalisch-textliche Grundstrukturen zu entwickeln'),
  c('definition.sound', 'https://de.wikipedia.org/wiki/Bubblegum', 'insbesondere durch eingängige Melodien, simple Liedtexte, lebhafte Rhythmen und besonders häufige Wiederholung des Refrains geprägt ist'),
  c('song moves', 'https://en.wikipedia.org/wiki/I%27m_Gonna_Make_You_Mine_(Lou_Christie_song)', 'Genre Bubblegum pop', 'Lou Christie', "I'm Gonna Make You Mine", 'song', 's_sawbxhx9tf'),
  c('song moves', W+'The_Pushbike_Song', 'Genre Bubblegum pop', 'The Mixtures', 'The Pushbike Song', 'song', 's_3b20ypnfh3'),
 ],
 'safropop': [
  c('began, name, parentage', 'https://www.musicinafrica.net/node/12958', 'Brenda Fassie’s 1998 Memeza unleashed a new form of dance music that came to be known as Afro-pop'),
  c('line against kwaito and house', 'https://www.musicinafrica.net/node/12958', 'solidified the Afro-pop sound as something distinct from kwaito and house'),
  c('definition.sound', 'https://www.musicinafrica.net/node/12958', 'Fusing soul and jazz with local influences'),
  c('genre in use today', 'https://musicinafrica.net/magazine/south-african-music-awards-2026-all-the-winners/', 'Best Afro Pop Album'),
  c('song: artist is filed Afro pop', W+'Jabu_Khanyile', 'Genres Afro pop afro-soul', 'Jabu Khanyile & Bayete', 'Mmalo-We', 'song', 's_wm1y84t1qd'),
 ],
}
json.dump(S, open('sources.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(sum(len(v) for v in S.values()), 'claims')
