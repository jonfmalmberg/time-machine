"""The songs that carry each chapter of the course, with one line each. Run after a change: it finds every song in the
library and writes the stops into data/course.json, data/course_china.json and data/course_africa.json. A song the library does not
hold is reported and left out."""

import bisect, json, os, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'library'))
from common import *

STOPS = [
    [
        (
            'Santo Domingo de Silos - Veni Sancte Spiritus',
            'One line, no beat and no harmony. The words decide how long each note lasts.',
        ),
        (
            'Mustafa Ismail - Surat Al-Fatiha',
            'Recitation rather than song, in the terms of its own tradition: fixed rules govern how every word is sounded.',
        ),
        (
            'Music Department of the Imperial Household Agency - Etenraku',
            "Court music of Japan, still played by the palace's own musicians.",
        ),
        (
            'Toumani Diabaté - Kaira',
            "Never written down. By the family's own count, some seventy generations handed this instrument from father to son.",
        ),
    ],
    [
        ('Ravi Shankar - Raga Jog', 'No chords. One set of notes explored slowly, then faster, over a drone.'),
        (
            'M. S. Subbulakshmi - Kurai Ondrum Illai',
            'The other great classical tradition of India, from the south, built around composed songs.',
        ),
        (
            'The Rustavi Choir - Chakrulo',
            'Three voices on three paths, learned by ear. A recording of this song is on the Voyager spacecraft.',
        ),
        (
            'Babatunde Olatunji - Akiwowo',
            'Rhythm does here what harmony does in Europe: several parts that only make sense together.',
        ),
    ],
    [
        (
            'Nação do Maracatu Porto Rico - Nagô É Minha Nação',
            'Carnival drumming from Recife, descended from the crowning of Black kings and queens under slavery.',
        ),
        (
            'Hassan Hakmoun and Zahar - Soudan Minitara',
            'Gnawa: a three-string bass and iron castanets, from people brought north across the Sahara.',
        ),
        ('Glenn Gould - Goldberg Variations: Aria', 'Bach, 1741. Meanwhile, in Europe, music is a printed object.'),
        (
            'Begum Akhtar - Deewana Banana Hai To',
            'Ghazal: a couplet completes its thought, then leaves you to sit with it.',
        ),
        (
            'Goro Yamaguchi - Sokaku Reibo',
            'Cranes in their nest. One bamboo flute, once played by wandering monks as a form of meditation.',
        ),
        (
            'Camarón de la Isla - Al verte las flores lloran',
            'Flamenco grew among the Roma of Andalusia, out of everything that had passed through it.',
        ),
    ],
    [
        (
            'Fisk University Jubilee Quartet - Swing Low, Sweet Chariot',
            'Students of a school for freed people had carried the spirituals around the world. In 1909 they were recorded.',
        ),
        (
            'Krystian Zimerman - Chopin: Ballade No. 1',
            'The piano became the furniture of the middle class, and Chopin its poet.',
        ),
        (
            "Arthur Collins, Byron Harlan - Alexander's Ragtime Band",
            "Irving Berlin's song sold more than a million copies, on paper.",
        ),
        ('Carlos Gardel - Mi Noche Triste', 'Usually called the first sung tango. Before it, tango was for the feet.'),
        (
            'María Teresa Vera - Veinte Años',
            'A voice, a guitar and a broken heart: trova, a style that began in the cafés of eastern Cuba.',
        ),
        (
            'Gabriel Romero y su Orquesta - La Piragua',
            'Cumbia, from the coast where African drums, indigenous flutes and Spanish verse had met.',
        ),
    ],
    [
        (
            'Original Dixieland Jass Band - Livery Stable Blues',
            'The first jazz record on sale, by a white band from the city where Black musicians had made the music.',
        ),
        ('Baiano - Pelo Telefone', 'Generally given as the first samba on record.'),
        (
            'Mamie Smith - Crazy Blues',
            'The first blues recorded by a Black singer. It sold so well that companies went looking for more.',
        ),
        (
            'Louis Armstrong - Potato Head Blues',
            'Listen for the chorus where the band hits one beat a bar and leaves him alone in the air.',
        ),
        (
            'Trío Matamoros - Son de la Loma',
            'Son came down from the hills of eastern Cuba to Havana, and from there went everywhere.',
        ),
        (
            'Charley Patton - Pony Blues',
            'One man and a guitar in the Mississippi Delta, for a company that sold its records by post.',
        ),
    ],
    [
        ("Duke Ellington - It Don't Mean a Thing", 'The title named an era three years before the craze began.'),
        ('Benny Goodman - King Porter Stomp', "Fletcher Henderson's arrangement, carried across the country by radio."),
        (
            'Carmen Miranda - O Que É Que a Baiana Tem?',
            'From the film that led Carmen Miranda to Broadway and Hollywood.',
        ),
        (
            'Jorge Negrete - ¡Ay, Jalisco, No Te Rajes!',
            'Mexican cinema gave the singing horseman to all of Latin America.',
        ),
        (
            'Sister Rosetta Tharpe - Strange Things Happening Every Day',
            'Gospel with an electric guitar, ten years before rock and roll had a name.',
        ),
        ('Mahalia Jackson - Move On Up a Little Higher', 'One of the best-selling gospel records ever made.'),
        (
            'Lata Mangeshkar - Aayega Aanewala',
            'It made her a star. The first copies of the record named only the character on the screen.',
        ),
        ('Perez Prado - Mambo No. 5', 'A Cuban bandleader in Mexico City turns the mambo into a craze.'),
    ],
    [
        (
            'Bill Haley - Rock Around the Clock',
            'A B-side, until a film set in a classroom played it over the opening titles.',
        ),
        ('Chuck Berry - Maybellene', 'A country tune, an electric guitar, a car chase.'),
        ('E.T. Mensah - Ghana Freedom', 'Independence, sung as highlife.'),
        (
            'João Gilberto - Chega de Saudade',
            'A voice close to the microphone, and a guitar that carries the samba alone.',
        ),
        (
            "Le Grand Kallé et l'African Jazz - Indépendance Cha Cha",
            "Written in Brussels during the talks on Congo's independence, and played on radios across Africa.",
        ),
        (
            'The Wailers - Simmer Down',
            'Ska, from the first years of an independent Jamaica. The singer is Bob Marley, aged eighteen.',
        ),
        (
            'The Supremes - Where Did Our Love Go',
            'Motown: made in a house in Detroit, by the same small band of musicians.',
        ),
        (
            'Umm Kulthum - Enta Omri',
            'On the first Thursday of the month, people across the Arab world stayed by the radio for her.',
        ),
    ],
    [
        (
            'The Beatles - Tomorrow Never Knows',
            'Tape looped, reversed and sped up: a record no band could play on a stage.',
        ),
        ('James Brown - Cold Sweat', 'Every instrument becomes a drum.'),
        (
            'Black Sabbath - Black Sabbath',
            'A slow riff on the interval once called the devil in music, and a genre begins.',
        ),
        (
            'Willie Colón, Héctor Lavoe - Calle Luna, Calle Sol',
            'Salsa: Cuban rhythm, Puerto Rican musicians, New York streets.',
        ),
        (
            'Augustus Pablo - King Tubby Meets Rockers Uptown',
            'Dub: the engineer plays the mixing desk, taking the song apart while it runs.',
        ),
        ('Fela Kuti & Africa 70 - Zombie', 'Twelve minutes against the army. In 1977 soldiers burned down his home.'),
        ('Donna Summer - I Feel Love', 'Munich, 1977. Apart from the voice and the bass drum, it is all synthesizer.'),
        ('Kraftwerk - Trans-Europe Express', 'Five years later its melody came back in the Bronx.'),
    ],
    [
        ('Afrika Bambaataa - Planet Rock', 'A Bronx DJ, a German melody and a drum machine.'),
        (
            'Wayne Smith - Under Mi Sleng Teng',
            'The bass line was a preset on a small Casio keyboard. It changed Jamaican music almost overnight.',
        ),
        ("Model 500 - No UFO's", 'Juan Atkins in Detroit, with Kraftwerk in one ear and Parliament in the other.'),
        ('Marshall Jefferson - Move Your Body', 'Chicago puts a piano on top of the drum machine.'),
        ('Public Enemy - Fight the Power', 'Samples stacked until they stop being quotations.'),
        (
            'Seo Taiji and Boys - 난 알아요',
            'On a television talent show the judges gave it the lowest score of the night. The country disagreed.',
        ),
        ('Khaled - Didi', "Raï from Algeria, made for the world's radios."),
        ('Goldie - Inner City Life', 'Old funk drums at double speed, and a singer floating above at half.'),
    ],
    [
        ('Britney Spears - ...Baby One More Time', 'An American star, written and produced in Stockholm.'),
        ('Cher - Believe', 'The sound everyone noticed came from software meant to go unnoticed.'),
        ('Hikaru Utada - First Love', "From the best-selling album in Japan's history."),
        ('Daft Punk - One More Time', "Two Parisians make the computer's pitch correction part of the tune."),
        (
            'Daddy Yankee - Gasolina',
            'Reggaeton leaves Puerto Rico. Its rhythm had already come from Jamaica by way of Panama and New York.',
        ),
        (
            'Kanye West - Love Lockdown',
            'Pitch-corrected singing over a drum machine from 1980. A decade of rap follows from here.',
        ),
        ('Wizkid - Ojuelegba', 'Named after the part of Lagos where he first recorded.'),
    ],
    [
        ('Psy - Gangnam Style', 'The first video on YouTube to be watched a billion times.'),
        ('Luis Fonsi - Despacito', 'In 2017 it became the most streamed song yet, almost all of it in Spanish.'),
        (
            'Lil Nas X - Old Town Road',
            'Made at home on a beat bought online for thirty dollars, then nineteen weeks at number one.',
        ),
        ('Master KG - Jerusalema', 'A house record from Limpopo that a locked-down world danced to in 2020.'),
        ('BTS - Dynamite', 'A Korean group at number one in the United States for the first time.'),
        ('Wizkid - Essence', 'The first Nigerian song to reach the American top ten.'),
        (
            'Kabza De Small, DJ Maphorisa, Ami Faku - Abalele',
            'Amapiano, from the townships around Pretoria and Johannesburg. Listen for the log drum.',
        ),
        ('Bad Bunny - Tití Me Preguntó', 'The most streamed artist in the world that year, singing in Spanish only.'),
    ],
]

