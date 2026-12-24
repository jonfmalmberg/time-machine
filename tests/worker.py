#!/usr/bin/env python3
"""The Worker, from outside: playlists, the agent connection, shared links. Needs the site running (tests/run.py starts it).

    python3 tests/worker.py [address]      default http://localhost:8787

Against a deployed address it also proves the model answers, because the model is not there locally."""

import concurrent.futures, json, re, sys, time, urllib.error, urllib.request

B = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8787').rstrip('/')
LOCAL = 'localhost' in B or '127.0.0.1' in B
n = bad = 0


def ok(what, yes, got=''):
    global n, bad
    n += 1
    if not yes:
        bad += 1
        print('FAIL', what, '|', str(got)[:500])


def call(path, body=None, h={}, method=None):
    r = urllib.request.Request(
        B + path,
        data=json.dumps(body).encode() if body is not None else None,
        method=method,
        headers={
            'Content-Type': 'application/json',
            'Accept': 'application/json, text/event-stream',
            'User-Agent': 'wmtm-test/2.0',
            **h,
        },
    )
    try:
        x = urllib.request.urlopen(r, timeout=95)
        s, t, H = x.status, x.read().decode(), x.headers
    except urllib.error.HTTPError as e:
        s, t, H = e.code, e.read().decode(), e.headers
    try:
        return s, json.loads(t), H
    except ValueError:
        return s, t, H


def rpc(m, p={}, new=True, h={}):
    if new:
        p = {
            **p,
            '_meta': {
                'io.modelcontextprotocol/protocolVersion': '2026-07-28',
                'io.modelcontextprotocol/clientInfo': {'name': 'test', 'title': 'Test agent', 'version': '1'},
                'io.modelcontextprotocol/clientCapabilities': {},
            },
        }
        h = {
            'MCP-Protocol-Version': '2026-07-28',
            'Mcp-Method': m,
            **({'Mcp-Name': p['name']} if 'name' in p else {}),
            **h,
        }
    return call('/mcp', {'jsonrpc': '2.0', 'id': 1, 'method': m, 'params': p}, h)


def tool(name, **a):
    s, r, _ = rpc('tools/call', {'name': name, 'arguments': a})
    return (r['result']['content'][0]['text'], r['result']) if isinstance(r, dict) and 'result' in r else (str(r), {})


s, r, _ = call('/api/health')
ok('health', s == 200 and r['ok'], r)
DATA = r['data']
s, r, H = call('/d/' + DATA + '/core.json')
ok(
    'the start file is there and may be kept',
    s == 200 and len(r['countries']) > 200 and 'immutable' in (H.get('Cache-Control') or ''),
    H.get('Cache-Control'),
)
# ---- shared links say what they lead to ----
for path, want in (
    ('/', 'World Music Time Machine'),
    ('/place/BR/1972', 'Brazil, 1972'),
    ('/genre/bossa', 'Bossa nova'),
    ('/history', 'How music moved'),
    ('/history/china', 'told from China'),
    ('/history/africa', 'told from Africa'),
    ('/nothing/here', 'World Music Time Machine'),
):
    s, t, _ = call(path)
    m = re.search(r'<title>(.*?)</title>', t)
    ok('title of ' + path, s == 200 and want in (m[1] if m else ''), m and m[1])
    ok('picture of ' + path, re.search(r'og:image" content="https?://', t), re.findall(r'og:image[^>]*', t))
s, t, H = call('/no-such-file.png')
ok('a missing file is not the page', s == 404, s)
s, t, H = call('/d/' + DATA + '/no-such.json')
ok('a missing file is not remembered', s == 404 and H.get('Cache-Control') == 'no-store', (s, H.get('Cache-Control')))
s, t, H = call('/p/aaaaaaaaaaaa')
ok('search engines leave playlists alone', 'noindex' in (H.get('X-Robots-Tag') or ''), H.get('X-Robots-Tag'))
# ---- a playlist: made, marked, sent back, deleted ----
s, r, _ = call('/api/rooms', {'text': ''})
ok('an empty request is refused in words', s == 400 and 'should be' in r['error'], r)
s, r, H = call(
    '/api/rooms',
    {'text': 'For my aunt, born 1958 in Lagos, moved to London in 1984', 'by': 'test', 'given': {'length': 20}},
)
ok('a playlist starts', s == 200 and len(r['id']) == 12, r)
ok('open to the player in a chat', H.get('Access-Control-Allow-Origin') == '*')
P = r['id']
for _ in range(110):
    s, d, _ = call('/api/rooms/' + P)
    if d['state'] == 'ready':
        break
    time.sleep(1)
