#!/usr/bin/env python3
"""The Worker, from outside: playlists, the agent connection, shared links. Needs the site running (tests/run.py starts it).

    python3 tests/worker.py [address] [accounts] [model]      default http://localhost:8787

Against a deployed address it also proves the model answers, because the model is not there locally. `accounts` is the address of the
stand-in for the accounts database that the site was started with (tests/stand/accounts.py), and `model` says that it was started with one
for the model (tests/stand/model.py); without them those checks are left out."""

import base64, concurrent.futures, glob, hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

B = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8787').rstrip('/')
LOCAL = 'localhost' in B or '127.0.0.1' in B
DB = sys.argv[2] if len(sys.argv) > 2 else ''
MODEL = len(sys.argv) > 3
OWNER, MEMBER = ('00000000-0000-0000-0000-00000000000' + x for x in 'ab')
n = bad = 0


def ok(what, yes, got=''):
    global n, bad
    n += 1
    if not yes:
        bad += 1
        print('FAIL', what, '|', str(got)[:500])


KEYS = {}  # playlist -> the key its maker holds; sent along by itself


def call(path, body=None, h={}, method=None, again=8):
    m = re.match(r'/api/rooms/(\w{12})', path)
    if m and m[1] in KEYS and 'X-Key' not in h:
        h = {**h, 'X-Key': KEYS[m[1]]}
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
        j = json.loads(t)
    except ValueError:
        return s, t, H
    if (
        s == 429 and path == '/api/rooms' and again
    ):  # twelve new playlists a minute are allowed, and these checks make more
        time.sleep(8)
        return call(path, body, h, method, again - 1)
    if isinstance(j, dict) and j.get('id') and j.get('key'):
        KEYS[j['id']] = j['key']
    return s, j, H


def call_form(path, a):
    """As a program asks for its keys: a form, not JSON."""
    r = urllib.request.Request(
        B + path, data=urllib.parse.urlencode(a).encode(), headers={'User-Agent': 'wmtm-test/2.0'}
    )
    try:
        x = urllib.request.urlopen(r, timeout=30)
        return x.status, json.loads(x.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())


def account(path, who='', body=None, method=None):
    """Asks the accounts database itself, as a person or as a visitor."""
    r = urllib.request.Request(
        DB + '/rest/v1/' + path,
        data=json.dumps(body).encode() if body is not None else None,
        method=method,
        headers={'Content-Type': 'application/json', **({'Authorization': 'Bearer user:' + who} if who else {})},
    )
    try:
        return json.loads(urllib.request.urlopen(r, timeout=20).read() or b'null')
    except urllib.error.HTTPError as e:
        return {'status': e.code, **json.loads(e.read() or b'{}')}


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


def tool(name, _as='', **a):
    s, r, _ = rpc('tools/call', {'name': name, 'arguments': a}, h={'Authorization': 'Bearer ' + _as} if _as else {})
    return (r['result']['content'][0]['text'], r['result']) if isinstance(r, dict) and 'result' in r else (str(r), {})


def made(t):
    """The playlist an agent has just made: its id, whose key is noted, and the whole id as the agent has it."""
    m = re.search(r'Playlist id: ((\w{12})#(\w{16}))', t)
    KEYS[m[2]] = m[3]
    return m[2], m[1]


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
    {
        'text': 'For my aunt, born 1958 in Lagos, moved to London in 1984. She loves the Carpenters and Zzqx Qqxz.',
        'by': 'test',
        'given': {'length': 20},
    },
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
ok('the band she loves is in it', any('Carpenters' in x['s'][2] for x in d['songs']), [x['s'][2] for x in d['songs']])
ok('and it says whom the library does not have', 'nothing by Zzqx Qqxz' in d['log'][-1]['text'], d['log'][-1])
if not LOCAL:
    ok('the model read it, not the rules', d['brief'].get('model') is True, d['log'][-1])
a, b = d['songs'][0]['id'], d['songs'][1]['id']
call(f'/api/rooms/{P}/mark', {'id': a, 'v': 1})
s, r, _ = call(f'/api/rooms/{P}/mark', {'id': b, 'v': -1, 'note': 'too slow'})
ok('a verdict is kept', r.get('v') == -1 and r.get('note') == 'too slow', r)
s, r, _ = call(f'/api/rooms/{P}/mark', {'id': 'nope', 'v': 1})
ok('a verdict on no song does nothing', r == {}, r)
call(f'/api/rooms/{P}/review', {'text': 'More Ghanaian highlife please, nothing from the nineties, and where is ABBA?'})
for _ in range(110):
    s, d, _ = call('/api/rooms/' + P)
    if d['state'] == 'ready' and d['rev'] > 1:
        break
    time.sleep(1)