# The same for the course told from China (data/course_china.json). An artist may be given under either name; the number is the
# paragraph a song stands under, counted from 0.
CHINA = [
    [
        ('Guan Pinghu - 流水', 'Flowing Water. On its way out of the solar system since 1977.', 0),
        ('Liu Fang - Ambush from Ten Sides', 'A battle, told by one lute.', 1),
        ('餘彬 - 牡丹亭 遊園: 皂羅袍', 'Kunqu, from The Peony Pavilion. The flute walks beside the voice.', 2),
        ('梅蘭芳 - 霸王別姬', 'Mei Lanfang as the concubine who comforts a beaten king.', 2),
        ('閔惠芬 - 二泉映月', "Abing's piece, which had no name until 1950.", 3),
    ],
    [
        ('黎明暉 - 毛毛雨', 'Drizzle, the song it began with.', 0),
        ('周璇 - 四季歌', "The other song of Street Angel, sung by a girl from Li Jinhui's troupe.", 1),
        (
            "Count Basie - One O'Clock Jump",
            'New York, 1937. Buck Clayton is among the trumpets, not long out of Shanghai.',
            2,
        ),
    ],
    [
        ('周璇 - 天涯歌女', 'An old ballad of Suzhou, and the song that made her a star.', 0),
        ('周璇 - 夜上海', 'Shanghai by night, remembered as it was about to end.', 1),
        (
            '鄧麗君 - 何日君再來',
            "When Will You Return? Teresa Teng's version of 1978. Zhou Xuan sang it first, in 1937.",
            1,
        ),
        ('李香蘭 - 夜來香', 'The Evening Primrose. The singer was Japanese, and the public was not told.', 2),
        ('姚莉 - 玫瑰玫瑰我爱你', 'Shanghai, 1940.', 3),
        (
            'Frankie Laine - Rose, Rose I Love You',
            'The same tune eleven years later, with other words, at number three in America.',
            3,
        ),
    ],
    [
        ('中國交響樂團合唱團 - 保衛黃河', 'Defend the Yellow River, the best known part of the cantata.', 0),
        ('郭兰英 - 我的祖国', 'My Motherland, from a film of 1956 about the war in Korea.', 1),
        ('盛中國 - 梁祝小提琴協奏曲', 'A love story of old, for violin and symphony orchestra.', 1),
        ('新時代藝術團 - 東方紅', 'It was a love song once.', 0),
        (
            '殷承宗 - 紅燈記: 都有一顆紅亮的心',
            'A revolutionary opera, arranged for the piano by the man who plays it here.',
            2,
        ),
    ],
    [
        ('葛蘭 - 我要你的愛', 'Grace Chang: Hong Kong, by way of Shanghai and New York.', 1),
        ('葛蘭 - 我愛恰恰', 'The cha-cha, a few years after Havana.', 1),
        ('崔萍 - 南屏晚鐘', 'Evening Bell at Nanping, from 1958. The old Shanghai style, at home in its new city.', 0),
        (
            '蔡琴 - 不了情',
            'A Hong Kong film song of the 1960s, in the voice of a Taiwanese singer who kept the old songs alive.',
            0,
        ),
    ],
    [
        (
            '鄧麗君 - 月亮代表我的心',
            'The Moon Represents My Heart. One of the first songs from outside that people on the mainland had heard in years.',
            1,
        ),
        ('鄧麗君 - 甜蜜蜜', 'The tune is Indonesian.', 0),
        ('李谷一 - 乡恋', 'Homeland Love. The mainland tries it too, and is told to stop.', 2),
        ('Chyi Yu - 橄欖樹', 'The Olive Tree, on words by a writer who had gone to live in the Sahara.', 3),
        ('李建復 - 龍的傳人', 'Descendants of the Dragon. Two governments have claimed it.', 3),
        ('羅大佑 - 童年', 'Childhood, by Lo Ta-yu, who brought rock and sharper words to the pop of Taiwan.', 3),
    ],
    [
        ('許冠傑 - 鬼馬雙星', 'Games Gamblers Play. Hong Kong hears itself.', 0),
        ('羅文 - 鐵血丹心', 'The song of a television serial, as so many of them were.', 1),
        ('張國榮 - Monica', 'Leslie Cheung in 1984, when Cantopop had just begun to fill the new Coliseum.', 1),
        ('Beyond - 海闊天空', 'Boundless Oceans, Vast Skies.', 2),
        ('張學友 - 吻別', 'The Goodbye Kiss. Hong Kong sings in Mandarin.', 1),
        ('王菲 - 容易受傷的女人', 'Faye Wong of Beijing, singing in Cantonese.', 1),
    ],
    [
        ('崔健 - 一无所有', 'Wait for the suona.', 0),
        ('崔健 - 花房姑娘', 'From the same album, in a gentler mood.', 1),
        ('高凌風 - 黃土高坡', 'The Northwest Wind blew as far as Taipei: a Taiwanese singer in 1989.', 1),
        ('黑豹 - 无地自容', 'Beijing rock, five years on.', 1),
        ('唐朝樂隊 - 夢回唐朝', 'Heavy metal that dreams of the Tang dynasty.', 1),
        ('艾敬 - 我的1997', 'She counts the years until Hong Kong comes back, because her boyfriend is there.', 1),
    ],
    [
        ('周杰倫 - 東風破', 'East Wind Breaks. A lute enters, and a style has its name.', 0),
        ('周杰倫 - 青花瓷', 'Blue and White Porcelain.', 0),
        ('杨臣刚 - 老鼠爱大米', 'Mice Love Rice, by its author.', 1),
        ('筷子兄弟 - 小苹果', 'Little Apple. Try to sit still.', 1),
        ('Higher Brothers - Made in China', 'Chengdu answers the world.', 2),
        ('刀郎 - 罗刹海市', 'Three hundred years old, and about somebody you know.', 2),
    ],
]