ok('it is made', d['state'] == 'ready' and 17 <= len(d['songs']) <= 23, (d['state'], len(d['songs'])))
ok('in both places', {'NG', 'GB'} <= {c['place'] for c in d['chapters']}, d['chapters'])
ok('no song twice', len({x['id'] for x in d['songs']}) == len(d['songs']))
ok('she was understood', d['brief'].get('born') == 1958, d['brief'])
if not LOCAL:
    ok('the model read it, not the rules', d['brief'].get('model') is True, d['log'][-1])
a, b = d['songs'][0]['id'], d['songs'][1]['id']
call(f'/api/rooms/{P}/mark', {'id': a, 'v': 1})
s, r, _ = call(f'/api/rooms/{P}/mark', {'id': b, 'v': -1, 'note': 'too slow'})
ok('a verdict is kept', r.get('v') == -1 and r.get('note') == 'too slow', r)
s, r, _ = call(f'/api/rooms/{P}/mark', {'id': 'nope', 'v': 1})
ok('a verdict on no song does nothing', r == {}, r)
call(f'/api/rooms/{P}/review', {'text': 'More highlife please'})
for _ in range(110):
    s, d, _ = call('/api/rooms/' + P)
    if d['state'] == 'ready' and d['rev'] > 1:
        break
    time.sleep(1)
I = [x['id'] for x in d['songs']]
ok(
    'sent back and changed',
    d['rev'] == 2 and a in I and b not in I and any(x.get('fresh') for x in d['songs']),
    (d['rev'], d['log'][-1]),
)
had = I + [g['id'] for g in d['gone']]
s, r, _ = call(f'/api/rooms/{P}', method='DELETE')
s, r, _ = call('/api/rooms/' + P)
ok('deleted means gone', s == 404, s)
# ---- a list that follows no life, and one put in order by hand ----
s, r, _ = call('/api/rooms', {'text': 'A rainy Sunday morning with coffee', 'by': 'test', 'given': {'length': 14}})
P = r['id']
for _ in range(110):
    s, d, _ = call('/api/rooms/' + P)
    if d['state'] == 'ready':
        break
    time.sleep(1)
ok('a mood is enough', d['state'] == 'ready' and 12 <= len(d['songs']) <= 15, (d['state'], len(d['songs'])))
ok('and nobody is given a life', not any(c.get('place') for c in d['chapters']), d['chapters'])
ok('every song says why it is there', all(x.get('why') for x in d['songs']), [x.get('why') for x in d['songs']])
I = [x['id'] for x in d['songs']]
C = d['chapters']
lay = [
    {'id': '', 'title': 'New first', 'songs': [I[-1], I[0]]},
    *({'id': c['id'], 'title': c['title'], 'songs': [x['id'] for x in d['songs'] if x['ch'] == c['id']]} for c in C),
    {'id': '', 'title': 'Empty', 'songs': []},
]
s, r, _ = call(f'/api/rooms/{P}/edit', {'layout': lay})
s, d, _ = call('/api/rooms/' + P)
J = [x['id'] for x in d['songs']]
ok('the order sent is the order kept', J == [I[-1], I[0], *I[1:-1]], (I, J))
ok(
    'a new section stands where it was put, and an empty one stays',
    [c['title'] for c in d['chapters']] == ['New first', *(c['title'] for c in C), 'Empty'],
    d['chapters'],
)
s, r, _ = call(f'/api/rooms/{P}/edit', {'layout': [{'id': C[0]['id'], 'title': 'One', 'songs': J[::-1][:3]}]})
s, d, _ = call('/api/rooms/' + P)
ok('an order that forgets songs loses none', sorted(x['id'] for x in d['songs']) == sorted(I), len(d['songs']))
s, r, _ = call(f'/api/rooms/{P}/flow', {})
for _ in range(110):
    s, d, _ = call('/api/rooms/' + P)
    if d['state'] == 'ready':
        break
    time.sleep(1)