I = [x['id'] for x in d['songs']]
new = [x for x in d['songs'] if x.get('fresh')]
ok(
    'what the message asks for more of comes in',
    sum(x['s'][11] == 'GH' and any('highlife' in g for g in x['s'][5]) for x in new) >= 3,
    [(x['s'][1], x['s'][2], x['s'][4], x['s'][5], x['s'][11]) for x in new],
)
ok('and whom it calls by name', sum('ABBA' in x['s'][2] for x in new) == 2, [x['s'][2] for x in new])
ok('and nothing new from the years it does not want', not any(1990 <= x['s'][4] <= 1999 for x in new), new)
ok(
    'sent back and changed',
    d['rev'] == 2 and a in I and b not in I and any(x.get('fresh') for x in d['songs']),
    (d['rev'], d['log'][-1]),
)
had = I + [g['id'] for g in d['gone']]
s, r, _ = call(f'/api/rooms/{P}', method='DELETE')
s, r, _ = call('/api/rooms/' + P)
ok('deleted means gone', s == 404, s)
# ---- the first round by ear ----
LIFE = {
    'born': 1945,
    'legs': [
        {'place': 'CL', 'city': 'Santiago', 'from': 1945, 'to': 1973},
        {'place': 'SE', 'city': 'Stockholm', 'from': 1973, 'to': 1995},
    ],
}
folk = lambda L: [x for x in L if any('nuevacancion' in g for g in x['s'][5])]
s, r, _ = call('/api/ear', LIFE)
S = r.get('stages', [])
Q = [x for c in S for x in c['songs']]
ok(
    'every stage of a life has songs to ask about',
    s == 200 and 4 <= len(S) <= 7 and all(len(c['songs']) == 8 for c in S) and S[0]['from'] == 1949,
    [(c['from'], c['to'], len(c['songs'])) for c in S],
)
ok('and none is asked about twice', len({x['s'][0] for x in Q}) == len(Q))
yes = [[x['s'][0], x['y']] for x in folk(Q)]
no = [[x['s'][0], x['y']] for x in Q if x['s'][11] in ('US', 'GB')]
c = next(c for c in S if c['from'] == 1963)  # they were eighteen
s, r, _ = call('/api/ear', {**LIFE, 'stage': c['id'], 'yes': yes, 'no': no, 'seen': [x['s'][0] for x in Q]})
M = r.get('songs', [])
ok('more songs come from around the ones that were theirs', len(M) == 6 and len(folk(M)) >= 3, [x['s'][:6] for x in M])
ok('and none that was shown before', not {x['s'][0] for x in M} & {x['s'][0] for x in Q}, M)
s, r, _ = call('/api/ear', {'born': 1945})
ok('without a place there is nothing to ask', s == 400 and 'lived' in r['error'], r)
T = {}
for k, ear in (('with', {'yes': yes, 'no': no}), ('without', None)):
    s, r, _ = call(
        '/api/rooms',
        {'text': 'A life in songs.', 'by': 'test', 'given': {**LIFE, 'length': 30, **({'ear': ear} if ear else {})}},
    )
    for _ in range(110):
        s, d, _ = call('/api/rooms/' + r['id'])
        if d['state'] == 'ready':
            break
        time.sleep(1)
    T[k] = d
    call(f'/api/rooms/{r["id"]}', method='DELETE')
d = T['with']
at = {x['id']: x for x in d['songs']}
ok(
    'what was theirs by ear is in the list, and kept',
    len(yes) > 2 and all(i in at and d['marks'].get(i, {}).get('v') == 1 for i, _ in yes),
    [i for i, _ in yes if i not in at],
)
ok('what was not theirs is not', not any(i in at for i, _ in no), [i for i, _ in no if i in at])
ok(
    'each in the chapter of its year',
    all(
        c['from'] - 1 <= y <= c['to'] + 1
        for i, y in yes
        for c in d['chapters']
        if i in at and c['id'] == at[i]['ch'] and c['from']
    ),
)
ok(
    'and the rest leans to it',
    (len(folk(d['songs'])) - len(yes)) / (len(d['songs']) - len(yes))
    > len(folk(T['without']['songs'])) / len(T['without']['songs']),
    (len(folk(d['songs'])), len(yes), len(folk(T['without']['songs']))),
)
ok('the agent says so', 'by ear' in d['log'][-1]['text'], d['log'][-1])
# the same for a list that was made from a few words: it is made again in its place
s, r, _ = call('/api/rooms', {'text': 'For Rosa, born 1945 in Santiago, moved to Stockholm in 1973', 'by': 'test'})
P = r['id']


def when_ready(p, rev=1):
    for _ in range(110):
        d = call('/api/rooms/' + p)[1]
        if d['state'] == 'ready' and d['rev'] >= rev:
            return d
        time.sleep(1)
    return d


d = when_ready(P)
call(f'/api/rooms/{P}/edit', {'title': 'Mine to name'})
s, r, _ = call(f'/api/rooms/{P}/ear', {'yes': yes, 'no': no}, h={'X-Key': 'x' * 16})
ok('nobody but its maker answers for a list', s == 403, (s, r))
call(f'/api/rooms/{P}/ear', {'yes': yes, 'no': no})
d = when_ready(P, 2)
at = {x['id'] for x in d['songs']}
ok(
    'a list made from words is made again from what was said by ear',
    d['rev'] == 2 and all(i in at for i, _ in yes) and not any(i in at for i, _ in no) and len(at) >= 20,
    (d['rev'], len(at), [i for i, _ in yes if i not in at], [i for i, _ in no if i in at]),
)
ok('it keeps its name, and says why', d['title'] == 'Mine to name' and 'By ear' in d['log'][-2]['text'], d['log'][-2:])
ok('what was said is told in short', [x[:2] for x in d['brief']['ear']['yes']] == yes, d['brief'].get('ear'))
t = tool('read_playlist', playlist=f'{P}#{KEYS[P]}')[0]
ok('and to an agent in words', 'Theirs, with the year they heard it' in t and 'KEPT' in t, t[:600])
# ---- a playlist that two people make, each on a device of their own ----
JON = {
    'me': 'jon-secret-1',
    'name': 'Jon',
    'born': 1995,
    'legs': [{'place': 'CA', 'city': 'Vancouver', 'from': 1995, 'to': 2026}],
}
ANA = {
    'me': 'ana-secret-1',
    'name': 'Ana',
    'born': 1993,
    'legs': [{'place': 'CL', 'city': 'Santiago', 'from': 1993, 'to': 2026}],
}
NOBODY = {'X-Key': ''}  # whoever only has the link
s, r, _ = call('/api/ear', {k: JON[k] for k in ('born', 'legs')})
Q = [x for c in r['stages'] for x in c['songs']]
mine = {'yes': [[x['s'][0], x['y']] for x in Q[::3]], 'no': [[x['s'][0], x['y']] for x in Q[1::6]]}
s, r, _ = call('/api/rooms', {'kind': 'both', **JON, 'ear': mine})
P, seen = r['id'], json.dumps(r['doc'])
ok(
    'one of them starts a list',
    s == 200 and r['doc']['state'] == 'gather' and r['doc']['with'] == [{'name': 'Jon', 'n': len(mine['yes'])}],
    r,
)
ok(
    'and says neither which songs nor when they were born',
    '1995' not in seen and JON['me'] not in seen and Q[0]['s'][0] not in seen,
    seen,
)
s, r, _ = call('/api/rooms', {'kind': 'both', 'name': 'Jon'})
ok('nobody starts one without a place', s == 400 and 'lived' in r['error'], r)
s, d, _ = call('/api/rooms/' + P, h=NOBODY)
ok('whoever has the link may take part', s == 200 and d['may'] == 2 and d['state'] == 'gather', (s, d))
call(f'/api/rooms/{P}/together', {})
ok('one alone gets no list', call('/api/rooms/' + P)[1]['state'] == 'gather')
call(f'/api/rooms/{P}/edit', {'add': [{'song': 'ABBA - Waterloo'}]})
ok('and nothing is put into it before', not call('/api/rooms/' + P)[1]['songs'])
t = tool('read_playlist', playlist=f'{P}#{KEYS[P]}')[0]
ok('an agent is told to wait', 'making this one together' in t and '1995' not in t, t)
s, r, _ = call(f'/api/rooms/{P}/round', {k: ANA[k] for k in ('me', 'born', 'legs')}, h=NOBODY)
R = [x for c in r['stages'] for x in c['songs']]
theirs = {i for i, _ in mine['yes']}
ok(
    "the other is asked about some of the first one's songs, unmarked",
    2 <= sum(x['s'][0] in theirs for x in R) <= 2 * len(r['stages']) and all(set(x) == {'s', 'y'} for x in R),
    [x['s'][1] for x in R if x['s'][0] in theirs],
)
ok('in years in which the songs were there', all((x['s'][4] or 0) <= x['y'] for x in R if x['s'][0] in theirs))
also = [x for x in R if x['s'][0] in theirs][:2]
hers = {'yes': [[x['s'][0], x['y']] for x in [*also, *[x for x in R if x['s'][0] not in theirs][::3]]], 'no': []}
call(f'/api/rooms/{P}/enter', {**ANA, 'ear': hers}, h=NOBODY)
call(f'/api/rooms/{P}/enter', {**ANA, 'name': 'Anna', 'ear': hers}, h=NOBODY)
s, d, _ = call('/api/rooms/' + P)
ok('whoever goes through theirs again is in once', [p['name'] for p in d['with']] == ['Jon', 'Anna'], d['with'])
ok('and all see how much they have in common', d['same'] == len(also), (d['same'], len(also)))
call(f'/api/rooms/{P}/together', {}, h=NOBODY)
for _ in range(60):
    s, d, _ = call('/api/rooms/' + P)
    if d['state'] == 'ready':
        break
    time.sleep(0.5)
