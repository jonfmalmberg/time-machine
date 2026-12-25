"""A stand-in for the model, so that what the site does with an answer is checked without spending the day's allowance.

It answers requests that carry the word (robot), always the same way and with the mistakes a model makes: a song that does not exist, a
number twice, more songs than were asked for. To every other request it says that the allowance is used up, and the site works by rule.
What a host is to say it "speaks" as a short tone, and stays silent when the words are about silence."""

import base64
import http.server
import io
import json
import math
import re
import struct
import threading
import wave

PLANS = {
    'aunt': {
        'kind': 'life',
        'for': 'my aunt',
        'born': 1955,
        'legs': [
            {'place': 'Philippines', 'city': 'Manila', 'from': 1955, 'to': 1979},
            {'place': 'Canada', 'city': 'Toronto', 'from': 1979, 'to': 1995},
        ],
        'taste': 'mixed',
        'mix': 'both',
        'say': 'I took Toronto to be home from 1979.',
    },
    'dinner': {
        'kind': 'theme',
        'title': 'Friends over for dinner',
        'sections': [
            {
                'title': 'At the table',
                'feel': 'warm, under the talk',
                'energy': [3, 4],
                'share': 1,
                'genres': ['bossa nova', 'soul'],
                'songs': [
                    'Astrud Gilberto - The Girl From Ipanema',
                    'Nobody Real - Not A Song Xyz',
                    'Sade - Smooth Operator',
                ],
            },
            {
                'title': 'Dancing',
                'feel': 'lively',
                'energy': [6, 8],
                'share': 1,
                'genres': ['disco', 'salsa'],
                'songs': ['Chic - Good Times', 'Celia Cruz - Quimbara', 'Extreme - More Than Words'],
            },
        ],
        'say': 'I took it as talk first and dancing after.',
    },
}
# an evening for a listening room, with a part of a flavour and a song that does not exist
EVENING = {
    'title': 'Christmas with the family',
    'sections': [
        {
            'title': 'Dinner',
            'feel': 'warm, under the talk',
            'energy': [2.5, 4],
            'share': 2,
            'genres': ['vocal jazz', 'soul'],
            'songs': ['Etta James - At Last', 'Nobody Real - Not A Song Xyz', "Bill Withers - Ain't No Sunshine"],
        },
        {
            'title': 'Everybody dances',
            'feel': 'lively',
            'energy': [6, 8],
            'share': 1,
            'genres': ['disco', 'funk'],
            'songs': ['Chic - Good Times', 'ABBA - Dancing Queen'],
        },
    ],
    'flavour': 'Christmas',
    'words': ['christmas', 'navidad'],
    'from': ['Sweden', 'Nowhere'],
    'only': [],
    'say': 'Quiet over dinner, then everybody dances. Ask for what you want to hear!',
}
# what a real model proposed for a review that asked for something else
OWN = [
    'Henry Mancini - Moon River',
    'Madonna - Vogue',
    'Michael Jackson - Black or White',
    "Rod Stewart - Da Ya Think I'm Sexy?",
    'Queen - Bohemian Rhapsody',
    'Toto - Africa',
]


def tone(text):
    """As long as a hundredth of a second for every letter."""
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(8000)
        w.writeframes(
            b''.join(struct.pack('<h', int(3000 * math.sin(i / 3))) for i in range(max(4000, len(text) * 80)))
        )
    return base64.b64encode(b.getvalue()).decode()


def rows(text):
    """The numbered songs under each section."""
    out = []
    for line in text.splitlines():
        if m := re.match(r'(c\w+) "', line):
            takes = re.search(r'Takes (\d+)\.', line)
            out.append((m[1], int(takes[1]) if takes else 0, []))
        elif out and (m := re.match(r'(\d+)\. ', line)):
            out[-1][2].append(int(m[1]))
    return out


def answer(system, user):
    if '(robot)' not in user:
        return None
    if system.startswith('You are the DJ of a private evening. The host'):
        return EVENING
    if system.startswith('You are the DJ of a private evening. Somebody'):
        if 'Titanic' in user:
            return {'songs': ['Nobody Real - Not A Song Xyz', 'Celine Dion - My Heart Will Go On']}
        return {'chat': True}
    if system.startswith('You plan playlists'):
        return next(p for w, p in PLANS.items() if w in user)
    if system.startswith('You choose songs'):
        n = int(re.search(r'Pick (\d+)\.', user)[1])
        return {'picks': [{'n': 1}, {'n': 1}, {'n': 999}, *({'n': i} for i in range(2, n + 4))]}
    if system.startswith('You are the editor'):
        return {'swaps': [{'out': 2, 'in': 'A1'}, {'out': 999, 'in': 'Z9'}]}
    if system.startswith('You finish a playlist'):
        S = [{'id': i, 'songs': [*L[: n + 3], L[0], 999]} for i, n, L in rows(user) if L]
        return {'sections': S, 'say': 'I took it as talk first and dancing after. Exactly 12 songs per section.'}
    if system.startswith('You put the songs'):
        return {
            'sections': [{'id': i, 'songs': L[::-1][:-1]} for i, _, L in rows(user)],
            'say': 'It begins at the end.',
        }
    if system.startswith('You are improving'):
        first = re.search(r'Chapters: (\w+)', user)[1]
        return {
            'say': 'You want more Filipino love songs.',
            'find': [{'chapter': first, 'n': 8, 'place': '', 'genres': ['pop'], 'artists': ['Madonna'], 'songs': OWN}],
        }
    return None


class Model:
    def __init__(self):
        class H(http.server.BaseHTTPRequestHandler):
            def do_POST(self):
                q = json.loads(self.rfile.read(int(self.headers['Content-Length'])))
                if 'prompt' in q:
                    a = 'silence' not in q['prompt'] and {'audio': tone(q['prompt'])}
                    return self.say(200 if a else 429, json.dumps(a or 'nothing').encode())
                a = answer(*(m['content'] for m in q['messages']))
                body = (
                    json.dumps({'response': json.dumps(a), 'usage': {'prompt_tokens': 1000, 'completion_tokens': 300}})
                    if a
                    else 'the daily allocation is used up'
                ).encode()
                self.say(200 if a else 429, body)

            def say(self, code, body):
                self.send_response(code)
                self.send_header('Content-Length', str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, *a):
                pass

        self.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H)
        self.address = f'http://127.0.0.1:{self.server.server_port}'
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def stop(self):
        self.server.shutdown()