ok('the best flow moves songs and changes none', sorted(x['id'] for x in d['songs']) == sorted(I), len(d['songs']))
ok('and says what it did', d['log'][-1]['by'] == 'house' and len(d['log'][-1]['text']) > 20, d['log'][-1])
call(f'/api/rooms/{P}', method='DELETE')
# ---- the same again with new songs, and a playlist brought from elsewhere ----
s, r, _ = call(
    '/api/rooms',
    {
        'text': 'For my aunt, born 1958 in Lagos, moved to London in 1984',
        'by': 'test',
        'given': {'length': 20, 'skip': had, 'likes': {'artists': ['Sade'], 'genres': ['soul']}},
    },
)
P = r['id']
for _ in range(110):
    s, d, _ = call('/api/rooms/' + P)
    if d['state'] == 'ready':
        break
    time.sleep(1)
ok(
    'another one has none of the songs already offered',
    len(d['songs']) >= 17 and not set(had) & {x['id'] for x in d['songs']},
    set(had) & {x['id'] for x in d['songs']},
)
call(f'/api/rooms/{P}', method='DELETE')
s, r, _ = call(
    '/api/rooms',
    {
        'title': 'Pasted',
        'by': 'test',
        'songs': [
            'Eric Clapton - Layla',
            'Rayando el sol - Maná',
            'ABBA - Dancing Queen',
            'Los Prisioneros - El baile de los que sobran',
            'Nobody Real - Not A Song At All Xyz',
        ],
    },
)
P = r['id']
ok(
    'a pasted playlist is found, in either order',
    len(r['doc']['songs']) == 4 and len(r['miss']) == 1,
    (r['miss'], [x['s'][1:3] for x in r['doc']['songs']]),
)
call(f'/api/rooms/{P}/mark', {'id': r['doc']['songs'][2]['id'], 'v': -1})
call(f'/api/rooms/{P}/review', {'text': ''})
for _ in range(110):
    s, d, _ = call('/api/rooms/' + P)
    if d['state'] == 'ready' and d['rev'] > 1:
        break
    time.sleep(1)
ok(
    'and the agent can improve it',
    d['rev'] == 2 and len(d['songs']) == 4 and any(x.get('fresh') for x in d['songs']),
    (d['rev'], d['log'][-1]),
)
call(f'/api/rooms/{P}', method='DELETE')
s, r, _ = call('/api/rooms/aaaaaaaaaaaa')
ok('no such playlist', s == 404, s)
# ---- the agent connection, new protocol and old ----
s, r, _ = rpc('server/discover')
ok('discover', '2026-07-28' in r['result']['supportedVersions'], r)
s, r, _ = rpc(
    'initialize',
    {'protocolVersion': '2025-06-18', 'capabilities': {}, 'clientInfo': {'name': 'x', 'version': '1'}},
    new=False,
)
ok('initialize', r['result']['protocolVersion'] == '2025-06-18', r)
s, r, _ = call('/mcp', {'jsonrpc': '2.0', 'method': 'notifications/initialized'})
ok('a notice needs no answer', s == 202, s)
s, r, _ = rpc('tools/list', new=False)
T = {t['name'] for t in r['result']['tools']}
ok('ten tools', len(T) == 10, T)
s, r, _ = rpc('nope')
ok('unknown method', r['error']['code'] == -32601, r)
s, r, _ = call(
    '/mcp',
    {
        'jsonrpc': '2.0',
        'id': 3,
        'method': 'tools/list',
        'params': {'_meta': {'io.modelcontextprotocol/protocolVersion': '1900-01-01'}},
    },
)
ok('unknown version', r['error']['code'] == -32022, r)
s, r, _ = call('/mcp')
ok('a person at the address is told where to go', s == 405 and '/connect' in str(r), r)
t, _ = tool('songs_from', place='Chile', **{'from': 1998, 'to': 2003}, limit=14)
ok('songs from Chile', len(re.findall(r'^\w{8,} \|', t, re.M)) >= 10, t)
t, _ = tool('songs_from', place='Atlantis', **{'from': 1980})
ok('a place that is not one', 'No country' in t, t)
for q in ('teresa teng', 'dancing queen abba', 'plastic love'):
    t, _ = tool('search_library', query=q)
    ok('search ' + q, ' | ' in t, t)