at, seen = {x['id']: x for x in d['songs']}, json.dumps(d)
ok(
    'the list is made',
    d['state'] == 'ready' and d['title'] == 'Jon and Anna' and 24 <= len(at) <= 38,
    (d['state'], d['title'], len(at)),
)
ok(
    'it begins with what both chose, and that is kept',
    d['chapters'][0]['title'] == 'In common' and all(d['marks'].get(x['s'][0], {}).get('v') == 1 for x in also),
    d['marks'],
)
ok(
    'a line says whose a song was',
    sum('Jon: Vancouver' in x['note'] for x in at.values()) > 5
    and sum('Anna: Santiago' in x['note'] for x in at.values()) > 5,
)
ok('it cost nothing of the allowance', not d.get('cost'), d.get('cost'))
ok('when they were born is not kept', 'secret-1' not in seen and not re.search(r'"(born|two)"', seen), seen[:400])
s, r, _ = call('/api/rooms/' + P, h=NOBODY)
ok(
    'the others read what was said, and may work on it',
    r['may'] == 2 and 'both of you' in r['log'][-1]['text'],
    r['log'],
)
X = next(i for i in at if i not in d['marks'])
call(f'/api/rooms/{P}/mark', {'id': X, 'v': -1, 'by': 'Anna'}, h=NOBODY)
ok('a no says whose it is', call('/api/rooms/' + P)[1]['marks'][X].get('by') == 'Anna')
call(f'/api/rooms/{P}/enter', {**ANA, 'me': 'too-late-now', 'name': 'Zoe', 'ear': hers}, h=NOBODY)
ok('nobody comes in afterwards', 'Zoe' not in json.dumps(call('/api/rooms/' + P)[1]))
call(f'/api/rooms/{P}', method='DELETE')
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
# ---- artists as an example of what is wanted, and as what is wanted ----


def ready(text, n):
    r = call('/api/rooms', {'text': text, 'by': 'test', 'given': {'length': n}})[1]
    for _ in range(110):
        d = call('/api/rooms/' + r['id'])[1]
        if d['state'] == 'ready':
            break
        time.sleep(1)
    call('/api/rooms/' + r['id'], method='DELETE')
    return d, [x['s'][2] for x in d['songs']]


d, W = ready('music like the smiths for a rainy day', 20)
ok('music like somebody is that of others too', 1 <= sum('The Smiths' in w for w in W) <= 3 and len(set(W)) > 9, W)
ok('and is called so', d['title'] == 'Music like The Smiths', d['title'])
d, W = ready('Songs that feel like Dreams by Fleetwood Mac, from anywhere in the world.', 16)
ok(
    'a song as the example',
    d['title'] == 'Songs like Dreams' and len(set(W)) > 7 and 'DREAMS COME TRUE' not in W,
    (d['title'], W),
)
d, W = ready('Songs by Simon & Garfunkel and ABBA', 16)
ok('songs by two artists are theirs alone', {'ABBA', 'Simon & Garfunkel'} == set(W) and len(W) >= 14, W)
Y = [x['s'][4] for x in d['songs'] if x['s'][4]]
ok('in the order they came out', Y == sorted(Y), Y)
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
# ---- the same with a model that answers as models do, mistakes included ----


def settled(p, rev=1):
    for _ in range(110):
        d = call('/api/rooms/' + p)[1]
        if d['state'] == 'ready' and d['rev'] >= rev:
            return d
        time.sleep(1)
    return d


def names(L):
    return [(x['s'][1], x['s'][2], x['s'][4], x.get('why')) for x in L]


