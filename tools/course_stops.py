"""The songs that carry each chapter of the course, with one line each. Run after a change: it finds every song in the
library and writes the stops into data/course.json and data/course_china.json. A song the library does not hold is reported and left
out."""

import json, glob, os, re, sys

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


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    pop = {r['song']: r.get('pop', 0) for r in rows('data/media/*.json')}
    by = {}
    for k, s in songs.items():
        for q in keys(s['title']):
            by.setdefault(q, []).append(k)
    for name, stops in (('course', STOPS), ('course_china', CHINA)):
        C = json.load(open(f'{REPO}/data/{name}.json', encoding='utf-8'))
        miss = []
        assert len(C['chapters']) == len(stops), name
        for c, L in zip(C['chapters'], stops):
            c['stops'] = []
            for ref, note, *place in L:
                a, t = ref.split(' - ', 1)
                A = {key(x) for x in a.split(', ')}
                best = None
                for k in by.get(key(t), []) + [k for q, L in by.items() if q.startswith(key(t) + ' ') for k in L]:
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