names = """The Weeknd;Miles Davis;ABBA;Fairuz;Umm Kulthum;Teresa Teng;Jay Chou;Bob Marley;Fela Kuti;Miriam Makeba;Youssou N'Dour
Cesária Évora;Caetano Veloso;Elis Regina;Victor Jara;Violeta Parra;Mercedes Sosa;Celia Cruz;Rubén Blades;Juan Gabriel;Shakira
Édith Piaf;Jacques Brel;Amália Rodrigues;Paco de Lucía;Kraftwerk;Nena;Goran Bregović;Vladimir Vysotsky;Sezen Aksu;Googoosh
Lata Mangeshkar;Asha Bhosle;Nusrat Fateh Ali Khan;BTS;Hikaru Utada;Kyu Sakamoto;Oscar Peterson;Joni Mitchell;Drake""".replace(
    '\n', ';'
).split(';')
with concurrent.futures.ThreadPoolExecutor(40) as E:
    R = list(E.map(lambda q: tool('search_library', query=q, limit=8)[0], names))
no = [(q, t[:80]) for q, t in zip(names, R) if ' | ' not in t]
ok('forty searches sent at once all get their answer', len(names) == 40 and not no, no)
t, _ = tool('search_library', queries=[*names[:38], 'zzz qqq xxx'])
ok(
    'or in one call, with what is not there said for each',
    t.count('\n# ') == 38 and t.count('not in the library') == 1 and t.count(' | ') > 200,
    [x[:60] for x in t.split('\n\n') if ' | ' not in x],
)
t, _ = tool('search_library', query='zzz qqq xxx')
ok('nothing found is said only when that is so', 'Nothing found' in t, t)
t, _ = tool('about', genre='fado')
ok('about fado', 'Portugal' in t or 'Lisbon' in t, t)
t, _ = tool('about', place='Kenya')
ok('about Kenya', '1970s' in t, t)
t, _ = tool(
    'draft_playlist',
    born=1995,
    legs=[{'place': 'China', 'from': 1995, 'to': 2022}, {'place': 'Canada', 'from': 2023}],
    length=12,
)
ok('a draft', t.count(' | ') >= 18, t)
t, _ = tool('songs_from', genre='Bossa nova', to=1969, limit=20)
ok('a genre from anywhere', t.count(' | ') >= 20 and 'from anywhere' in t, t)
t, _ = tool('songs_from', limit=5)
ok('neither place nor genre is said', 'Give a place' in t, t)
t, _ = tool(
    'draft_playlist',
    length=16,
    sections=[
        {'title': 'Food', 'genres': ['Bossa nova', 'Soul'], 'share': 2, 'songs': ['Bill Withers - Lovely Day']},
        {'title': 'Dancing', 'genres': ['Disco'], 'from': 1975, 'to': 1983},
    ],
)
ok(
    'a draft for an evening, section by section',
    '## Food' in t and '## Dancing' in t and 'Lovely Day' in t and t.count(' | ') >= 14,
    t,
)
t, r = tool(
    'start_playlist',
    title='Test',
    about='A test.',
    chapters=[
        {
            'title': 'Vancouver',
            'place': 'Canada',
            'from': 1985,
            'to': 1997,
            'songs': [
                {'song': "Bryan Adams - Summer of '69", 'why': 'First car'},
                {'song': 'Sarah McLachlan - Building a Mystery'},
                {'song': 'Nobody Real - Not A Song At All Xyz'},
            ],
        },
        {
            'title': 'Antofagasta',
            'place': 'Chile',
            'from': 1998,
            'to': 2003,
            'songs': [{'song': 'Los Prisioneros - El baile de los que sobran'}],
        },
    ],
)
ok('an agent makes a playlist', 'with 3 songs' in t and 'Not A Song' in t.split('Not found')[-1], t)
ok('and the chat can show it', len(r.get('structuredContent', {}).get('playlist', {}).get('songs', [])) == 3)
P = re.search(r'Playlist id: (\w+)', t)[1]
t, _ = tool('wait_for_review', playlist=P, seconds=1)
ok('nothing has come back yet', 'Nothing has come back' in t, t)
s, d, _ = call('/api/rooms/' + P)
x = [q['id'] for q in d['songs']]
call(f'/api/rooms/{P}/mark', {'id': x[0], 'v': -1, 'note': 'too loud'})
call(f'/api/rooms/{P}/review', {'text': 'More from Chile'})
t, _ = tool('wait_for_review', playlist=P, seconds=5)
ok('the verdict reaches the agent', 'REJECTED' in t and 'too loud' in t and 'More from Chile' in t, t)
t, _ = tool(
    'edit_playlist',
    playlist=P,
    say='One out, one in.',
    remove=[x[0]],
    add=[{'song': 'Los Tres - Déjate caer', 'chapter': 'c2'}],
)
ok('the agent edits', 'Version 2 has 3 songs' in t, t)
t, _ = tool('export_playlist', playlist=P, format='spotify')
ok('export', 'El baile de los que sobran' in t, t)
t, _ = tool('export_playlist', playlist=P)
ok(
    'one line for each song, as it is by itself',
    len(t.split('\n')) == 3 and 'Los Prisioneros - El baile de los que sobran' in t.split('\n'),
    t,
)
t, _ = tool(
    'edit_playlist',
    playlist=P,
    say='Chile first.',
    layout=[
        {'id': 'c2', 'title': 'Antofagasta', 'songs': [q['id'] for q in d['songs'] if q['ch'] == 'c2']},
        {'id': 'c1', 'title': 'Vancouver', 'songs': [q['id'] for q in d['songs'] if q['ch'] == 'c1']},
    ],
)
s, d, _ = call('/api/rooms/' + P)
ok('an agent puts it in another order', [c['id'] for c in d['chapters']] == ['c2', 'c1'], d['chapters'])
t, _ = tool('read_playlist', playlist='zzzzzzzzzzzz')
ok('no such playlist for an agent', 'No playlist' in t, t)
s, r, _ = rpc('resources/read', {'uri': 'ui://time-machine/playlist.html'})
c = r['result']['contents'][0]
ok(
    'the player for the chat',
    'ui/initialize' in c['text'] and '__ORIGIN__' not in c['text'] and c['mimeType'].endswith('mcp-app'),
    c['text'][:80],
)
call(f'/api/rooms/{P}', method='DELETE')
# ---- a phone cannot ask Apple itself, so the site does ----
s, r, _ = call('/api/sound?t=&a=x')
ok('a sound for no song is refused in words', s == 400 and 'song' in r['error'], r)
s, r, H = call('/api/sound?t=Dancing%20Queen&a=ABBA&c=SE')
ok(
    'half a minute of a song that has no sound here',
    s == 503 or re.match(r'https://(audio-ssl\.itunes\.apple\.com|[\w-]+\.dzcdn\.net)/', r.get('url', '')),
    (s, r),
)
if s == 503:
    print('note: neither Apple nor Deezer answered for /api/sound')
s, r, H = call('/api/find?q=vulindlela')
ok(
    'the server searches the whole library, also for a word written together',
    r['songs'] and r['songs'][0][1] == 'Vuli Ndlela',
    r,
)
s, r, H = call('/api/sound?t=Not%20A%20Song%20At%20All%20Xyz&a=Nobody%20Real')
ok('no such song is said', s in (200, 503) and (s == 503 or r == {'none': True}), (s, r))
s, r, H = call('/api/now/jp')
ok("today's chart", s == 200 and (LOCAL or len(r['songs']) >= 20), r)  # Apple's feed may be out of reach locally
print(f'{n - bad} of {n} Worker checks passed')
sys.exit(1 if bad else 0)