if MODEL:
    P = call(
        '/api/rooms',
        {
            'text': 'For my aunt, born 1955 in Manila, moved to Toronto in 1979. (robot)',
            'by': 't',
            'given': {'length': 24},
        },
    )[1]['id']
    d = settled(P)
    L = d['songs']
    ok('a life read by the model', d['brief'].get('model') is True and 21 <= len(L) <= 27, (d['brief'], len(L)))
    ok('its words are said', 'I took Toronto to be home' in d['log'][-1]['text'], d['log'][-1])
    ok('no song twice, whatever it picked', len({x['id'] for x in L}) == len(L))
    ok('what it cost is kept', d.get('cost', 0) > 50, d.get('cost'))
    out = [x['id'] for x in L[:3]]
    for i in out:
        call(f'/api/rooms/{P}/mark', {'id': i, 'v': -1})
    call(
        f'/api/rooms/{P}/review',
        {
            'text': 'More Filipino love songs from the seventies please, and where are the Eraserheads? Nothing more from the eighties.'
        },
    )
    d = settled(P, 2)
    new = [x for x in d['songs'] if x.get('fresh')]
    home = [x for x in new if x['s'][11] == 'PH' and x['y'] in range(1969, 1981)]
    band = [x for x in new if 'Eraserheads' in x['s'][2]]
    ok('a review gets what it asks for', len(home) >= 3 and len(band) == 2, names(new))
    ok('and little else', len(new) - len(home) - len(band) <= 3, names(new))
    ok('none of it from the years it does not want', not any(1980 <= x['s'][4] <= 1989 for x in new), names(new))
    ok('what was rejected is gone', not {*out} & {x['id'] for x in d['songs']})
    ok('and it says so', d['log'][-1]['text'].startswith('You want more Filipino love songs. 3 out.'), d['log'][-1])
    call(f'/api/rooms/{P}', method='DELETE')
    P = call(
        '/api/rooms', {'text': 'Friends over for dinner, then dancing (robot)', 'by': 't', 'given': {'length': 20}}
    )[1]['id']
    d = settled(P)
    A, Z = ([x for x in d['songs'] if x['ch'] == c['id']] for c in d['chapters'])
    ok('an occasion planned by the model', [len(A), len(Z)] == [10, 10], (len(A), len(Z), d['chapters']))
    ok('songs it thought of are in when they exist', any('Good Times' in x['s'][1] for x in Z), names(Z))
    ok('and not where they do not fit', not any('More Than Words' in x['s'][1] for x in Z), names(Z))
    ok('nobody hears its instructions', 'section' not in d['log'][-1]['text'], d['log'][-1])
    # a list is made in the order that flows best, so it is turned round first
    back = [
        {'id': c['id'], 'title': c['title'], 'songs': [x['id'] for x in d['songs'] if x['ch'] == c['id']][::-1]}
        for c in d['chapters']
    ]
    call(f'/api/rooms/{P}/edit', {'layout': back})
    I = [k for c in back for k in c['songs']]
    call(f'/api/rooms/{P}/flow', {})
    time.sleep(1)
    d = settled(P)
    ok(
        'it puts them in another order and loses none',
        sorted(x['id'] for x in d['songs']) == sorted(I),
        len(d['songs']),
    )
    ok('which is the one it gave', [x['id'] for x in d['songs']] != I, d['log'][-1])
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
ok('Claude hands the whole guide on: it cuts after 4,096 letters', len(r['result']['instructions']) <= 4096)
s, r, _ = call('/mcp', {'jsonrpc': '2.0', 'method': 'notifications/initialized'})
ok('a notice needs no answer', s == 202, s)
s, r, _ = rpc('tools/list', new=False)
T = {t['name'] for t in r['result']['tools']}
ok('sixteen tools', len(T) == 16, T)
long = {t['name']: len(t['description']) for t in r['result']['tools'] if len(t['description']) > 1024}
ok('no tool needs more than a paragraph', not long, long)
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
t, _ = tool('songs_from', place='Sweden', list='made_there', limit=30, **{'from': 1975, 'to': 1985})
ok('an assistant learns which songs a country loves', 'Loved in Sweden' in t, t[:300])
t, _ = tool('songs_from', place='Atlantis', **{'from': 1980})
ok('a place that is not one', 'No country' in t, t)
for q in ('teresa teng', 'dancing queen abba', 'plastic love'):
    t, _ = tool('search_library', query=q)
    ok('search ' + q, ' | ' in t, t)
