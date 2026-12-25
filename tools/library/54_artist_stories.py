"""The stories of the artists everybody has heard of (data/artist_stories.json): fetches the Wikipedia article each rests on, and says which names,
years and numbers of a story its article does not have. A story is written out of the article by hand, 45 to 80 words: what is surprising
first, how it came about, what it has to do with the rest of music, no praise. What this step names is looked up before it is published.

    python3 54_artist_stories.py ask                 the articles that the stories name and that are not here yet
    python3 54_artist_stories.py ask "Fela Kuti"     one more, to write from
    python3 54_artist_stories.py                     checks every story against its article

The articles stay in stories/ in TM_CACHE."""

import json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from common import *

AT = os.path.join(CACHE, 'stories')
STORIES = os.path.join(REPO, 'data', 'artist_stories.json')
ONES = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'
NUM = {w: i for i, w in enumerate(ONES.split(), 1)} | {'twenty': 20, 'thirty': 30, 'forty': 40, 'fifty': 50}
place = lambda title: os.path.join(AT, re.sub(r'\W+', '_', title) + '.json')


def ask(titles):
    os.makedirs(AT, exist_ok=True)
    for t in titles:
        if os.path.exists(place(t)):
            continue
        q = {
            'action': 'query',
            'format': 'json',
            'prop': 'extracts|info',
            'explaintext': 1,
            'redirects': 1,
            'titles': t,
        }
        r = urllib.request.Request(
            'https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode(q),
            headers={'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'},
        )
        for _ in range(8):
            try:
                p = next(iter(json.load(urllib.request.urlopen(r, timeout=40))['query']['pages'].values()))
                break
            except urllib.error.HTTPError as e:  # it says how long to wait
                time.sleep(int(e.headers.get('Retry-After') or 20))
        else:
            print('no answer for', t)
            continue
        with open(place(t), 'w', encoding='utf-8') as f:
            json.dump(
                {'title': p.get('title'), 'rev': p.get('lastrevid'), 'text': p.get('extract', '')},
                f,
                ensure_ascii=False,
            )
        print(t, '->', p.get('title'), len(p.get('extract', '')), flush=True)
        time.sleep(1.2)


def flat(t):
    t = ''.join(c for c in unicodedata.normalize('NFD', t.lower()) if not unicodedata.combining(c))
    return re.sub(r"[^\w']+", ' ', t.replace('’', "'").replace('ø', 'o').replace('ł', 'l'))


def missing(story, article):
    """The names, years and numbers that the article does not have. The first word of a sentence is a name only by chance."""
    text, out = f' {flat(article)} ', []
    for S in re.split(r'(?<=[.!?:])\s+', story):
        for i, w in enumerate(re.findall(r"[\w'’\-]+", S)):
            x = re.sub(r"'s$", '', flat(w).strip(" '"))
            if re.search(r'\d', w) or (i and w[0].isupper()):
                if f' {x} ' not in text and f' {x}s ' not in text and x.rstrip('s') + ' ' not in text:
                    out.append(w)
            elif x in NUM and not any(f' {n} ' in text for n in (x, NUM[x], f'{NUM[x]}th')):
                out.append(w)
    return out


if __name__ == '__main__':
    S = json.load(open(STORIES, encoding='utf-8'))
    if 'ask' in sys.argv:
        ask(sys.argv[2:] or [t for s in S.values() for t in s['src']])
        sys.exit()
    for s in S.values():
        t = s['src'][0]
        if not os.path.exists(place(t)):
            print(t, 'has no article here: ask first')
            continue
        M = missing(s['t'], json.load(open(place(t), encoding='utf-8'))['text'])
        if M:
            print(f'{t}: not in the article:', ', '.join(M))
    print(len(S), 'stories')
