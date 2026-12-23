"""The songs that carry each chapter of the course, with one line each. Run after a change: it finds every song in the
library and writes the stops into data/course.json. A song the library does not hold is reported and left out."""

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


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    pop = {r['song']: r.get('pop', 0) for r in rows('data/media/*.json')}
    by = {}
    for k, s in songs.items():
        for q in keys(s['title']):
            by.setdefault(q, []).append(k)
    C = json.load(open(REPO + '/data/course.json'))
    miss = []
    for c, L in zip(C['chapters'], STOPS):
        c['stops'] = []
        for ref, note in L:
            a, t = ref.split(' - ', 1)
            A = {norm(x) for x in a.split(', ')}
            best = None
            for k in by.get(key(t), []) + [k for q, L in by.items() if q.startswith(key(t) + ' ') for k in L]:
                N = [norm(arts[x['artist']]['name']) for x in songs[k]['credits'] if x['artist'] in arts] + [
                    norm(arts[x['artist']].get('alias', '')) for x in songs[k]['credits'] if x['artist'] in arts
                ]
                v = max((3 if n in A else 1.5 if n and any(n in q or q in n for q in A) else 0 for n in N), default=0)
                if v and (best is None or (v, pop.get(k, 0)) > best[0]):
                    best = ((v, pop.get(k, 0)), k)
            if best:
                c['stops'].append({'id': best[1][2:], 'note': note})
            else:
                miss.append(ref)
    json.dump(C, open(REPO + '/data/course.json', 'w'), ensure_ascii=False, indent=1)
    print('stops', sum(len(c['stops']) for c in C['chapters']), 'not found', miss)


if __name__ == '__main__':
    main()