t, _ = tool(
    'search_library', queries=['The Pixies - Where Is My Mind?', 'The Eurythmics - Sweet Dreams', 'the carpenters']
)
ok(
    'a "The" that the band does not have is no hindrance',
    all(x in t for x in ('– Pixies', '– Eurythmics', 'Close to You – Carpenters')) and 'not in the library' not in t,
    t,
)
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
t, _ = tool(
    'search_library',
    queries=['Schubert Trout Quintet fourth movement', 'ABBA - The dancing queens of summer', 'zzz qqq xxx'],
)
ok(
    'a name nobody has gets the nearest ones there are',
    t.count('The nearest:') == 2
    and 'Franz Schubert' in t
    and '– ABBA' in t
    and t.endswith('# zzz qqq xxx\nnot in the library'),
    t,
)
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
t, _ = tool('songs_from', language='Swedish', to=1985, limit=12, **{'from': 1960})
ok('songs in a language', '12 songs in Swedish' in t and '(SE)' in t and 'Dancing Queen' not in t, t)
t, _ = tool('songs_from', about='trains', limit=30)
ok('songs about something', 'about trains' in t and 'Folsom Prison Blues' in t, t)
t, _ = tool('songs_from', about='New York', language='Spanish', limit=5)
ok('both at once, and an answer when there is little', 'in Spanish about New York' in t, t)
t, _ = tool('songs_from', about='Eurovision', place='Ireland', limit=6)
ok('a kind of song, from one country', t.count(' (IE)') >= 5, t)
t, _ = tool('songs_from', genre='country', by_women=True, limit=12, **{'from': 1965, 'to': 1985})
ok('songs by women in a genre', t.count(' | ') >= 12 and 'Johnny Cash –' not in t and 'Dolly Parton' in t, t)
t, _ = tool('songs_from', language='Klingon')
ok('a language that is none', 'No language called' in t, t)
t, _ = tool('songs_from', played_on='kora', limit=20)
ok('songs played on something', 'Toumani Diabaté' in t and ', kora' in t, t)
t, _ = tool('songs_from', played_on='piano', genre='jazz', limit=10, **{'from': 1955, 'to': 1965})
ok('and in a genre, of some years', t.count(' | ') >= 10 and 'Einaudi' not in t, t)
t, _ = tool('songs_from', played_on='theremin')
ok('an instrument nothing is filed under', 'Choose one of: piano' in t, t)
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
P, W = made(t)
t, _ = tool('wait_for_review', playlist=W, seconds=1)
ok('nothing has come back yet', 'Nothing has come back' in t, t)
s, d, _ = call('/api/rooms/' + P)
x = [q['id'] for q in d['songs']]
call(f'/api/rooms/{P}/mark', {'id': x[0], 'v': -1, 'note': 'too loud'})
call(f'/api/rooms/{P}/review', {'text': 'More from Chile'})
t, _ = tool('wait_for_review', playlist=W, seconds=5)
ok('the verdict reaches the agent', 'REJECTED' in t and 'too loud' in t and 'More from Chile' in t, t)
t, _ = tool(
    'edit_playlist',
    playlist=W,
    say='One out, one in.',
    remove=[x[0]],
    add=[{'song': 'Los Tres - Déjate caer', 'chapter': 'c2'}],
)
ok('the agent edits', 'Version 2 has 3 songs' in t, t)
t, _ = tool('export_playlist', playlist=W, format='spotify')
ok('export', 'El baile de los que sobran' in t, t)
t, _ = tool('export_playlist', playlist=W)
ok(
    'one line for each song, as it is by itself',
    len(t.split('\n')) == 3 and 'Los Prisioneros - El baile de los que sobran' in t.split('\n'),
    t,
)
t, _ = tool(
    'edit_playlist',
    playlist=W,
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
# ---- which recording is meant, and where a song goes ----
A, B1 = (
    'Christina Aguilera - Reflection',
    'Christina Aguilera - Reflection (2020)',
)  # one of the few songs that are here in two recordings
t1, t2 = tool('about', song=A)[0], tool('about', song=B1)[0]
ok(
    'a recording named in brackets is the one that is taken',
    'Reflection (2020)' in t2 and '(2020)' not in t1 and 'Reflection' in t1,
    (t1[:80], t2[:80]),
)
t, r = tool(
    'start_playlist',
    title='Places',
    chapters=[
        {
            'title': 'One',
            'songs': [{'song': x} for x in ('ABBA - Dancing Queen', 'Queen - Bohemian Rhapsody', 'Toto - Africa')],
        },
        {
            'title': 'Two',
            'songs': [{'song': 'Eagles - Hotel California (Live at the Moon 1999)'}, {'song': 'Nena - 99 Luftballons'}],
        },
    ],
)
ok(
    'a recording nobody has is not replaced in silence',
    'only another recording is here' in t or 'Live at the Moon' in t.split('Found by name')[-1],
    t,
)
ok('what a name led to is said', re.search(r'Found by name[^|]*\n\w{10} \| \d{4} \| Dancing Queen – ABBA', t), t)
Q, W = made(t)
row = lambda: [(x['ch'], x['s'][1], x['id']) for x in call('/api/rooms/' + Q)[1]['songs']]
R = row()
one = [x[2] for x in R if x[0] == 'c1']
t, _ = tool(
    'edit_playlist',
    playlist=W,
    say='Two out, two in, each in its place.',
    remove=one[:2],
    add=[
        {'song': 'a-ha - Take On Me', 'after': one[0]},
        {'song': 'Europe - The Final Countdown', 'after': one[1]},
        {'song': 'Roxette - Listen to Your Heart', 'after': one[1]},
        {'song': 'Ace of Base - The Sign', 'after': 'nosuchsong', 'chapter': 'Two'},
        {'song': 'Alphaville - Forever Young', 'after': 'start', 'chapter': 'c2'},
    ],
)
N = [x[1] for x in row()]
ok(
    'a song that replaces another stands where that one stood',
    N[:4] == ['Take On Me', 'The Final Countdown', 'Listen to Your Heart', 'Africa'],
    N,
)
ok('one can be put first in a section', N[4] == 'Forever Young' and N[-1] == 'The Sign', N)
ok('a place that is not there is said', 'there is no song nosuchsong here to follow' in t, t)
ok('and all five are counted as new', '5 of them new' in t, t)
call(f'/api/rooms/{Q}', method='DELETE')
# ---- an agent tells the owner what went wrong ----
if DB:
    t, _ = tool(
        'report_problem',
        kind='wrong_song',
        tool='edit_playlist',
        what=f'Asked for the live one in {B}/p/AAAAbbbb1234 for someone@example.org and got the studio one.',
        wanted='The live one',
    )
    r = account('problems?select=*', OWNER)
    ok('a problem reaches the owner', 'Noted' in t and len(r) == 1 and r[0]['by'] == 'Test agent', (t, r))
    ok('without an address in it', 'AAAA' not in str(r) and 'example.org' not in str(r) and '(playlist)' in str(r), r)
    ok('and nobody else reads it', account('problems?select=*', MEMBER) == [], account('problems?select=*', MEMBER))
s, r, _ = rpc('resources/read', {'uri': 'ui://time-machine/playlist.html'})
c = r['result']['contents'][0]
ok(
    'the player for the chat',
    'ui/initialize' in c['text'] and '__ORIGIN__' not in c['text'] and c['mimeType'].endswith('mcp-app'),
    c['text'][:80],
)
call(f'/api/rooms/{P}', method='DELETE')
# ---- who may do what with a playlist ----
s, r, _ = call('/api/rooms', {'title': 'Private', 'by': 'test', 'songs': ['ABBA - Dancing Queen', 'Toto - Africa']})
P, K = r['id'], r['key']
ok('a playlist has a key, which it does not tell', len(K) == 16 and K not in json.dumps(r['doc']), r['doc'].keys())
none = {'X-Key': ''}
s, d, _ = call('/api/rooms/' + P, h=none)
ok('it is private from the start', s == 403 and 'private' in d['error'] and 'songs' not in d, (s, d))
s, d, _ = call('/api/rooms/' + P, h={'X-Key': 'A' * 16})
ok('a wrong key is no key', s == 403, s)
s, t, _ = call('/p/' + P)
ok(
    'a shared link says only that',
    'A private playlist' in t and 'Dancing' not in t,
    re.findall(r'<title>.*?</title>', t),
)
s, d, _ = call(f'/api/rooms/{P}/share', {'open': 'edit'}, h=none)
ok('nobody else can open it up', s == 403, s)
a = call('/api/rooms/' + P)[1]['songs'][0]['id']
call(f'/api/rooms/{P}/mark', {'id': a, 'v': -1, 'note': 'played at the wedding'})
s, r, _ = call(f'/api/rooms/{P}/share', {'open': 'listen'})
ok('its maker opens it for listening', r == {'key': K, 'open': 'listen', 'bare': False}, r)
s, d, _ = call('/api/rooms/' + P, h=none)
ok(
    'a visitor hears what is left, and reads no comment',
    s == 200 and d['may'] == 1 and len(d['songs']) == 1 and d['marks'] == {} and 'wedding' not in json.dumps(d),
    d,
)
for act, body in (
    ('mark', {'id': a, 'v': 1}),
    ('edit', {'title': 'x'}),
    ('review', {'text': 'x'}),
    ('hand', {'to': 'house'}),
):
    s, d, _ = call(f'/api/rooms/{P}/{act}', body, h=none)
    ok(f'a listener cannot {act}', s == 403, (s, d))
ok('nor delete it', call('/api/rooms/' + P, h=none, method='DELETE')[0] == 403)
call(f'/api/rooms/{P}/share', {'open': 'edit'})
s, d, _ = call(f'/api/rooms/{P}/mark', {'id': a, 'v': 1}, h=none)
ok('someone who may work on it marks a song', s == 200 and d['v'] == 1, d)
s, d, _ = call('/api/rooms/' + P, h=none)
ok('and sees no request and no message', d['may'] == 2 and d['log'] == [] and d['brief'] == {}, d)
ok('but cannot delete it', call('/api/rooms/' + P, h=none, method='DELETE')[0] == 403)
t, _ = tool('read_playlist', playlist=P)
ok('an agent without the key sees it as a visitor does', 'as a visitor does' in t, t)
call(f'/api/rooms/{P}/share', {'open': ''})
t, _ = tool('read_playlist', playlist=P)
ok('closed again, an agent is told to ask for the whole link', 'This playlist is private' in t and '#' in t, t)
t, _ = tool('read_playlist', playlist=f'{B}/p/{P}#{K}')
ok('and with that link it is let in', 'Dancing Queen' in t or 'Africa' in t, t)
call(f'/api/rooms/{P}', method='DELETE')


# ---- a host between the songs ----
s, r, _ = call(
    '/api/rooms',
    {
        'text': 'My dad, born 1960 in Santiago, moved to Vancouver in 1985',
        'by': 'test',
        'given': {'length': 16, 'host': True},
    },
)
P, K = r['id'], r['key']
for _ in range(110):
    d = call('/api/rooms/' + P)[1]
    if d['state'] == 'ready':
        break
    time.sleep(1)
W = [(i, x['talk']) for i, x in enumerate(d['songs']) if x.get('talk')]
ok('the host speaks before the first song', W and W[0][0] == 0 and W[0][1].startswith('This is ' + d['title']), W[:1])
ok('and before some of the others', 3 < len(W) < len(d['songs']) * 0.7, (len(W), len(d['songs'])))
ok('what it says names the song', all(d['songs'][i]['s'][2].split(',')[0].split(' ')[0] in w for i, w in W), W)
ok('nothing that is hard to hear', not re.search(r'kill|tortur|murder|suicid|dead\b', ' '.join(w for _, w in W)), W)
call(
    f'/api/rooms/{P}/edit',
    {'layout': [{**{k: c[k] for k in ('id', 'title')}, 'songs': []} for c in d['chapters'][::-1]]},
)
d = call('/api/rooms/' + P)[1]
ok('in another order it says other things', d['songs'][0].get('talk', '').startswith('This is '), d['songs'][0])
call(f'/api/rooms/{P}/edit', {'talk': [{'id': d['songs'][1]['id'], 'text': 'We danced to this one in the kitchen.'}]})
call(f'/api/rooms/{P}/edit', {'title': 'Kitchen songs'})
e = call('/api/rooms/' + P)[1]
ok(
    'what somebody writes stays, and so does the rest',
    e['songs'][1]['talk'] == 'We danced to this one in the kitchen.' and e['songs'][0]['talk'] == d['songs'][0]['talk'],
    e['songs'][:2],
)
ok('writing words adds no line to the conversation', len(e['log']) == len(d['log']), e['log'][-1])


def recording(who, words, body=None, key=''):
    """Hands in a recording of the words before a song, or, without one, asks for it: (status, what came)."""
    h = {
        'X-Key': key,
        'User-Agent': 'wmtm-test/2.0',
        'Content-Type': 'audio/mpeg',
        'X-Voice': who,
        'X-Seal': seal(words),
    }
    r = urllib.request.Request(f'{B}/api/rooms/{P}/voice/{e["songs"][1]["id"]}', data=body, headers=h)
    try:
        x = urllib.request.urlopen(r, timeout=30)
        return x.status, x.read()
    except urllib.error.HTTPError as x:
        return x.code, x.read()


def seal(t):  # as in src/shared/host.js
    a = 2166136261
    for c in t:
        a = (a ^ ord(c)) * 16777619 & 0xFFFFFFFF
    s = ''
    while a:
        a, d = divmod(a, 36)
        s = '0123456789abcdefghijklmnopqrstuvwxyz'[d] + s
    return s


SOUND, WORDS = b'\xff\xf3' * 900, 'We danced to this one in the kitchen.'
ok('nothing is recorded at first', recording('', '', key=K)[0] == 404)
ok('a recording of other words is not taken', b'false' in recording('af_heart', 'Other words.', SOUND, K)[1])
ok('nor one from somebody without the key', recording('af_heart', WORDS, SOUND)[0] == 403)
ok('one of these words is', b'true' in recording('af_heart', WORDS, SOUND, K)[1])
ok('and comes back as it was', recording('', '', key=K) == (200, SOUND))
ok('the playlist says in whose voice', call('/api/rooms/' + P)[1]['songs'][1].get('rec') == 'af_heart')
call(f'/api/rooms/{P}/share', {'open': 'listen', 'bare': True})
g = call('/api/rooms/' + P, h=none)[1]
ok('shared without the notes, it is shared without the words', 'kitchen.' not in json.dumps(g), g['songs'][1])
call(f'/api/rooms/{P}/share', {'bare': False})
g = call('/api/rooms/' + P, h=none)[1]
ok('otherwise others hear them too', g['songs'][1]['talk'].endswith('kitchen.') and 'host' not in g, g['songs'][1])
ok('and the recording', recording('', '') == (200, SOUND))
call(f'/api/rooms/{P}/edit', {'talk': [{'id': e['songs'][1]['id'], 'text': 'Other words now.'}]})
ok(
    'with other words the old recording is gone',
    recording('', '')[0] == 404 and 'rec' not in call('/api/rooms/' + P)[1]['songs'][1],
)
s, r, _ = call(f'/api/rooms/{P}/host', {'off': True}, h=none)
ok('a listener cannot send the host away', s == 403, s)
call(f'/api/rooms/{P}/host', {'off': True})
ok('its maker can', not any(x.get('talk') for x in call('/api/rooms/' + P)[1]['songs']))
call(f'/api/rooms/{P}/host', {})
ok('and call it back', call('/api/rooms/' + P)[1]['songs'][0].get('talk', '').startswith('This is Kitchen songs.'))
t, _ = tool(
    'edit_playlist',
    playlist=f'{P}#{K}',
    talk=[{'id': d['songs'][0]['id'], 'text': 'Good evening. ' + 'Friends! ' * 80}, {'id': 'zzzzzzzzzz', 'text': 'x'}],
)
d = call('/api/rooms/' + P)[1]
x = next(x for x in d['songs'] if x['id'] == d['songs'][0]['id'])
ok('an agent writes what it likes, and is told what went nowhere', 'zzzzzzzzzz' in t, t)
ok('at most so much', x['talk'].startswith('Good evening.') and len(x['talk']) == 600, len(x['talk']))
ok('and an agent reads what is said', 'HOST: "Good evening.' in tool('read_playlist', playlist=f'{P}#{K}')[0])
call(f'/api/rooms/{P}', method='DELETE')
# ---- asked for on the site, made by the person's own agent ----
s, r, _ = call(
    '/api/rooms',
    {'text': 'Songs for a long train ride', 'agent': 'Claude', 'by': 'test', 'given': {'length': 12, 'taste': 'deep'}},
)
P, W = r['id'], r['id'] + '#' + r['key']
ok('it waits for that agent', r['doc']['state'] == 'asked' and r['doc']['songs'] == [], r['doc'])
t, _ = tool('read_playlist', playlist=W)
ok('which reads there what is wanted', 'long train ride' in t and 'About 12 songs' in t and 'still empty' in t, t)
t, _ = tool(
    'edit_playlist',
    playlist=W,
    title='Rails',
    say='Slow first.',
    chapters=[
        {'title': 'Leaving', 'songs': [{'song': 'Toto - Africa'}]},
        {'title': 'Arriving', 'songs': [{'song': 'ABBA - Dancing Queen'}]},
    ],
)
s, d, _ = call('/api/rooms/' + P)
ok('and writes the songs into it', d['state'] == 'ready' and d['title'] == 'Rails' and len(d['songs']) == 2, d)
call(f'/api/rooms/{P}', method='DELETE')
s, r, _ = call('/api/helper', {'url': 'https://example.com/fire', 'token': 'sk-ant-' + 'x' * 30, 'text': 'x'})
ok('only a task at Claude can be started from here', s == 400 and 'trig_' in r['error'], (s, r))
# ---- an agent is let into an account ----
s, m, _ = call('/.well-known/oauth-protected-resource/mcp')
ok('it is said where to sign in', m['resource'].endswith('/mcp') and m['authorization_servers'], m)
s, m, _ = call('/.well-known/oauth-authorization-server')
ok('and how', m['code_challenge_methods_supported'] == ['S256'] and m['client_id_metadata_document_supported'], m)
ok('nothing else is claimed', call('/.well-known/openid-configuration')[0] == 404)
s, r, H = rpc('tools/call', {'name': 'my_playlists', 'arguments': {}})
ok(
    'a tool that needs an account refuses in the way that starts the sign-in',
    s == 401 and 'resource_metadata="' in (H.get('WWW-Authenticate') or ''),
    (s, H.get('WWW-Authenticate')),
)
s, r, _ = rpc('tools/call', {'name': 'my_playlists', 'arguments': {}}, h={'User-Agent': 'openai-mcp/1.0.0 (ChatGPT)'})
ok('ChatGPT gets the same inside an answer', s == 200 and 'mcp/www_authenticate' in r['result']['_meta'], r)
back = 'https://assistant.example/back'
s, c, _ = call('/register', {'client_name': 'An assistant', 'redirect_uris': [back, 'http://localhost/callback']})
ok('a program registers', s == 201 and c['client_id'].startswith('c.'), c)
ok(
    'but not with an address that runs something',
    call('/register', {'redirect_uris': ['javascript:alert(1)']})[0] == 400,
)
verifier = 'v' * 50
proof = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
q = {
    'response_type': 'code',
    'client_id': c['client_id'],
    'redirect_uri': back,
    'code_challenge': proof,
    'code_challenge_method': 'S256',
    'state': 'xyz',
    'resource': B + '/mcp',
}
s, r, _ = call('/api/authorize?' + urllib.parse.urlencode(q))
ok('the page learns who asks', r == {'name': 'An assistant', 'host': 'assistant.example', 'here': False}, r)
s, r, _ = call('/api/authorize?' + urllib.parse.urlencode({**q, 'redirect_uri': 'https://evil.example/back'}))
ok('an address the program did not name is refused', s == 400, (s, r))
s, r, _ = call('/api/authorize?' + urllib.parse.urlencode({**q, 'redirect_uri': 'http://localhost:51234/callback'}))
ok("on a person's own computer the port may change", s == 200 and r['here'], (s, r))
if not LOCAL or DB:
    s, r, _ = call('/api/authorize', q)
    ok('without a person nobody is let in', s == 502, (s, r))
form = lambda **a: call_form('/token', a)
s, r = form(grant_type='authorization_code', code='x' * 44, client_id=c['client_id'], code_verifier=verifier)
if not LOCAL or DB:
    ok('a code nobody gave is refused', s == 400 and r['error'] == 'invalid_grant', (s, r))
if DB:
    s, r, _ = call('/api/authorize', q, h={'Authorization': 'Bearer user:' + MEMBER})
    u = urllib.parse.urlsplit(r['to'])
    g = dict(urllib.parse.parse_qsl(u.query))
    ok('the person says yes', r['to'].startswith(back) and g['state'] == 'xyz' and g['iss'] == B, r)
    s, k = form(
        grant_type='authorization_code',
        code=g['code'],
        client_id=c['client_id'],
        redirect_uri=back,
        code_verifier=verifier,
    )
    ok('and the program gets its keys', s == 200 and k['token_type'] == 'Bearer' and k['refresh_token'], (s, k))
    s, r = form(
        grant_type='authorization_code',
        code=g['code'],
        client_id=c['client_id'],
        redirect_uri=back,
        code_verifier=verifier,
    )
    ok('once', s == 400, (s, r))
    T1 = k['access_token']
    t, _ = tool('my_playlists', T1)
    ok('it reaches an account with nothing in it', 'no playlists in their account' in t, t)
    t, _ = tool(
        'start_playlist',
        T1,
        title='From a chat',
        chapters=[{'title': 'One', 'songs': [{'song': 'ABBA - Dancing Queen'}]}],
    )
    P, W = made(t)
    ok('a playlist made in a chat is in the account', "in Member's account" in t, t)
    r = account('playlists?select=room,key,title,n', MEMBER)
    ok('with its key', r == [{'room': P, 'key': KEYS[P], 'title': 'From a chat', 'n': 1}], r)
    t, _ = tool('my_playlists', T1, find='from A')
    ok('and is found by its name', W in t, t)
    t, _ = tool('read_playlist', T1, playlist=P)
    ok('the bare id is enough for an agent of this person', 'Dancing Queen' in t, t)
    t, _ = tool('start_playlist', title="Nobody's", chapters=[{'title': 'One', 'songs': [{'song': 'Toto - Africa'}]}])
    P2, W2 = made(t)
    ok(
        "without a sign-in it is in nobody's account, and the agent is told",
        "nobody's account" in t and 'keep_playlist' in t,
        t,
    )
    t, _ = tool('keep_playlist', T1, playlist=W2)
    ok(
        'it can be put there afterwards',
        "in Member's account" in t and len(account('playlists?select=room', MEMBER)) == 2,
        t,
    )
    s, k2 = form(grant_type='refresh_token', refresh_token=k['refresh_token'], client_id=c['client_id'])
    ok('the keys are renewed', s == 200 and k2['access_token'] != T1, (s, k2))
    t, _ = tool('my_playlists', k2['access_token'])
    ok('and the new ones work', 'From a chat' in t, t)
    r = account('connections?select=name,live', MEMBER)
    ok('the person sees who is connected', r == [{'name': 'An assistant (assistant.example)', 'live': True}], r)
    call_form('/revoke', {'token': k2['refresh_token']})
    ok('the program can end it', account('connections?select=name', MEMBER) == [])
    s, r = form(grant_type='refresh_token', refresh_token=k2['refresh_token'], client_id=c['client_id'])
    ok('then nothing can be renewed', s == 400 and r['error'] == 'invalid_grant', (s, r))
    s, r, H = rpc('tools/list', h={'Authorization': 'Bearer ' + 'n' * 44})
    ok('a key that is no good is refused whatever is asked', s == 401, s)
    for x in (P, P2):
        call(f'/api/rooms/{x}', method='DELETE')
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
D = glob.glob(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'dist/d/*/s/*.json'))
q = next((x['t'] for p in D for x in json.load(open(p, encoding='utf-8')).values() if x.get('ia')), None)
ok('there are records from before 1926', q, len(D))
if q:
    s, r, H = call('/api/sound?' + urllib.parse.urlencode({'t': q[1], 'a': q[2], 'i': q[0]}))
    ok(
        'and they play whole, from the Internet Archive',
        r.get('from') == 'archive' and r['url'].startswith('https://archive.org/download/') and ' ' not in r['url'],
        (q[:5], r),
    )