# And told from Africa (data/course_africa.json).
AFRICA = [
    [
        ('Kandia Kouyaté - Doninké', 'A griot of our time. The family name says it.', 0),
        ('Toumani Diabaté - Kaira', 'One kora and two hands: bass, chords and melody at once.', 1),
        ('Bassekou Kouyaté - Jama ko', 'The ngoni, small and dry, in a band built round it.', 1),
        ('Trio Da Kali - Dissa', 'The balafon beside the ngoni and a voice.', 1),
        (
            'Salif Keita - Mandjou',
            'The prince sings in praise of a president, Sékou Touré of Guinea, as a griot would.',
            2,
        ),
    ],
    [
        ('Kumasi Trio - Yaa Amponsah Pt. 2', 'London, June 1928. This is the other side of the record.', 0),
        ('Siti binti Saad - Wewe Paka', 'The voice that brought taarab out of the palace.', 1),
        ('Bi Kidude - Kijiti', "Zanzibar's queen of taarab, inspired by Siti binti Saad.", 1),
        (
            'Tunde King - Oba Oyinbo',
            'Praise for the King of England, our father. He meant it no more than he had to.',
            2,
        ),
        (
            'Abdullah Ibrahim - Mannenberg',
            'Cape Town, 1974. A pianist home from exile lets marabi in again.',
            2,
        ),
    ],
    [
        (
            'Solomon Linda and the Evening Birds - Mbube',
            'The last line he sings, high above the others, is the tune the world knows.',
            0,
        ),
        ('The Weavers - Wimoweh', 'The word they sang is uyimbube, you are a lion, as it was heard in New York.', 1),
        ('The Tokens - The Lion Sleeps Tonight', 'Number one in America at Christmas 1961.', 1),
        ('Bulawayo Sweet Rhythms Band - Skokiaan', 'The original.', 2),
        ('Ralph Marterie - Skokiaan', 'One of the copies of 1954, by a dance band leader from Chicago.', 2),
        (
            'Elias & His Zig-Zag Jive Flutes - Tom Hark',
            'Pennywhistles from Johannesburg, number two in Britain in 1958.',
            2,
        ),
    ],
    [
        (
            'Trío Matamoros - El Que Siembra Su Maíz',
            'Three men from Santiago de Cuba. The radio of Léopoldville played them.',
            0,
        ),
        ('Wendo Kolosoy - Marie-Louise', 'Not to be played at midnight.', 0),
        ("Le Grand Kallé et l'African Jazz - Indépendance Cha Cha", 'Brussels, 1 February 1960.', 1),
        ("Le Grand Kallé et l'African Jazz - Table ronde", 'The talks themselves, in a song.', 1),
        (
            'Franco & TPOK Jazz - On Entre O.K., On Sort K.O.',
            'You go in OK and come out KO: the band introduces itself.',
            2,
        ),
        (
            'Franco - Mario',
            'Nearly thirty years on. A young man lives off an older woman, and the whole city takes sides.',
            2,
        ),
    ],
    [
        ('E.T. Mensah - Ghana Freedom', 'Toil of the brave, he sings. 1957.', 0),
        ('E.T. Mensah - All For You', 'Highlife for the dance floor.', 0),
        ('Bembeya Jazz National - Armée Guinéenne', 'An orchestra of the state sings of the army of the state.', 1),
        ('Bembeya Jazz National - Petit Sékou', 'Sékou Diabaté, called Diamond Fingers.', 1),
        ('Rail Band - Mansa', 'The orchestra of the railway station hotel in Bamako.', 1),
        ('Mulatu Astatke - Yèkèrmo Sèw', 'An Ethiopian scale and a New York groove.', 2),
        ('Mahmoud Ahmed - Erè Mèla Mèla', 'Addis Ababa, a year after the emperor fell.', 2),
        ('Thomas Mapfumo - Hokoyo!', 'Watch out! The radio would not play it, and he went to a prison camp.', 3),
    ],
    [
        ('Fela Kuti - Water No Get Enemy', 'Eleven minutes, and no hurry.', 1),
        ('Fela Kuti - Zombie', 'About soldiers. The soldiers understood.', 1),
        ('Tony Allen - Asiko', 'The drummer, on his own.', 1),
        ('King Sunny Adé - Synchro System', 'Talking drums, guitars in layers, and a steel guitar.', 2),
        ('Sikiru Ayinde Barrister - Fuji Garbage', 'Voices and drums carry it.', 2),
        (
            'Prince Nico Mbarga & Rocafil Jazz - Sweet Mother',
            'Highlife in pidgin, so that everyone could sing it to theirs.',
            2,
        ),
    ],
    [
        ('Manu Dibango - Soul Makossa', 'The other side of a football song from Cameroon. New York found it first.', 0),
        ('Kanda Bongo Man - Sai', 'Soukous made in Paris: short, fast and meant for dance floors everywhere.', 0),
        ('Salif Keita - Sina (Soumbouya)', 'From Soro, the record he had moved to Paris to make.', 0),
        ("Chaba Fadela - N'sel Fik", 'You are mine. One of the songs that carried raï out of Algeria.', 1),
        ('Khaled - Didi', 'Khaled, of Oran, where raï began.', 1),
        ('Étoile de Dakar - Thiely', 'Horns from Havana and drums from Dakar in the same song.', 2),
        ("Youssou N'Dour - 7 Seconds", 'In Wolof, French and English.', 2),
        ('Cesária Évora - Sodade', 'Longing, in the Creole of the islands.', 2),
    ],
    [
        ('Mahotella Queens - Gazette', 'Mbaqanga: the women in front, and a voice that growls below.', 0),
        ('Brenda Fassie - Weekend Special', 'Tired of being the girl he sees at the weekend.', 0),
        ('Brenda Fassie - Black President', 'For a man who was in prison when she was born.', 0),
        (
            "Boom Shaka - It's About Time",
            'Later they put a beat like this under the national anthem, and politicians protested.',
            1,
        ),
        ('TKZee - Shibobo (The Final Countdown)', 'With Benni McCarthy, the footballer, for the World Cup of 1998.', 1),
        ('Mandoza - Nkalakatha', 'From 2000. The album sold 350,000 copies.', 1),
    ],
    [
        ('2face Idibia - African Queen', 'Lagos, 2004.', 0),
        ("D'banj - Oliver Twist", 'Afrobeats reaches the British top ten.', 0),
        ('Wizkid - One Dance', "Drake's song, with Wizkid of Lagos and Kyla of London.", 0),
        ('Distruction Boyz - Omunye', 'Gqom. Imagine it in a minibus.', 1),
        ('Babes Wodumo - Wololo', 'Durban, 2016.', 1),
        ('Kabza De Small - Abalele', 'Amapiano. The bass that sounds like wood is the log drum.', 1),
        ('Hugh Masekela - Grazing in the Grass', 'Number one in America in 1968.', 2),
        ('Tyla - Water', 'Fifty-five years later.', 2),
    ],
]


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    pop = {r['song']: r.get('pop', 0) for r in rows('data/media/*.json')}
    by = {}
    for k, s in songs.items():
        for q in keys(s['title']):
            by.setdefault(q, []).append(k)
    order = sorted(by)

    def titled(t):
        """The songs of that title, and those whose title goes on after it."""
        yield from by.get(t, ())
        i = bisect.bisect_left(order, t + ' ')
        while i < len(order) and order[i].startswith(t + ' '):
            yield from by[order[i]]
            i += 1

    for name, stops in (('course', STOPS), ('course_china', CHINA), ('course_africa', AFRICA)):
        C = json.load(open(f'{REPO}/data/{name}.json', encoding='utf-8'))
        miss = []
        assert len(C['chapters']) == len(stops), name
        for c, L in zip(C['chapters'], stops):
            c['stops'] = []
            for ref, note, *place in L:
                a, t = ref.split(' - ', 1)
                A = {key(x) for x in a.split(', ')}
                best = None
                for k in titled(key(t)):
                    N = [key(arts[x['artist']]['name']) for x in songs[k]['credits'] if x['artist'] in arts] + [
                        key(arts[x['artist']].get('alias', '')) for x in songs[k]['credits'] if x['artist'] in arts
                    ]
                    v = max(
                        (3 if n in A else 1.5 if n and any(n in q or q in n for q in A) else 0 for n in N), default=0
                    )
                    if v and (best is None or (v, pop.get(k, 0)) > best[0]):
                        best = ((v, pop.get(k, 0)), k)
                if best:
                    c['stops'].append({'id': best[1][2:], 'note': note, **({'p': place[0]} if place else {})})
                else:
                    miss.append(ref)
        with open(f'{REPO}/data/{name}.json', 'w', encoding='utf-8') as g:
            json.dump(C, g, ensure_ascii=False, indent=1)
            g.write('\n')
        print(name, 'stops', sum(len(c['stops']) for c in C['chapters']), 'not found', miss)


if __name__ == '__main__':
    main()