s, r, H = call('/api/find?q=vulindlela')
ok(
    'the server searches the whole library, also for a word written together',
    r['songs'] and r['songs'][0][1] == 'Vuli Ndlela',
    r,
)
s, r, H = call('/api/sound?t=Not%20A%20Song%20At%20All%20Xyz&a=Nobody%20Real')
ok('no such song is said', s in (200, 503) and (s == 503 or r == {'none': True}), (s, r))
s, r, H = call('/api/songs', {'ids': ['fac7hxgn46', 'zzzzzzzzzz', 'no way']})
ok(
    'a page that knows a song by name gets its record',
    s == 200 and r['songs'][0][1][1] == 'Africa' and r['songs'][0][1][12] & 4 and r['songs'][1] == ['zzzzzzzzzz', None],
    r,
)
s, r, H = call('/api/where')
ok('the page learns which country it is in, and nothing else', s == 200 and set(r) == {'cc'}, r)
s, r, H = call('/api/new?a=bet4p16tte,x,m95z7xd0q8')
ok(
    'a page learns the number of an artist at Apple, not of one who has died',
    s == 200 and list(r['ap']) == ['m95z7xd0q8'],
    r,
)
s, r, H = call(
    '/api/new', {'songs': [['ap1', 'Taylor Swift', 'Love Story'], ['ap2', 'Nobody Real', 'Not A Song Xyz'], 7]}
)
ok(
    'and which songs on a new record are old ones',
    s == 200 and list(r['known']) == ['ap1'] and r['known']['ap1'][4] == 2008,
    r,
)
s, r, H = call('/api/now/jp')
ok("today's chart", s == 200 and (LOCAL or len(r['songs']) >= 20), r)  # Apple's feed may be out of reach locally
print(f'{n - bad} of {n} Worker checks passed')
sys.exit(1 if bad else 0)
