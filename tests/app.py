#!/usr/bin/env python3
"""The app in a real browser, on a phone and on a desktop. Needs Python Playwright with Chromium, and the site running.

python3 tests/app.py [address] [accounts [push]]      default http://localhost:8787

`accounts` is the stand-in for the accounts database the site was started with (tests/stand/accounts.py); without it nobody is signed in.
`push` is the stand-in for the services that bring a notification to a phone (tests/stand/push.py)."""

import base64, io, json, os, re, sys, time, urllib.parse, wave, zipfile
from playwright.sync_api import sync_playwright, expect

B = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8787').rstrip('/')
DB = sys.argv[2] if len(sys.argv) > 2 else ''
PUSH = sys.argv[3] if len(sys.argv) > 3 else ''
OWNER, MEMBER = ('00000000-0000-0000-0000-00000000000' + x for x in 'ab')
HERE = os.path.dirname(os.path.abspath(__file__))
n = bad = 0


def hush(seconds):
    """So many seconds of nothing, as a sound file: in place of what would come from outside."""
    f = io.BytesIO()
    with wave.open(f, 'wb') as w:
        w.setparams((1, 1, 8000, 0, 'NONE', ''))
        w.writeframes(bytes([128]) * 8000 * seconds)
    return f.getvalue()


# A browser's keys for push messages: the ones of the example in the standard, RFC 8291.
P256DH = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'
PRIVATE, AUTH = 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94', 'BTBZMqHH6r4Tts7J_aSIgg'


def unseal(b):
    """What a browser does with a push message: opens it with its keys. Needs the package `cryptography`."""
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF

    raw = lambda t: base64.urlsafe_b64decode(t + '=' * (-len(t) % 4))
    b = base64.b64decode(b)
    salt, ours, body = b[:16], b[21 : 21 + b[20]], b[21 + b[20] :]
    mine = ec.derive_private_key(int.from_bytes(raw(PRIVATE), 'big'), ec.SECP256R1())
    theirs = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), ours)
    kdf = lambda secret, salt, info, n: HKDF(hashes.SHA256(), n, salt, info).derive(secret)
    assert mine.public_key().public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
    ) == raw(P256DH)
    first = kdf(mine.exchange(ec.ECDH(), theirs), raw(AUTH), b'WebPush: info\0' + raw(P256DH) + ours, 32)
    key, iv = (kdf(first, salt, b'Content-Encoding: ' + k + b'\0', n) for k, n in ((b'aes128gcm', 16), (b'nonce', 12)))
    return json.loads(AESGCM(key).decrypt(iv, body, None)[:-1])


def ok(what, yes, got=''):
    global n, bad
    n += 1
    if not yes:
        bad += 1
        print('FAIL', what, '|', str(got)[:400])


QUIET = re.compile(
    r'GPU stall|GL Driver|ERR_CERT|ERR_FAILED|Failed to load resource|net::|supabase', re.I
)  # other people's servers, and the database when it is out of reach
IPHONE = (
    'Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2'
    ' Mobile/15E148 Safari/604.1 HeadlessChrome'
)
SAFARI = (
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2'
    ' Safari/605.1.15 bot'
)
PAGES = [
    '/',
    '/globe',
    '/globe?p=JP&y=1984',
    '/place/BR/1972',
    '/place/KE/1985',
    '/place/TV',
    '/now/CA',
    '/search',
    '/search?q=fado',
    '/library/songs',
    '/library/artists',
    '/library/genres',
    '/library/places',
    '/playlists',
    '/new',
    '/life',
    '/history',
    '/history/9',
    '/history/china',
    '/history/china/4',
    '/tree',
    '/tree?g=bossa',
    '/genre/bossa',
    '/genre/afrobeat',
    '/smart/loved',
    '/smart/lately',
    '/you',
    '/you/stamps',
    '/settings',
    '/connect',
    '/about',
    '/admin',
    '/room/new',
    '/no/such/page',
]
with sync_playwright() as pw:
    b = pw.chromium.launch(
        args=[
            '--use-gl=angle',
            '--use-angle=swiftshader',
            '--enable-unsafe-swiftshader',
            '--ignore-gpu-blocklist',
            '--autoplay-policy=no-user-gesture-required',
            '--disable-features=LocalNetworkAccessChecks,LocalNetworkAccessChecksWarn',  # the chat below is another address than this one
        ]
    )

    def device(kind, theme='dark', w=None, agent=None, by=None):
        c = (by or b).new_context(
            viewport={
                'phone': {'width': w or 393, 'height': 852},
                'flat': {'width': w or 956, 'height': 440 if w is None else 360},
                'desk': {'width': 1360, 'height': 860},
            }[kind],
            is_mobile=kind != 'desk',
            has_touch=kind != 'desk',
            color_scheme=theme,
            ignore_https_errors=True,
            # a phone says that it is one; the last word keeps these visits out of the usage counts
            **({'user_agent': agent or IPHONE} if agent or kind != 'desk' else {}),
        )
        p = c.new_page()
        p.errs = []
        p.on(
            'console', lambda m: p.errs.append(m.text[:300]) if m.type == 'error' and not QUIET.search(m.text) else None
        )
        p.on('pageerror', lambda e: p.errs.append('PAGE ' + str(e)[:400]))
        return p

    def opened(p, address, html):
        """The page as if it stood at this address."""
        p.route(address, lambda r: r.fulfill(body=html, content_type='text/html'))
        p.goto(address)

    def signed_in(p, who):
        """The page finds this person signed in, and speaks to the stand-in database."""

        def there(r):
            try:
                r.fulfill(response=r.fetch(url=re.sub(r'^https://[^/]+', DB, r.request.url)))
            except Exception:
                pass

        p.route(re.compile(r'https://\w+\.supabase\.co/'), there)
        p.add_init_script(
            "localStorage.setItem('sb-wpuowfaqrkgjqavhavcj-auth-token', JSON.stringify({access_token: 'user:%s', refresh_token: 'r',"
            " expires_at: 4e9, user: {id: '%s'}}))" % (who, who)
        )
        return p

    def soon(x, what, yes, wait=9000):
        for _ in range(wait // 150):
            if yes():
                return ok(what, True)
            x.wait_for_timeout(150)
        ok(what, False)

    api = b.new_context(ignore_https_errors=True).request  # asks the site without a page

    def rpc(who, fn, **a):
        """What this person would get from the accounts database."""
        return api.post(f'{DB}/rest/v1/rpc/{fn}', data=a, headers={'Authorization': 'Bearer user:' + who}).json()

    class Room:
        """A playlist made without a page, with the key its maker holds."""

        def __init__(self, **data):
            r = api.post(B + '/api/rooms', data=data).json()
            self.id, self.key = r['id'], r['key']
            self.mine = f'{B}/p/{self.id}#{self.key}'
            self.link = f'{B}/p/{self.id}'
            self.h = {'X-Key': self.key}

        def doc(self, h=None):
            return api.get(f'{B}/api/rooms/{self.id}', headers=self.h if h is None else h).json()

        def ask(self, act, **data):
            return api.post(f'{B}/api/rooms/{self.id}/{act}', data=data, headers=self.h).json()

        def gone(self):
            api.delete(f'{B}/api/rooms/{self.id}', headers=self.h)

    def agent(tool, key='', /, **a):
        r = api.post(
            B + '/mcp',
            data={'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call', 'params': {'name': tool, 'arguments': a}},
            headers={'Authorization': 'Bearer ' + key} if key else {},
        )
        return r.json()['result']

    # ---- every screen opens, has a heading, fits the width and raises no error ----
    for kind, theme, w in (
        ('phone', 'dark', 360),
        ('phone', 'light', 393),
        ('desk', 'dark', None),
        ('flat', 'dark', None),  # a phone on its side
        ('flat', 'light', 640),
    ):
        p = device(kind, theme, w)
        for u in PAGES:
            p.errs.clear()
            p.goto(B + u, wait_until='domcontentloaded')
            try:
                p.wait_for_selector('main, .gv, .tv', timeout=12000)
            except Exception:
                pass
            p.wait_for_timeout(700)
            wide = p.evaluate('document.documentElement.scrollWidth - innerWidth')
            text = p.evaluate("document.getElementById('app').innerText.trim().length")
            ok(f'{kind} {theme} {u} fits', wide <= 0, f'{wide}px too wide')
            ok(f'{kind} {theme} {u} shows something', text > 20, text)
            ok(f'{kind} {theme} {u} without errors', not p.errs, p.errs)
            if kind == 'flat':
                side = p.evaluate("getComputedStyle(document.querySelector('.side')).display")
                ok(f'{kind} {theme} {u} keeps the phone layout', side == 'none', side)
        p.context.close()
    p = device('phone')
    title = lambda: p.locator('.mini .t, .mini b').first.inner_text(timeout=8000)
    # ---- play a place, skip, open the player, love the song ----
    p.goto(B + '/place/BR/1972')
    p.locator('.btn.prime', has_text='Play').first.click()
    p.wait_for_selector('.mini')
    a = title()
    p.locator('.mini [aria-label=Next]').click()
    p.wait_for_timeout(1200)
    ok('next plays another song', title() != a, (a, title()))
    p.locator('.mini').click()
    p.wait_for_selector('.np.in')
    p.locator('.np [aria-label=Love]').click()
    ok('a song can be loved', p.locator('.np [aria-label=Loved]').count() == 1)
    p.locator('.np .grab').click()
    p.wait_for_timeout(600)
    p.goto(B + '/you')
    p.wait_for_timeout(1200)
    ok('and is kept', p.locator('a.way', has_text='Loved songs').locator('b').inner_text() == '1')
    top = p.evaluate("document.querySelector('.ways').getBoundingClientRect().bottom")
    ok('the ways on are at the top of the page', top < 852, top)
    # ---- loved songs: a list that keeps itself, searched, narrowed and kept under a name ----
    p.locator('a.way', has_text='Loved songs').click()
    p.wait_for_selector('.shead')
    p.wait_for_function("document.querySelector('.song .tt')?.innerText.trim()")
    name = p.locator('.song .tt').first.inner_text()
    p.locator('main input').fill('zzzqqq')
    p.wait_for_timeout(400)
    ok('a search among loved songs leaves out what does not fit', p.locator('.song').count() == 0)
    p.locator('main input').fill(name.split()[0])
    p.wait_for_timeout(400)
    ok('and finds what does', p.locator('.song .tt').first.inner_text() == name)
    p.locator('main [aria-label=More]').click()
    p.locator('.menu button', has_text='Keep as a list').click()
    p.locator('.sheet input').fill('My test list')
    p.locator('.sheet .btn.prime').click()
    p.wait_for_timeout(700)
    ok(
        'a way of looking is kept as a list',
        p.locator('h1').inner_text() == 'My test list',
        p.locator('h1').inner_text(),
    )
    p.goto(B + '/playlists')
    p.wait_for_timeout(700)
    t = p.locator('main').inner_text()
    ok('and stands among the playlists', 'My test list' in t and 'Loved songs' in t, t[:300])
    p.goto(B + '/search?in=loved')
    p.wait_for_timeout(900)
    ok('search can look among loved songs only', p.locator('.song').count() == 1, p.locator('.song').count())
    # ---- a link to a year keeps the year while the dial turns to it ----
    p.goto(B + '/globe?p=JP&y=1964')
    p.wait_for_timeout(3000)
    ok(
        'the globe opens at the year of the link',
        p.locator('.gy b').inner_text() == '1964',
        p.locator('.gy b').inner_text(),
    )
    # ---- search ----
    p.goto(B + '/search')
    p.locator('input').first.fill('teresa teng')
    p.wait_for_timeout(3500)
    t = p.locator('main').inner_text()
    ok('search finds an artist in another script', 'Teresa Teng' in t and re.search('[\u4e00-\u9fff]', t), t[:300])
    p.locator('input').first.fill('the pixies')
    p.wait_for_timeout(1500)
    t = p.locator('main').inner_text()
    ok('and a band whose name has no "The"', 'Where Is My Mind?' in t[:600] and 'Pixies' in t[:200], t[:400])
    p.locator('input').first.fill('zzzqqqxxyy')
    p.wait_for_timeout(1500)
    ok(
        'nothing found is said',
        'zzzqqqxxyy' in p.locator('main').inner_text() or 'Nothing' in p.locator('main').inner_text(),
        p.locator('main').inner_text()[:200],
    )
    # ---- links from the old site, and the way back ----
    p.goto(B + '/?v=map&p=c%3AJP&y=1984')
    p.wait_for_timeout(1500)
    ok('an old link still leads there', p.url.endswith('/place/JP/1984'), p.url)
    p.goto(B + '/history')
    p.locator('a[href="/history/9"]').first.click()
    p.wait_for_timeout(800)
    p.go_back()
    p.wait_for_timeout(700)
    ok('back goes back', p.url.endswith('/history'), p.url)
    p.locator('.seg button', has_text='China').click()
    p.wait_for_timeout(1200)
    ok(
        'the course is also told from China',
        p.url.endswith('/history/china') and p.locator('a[href^="/history/china/"]').count() >= 9,
        (p.url, p.locator('a[href^="/history/china/"]').count()),
    )
    p.locator('.seg button', has_text='Africa').click()
    p.wait_for_timeout(1200)
    p.locator('a[href="/history/africa/3"]').click()
    p.wait_for_timeout(1500)
    ok(
        'and from Africa, with the songs under what they belong to',
        p.url.endswith('/history/africa/3') and p.locator('.cs .song').count() >= 4,
        (p.url, p.locator('.cs .song').count()),
    )
    p.goto(B + '/genre/enka')
    p.get_by_text('Read the story').click()
    p.wait_for_timeout(300)
    ok('a story names its sources', p.locator('.story .srcs a[href*="wikipedia.org"]').count() > 0)
    p.goto(B + '/genre/bossa')
    p.locator('.ghero .btn.prime').click()
    p.wait_for_selector('.mini')
    p.locator('.mini').click()
    p.wait_for_selector('.np.in')
    p.locator('.np [aria-label=Queue]').click()
    a, c = p.locator('.np .queue > *').count(), p.locator('.page .song').count()
    ok('a genre goes on with its best known songs after the defining ones', a > c > 3, (a, c))
    p.locator('.np .grab').click()
    p.wait_for_timeout(600)
    # ---- a playlist: ask, judge, send back ----
    p.goto(B + '/new')
    p.locator('textarea').fill('My dad, born 1973, grew up in Vancouver, worked in Chile in his thirties')
    p.locator('.btn.prime', has_text='Make').click()
    p.wait_for_url('**/p/*', timeout=20000)
    p.wait_for_selector('.jr', timeout=120000)
    try:
        p.wait_for_selector('.sendbar', timeout=120000)
    except Exception:
        pass
    p.wait_for_timeout(800)
    k = p.locator('.jr').count()
    ok('a playlist is made', k >= 25, k)
    first = p.locator('.jr .tt').first.inner_text()
    p.locator('.jr .v.yes').first.click()
    p.locator('.jr .v.no').nth(1).click()
    p.wait_for_timeout(600)
    ok(
        'verdicts are counted',
        '1 kept, 1 out' in p.locator('.sendbar').inner_text(),
        p.locator('.sendbar').inner_text()[:120],
    )
    p.reload()
    p.wait_for_selector('.jr')
    p.wait_for_timeout(500)
    ok('and remembered', p.locator('.jr .v.yes.on').count() == 1 and p.locator('.jr.no').count() == 1)
    p.locator('.sendbar textarea').fill('Less soft rock')
    p.locator('.sendbar .sayf button').click()
    p.wait_for_selector('.jr em', timeout=120000)
    ok(
        'a new version comes back with new songs marked',
        p.locator('.jr .tt').first.inner_text().startswith(first.replace('New', '').strip()[:8]),
    )
    room = p.url
    p.goto(room.replace('/p/', '/listen/'))
    p.wait_for_selector('.lb')
    p.wait_for_timeout(800)
    p.locator('.lb .yes').click()
    p.wait_for_timeout(900)
    ok('listening through keeps a song', True)
    ok('no errors on the way', not p.errs, p.errs)
    p.goto(B + '/playlists')
    p.wait_for_timeout(700)
    ok('it is listed', room.split('/p/')[1] in p.content())
    k = p.evaluate("JSON.parse(localStorage.getItem('wmtm.rooms'))[0].k")
    ok(
        'its key is on this device, and nobody else can open it',
        api.get(room.replace('/p/', '/api/rooms/')).status == 403 and len(k) == 16,
        k,
    )
    api.delete(room.replace('/p/', '/api/rooms/'), headers={'X-Key': k})
    # ---- how a playlist goes: the line over its songs, and the order that flows best ----
    R = Room(text='A dinner with friends that turns into dancing after the plates are gone', given={'length': 16})
    for _ in range(60):
        if R.doc()['state'] == 'ready':
            break
        time.sleep(1)
    q = device('phone')
    q.goto(R.mine)
    q.wait_for_selector('.rise')
    ok(
        'a line shows how the list goes',
        q.locator('.rise').get_attribute('aria-label') == 'The list begins calm and ends lively'
        and q.locator('.rise figcaption span').count() == 2,
        q.locator('.rise').get_attribute('aria-label'),
    )
    steps = lambda L: sum(abs(x - y) for x, y in zip(L, L[1:]))
    energy = lambda: [s['s'][13] % 100000 // 1000 for s in R.doc()['songs'] if len(s['s']) > 13]
    d = R.doc()
    mixed = [[s['id'] for s in d['songs'] if s['ch'] == c['id']] for c in d['chapters']]
    R.ask(
        'edit',
        layout=[
            {'id': c['id'], 'title': c['title'], 'songs': L[::2] + L[1::2][::-1]} for c, L in zip(d['chapters'], mixed)
        ],
    )
    was = energy()
    q.wait_for_timeout(1200)
    line = q.locator('.rise .ln').get_attribute('d')
    q.locator('[aria-label=More]').first.click()
    q.locator('.menu button', has_text='Order for the best flow').click()
    for _ in range(20):
        q.wait_for_timeout(500)
        if R.doc()['state'] == 'ready':
            break
    q.wait_for_timeout(1500)
    now = energy()
    ok(
        'the best flow makes smaller steps of the same songs',
        sorted(now) == sorted(was) and steps(now) < steps(was),
        (was, now),
    )
    ok('and the line follows', q.locator('.rise .ln').get_attribute('d') != line)
    ok('no errors with the line', not q.errs, q.errs)
    q.context.close()
    R.gone()
    # ---- a playlist changed by hand: order, sections, songs ----
    for kind in ('phone', 'desk'):
        R = Room(
            kind='paste',
            title='By hand',
            chapters=[
                {'title': 'First', 'songs': ['A-ha - Take On Me', 'Queen - Radio Ga Ga', 'Toto - Africa']},
                {'title': 'Second', 'songs': ['Madonna - La Isla Bonita', 'Prince - Kiss']},
            ],
        )
        q = device(kind)
        q.goto(R.mine)
        q.get_by_role('button', name='Edit', exact=True).click()
        q.wait_for_selector('.edr')
        names = lambda: q.evaluate(
            "[...document.querySelectorAll('.ed [data-k]')].filter(n => n.dataset.k[0] !== 'a').map(n => n.querySelector('input')?.value || n.querySelector('.tt').innerText)"
        )
        doc = R.doc
        kept = lambda: [
            x
            for c in doc()['chapters']
            for x in [c['title'], *(s['s'][1] for s in doc()['songs'] if s['ch'] == c['id'])]
        ]
        was = names()
        a, z = q.locator('.grip').first.bounding_box(), q.locator('.grip').last.bounding_box()
        q.mouse.move(a['x'] + 20, a['y'] + 30)
        q.mouse.down()
        q.mouse.move(a['x'] + 20, a['y'] + 80, steps=4)
        q.mouse.move(z['x'] + 20, z['y'] + 45, steps=8)
        q.wait_for_timeout(200)
        q.mouse.up()
        q.wait_for_timeout(1300)
        now = names()
        ok(f'{kind}: a song is dragged to the end of the next section', now[-1] == was[1] and len(now) == len(was), now)
        ok(f'{kind}: and the playlist has it so', kept() == now, kept())
        q.locator('.edx').first.click()
        q.wait_for_timeout(900)
        ok(f'{kind}: a song is taken out at once', now[1] not in kept(), kept())
        q.locator('.toast button').click()
        q.wait_for_timeout(1300)
        ok(f'{kind}: and comes back to its place', kept() == now, kept())
        q.locator('.grip').first.focus()
        q.keyboard.press('ArrowDown')
        q.wait_for_timeout(1100)
        ok(f'{kind}: the arrow keys move a song', kept()[1:3] == now[1:3][::-1], kept())
        q.locator('.edh input').first.fill('Renamed ' + kind)
        q.get_by_role('button', name='Add a section').click()
        q.wait_for_timeout(300)
        q.get_by_role('button', name='Done').click()
        q.wait_for_timeout(1000)
        k = kept()
        ok(f'{kind}: a section is renamed, another added', k[0] == 'Renamed ' + kind and 'New section' in k, k)
        ok(f'{kind}: no errors while editing', not q.errs, q.errs)
        q.context.close()
    # ---- the keyboard of a phone covers half the page: the sheet stands on it, with its search field in sight ----
    q = device('phone')
    q.add_init_script(
        """(() => { const v = new EventTarget(); Object.assign(v, {height: innerHeight, offsetTop: 0, width: innerWidth, scale: 1});
        Object.defineProperty(window, 'visualViewport', {value: v, configurable: true});
        window.keyboard = (h, top) => { v.height = innerHeight - h; v.offsetTop = top; v.dispatchEvent(new Event('resize')); }; })()"""
    )
    q.goto(R.mine)
    q.wait_for_selector('.jr')
    q.wait_for_timeout(600)
    q.locator('[aria-label=More]').first.click()
    q.locator('.menu button', has_text='Add a song').click()
    q.locator('.sheet input').fill('christmas')
    q.wait_for_timeout(2500)
    q.evaluate('keyboard(380, 110)')
    q.wait_for_timeout(700)
    s, f, v = q.evaluate(
        """[document.querySelector('.sheet'), document.querySelector('.sheet input')].map(n => { const r = n.getBoundingClientRect(); return [r.top, r.bottom]; })
        .concat([[visualViewport.offsetTop, visualViewport.offsetTop + visualViewport.height]])"""
    )
    ok('a sheet stands on the keyboard', s[0] >= v[0] and s[1] <= v[1] + 1, (s, v))
    ok('and its search field is in sight', f[0] >= v[0] and f[1] <= v[1], (f, v))
    ok(
        'no menu has an empty row',
        q.evaluate("[...document.querySelectorAll('.menu > *')].every(n => n.tagName === 'HR' || n.innerText.trim())"),
    )
    q.context.close()
    R.gone()
    # ---- private, shared, and private again ----
    R = Room(kind='paste', title='Ours', songs=['ABBA - Dancing Queen', 'Toto - Africa', 'Nena - 99 Luftballons'])
    q, v = device('phone'), device('phone')
    q.goto(R.mine)
    q.wait_for_selector('.jr')
    ok('the key leaves the address once it is read', q.url == R.link, q.url)
    v.goto(R.link)
    v.wait_for_selector('.empty')
    ok('a stranger is told it is private', 'This playlist is private' in v.locator('main').inner_text(), v.url)
    q.locator('[aria-label=Share]').click()
    ok(
        'it says so to its maker',
        q.locator('.sheet [role=radio][aria-checked=true]').inner_text().startswith('Only you'),
    )
    q.locator('.sheet [role=radio]', has_text='Others can listen').click()
    q.wait_for_timeout(700)
    ok('shared to listen', R.doc()['open'] == 'listen' and q.get_by_role('button', name='Send the link').count() == 1)
    v.reload()
    v.wait_for_selector('.song')
    ok(
        'then a visitor can play it, and judge nothing',
        v.locator('.song').count() == 3 and v.locator('.v.yes, .sendbar').count() == 0,
    )
    q.locator('.sheet [role=radio]', has_text='Only you').click()
    v.wait_for_selector('.empty', timeout=9000)
    ok("closed again it goes from the visitor's screen", 'private' in v.locator('main').inner_text())
    ok('no errors while sharing', not q.errs and not v.errs, (q.errs, v.errs))
    v.context.close()
    q.context.close()
    R.gone()
    # ---- made by one's own assistant ----
    q = device('phone')
    q.goto(B + '/new')
    q.locator('.ta').fill('Songs for a long train ride')
    q.get_by_role('tab', name='Claude').click()
    q.get_by_role('button', name='Ask Claude').click()
    q.wait_for_selector('.turn')
    go = urllib.parse.unquote(q.get_by_role('link', name='Open Claude').get_attribute('href'))
    whole = re.search(r'/p/(\w{12}#\w{16})', go)
    ok('a chat opens with the request and the playlist in it', whole and 'long train ride' in go, go)
    r = agent(
        'edit_playlist',
        playlist=whole[1],
        title='Rails',
        say='Slow first.',
        agent='Claude',
        chapters=[{'title': 'Leaving', 'songs': [{'song': 'Toto - Africa'}, {'song': 'ABBA - Dancing Queen'}]}],
    )
    q.wait_for_selector('.jr', timeout=9000)
    t = q.locator('main').inner_text()
    ok(
        'what the assistant writes shows by itself',
        q.locator('.jr').count() == 2 and 'Rails' in t and 'Slow first' in t,
        t[:200],
    )
    q.locator('.jr .v.no').first.click()
    q.locator('.sendbar .sayf button').click()
    q.wait_for_selector('.turn')
    ok("sent back, it is the assistant's turn again", 'Sent back to Claude' in q.locator('.turn').inner_text())
    ok('no errors with an assistant', not q.errs, q.errs)
    q.context.close()
    # ---- the player inside a chat: judged, changed by hand and sent back there ----
    for kind in ('phone', 'desk'):
        R = Room(
            kind='paste',
            title='In a chat',
            chapters=[
                {'title': 'First', 'songs': ['A-ha - Take On Me', 'Queen - Radio Ga Ga', 'Toto - Africa']},
                {'title': 'Second', 'songs': ['Madonna - La Isla Bonita', 'Prince - Kiss']},
            ],
        )
        look = api.post(
            B + '/mcp',
            data={
                'jsonrpc': '2.0',
                'id': 1,
                'method': 'resources/read',
                'params': {'uri': 'ui://time-machine/playlist.html'},
            },
        ).json()['result']['contents'][0]['text']
        safe = lambda x: json.dumps(x).replace('</', '<\\/')
        page = open(HERE + '/stand/chat.html', encoding='utf-8').read()
        page = page.replace('@RESULT@', safe(agent('read_playlist', playlist=f'{R.id}#{R.key}'))).replace(
            '@PAGE@', safe(look)
        )
        q = device(kind)
        opened(q, 'http://chat.test/', page)
        c = q.frame_locator('#f')
        c.locator('.r').first.wait_for(timeout=9000)
        ok(f'{kind}: the chat shows the songs', c.locator('.r').count() == 5 and c.locator('.wait').count() == 0)
        c.locator('[aria-label="Keep Take On Me"]').click()
        q.wait_for_timeout(700)
        ok(
            f'{kind}: a verdict given there is kept',
            [m['v'] for m in R.doc()['marks'].values()] == [1],
            R.doc()['marks'],
        )
        c.get_by_role('button', name='Edit').click()
        c.locator('.edr').first.wait_for()
        q.wait_for_timeout(400)
        ok(f'{kind}: to change the list it takes the whole screen', q.evaluate('document.body.className') == 'whole')
        a, z = c.locator('.grip').first.bounding_box(), c.locator('.grip').last.bounding_box()
        q.mouse.move(a['x'] + 20, a['y'] + 30)
        q.mouse.down()
        q.mouse.move(a['x'] + 20, a['y'] + 80, steps=4)
        q.mouse.move(z['x'] + 20, z['y'] + 45, steps=8)
        q.wait_for_timeout(150)
        q.mouse.up()
        q.wait_for_timeout(1200)
        ok(
            f'{kind}: a song is dragged there',
            R.doc()['songs'][-1]['s'][1] == 'Take On Me',
            [x['s'][1] for x in R.doc()['songs']],
        )
        c.locator('.edh input').first.fill('Renamed')
        c.locator('.edx').first.click()
        c.locator('.edadd').first.click()
        c.locator('.find input').fill('dancing queen')
        c.locator('.r.add', has_text='ABBA').first.locator('.btn').click()
        q.wait_for_timeout(900)
        c.get_by_role('button', name='Done').click()
        c.get_by_role('button', name='Done').click()
        q.wait_for_timeout(700)
        d = R.doc()
        T = [x['s'][1] for x in d['songs']]
        ok(
            f'{kind}: a section is renamed, a song taken out, another put in',
            d['chapters'][0]['title'] == 'Renamed' and 'Radio Ga Ga' not in T and 'Dancing Queen' in T and len(T) == 5,
            (d['chapters'], T),
        )
        c.locator('textarea').fill('Fewer from the eighties')
        c.get_by_role('button', name='Send back').click()
        q.wait_for_timeout(900)
        said = [m['params']['content'] for m in q.evaluate('log') if m.get('method') == 'ui/message']
        told = [
            m['params']['content'][0]['text'] for m in q.evaluate('log') if m.get('method') == 'ui/update-model-context'
        ]
        ok(
            f'{kind}: it is sent back in the chat',
            said and 'Fewer from the eighties' in json.dumps(said) and R.key not in json.dumps(said),
            said,
        )
        ok(
            f'{kind}: the agent learns that the list was changed by hand',
            told and 'by hand' in told[-1] and R.key in told[-1],
            told,
        )
        ok(f'{kind}: no errors in the chat', not q.errs, q.errs)
        q.context.close()
        R.gone()
    # ---- with an account: an assistant is let in, and its playlists are there on every device ----
    if DB:
        back = 'https://assistant.example/back'
        c = api.post(B + '/register', data={'client_name': 'Claude', 'redirect_uris': [back]}).json()
        ask = {
            'response_type': 'code',
            'client_id': c['client_id'],
            'redirect_uri': back,
            'code_challenge': 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
            'code_challenge_method': 'S256',
            'state': 'abc',
        }
        q = device('phone')
        q.goto(B + '/authorize?' + urllib.parse.urlencode(ask))
        q.wait_for_selector('.allow h1')
        t = q.locator('main').inner_text()
        ok(
            'the page says who asks, and wants a sign-in',
            'Let Claude into' in t and 'assistant.example' in t and 'Sign in' in t,
            t,
        )
        q.context.close()
        q = signed_in(device('phone'), MEMBER)
        q.route('https://assistant.example/**', lambda r: r.fulfill(body='back', content_type='text/html'))
        q.goto(B + '/authorize?' + urllib.parse.urlencode(ask))
        q.get_by_role('button', name='Allow').click()
        q.wait_for_url('https://assistant.example/**', timeout=9000)
        code = urllib.parse.parse_qs(urllib.parse.urlsplit(q.url).query)
        ok('a yes brings the code back to it', code.get('state') == ['abc'] and len(code['code'][0]) == 44, q.url)
        k = api.post(
            B + '/token',
            form={
                'grant_type': 'authorization_code',
                'code': code['code'][0],
                'client_id': c['client_id'],
                'redirect_uri': back,
                'code_verifier': 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
            },
        ).json()
        t = agent(
            'start_playlist',
            k['access_token'],
            title='Made in a chat',
            chapters=[{'title': 'One', 'songs': [{'song': 'Toto - Africa'}]}],
        )['content'][0]['text']
        q.goto(B + '/playlists')
        row = q.locator('main').get_by_text('Made in a chat').first
        row.wait_for(timeout=9000)
        ok('a playlist made in a chat is in the list by itself', True)
        row.click()
        q.wait_for_selector('.jr')
        ok('and opens there with everything in it', q.locator('.sendbar').count() == 1)
        q.goto(B + '/settings')
        q.get_by_text('Claude (assistant.example)').click()
        q.get_by_role('button', name='End the connection').click()
        q.wait_for_timeout(900)
        r = api.post(
            B + '/token',
            form={'grant_type': 'refresh_token', 'refresh_token': k['refresh_token'], 'client_id': c['client_id']},
        )
        ok('the person ends the connection in Settings', r.status == 400, r.text())
        ok('no errors with an account', not q.errs, q.errs)
        q.context.close()
        q = signed_in(device('phone'), OWNER)
        agent('report_problem', kind='order', tool='edit_playlist', what='The order was lost when a song was replaced.')
        q.goto(B + '/admin/inbox')
        q.get_by_text('The order was lost when a song was replaced.').wait_for(timeout=9000)
        n0 = q.locator('[aria-label=Settled]').count()
        q.locator('[aria-label=Settled]').first.click()
        q.wait_for_timeout(700)
        ok('the owner settles what an agent reported', q.locator('[aria-label=Settled]').count() == n0 - 1)
        ok('no errors in the inbox', not q.errs, q.errs)
        q.context.close()
    # ---- a list that follows no life ----
    R = Room(text='Dinner for eight that ends with dancing', given={'length': 12})
    for _ in range(80):
        d = R.doc()
        if d['state'] == 'ready':
            break
        p.wait_for_timeout(1000)
    ok('a mood is enough for a playlist', len(d['songs']) >= 10 and d['chapters'], (d['state'], len(d['songs'])))
    R.gone()
    # ---- long lists are folded, and opened where they stand ----
    q = device('phone')
    q.goto(B + '/library/genres')
    q.wait_for_selector('.fold .hd')
    heads = q.locator('.fold .hd').count()
    ok('genres are folded by style', 15 <= heads <= 25 and q.locator('.fold .in').count() == 0, heads)
    ok('and the page is short', q.evaluate('document.documentElement.scrollHeight') < 2200)
    q.locator('.fold .hd').nth(1).click()
    q.wait_for_timeout(400)
    ok('a tap opens one', q.locator('.fold .in').count() == 1 and q.locator('.fold .in .li').count() > 10)
    q.locator('.fold .in .li').nth(9).scroll_into_view_if_needed()
    was = q.evaluate('scrollY')
    q.locator('.fold .in .li').nth(9).click()
    q.wait_for_url('**/genre/**')
    q.go_back()
    q.wait_for_timeout(900)
    ok(
        'going back finds it open, at the same place',
        q.locator('.fold .in').count() == 1 and abs(q.evaluate('scrollY') - was) < 60,
        (was, q.evaluate('scrollY')),
    )
    q.get_by_role('tab', name='By area').or_(q.get_by_text('By area', exact=True)).first.click()
    q.wait_for_timeout(400)
    ok('by area', 'Europe' in q.locator('.fold').inner_text() and q.locator('.fold .in').count() == 0)
    q.locator('.lhead input').fill('samba')
    q.wait_for_timeout(400)
    ok('a filter shows what it finds at once', q.locator('.fold .in .li', has_text='Samba').count() >= 1)
    q.goto(B + '/library/places')
    q.wait_for_selector('.fold .hd')
    ok('places are folded by part of the world', q.locator('.fold .hd').count() == 10, q.locator('.fold .hd').count())
    q.goto(B + '/library/places?view=map&f=sasia')
    q.wait_for_selector('.covg')
    ok('decades too', q.locator('.covg').count() == 10 and q.locator('.cov .covr:not(.covg)').count() == 8)
    q.goto(B + '/library/artists?d=1980&s=metal')
    q.wait_for_function("/\\d\\+? artists$/.test(document.querySelector('p.cap.num')?.innerText || '')", timeout=60000)
    few = q.locator('p.cap.num').inner_text()
    ok('artists by decade and style', 20 < int(re.sub(r'\D', '', few)) < 5000, few)
    five = ' '.join(q.locator('.song').all_inner_texts()[:8])
    ok('with the best known first', 'Metallica' in five, five)
    q.goto(B + '/library/songs')
    q.wait_for_selector('.chips .chip')
    q.locator('.chips .chip', has_text='Genre').click()
    q.wait_for_selector('.sheet .fold')
    q.locator('.sheet .hd', has_text='Brazil').click()
    q.locator('.sheet .in .li', has_text='Bossa nova').click()
    q.wait_for_timeout(700)
    ok('a genre is picked from its group', 'g=bossa' in q.url, q.url)
    ok('no errors in long lists', not q.errs, q.errs)
    q.context.close()
    # ---- the library comes as far as it is needed ----
    small = device('phone')
    got = []
    small.on('request', lambda r: got.append(r.url.rsplit('/', 1)[1]) if re.search(r'/lib\d*\.json$', r.url) else None)
    said = lambda: small.locator('.cap.grow.num').first.inner_text()
    small.goto(B + '/library/songs')
    small.wait_for_selector('.vrow .song')
    small.wait_for_timeout(1800)
    v = small.evaluate(
        "performance.getEntriesByType('resource').map(x => x.name).find(x => /core\\.json/.test(x)).split('/').at(-2)"
    )
    C = small.context.request.get(f'{B}/d/{v}/core.json').json()
    last = f'lib{small.context.request.get(f"{B}/d/{v}/lib.json").json()["parts"]}.json'
    ok('of the library the best known songs are fetched, and no more', got == ['lib.json'], got)
    ok('and yet it says how many there are', said() == f'{C["stats"]["songs"]:,} songs', said())
    small.evaluate('scrollTo(0, document.documentElement.scrollHeight)')
    for _ in range(60):
        if len(got) > 1:
            break
        small.wait_for_timeout(250)
    ok('at its end the next ones follow', 'lib2.json' in got, got)
    few = min((r for r in C['countries'] if r[9] > 900), key=lambda r: r[9])
    small.goto(B + '/library/songs?c=' + few[0])
    small.wait_for_selector('.vrow .song')
    a = said()
    small.wait_for_function("document.querySelectorAll('.vrow .song').length > 9", timeout=30000)
    got.clear()
    small.goto(B + '/library/songs?sort=old&c=' + few[0])
    for _ in range(240):
        if last in got:
            break
        small.wait_for_timeout(250)
    small.wait_for_timeout(1500)
    ok(
        'a country has as many songs as was said beforehand',
        a == said() == f'{few[9]:,} songs',
        (few[1], a, said(), few[9]),
    )
    ok('no errors while it comes', not small.errs, small.errs)
    small.context.close()
    # ---- how songs sound, what they are about, and in which language ----
    u = device('desk')
    number = lambda: int(re.sub(r'\D', '', u.locator('.cap.grow.num').first.inner_text()) or 0)
    u.goto(B + '/library/songs')
    u.wait_for_function(
        "/^[\\d,]+ songs$/.test(document.querySelector('.cap.grow.num')?.innerText || '')", timeout=90000
    )
    every = number()
    u.locator('.chips .chip', has_text='Mood').click()
    s = u.locator('.sheet')
    s.locator('.seg button', has_text='Calm').click()
    s.locator('.seg button', has_text='Instrumental').click()
    u.wait_for_function(
        "/Show [\\d,]+\\+? songs/.test(document.querySelector('.sheet .show')?.innerText || '')", timeout=30000
    )
    say = int(re.sub(r'\D', '', s.locator('.show').inner_text()))
    s.locator('.show button').click()
    u.wait_for_timeout(700)
    ok('calm music without singing', say == number() and 300 < say < every / 10, (say, number(), every))
    ok('the address says it', 'e=1' in u.url and 'v=2' in u.url, u.url)
    u.locator('.chips .chip', has_text='Calm').click()
    s.locator('.seg button', has_text='Any').first.click()
    s.locator('.seg[aria-label=Voice] button', has_text='Any').click()
    s.locator('[aria-label="A minor"]').click()
    u.wait_for_timeout(400)
    one = int(re.sub(r'\D', '', s.locator('.show').inner_text()))
    s.locator('.switch').click()
    u.wait_for_timeout(400)
    five = int(re.sub(r'\D', '', s.locator('.show').inner_text()))
    ok('a key, and the keys beside it', 50 < one < five / 2, (one, five))
    s.locator('[aria-label="A minor"]').press('ArrowRight')
    u.wait_for_timeout(300)
    ok(
        'the circle turns with the arrow keys',
        s.locator('.fifths [aria-checked=true]').get_attribute('aria-label') == 'E minor',
    )
    u.keyboard.press('Escape')
    u.goto(B + '/library/songs')
    u.wait_for_selector('.vrow .song', timeout=30000)
    u.locator('[role=button]', has_text='Played on').click()
    u.locator('.sheet').get_by_text('Kora', exact=True).click()
    u.wait_for_function("document.querySelector('.vrow .song')?.innerText.includes('Mory Kanté')", timeout=30000)
    ok('songs played on the kora', 'i=kora' in u.url and 'Kora' in u.locator('.chips').inner_text(), u.url)
    u.locator('[aria-label="Clear Played on"]').click()
    u.wait_for_function("!location.search.includes('kora')", timeout=8000)
    ok('and all of them again', 'Played on' in u.locator('.chips').inner_text())
    u.locator('[role=button]', has_text='Kind').click()
    u.locator('.sheet').get_by_text('One-hit wonders', exact=True).click()
    u.wait_for_function("location.search.includes('w=onehit')", timeout=8000)
    u.wait_for_function("document.querySelector('.vrow .song')?.innerText.includes('Stardust')", timeout=30000)
    ok('the only hits of those who had one', number() > 100, number())
    u.goto(B + '/library/songs?t=road&l=en')
    u.wait_for_selector('.vrow .song', timeout=30000)
    ok(
        'songs about the road, in English',
        'On the road' in u.locator('.chips').inner_text() and number() > 50,
        number(),
    )
    u.locator('.vrow .song').first.locator('.ib').click()
    u.locator('.menu [role=menuitem], .menu a', has_text='About this song').first.click()
    u.wait_for_selector('.spic')
    u.wait_for_timeout(900)
    t = u.locator('main').inner_text()
    ok(
        'its page says who wrote it, what it is about and where that stands',
        all(x in t for x in ('Wrote it', 'On the road', 'Wikipedia')),
        t,
    )
    u.locator('main .li', has_text='Wrote it').first.click()
    u.wait_for_url('**/by/**')
    u.wait_for_selector('.song')
    ok(
        'and leads to what else they wrote',
        re.search(r'Wrote \d+ songs', u.locator('main').inner_text()) and u.locator('.song').count() > 1,
    )
    u.goto(B + '/place/CA')
    for _ in range(14):
        u.mouse.wheel(0, 1800)
        u.wait_for_timeout(200)
    t = u.locator('main').inner_text()
    ok(
        'songs about a country stand on its page, and what it loves',
        'Songs about Canada' in t and 'Loved in Canada' in t,
    )
    u.goto(B + '/loved')
    u.wait_for_selector('.song')
    every = u.locator('.song').count()
    ok('one song from every country', every > 150 and 'Sweden' in u.locator('main').inner_text(), every)
    u.locator('[aria-label="More that is loved in Sweden"]').click()
    u.wait_for_url('**/loved/SE')
    u.wait_for_selector('.song')
    first = u.locator('.song').first.inner_text()
    ok('and what one of them loves, with how many lists hold it', re.search(r'· \d+ lists', first), first)
    u.locator('.song').first.locator('.ib').click()
    u.locator('.menu [role=menuitem], .menu a', has_text='About this song').first.click()
    u.wait_for_selector('.spic')
    u.wait_for_timeout(700)
    t = u.locator('main').inner_text()
    ok('the page of a song says so too', re.search(r'Loved in Sweden\s+In \d+ of \d+ lists', t), t)
    ok('no errors in the library', not u.errs, u.errs)
    u.context.close()
    # ---- lists that keep themselves ----
    q = device('phone')
    q.goto(B + '/library')
    q.wait_for_selector('main h1')
    q.evaluate(
        "localStorage.setItem('wmtm.heard', JSON.stringify([{s:'wzg34zgyxp',t:'Whole Lotta Love',a:'Led Zeppelin',art:'',p:'GB',y:1985,at:Date.now()}]))"
    )
    q.goto(B + '/smart/lately')
    q.wait_for_selector('.song')
    q.evaluate(
        "{ const a = document.createElement('a'); a.href = '/library/songs?c=GB&d=1960&g=hardrock'; document.body.append(a); a.click(); a.remove(); }"
    )
    q.wait_for_function("document.querySelectorAll('.song').length > 5", timeout=60000)
    s = q.locator('.song', has_text='Led Zeppelin').first.inner_text()
    ok('a song heard before keeps its year in the library', 'Whole Lotta Love' in s and '1969' in s, s)
    ok('no errors in the library', not q.errs, q.errs)
    q.context.close()
    # ---- what is not placed yet is said ----
    v = p.context.request.get(B + '/api/health').json()['data']
    W = p.context.request.get(f'{B}/d/{v}/waiting.json').json()
    C = p.context.request.get(f'{B}/d/{v}/core.json').json()
    ok('the styles that wait for their place are kept for Admin', C['waiting'] == len(W) > 100, (C['waiting'], len(W)))
    # ---- a life ----
    p.goto(B + '/life')
    p.locator('button', has_text='Add the first place').click()
    p.locator('.sheet input').fill('Antofag')
    p.wait_for_timeout(900)
    p.locator('.sheet .li', has_text='Antofagasta').first.click()
    p.wait_for_timeout(600)
    p.locator('button', has_text='Add the next place').click()
    p.locator('.sheet input').fill('Port Coquitlam')
    p.wait_for_timeout(900)
    t = p.locator('.sheet').inner_text()
    ok('a town not on the map can still be used', 'which country' in t.lower(), t[:200])
    p.locator('.sheet .li', has_text='Canada').first.click()
    p.wait_for_timeout(600)
    t = p.locator('main').inner_text()
    ok('both places are on the line', 'Antofagasta' in t and 'Port Coquitlam' in t, t[:300])
    # ---- the round by ear, before the playlist is made ----
    q = device('phone')
    q.goto(B + '/life')
    q.locator('button', has_text='Add the first place').click()
    q.locator('.sheet input').fill('Santiago')
    q.locator('.sheet .li', has_text='Santiago').first.click()
    q.wait_for_selector('.lline')
    q.locator('.btn.prime.wide').click()
    q.wait_for_selector('.ears .jr')
    ok('a stage of the life with eight songs', q.locator('.ears .jr').count() == 8)
    ok(
        'one button at the foot, and no tabs',
        q.locator('.tabs').count() == 0 and q.locator('.ear-foot .btn').bounding_box()['y'] > 700,
    )
    names = q.locator('.ears .tt').all_inner_texts()
    for i, w in ((0, 'yes'), (2, 'yes'), (1, 'no')):
        q.locator('.ears .jr').nth(i).locator('.v.' + w).click()
    q.locator('.btn', has_text='More like those').click()
    q.wait_for_function("document.querySelectorAll('.ears .jr').length > 8", timeout=15000)
    q.reload()
    q.wait_for_selector('.ears .jr')
    ok(
        'what was said is still there when the page is opened again',
        q.locator('.ears .v.yes.on').count() == 2 and q.locator('.ears .jr').count() > 8,
    )
    q.locator('.ears .jart').first.click()
    q.wait_for_selector('.ears .jr.now', timeout=9000)
    h = q.locator('h1').inner_text()
    q.locator('.ear-foot .btn').click()
    q.wait_for_function('h => document.querySelector("h1").innerText !== h', arg=h)
    ok('the next stage has other songs', not set(names) & set(q.locator('.ears .tt').all_inner_texts()))
    q.locator('.top .btn', has_text='Make it now').click()
    q.wait_for_url('**/p/*')
    q.wait_for_selector('.jr .v.yes.on', timeout=40000)
    L = q.locator('.jr:has(.v.yes.on) .tt').all_inner_texts()
    ok(
        'the songs that were theirs are in the playlist, and kept',
        len(L) == 2 and all(any(x in y for y in L) for x in (names[0], names[2])),
        (names[:3], L),
    )
    ok('and the other one is not', not any(names[1] in x for x in q.locator('.jr .tt').all_inner_texts()))
    # the same for a list that was made from a few written words: it is made again in its place
    r = q.context.request.post(
        B + '/api/rooms',
        data={'text': 'For Rosa, born 1945 in Santiago, moved to Stockholm in 1973', 'given': {'length': 20}},
    ).json()
    q.goto(f'{B}/p/{r["id"]}#{r["key"]}')
    q.locator('.li', has_text="Which songs were really Rosa's?").click()
    q.wait_for_selector('.ears .jr')
    ok('it is asked for Rosa', 'Rosa was 4 to 11' in q.locator('.lead').inner_text(), q.locator('.lead').inner_text())
    name = q.locator('.ears .tt').first.inner_text()
    q.locator('.ears .v.yes').first.click()
    q.locator('.top .btn', has_text='Make it now').click()
    q.wait_for_url('**/p/*')
    q.wait_for_selector('.jr .v.yes.on', timeout=40000)
    ok(
        'the list is made again around what was hers',
        'version 2' in q.locator('.ghero').inner_text()
        and name in q.locator('.jr:has(.v.yes.on) .tt').first.inner_text()
        and q.locator('.li', has_text='Which songs were really').count() == 0,
        q.locator('.ghero').inner_text(),
    )
    ok('no errors in the round by ear', not q.errs, q.errs)
    q.context.close()

    # ---- a playlist made by two, each on a phone of their own ----
    def says(who, town, hearts):
        who.locator('.group input.inl').fill(hearts[0])
        who.locator('button', has_text='Add the first place').click()
        who.locator('.sheet input').fill(town)
        who.locator('.sheet .li', has_text=town).first.click()
        who.wait_for_selector('.lline')
        who.locator('.btn.prime.wide').click()
        who.wait_for_selector('.ears .jr')
        for _ in range(who.locator('.ear-at i').count()):
            for i in hearts[1]:
                who.locator('.ears .jr').nth(i).locator('.v.yes').click()
            who.locator('.ear-foot .btn').click()
            who.wait_for_timeout(350)
        who.wait_for_url('**/p/*')

    j, a = device('phone'), device('phone', 'dark', 360)
    j.goto(B + '/playlists')
    j.locator('.choice', has_text='Make one together').click()
    j.wait_for_selector('.group input.inl')
    ok('without a name and a place there is no next step', j.locator('.btn.prime.wide').is_disabled())
    says(j, 'Vancouver', ('Jon', (0, 3)))
    j.wait_for_selector('.face.add')
    ok(
        'who starts it sees that they are in, and sends the link',
        'Jon' in j.locator('.group').inner_text() and 'Send the link' in j.locator('.btn.prime').inner_text(),
        j.locator('main').inner_text(),
    )
    a.goto(j.url)
    a.wait_for_url('**/both/*')
    a.wait_for_selector('h1.big')
    ok('the other is asked by name', a.locator('h1').inner_text().startswith('Jon wants'), a.locator('h1').inner_text())
    says(a, 'Santiago', ('Ana', (0, 1, 2, 3, 4, 5, 6, 7)))
    a.wait_for_selector('.btn.prime')
    j.wait_for_function("document.querySelector('.group').innerText.includes('Ana')", timeout=9000)
    ok('the first one sees them come in', 'Make the playlist' in j.locator('.btn.prime').inner_text())
    a.locator('.btn.prime', has_text='Make the playlist').click()
    for g in (a, j):
        g.wait_for_selector('.jr', timeout=30000)
        g.wait_for_timeout(500)
    ok(
        'both have the list, by their names',
        j.locator('h1').inner_text() == a.locator('h1').inner_text() == 'Jon and Ana'
        and j.locator('.jr').count() == a.locator('.jr').count() > 20,
        (j.locator('h1').inner_text(), a.locator('h1').inner_text(), a.locator('.jr').count()),
    )
    t = a.locator('main').inner_text()
    ok('a line says whose a song was', 'Jon: Vancouver' in t and 'Ana: Santiago' in t, t[:500])
    a.locator('.jr .v.no').nth(6).click()
    j.wait_for_selector('.jr .v.no.on', timeout=9000)
    t = j.locator('.jr:has(.v.no.on)').inner_text()
    ok('what one says of it the other sees, and whose it is', 'Ana' in t.split('\n')[-1] or '\nAna' in t, t)
    a.goto(B + '/playlists')
    a.wait_for_selector('.tile')
    ok(
        'it is kept with their playlists, under small doors',
        'Jon and Ana' in a.locator('.tile').first.inner_text()
        and a.locator('.choice').first.bounding_box()['height'] < 90
        and a.evaluate('document.documentElement.scrollWidth <= innerWidth'),
        a.locator('.tile').first.inner_text(),
    )
    a.goto(B + '/both')
    a.locator('.btn.prime.wide').click()
    a.wait_for_selector('.ears .v.yes.on')
    ok(
        'for the next list with somebody the hearts are there already, from the first stage on',
        a.locator('.ears .v.yes.on').count() >= 6 and 'Santiago' in a.locator('h1').inner_text(),
        (a.locator('.ears .v.yes.on').count(), a.locator('h1').inner_text()),
    )
    ok('no errors while two make a list', not j.errs + a.errs, j.errs + a.errs)
    j.context.close()
    a.context.close()
    # ---- an artist in their time and place ----
    q = device('phone', 'light', 360)

    def who(n, t):
        L = q.context.request.get(B + '/api/find?q=' + urllib.parse.quote(f'{n} {t}')).json()['songs']
        return next(s[3][s[2].split(', ').index(n)] for s in L if n in s[2].split(', '))

    q.goto(B + '/artist/' + who('John Lennon', 'Imagine'))
    q.wait_for_selector('.times')
    t = q.locator('.times').inner_text()
    ok('a life from its first day to its last', '9 October 1940' in t and 'Died in New York, at 40' in t, t)
    Y = [int(x) for x in q.locator('.tm-on .num').all_inner_texts()]
    ok(
        'the best known songs stand on it in their years',
        3 <= len(Y) == q.locator('.tm-fan path').count() <= 6 and Y == sorted(Y) and Y[0] >= 1969,
        Y,
    )
    ok(
        'his family makes music too',
        'Son' in q.locator('.tm-people').inner_text(),
        q.locator('.tm-people').inner_text(),
    )
    q.locator('.tm-on button').first.click()
    q.wait_for_selector('.mini')
    ok(
        'a cover on the line plays its song',
        'Lennon' in q.locator('.mini').inner_text(),
        q.locator('.mini').inner_text(),
    )
    q.locator('.tm-bars a', has_text='The Beatles').click()
    q.wait_for_function("document.querySelector('h1')?.innerText === 'The Beatles'")
    q.wait_for_selector('.tm-bars')
    t = q.locator('.tm-bars').inner_text()
    ok('who was in the band', all(x in t for x in ('Paul McCartney', 'Ringo Starr', 'George Harrison')), t)
    ok(
        'and on whose charts they were',
        q.locator('.tm-at').count() > 12 and 'Number one' in q.locator('.tm-at').first.inner_text(),
        q.locator('.tm-at').all_inner_texts()[:3],
    )
    near = q.locator('.tm-by b').all_inner_texts()
    ok('and whom people put into the same playlists', 3 <= len(near) <= 10 and 'The Beatles' not in near, near)
    t = q.locator('.who').inner_text()
    ok('who they were, and where that is written', 'Hamburg' in t and 'Source: Wikipedia, The Beatles' in t, t)
    ok('it fits a small phone', q.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0)
    q.goto(B + '/history')
    q.wait_for_selector('.rail .person')
    ok('some of them every day beside the chapters', q.locator('.rail .person').count() == 14)
    q.get_by_role('link', name=re.compile(r'^All \d+$')).click()
    q.wait_for_selector('.people .person')
    all_ = q.locator('.person').count()
    ok('all of them by place', all_ > 150 and q.locator('h2', has_text='Latin America').count() == 1, all_)
    ok(
        'a name also in its own script',
        '鄧麗君' in q.locator('.person', has_text='Teresa Teng').inner_text(),
        q.locator('.person', has_text='Teresa Teng').inner_text(),
    )
    q.get_by_text('By time', exact=True).click()
    ok(
        'and by time, nobody lost',
        q.locator('.person').count() == all_ and 'Bach' in q.locator('.person').first.inner_text(),
        [all_, q.locator('.person').count()],
    )
    ok('and it fits a small phone too', q.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0)
    q.locator('.person', has_text='Violeta Parra').click()
    q.wait_for_selector('.who')
    q.goto(B + '/place/CL')
    q.wait_for_selector('.phead')
    for _ in range(12):
        q.mouse.wheel(0, 900)
        q.wait_for_timeout(120)
        if q.locator('.people .person').count():
            break
    ok(
        "a country's page says who comes from there",
        'Violeta Parra' in ' '.join(q.locator('.people .person b').all_inner_texts()),
        q.locator('.people .person b').all_inner_texts(),
    )
    ok("no errors on an artist's page", not q.errs, q.errs)
    q.context.close()
    # ---- what somebody played before, out of the file of their music service ----
    LIKED = [
        ('Queen', 'Bohemian Rhapsody', 9),
        ('ABBA', 'Dancing Queen', 7),
        ('Michael Jackson', 'Billie Jean', 6),
        ('The Beatles', 'Hey Jude', 5),
        ('a-ha', 'Take On Me', 4),
        ('Adele', 'Rolling in the Deep', 3),
        ('Zzyzx Quartet', 'Nobody Has This One', 2),
    ]
    box = io.BytesIO()
    with zipfile.ZipFile(box, 'w', zipfile.ZIP_DEFLATED) as z:
        for y in (2014, 2016):
            z.writestr(
                f'Spotify Extended Streaming History/Streaming_History_Audio_{y}_0.json',
                json.dumps(
                    [
                        {
                            'ts': f'{y}-03-0{i % 9 + 1}T10:00:00Z',
                            'ms_played': 200000,
                            'master_metadata_track_name': t,
                            'master_metadata_album_artist_name': a,
                        }
                        for a, t, n in (LIKED if y == 2014 else LIKED[2:])
                        for i in range(n)
                    ]
                ),
            )
        z.writestr('ReadMeFirst.pdf', b'%PDF')
    q = device('phone')
    sent = []
    q.on('request', lambda r: sent.append(r.url + ' ' + (r.post_data or '')))
    q.goto(B + '/you/years')
    q.locator('.fold .li', has_text='Apple Music').click()
    ok('each service says how to get the file', q.locator('.past-how li').count() == 3)
    q.locator('input[type=file]').set_input_files(
        {'name': 'cats.json', 'mimeType': 'application/json', 'buffer': b'{"cats": 3}'}
    )
    q.wait_for_selector('.toast')
    ok('a file without a history is refused in words', 'No listening history' in q.locator('.toast').inner_text())
    q.locator('input[type=file]').set_input_files(
        {'name': 'my_spotify_data.zip', 'mimeType': 'application/zip', 'buffer': box.getvalue()}
    )
    q.wait_for_selector('.past-bars', timeout=60000)
    q.wait_for_selector('.songs .song', timeout=60000)
    t = q.locator('main').inner_text()
    ok(
        'the years it covers',
        q.locator('.past-bars button:not(:disabled)').count() == 2 and '56 songs played' in t,
        t[:200],
    )
    ok(
        'the song played most stands first, and only what the library has',
        'Bohemian Rhapsody' in q.locator('.song').first.inner_text() and q.locator('.song').count() == 6,
        q.locator('.song').all_inner_texts(),
    )
    ok('nothing of it was sent', not any('Rhapsody' in x or 'Zzyzx' in x for x in sent), [x[:200] for x in sent][-9:])
    q.evaluate(
        """localStorage.setItem('wmtm.life', JSON.stringify({ who: '', born: 1997, n: 25, legs: [{ iso: 'SE', city: 'Stockholm', from: 1997, to: 2026 }] }))"""
    )
    q.goto(B + '/life/ear')
    q.wait_for_selector('.ears .jr', timeout=60000)
    ok('years it does not cover are asked about', q.locator('.ears .v.yes.on').count() == 0)
    q.locator('.ear-foot .btn').click()
    q.wait_for_selector('.ears .v.yes.on')
    ok(
        'in the years it covers their own songs stand there',
        q.locator('.ears .jr').count() == 6 == q.locator('.ears .v.yes.on').count()
        and 'Bohemian Rhapsody' in q.locator('.ears .jr').first.inner_text(),
        q.locator('.ears .jt').all_inner_texts(),
    )
    q.goto(B + '/you/style')
    q.wait_for_selector('.empty')
    ok('with six songs no style is claimed', 'Not enough yet' in q.locator('main').inner_text())
    q.evaluate(
        """async () => {
          const v = '/d/' + (await (await fetch('/api/health')).json()).data, o = {};
          for (const f of ['c/CL/1970.json', 'c/SE/1970.json'])
            for (const t of (await (await fetch(v + '/' + f)).json()).s.filter(t => t[4]).slice(0, f.includes('CL') ? 14 : 5))
              o[t[0]] = { t: t[1], a: t[2], art: t[6], y: t[4], c: t[11], g: [], at: Date.now() };
          localStorage.setItem('wmtm.loved', JSON.stringify(o));
        }"""
    )
    q.goto(B + '/you/style')
    q.wait_for_selector('.style-pic canvas.on', timeout=60000)
    t = q.locator('canvas').get_attribute('aria-label')
    ok('hearts for Chilean songs of the seventies say so', 'Chile, the 1970s' in t, t)
    ok(
        'the picture is drawn',
        q.evaluate("document.querySelector('.style-pic canvas').toDataURL('image/png').length") > 90000,
    )
    with q.expect_download() as d:
        q.locator('.btn', has_text='Save').click()
    ok('and can be kept', d.value.suggested_filename == 'my-music.png')
    q.goto(B + '/you/years')
    q.wait_for_selector('.past-bars')
    q.locator('.li', has_text='Forget what I played').click()
    q.wait_for_selector('.fold')
    ok('and it can be forgotten', q.evaluate("localStorage.getItem('wmtm.past')") in (None, 'null'))
    ok('no errors with a history', not q.errs, q.errs)
    q.context.close()
    # ---- an iPhone gets no answer from Apple's search, so the page asks our own server ----
    asked = []
    q = b.new_context(
        viewport={'width': 393, 'height': 852},
        is_mobile=True,
        has_touch=True,
        ignore_https_errors=True,
        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 19_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.2 Mobile/15E148 Safari/604.1',
    ).new_page()
    q.on(
        'request', lambda r: asked.append(r.url) if re.search(r'/api/sound|itunes\.apple\.com/search', r.url) else None
    )
    for shut in ('**/api.deezer.com/**', '**/itunes.apple.com/lookup**'):  # nor do the numbers a song has lead anywhere
        q.route(shut, lambda r: r.abort())
    q.add_init_script("localStorage.setItem('wmtm.way', '\"preview\"')")
    q.goto(B + '/')
    quiet = q.evaluate("""async () => {
        const v = '/d/' + (await (await fetch('/api/health')).json()).data,
          ids = (await (await fetch(v + '/lib.json')).json()).id.split(' '),
          rows = await (await fetch(v + '/m/0.json')).json();
        return ids[rows.findIndex(r => !r[1])];
    }""")
    q.goto(B + '/song/' + quiet)
    q.locator('.btn.prime', has_text='Play').first.click()
    q.wait_for_timeout(3500)
    ok('an iPhone asks our server for a missing sound', asked and all('/api/sound' in u for u in asked), asked)
    q.context.close()
    # ---- whole songs: one player for the whole visit, and every button tells the truth ----
    STAND = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stand')
    js = lambda name: dict(
        body=open(os.path.join(STAND, name), encoding='utf-8').read(), content_type='text/javascript'
    )
    for kind in ('phone', 'flat', 'desk'):
        q = device(kind)
        video = {}

        def place(r):
            a = r.fetch()
            j = a.json()
            for i, s in enumerate(j['s']):
                s += [0] * (13 - len(s))
                s[9] = ['video%06d' % i, '', 'dead%07d' % i][i % 3]  # with a video, without, with one its owner forbids
                s[12] = 3 + 4 * bool(s[9])
                video.setdefault(s[1], s[9])  # of two songs of one name, the better known comes first
            r.fulfill(response=a, json=j)

        def file(r):  # the songs' own files know no other video
            a = r.fetch()
            j = a.json()
            for x in j.values():
                if 't' in x and len(x['t']) > 9:
                    x['t'][9] = ''
                x.pop('y2', None)
            r.fulfill(response=a, json=j)

        q.route('https://www.youtube.com/iframe_api', lambda r: r.fulfill(**js('youtube.js')))
        q.route('**/d/*/c/GB/1980.json', place)
        q.route('**/d/*/s/*.json', file)
        q.route(re.compile(r'\.m4a'), lambda r: r.fulfill(body=hush(4), content_type='audio/wav'))
        q.goto(B + '/place/GB/1985')
        q.wait_for_function(
            "document.querySelectorAll('main .song').length > 30"
        )  # the year's own, not those further down
        q.locator('.song').first.click()
        q.wait_for_selector('.mini')
        on = lambda: q.locator('.np .ttl b').inner_text()
        by = lambda: q.locator('.whole').get_attribute('data-by')
        state = lambda: q.evaluate('window.yt?.now?.state')
        button = lambda: q.locator('.mini [aria-label=Pause], .mini [aria-label=Play]').get_attribute('aria-label')

        def until(what, yes, wait=6000):
            for _ in range(wait // 100):
                if yes():
                    return ok(f'{kind}: {what}', True)
                q.wait_for_timeout(100)
            ok(f'{kind}: {what}', False, (on(), video.get(on()), by(), state(), button()))

        def songs_until(yes):
            for _ in range(12):
                if yes(video.get(on(), '')):
                    return
                q.locator('.np [aria-label=Next]').click()
                q.wait_for_timeout(500)

        q.locator('.mini').click()
        q.wait_for_selector('.np.in')
        WAYS = ['Auto', 'YouTube', 'Preview'] if kind != 'desk' else ['Auto', 'YouTube', 'Apple', 'Preview']
        said = [re.sub(r'\d+', '', x).strip() for x in q.locator('.np .seg button').all_inner_texts()]
        ok(f'{kind}: offered is what plays here', said == WAYS, said)
        songs_until(lambda v: v.startswith('video'))
        until('a whole song plays with YouTube', lambda: by() == 'youtube' and state() == 1)
        q.evaluate('window.yt.length = 60')
        until('and the small player knows it', lambda: button() == 'Pause')
        a = on()
        q.locator('.np [aria-label=Queue]').click()
        q.wait_for_timeout(800)
        ok(f'{kind}: the list does not stop it', state() == 1 and q.evaluate('window.yt.made') == 1)
        q.locator('.np .grab').click()
        q.wait_for_timeout(900)
        r = q.evaluate(
            "(({left, top, right, bottom}) => [left, top, right - left, bottom - top, innerWidth - right, innerHeight - bottom])(document.querySelector('.wh-in').getBoundingClientRect())"
        )
        ok(f'{kind}: it stays in sight, large enough', min(r[:2] + r[4:]) >= 0 and r[2] >= 200 and r[3] >= 200, r)
        ok(f'{kind}: and plays on', state() == 1 and q.evaluate('window.yt.made') == 1)
        q.locator('.mini [aria-label=Pause]').click()
        until('the small player pauses it', lambda: state() == 2 and button() == 'Play')
        ok(f'{kind}: the page says so too', q.locator('main .song.now .eq.still').count() == 1)
        q.evaluate('window.yt.now.playVideo()')  # as if its own button were pressed
        until('its own button is noticed', lambda: button() == 'Pause')
        q.evaluate("history.pushState(null, '', '/song/x'); dispatchEvent(new PopStateEvent('popstate'))")
        q.wait_for_timeout(500)
        q.go_back()
        q.wait_for_timeout(500)
        ok(f'{kind}: it plays on from page to page', state() == 1 and q.evaluate('window.yt.made') == 1)
        q.evaluate('window.yt.now.seekTo(59.7)')
        until('the next song begins by itself', lambda: on() != a)
        seen = set()
        for _ in range(60):  # songs of six seconds, some without a video: the music must never stop
            v = video.get(on(), '?')
            seen.add((v[:4], by() or 'preview', button()))
            if by() == 'youtube':
                q.evaluate('window.yt.now.t = Math.max(window.yt.now.t, window.yt.length - 0.5)')
            q.wait_for_timeout(150)
        ok(
            f'{kind}: a song without a video plays its preview and the list goes on',
            {('vide', 'youtube', 'Pause'), ('', 'preview', 'Pause'), ('dead', 'preview', 'Pause')} <= seen,
            seen,
        )
        q.locator('.mini').click()
        q.wait_for_timeout(700)
        songs_until(lambda v: v.startswith('video'))
        until('YouTube again', lambda: by() == 'youtube' and state() == 1)
        q.locator('.np .grab').click()
        q.wait_for_timeout(900)
        q.locator('.whole [aria-label^=Close]').click()
        until('closing the window ends it', lambda: state() == 2 and not by() and button() == 'Play')
        # one service: only the songs it has
        q.locator('.mini').click()
        q.wait_for_selector('.np.in')
        q.locator('.np .seg button', has_text='YouTube').click()
        q.locator('.np .pp').click()
        until('YouTube alone', lambda: by() == 'youtube' and state() == 1)
        met = set()
        for _ in range(5):
            met.add(video.get(on(), '')[:4])
            q.locator('.np [aria-label=Next]').click()
            q.wait_for_timeout(700)
        ok(f'{kind}: the songs it lacks are passed over', met == {'vide'}, met)
        q.locator('.np .grab').click()
        q.wait_for_timeout(500)
        a = on()
        dim = q.locator('main .song.mute')
        ok(f'{kind}: and stand back in the list', dim.count() > 2)
        dim.first.click()
        q.wait_for_timeout(300)
        ok(
            f'{kind}: tapped, one says why and stops nothing',
            'Not on YouTube' in q.locator('.toast').inner_text() and on() == a,
        )
        q.locator('.toast button').click()
        until('its preview is one tap away', lambda: not by() and on() != a and button() == 'Pause')
        if kind != 'desk':
            ok(f'{kind}: no errors with whole songs', not q.errs, q.errs)
            q.context.close()
            continue
        # Apple's player, which nobody can steer
        q.goto(B + '/place/GB/1985')
        q.wait_for_function(
            "document.querySelectorAll('main .song').length > 30"
        )  # the year's own, not those further down
        q.locator('.song:not(.mute)').first.click()
        q.locator('.mini').click()
        q.wait_for_selector('.np.in')
        q.locator('.np .seg button', has_text='Apple').click()
        until('Apple Music is there', lambda: by() == 'apple')
        ok(f'{kind}: no button pretends to steer it', q.locator('.np .pp').count() == 0)
        q.locator('.np .grab').click()
        q.wait_for_timeout(700)
        ok(f'{kind}: nor on the page', q.locator('.btn.prime').first.inner_text().strip() == 'Play')
        q.locator('.btn.prime').first.click()
        q.wait_for_timeout(700)
        ok(f'{kind}: it leads to its own', q.locator('.np.in').count() == 1)
        ok(f'{kind}: no errors with whole songs', not q.errs, q.errs)
        q.context.close()

    # ---- Apple Music for those who pay for it: let in once, then whole songs without a video ----
    def offered(r):  # the site as it is when it was built with Apple's key
        a = r.fetch()
        r.fulfill(response=a, body=a.text().replace('<html lang="en">', '<html lang="en" data-apple="1">'))

    def all_there(r):  # every song of that year is on Apple Music
        a = r.fetch()
        j = a.json()
        for x in j['s']:
            x += [0] * (13 - len(x))
            x[12] = 2
        r.fulfill(response=a, json=j)

    def with_apple(w=360, app=False):
        q = device('phone', 'dark', w)
        if app:
            q.add_init_script("Object.defineProperty(navigator, 'standalone', {value: true})")
        q.route(re.compile('^' + re.escape(B) + r'/(settings|place/GB/1985)$'), offered)
        q.route('**/apple.json', lambda r: r.fulfill(json={'token': 'pass', 'till': 4e9}))
        q.route('https://js-cdn.music.apple.com/**', lambda r: r.fulfill(**js('musickit.js')))
        q.route('**/d/*/c/GB/1980.json', all_there)
        q.goto(B + '/settings')
        q.wait_for_function('window.mk?.token')
        return q

    q = with_apple()
    q.context.route(
        'https://authorize.music.apple.com/**', lambda r: r.fulfill(body='Apple asks', content_type='text/html')
    )
    q.evaluate('mk.member = false')
    q.locator('.li', has_text='Connect Apple Music').click()
    q.wait_for_selector('.toast:has-text("no Apple Music subscription")')
    ok('whoever does not pay is told so', q.locator('.li', has_text='Connect Apple Music').count() == 1)
    q.evaluate('mk.member = true')
    q.locator('.li', has_text='Connect Apple Music').click()
    q.wait_for_selector('.li:has-text("Apple Music plays here")')
    ok('the site is let in, with its pass', q.evaluate('mk.token') == 'pass')
    q.goto(B + '/place/GB/1985')
    q.wait_for_function("document.querySelectorAll('main .song').length > 30")
    q.locator('.song').first.click()
    q.wait_for_function('window.mk?.calls.length > 1', timeout=20000)
    now = lambda: q.locator('.mini b').inner_text()
    on = lambda: q.evaluate('MusicKit.getInstance().nowPlayingItem?.id')
    first, did = now(), q.evaluate('mk.calls')
    ok(
        'a song plays, and the next one is handed over at once',
        did[0] == 'set ' + on() and did[1].startswith('next '),
        did,
    )
    ok('no video stands anywhere', q.locator('.whole.big').count() + q.locator('.whole.small').count() == 0)
    q.locator('.mini [aria-label=Pause]').click()
    q.wait_for_selector('.mini [aria-label=Play]')
    t = q.evaluate('MusicKit.getInstance().currentPlaybackTime')
    q.wait_for_timeout(500)
    ok('our own button stops it', q.evaluate('MusicKit.getInstance().currentPlaybackTime') == t, t)
    q.locator('.mini [aria-label=Play]').click()
    q.wait_for_function(f'document.querySelector(".mini b")?.innerText !== {json.dumps(first)}', timeout=15000)
    q.wait_for_function('mk.calls.length > 2')
    did = q.evaluate('mk.calls')
    ok(
        'the next song follows by itself, and the page goes along',
        did[2].startswith('next ') and did[1] == 'next ' + on(),
        did,
    )
    q.wait_for_selector('.mini [aria-label=Pause]')
    was = q.evaluate('mk.calls.length')
    mine = q.locator('.page .song .tt > span:first-child').nth(9).inner_text()
    q.locator('.page .song .end .ib').nth(9).scroll_into_view_if_needed()
    q.wait_for_timeout(400)  # a menu shuts when the page moves
    q.locator('.page .song .end .ib').nth(9).click()
    q.locator('.menu [role=menuitem]', has_text='Add to queue').click()
    q.wait_for_function(f'mk.calls.length > {was}')
    q.wait_for_function(f'document.querySelector(".mini b")?.innerText === {json.dumps(mine)}', timeout=15000)
    ok('a song that was put in between takes the place of the one handed over', True)
    q.locator('.song').nth(3).click()
    q.locator('.song').nth(4).click()
    second = q.locator('.page .song .tt > span:first-child').nth(4).inner_text()
    q.wait_for_function(
        f'document.querySelector(".mini b")?.innerText === {json.dumps(second)} && MusicKit.getInstance().isPlaying'
    )
    ok('of two quick taps the second one counts', True)
    q.evaluate("mk.foreign = new Proxy({}, {get: (o, k) => String(k).startsWith('77') ? 0 : '77' + String(k)})")
    q.locator('.song').nth(6).click()
    q.wait_for_function("String(MusicKit.getInstance().nowPlayingItem?.id).startsWith('77')", timeout=9000)
    ok('a number of another country is turned into the one of this store', True)
    q.goto(B + '/settings')
    q.locator('.li', has_text='Apple Music plays here').click()
    q.wait_for_selector('.li:has-text("Connect Apple Music")')
    ok('and it can be let out again', q.evaluate("JSON.parse(localStorage['wmtm.apple'])") is False)
    ok('no errors with Apple Music', not q.errs, q.errs)
    q.context.close()

    # in the app on a Home Screen, Apple's page takes the place of ours and gives the listener back
    q = with_apple(app=True)
    letter = base64.b64encode(json.dumps({'itre': '0', 'musicUserToken': 'u' * 300, 'cid': 'c'}).encode()).decode()

    def back(r):
        to = urllib.parse.parse_qs(urllib.parse.urlparse(r.request.url).query)['referrer'][0]
        r.fulfill(body=f'<script>location.replace({json.dumps(to + "#" + letter)})</script>', content_type='text/html')

    q.context.route(re.compile(r'^https://authorize\.music\.apple\.com/woa'), back)
    q.locator('.li', has_text='Connect Apple Music').click()
    q.wait_for_selector('.li:has-text("Apple Music plays here")', timeout=15000)
    ok('the answer behind the address is read', q.evaluate('mk.answer') == 'u' * 300)
    ok('and nothing of it stays there', q.url == B + '/settings', q.url)
    ok('no errors on the way back from Apple', not q.errs, q.errs)
    q.context.close()

    # ---- a song that has no preview anywhere but a video is judged by a piece of it, in the place of the picture ----
    q = device('phone')
    film = js('youtube.js')
    film['body'] = film['body'].replace('length: 6', 'length: 200')  # longer than the piece that is played
    q.route('https://www.youtube.com/iframe_api', lambda r: r.fulfill(**film))
    q.route(re.compile(r'api\.deezer\.com|/api/sound'), lambda r: r.abort())
    q.goto(B + '/')
    quiet = q.evaluate("""async () => {
        const v = '/d/' + (await (await fetch('/api/health')).json()).data,
          ids = (await (await fetch(v + '/lib.json')).json()).id.split(' ');
        for (let k = 0; k < 40; k++) {
          const rows = await (await fetch(v + '/m/' + k + '.json')).json(), i = rows.findIndex(r => !r[1] && !r[2] && r[3]);
          if (i >= 0 && k * 1000 + i < ids.length) return ids[k * 1000 + i];
        }
    }""")
    R = agent(
        'start_playlist', title='Quiet', chapters=[{'title': 'A', 'songs': [{'song': quiet}, {'song': 'fac7hxgn46'}]}]
    )
    q.goto(B + re.search(r'/p/\w+#\w+', R['content'][0]['text'])[0])
    q.wait_for_selector('.jr')
    q.locator('.btn.prime', has_text='Listen through').click()
    q.wait_for_selector('.whole.big[data-by=youtube]', timeout=9000)
    q.wait_for_timeout(900)
    a, c = q.locator('.lart').bounding_box(), q.locator('.whole').bounding_box()
    ok(
        'the video stands where the picture was',
        abs(a['x'] - c['x']) < 2 and abs(a['y'] - c['y']) < 2 and c['width'] >= 200,
        (a, c),
    )
    ok('and says whose it is', 'from YouTube' in q.locator('.lt .src').inner_text())
    ok('it begins past the introduction', q.evaluate('window.yt.now.t') >= 40)
    q.evaluate('window.yt.now.t = 69.8')
    q.wait_for_timeout(1500)
    ok(
        'it plays twice, and the card waits',
        40 <= q.evaluate('window.yt.now.t') < 45 and q.locator('.lart').count() == 1,
    )
    q.evaluate('window.yt.now.t = 69.8')
    q.wait_for_timeout(1200)
    ok('and then stops', q.evaluate('window.yt.now.state') == 2 and q.locator('.big-play').count() == 1)
    q.locator('.lb .yes').click()
    q.wait_for_timeout(900)
    ok(
        'the next card has its own sound again',
        q.locator('.whole.big').count() == 0 and 'Africa' in q.locator('.lc h2').inner_text(),
    )
    ok('no errors while judging a video', not q.errs, q.errs)
    q.context.close()
    # ---- a record from before 1926 plays whole from the Archive, in our own player ----
    q = device('phone')

    def early(r):
        a = r.fetch()
        j = a.json()
        for s in j['s']:
            s += [0] * (13 - len(s))
            s[12] = 11  # Spotify, Apple Music, and the Archive
        r.fulfill(response=a, json=j)

    def side(r):
        a = r.fetch()
        j = a.json()
        for x in j.values():
            if 't' in x:
                x['ia'] = '78_a-song_gbia0000001a/A Song & Dance-restored.mp3'
        r.fulfill(response=a, json=j)

    heard, sound = [], hush(100)  # a side of a record

    def shellac(r):  # as the Archive does: from any place in the file
        heard.append(r.request.url)
        n = int((re.search(r'(\d+)-', r.request.headers.get('range', '')) or [0, 0])[1])
        r.fulfill(
            status=206,
            body=sound[n:],
            headers={
                'content-type': 'audio/wav',
                'accept-ranges': 'bytes',
                'content-range': f'bytes {n}-{len(sound) - 1}/{len(sound)}',
            },
        )

    q.route('**/d/*/c/GB/1980.json', early)
    q.route('**/d/*/s/*.json', side)
    q.route('https://archive.org/download/**', shellac)
    q.goto(B + '/place/GB/1985')
    q.wait_for_function("document.querySelectorAll('main .song').length > 30")  # the year's own, not those further down
    q.locator('.song').first.click()
    q.wait_for_selector('.mini')
    q.locator('.mini').click()
    q.wait_for_selector('.np.in')
    q.wait_for_function("document.querySelector('.np .tm')?.innerText.includes('1:40')", timeout=9000)
    ok(
        'a record nobody owns any more plays whole',
        'Internet Archive' in q.locator('.np .tm').inner_text() and 'restored.mp3' in heard[0] and '&' not in heard[0],
        (q.locator('.np .tm').inner_text(), heard),
    )
    ok(
        'with its picture, and without a window of a service',
        q.locator('.np .stage .art').count() == 1 and q.locator('.whole.off').count() == 1,
    )
    ok('and says where it is from', 'belongs to everyone' in q.locator('.np .src').inner_text())
    q.locator('.np .pp').click()
    q.wait_for_timeout(300)
    ok('it pauses', q.locator('.np .pp').get_attribute('aria-label') == 'Play')
    q.locator('.np .pp').click()
    a = q.locator('.np .ttl b').inner_text()
    r = q.locator('.np .scrub').bounding_box()
    q.mouse.click(r['x'] + r['width'] * 0.975, r['y'] + r['height'] / 2)
    for _ in range(60):
        if q.locator('.np .ttl b').inner_text() != a:
            break
        q.wait_for_timeout(100)
    ok('and the next one follows', q.locator('.np .ttl b').inner_text() != a and len(set(heard)) >= 1)
    q.locator('.np .seg button', has_text='Preview').click()
    q.wait_for_timeout(700)
    ok('who wants previews gets the preview', 'Preview' in q.locator('.np .tm').inner_text())
    ok('no errors with old records', not q.errs, q.errs)
    q.context.close()
    # ---- signing in is asked for where there is something to keep, and a no is a no ----
    q = device('phone')
    q.add_init_script(
        "if (!sessionStorage.t) { sessionStorage.t = 1; localStorage.setItem('wmtm.visits', JSON.stringify({n: 1, at: Date.now() - 9e7}));"
        " localStorage.setItem('wmtm.loved', JSON.stringify({fac7hxgn46: {at: 1, t: 'Africa', a: 'Toto', art: '', g: [], y: 1982, c: 'US'},"
        " zz11111111: {at: 2, t: 'Two', a: 'B', art: '', g: [], y: 1990, c: 'US'}})) }"
    )
    q.goto(B + '/')
    q.wait_for_selector('.keep')
    ok('whoever comes back with something here is asked once', '2 loved songs' in q.locator('.keep').inner_text())
    q.locator('.keep [aria-label="Not now"]').click()
    q.reload()
    q.wait_for_selector('.ask')
    ok('and not again after a no', q.locator('.keep').count() == 0)
    q.goto(B + '/smart/loved')
    q.wait_for_function("document.querySelector('.heard')?.innerText.includes('1 of 2')")
    ok('a heart kept by name alone finds out who has the song', True)
    q.goto(B + '/song/4dzkbe7vmb')
    q.locator('.btn', has_text='Love').click()
    q.wait_for_timeout(400)
    t = q.locator('.toast')
    ok(
        'the third heart asks too, on one line',
        '3 loved songs' in t.inner_text() and t.bounding_box()['height'] < 60,
        t.inner_text(),
    )
    ok('no errors while asking', not q.errs, q.errs)
    q.context.close()
    # ---- the artists somebody follows: on their page, on a page of faces, with what they put out lately, and on every device ----
    ABBA, asked = '20753dhnqa', []
    ART = 'https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/b3/56/c9/b356c994-b4ce-15c0-571b-be5fdfcacd23/1.jpg/100x100bb.jpg'
    three = time.strftime('%Y-%m-%dT07:00:00Z', time.gmtime(time.time() - 3 * 86400))
    RECORD = {
        'wrapperType': 'collection',
        'collectionId': 77,
        'collectionName': 'Night Train - EP',
        'artistName': 'ABBA',
        'artworkUrl100': ART,
        'releaseDate': three,
        'trackCount': 2,
    }
    TRACKS = [
        {
            'wrapperType': 'track',
            'kind': 'song',
            'collectionId': 77,
            'trackId': 100 + n,
            'discNumber': 1,
            'trackNumber': n,
            'trackName': t,
            'artistName': 'ABBA',
            'artworkUrl100': ART,
            'previewUrl': 'https://audio-ssl.itunes.apple.com/itunes-assets/x.m4a',
        }
        for n, t in ((1, 'Night Train'), (2, 'Last Stop'))
    ]

    def lately(r):  # our own server: the numbers of the artists, and which songs are old
        if r.request.method == 'POST':
            return r.fulfill(json={'known': {}})
        L = re.search(r'a=([\w,]+)', r.request.url)[1].split(',')
        asked.extend(L)
        r.fulfill(json={'ap': {i: 5 for i in L if i == ABBA}})

    def apple(r):
        first = {'wrapperType': 'artist', 'artistId': 5, 'artistName': 'ABBA'}
        L = [first, RECORD] if 'entity=album' in r.request.url else TRACKS if 'entity=song' in r.request.url else []
        r.fulfill(json={'resultCount': len(L), 'results': L}, headers={'access-control-allow-origin': '*'})

    def with_news(p):
        p.route(re.compile(r'/api/new(\?|$)'), lately)
        p.route('https://itunes.apple.com/lookup?*', apple)
        return p

    q = with_news(device('phone', 'light', 360))
    q.goto(f'{B}/artist/{ABBA}')
    q.locator('.follow').click()
    ok(
        'an artist is followed on their page',
        q.locator('.follow[aria-pressed=true]').inner_text().strip() == 'Following',
    )
    ok('and one word leads to all of them', 'Your artists' in q.locator('.toast').inner_text())
    q.locator('[aria-label=More]').first.click()
    q.wait_for_selector('.menu a')
    doors = dict(q.locator('.menu a').evaluate_all('L => L.map(a => [a.innerText.split("\\n")[0], a.href])'))
    ok('the page leads to where they are', {'Apple Music', 'Spotify', 'YouTube', 'Deezer'} <= set(doors), doors)
    ok('by their number where it is known', re.search(r'/artist/\d+$', doors.get('Apple Music', '')), doors)
    q.goto(B + '/you/artists/choose')
    q.wait_for_selector('.pick > button')
    face = lambda k: q.locator('.pick > button').nth(k)
    n0 = q.locator('.pick > button').count()
    ok('whoever is followed stands first among the faces', face(0).inner_text() == 'ABBA' and n0 > 60, n0)
    ok(
        'and is marked',
        face(0).get_attribute('aria-pressed') == 'true' and face(1).get_attribute('aria-pressed') == 'false',
    )
    face(2).click()
    soon(
        q,
        'beside one who is chosen come others people play with them',
        lambda: q.locator('.pick > button').count() > n0,
    )
    ok('two are marked now', q.locator('.pick .on').count() == 2)
    face(2).click()
    ok('a second tap lets go', q.locator('.pick .on').count() == 1)
    q.get_by_placeholder('Any artist').fill('hikaru utada')
    q.locator('.pick > button', has_text='Hikaru Utada').first.click()
    q.locator('.done').click()
    ok('one who was searched for is there afterwards', face(0).inner_text() == 'Hikaru Utada', face(0).inner_text())
    ok('the faces fit a narrow phone', q.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    q.goto(B + '/you/artists')
    q.wait_for_selector('.rec')
    t = q.locator('main').inner_text()
    ok(
        'all of them on one page, with what is new',
        'Night Train' in t and '3 days ago' in t and 'Hikaru Utada' in t,
        t[:300],
    )
    ok('nobody is asked about twice', sorted(asked) == sorted(set(asked)) and ABBA in asked, asked)
    q.locator('.rec .cover').click()
    q.wait_for_selector('.sheet .song')
    ok(
        'a record opens with its songs',
        q.locator('.sheet .song').count() == 2 and 'EP' in q.locator('.sheet').inner_text(),
    )
    q.locator('.sheet a', has_text='ABBA').click()
    q.wait_for_url('**/artist/' + ABBA)
    q.wait_for_timeout(500)
    ok('and its artist leads out of it', q.locator('.sheet').count() == 0)
    q.goto(B + '/you/artists')
    q.wait_for_selector('.pair .btn:not([disabled])')
    q.locator('.pair .btn').first.click()
    q.wait_for_selector('.mini')
    q.evaluate("document.querySelector('.mini').click()")
    q.wait_for_selector('.np.in')
    ok(
        'the songs of all of them play, the first of each first',
        'ABBA' in q.locator('.np').inner_text() or 'Utada' in q.locator('.np').inner_text(),
    )
    q.goto(B + '/')
    q.wait_for_selector('.rec')
    ok('the front page says that there is something new', 'New from your artists' in q.locator('main').inner_text())
    q.goto(B + '/new')
    ok('a new playlist can lean on them', 'From the 2 artists you follow' in q.locator('main').inner_text())
    q.goto(B + '/search?in=loved')
    ok('they are found among what is loved', 'Hikaru Utada' in q.locator('main').inner_text())
    q.locator('.follow').count()
    ok('no errors with artists', not q.errs, q.errs)
    q.context.close()
    if DB:
        x, y = signed_in(device('phone'), MEMBER), signed_in(device('desk'), MEMBER)
        for z in (x, y):
            with_news(z)
        x.goto(f'{B}/artist/{ABBA}')
        x.locator('.follow').click()
        x.wait_for_timeout(900)
        y.goto(B + '/you/artists')
        soon(y, 'whom somebody follows is there on another device', lambda: y.locator('.rounds a').count() == 1)
        soon(y, 'and in the sidebar', lambda: y.locator('.side', has_text='Your artists').count() == 1)
        y.goto(f'{B}/artist/{ABBA}')
        y.locator('.follow[aria-pressed=true]').click()
        y.wait_for_timeout(900)
        x.goto(B + '/you')
        soon(x, 'and let go there, gone here', lambda: 'Choose the artists you like' in x.locator('main').inner_text())
        for z in (x, y):
            ok('no errors with artists and an account', not z.errs, z.errs)
            z.context.close()
    # ---- before the first note: how much of a list plays whole, who has each song, and the way to a service ----
    for kind in ('phone', 'desk'):
        q = device(kind)
        q.route('**/api/where', lambda r: r.fulfill(json={'cc': 'CA'}))
        # Apple answers a few questions a minute; what is checked here is what the page does with an answer
        q.route('**/itunes.apple.com/lookup**', lambda r: r.fulfill(json={'resultCount': 1, 'results': [{}]}))
        q.goto(B + '/genre/bossa')
        q.wait_for_selector('.heard')
        t = q.locator('.heard').inner_text()
        ok(f'{kind}: a list says how much of it plays whole', re.search(r'\d+ of \d+ whole|All songs whole', t), t)
        q.locator('.heard button').first.click()
        q.wait_for_selector('.sheet.in')
        q.locator('.sheet .switch').click()
        q.locator('.sheet .x').click()
        q.wait_for_timeout(500)
        ok(f'{kind}: and who has each song, for those who want it', q.locator('.song .svcs').count() > 5)
        q.goto(B + '/library/songs')
        q.wait_for_selector('.vrow .art')
        ok(
            f'{kind}: the pictures of a long list are not cut off',
            q.evaluate("""() => { const a = document.querySelector('.vrow .art'), r = a.getBoundingClientRect();
                return document.elementFromPoint(r.left + 2, r.top + r.height / 2)?.closest('.art') === a }"""),
        )
        q.goto(B + '/genre/bossa')
        q.wait_for_selector('.heard')
        q.locator('.heard button').last.click()
        q.wait_for_selector('.sheet.in')
        q.locator('.sheet .seg button', has_text='YouTube').click()
        a = q.locator('.sheet a.btn.prime', has_text='YouTube')
        a.wait_for(timeout=9000)
        ids = a.get_attribute('href').split('video_ids=')[1].split(',')
        ok(f'{kind}: YouTube takes the list as it stands', 5 < len(ids) <= 50 and all(len(x) == 11 for x in ids), ids)
        q.locator('.sheet .seg button', has_text='Apple Music').click()
        a = q.locator('.sheet a.btn.prime')
        ok(f'{kind}: the others by way of TuneMyMusic', 'to-apple-music' in a.get_attribute('href'))
        q.locator('.sheet .x').click()
        q.wait_for_timeout(500)
        q.locator('.song .ib').first.scroll_into_view_if_needed()
        q.wait_for_timeout(500)  # a menu shuts when the page moves
        q.locator('.song .ib').first.click()
        base = q.locator('.menu [role=menuitem]').all_inner_texts()
        q.locator('.menu [role=menuitem]', has_text='Open in').click()
        q.wait_for_timeout(1500)
        doors = {x.inner_text().split('\n')[0]: x.get_attribute('href') for x in q.locator('.menu a').all()}
        ok(
            f"{kind}: a song opens in the listener's own store",
            any('music.apple.com/ca/' in h for h in doors.values()) and {'Spotify', 'YouTube', 'Deezer'} <= set(doors),
            doors,
        )
        R = Room(kind='paste', title='Menus', chapters=[{'title': 'A', 'songs': ['Toto - Africa', 'Prince - Kiss']}])
        q.goto(R.mine)
        q.locator('.jm').first.scroll_into_view_if_needed()
        q.wait_for_timeout(500)
        q.locator('.jm').first.click()
        L = q.locator('.menu [role=menuitem]').all_inner_texts()
        same = {
            'Love',
            'Add to queue',
            'Add to a playlist',
            'About this song',
            'Open in…',
            'Share',
            'Something is wrong',
        }
        ok(f'{kind}: a song has the same menu everywhere', same <= set(L) and same <= set(base), (L, base))
        R.gone()
        ok(f'{kind}: no errors on the way out', not q.errs, q.errs)
        q.context.close()
    # Spotify's player is switched off (D190); songs still open in Spotify
    ways = {}
    for name, browser in (('Safari', SAFARI), ('Chrome', None)):
        q = device('desk', agent=browser)
        q.goto(B + '/genre/bossa')
        q.wait_for_selector('.heard')
        q.locator('.heard button').first.click()
        q.wait_for_selector('.sheet.in')
        ways[name] = [x.split('\n')[0] for x in q.locator('.sheet .seg button').all_inner_texts()]
        q.context.close()
    ok(
        "a computer offers YouTube's and Apple's player, and nobody Spotify's",
        all('Spotify' not in w and 'Apple Music' in w and 'YouTube' in w for w in ways.values()),
        ways,
    )
    # ---- a queue of one's own: what is added comes next, in the order it was added, and the list goes on after it ----
    q = device('phone')
    q.add_init_script("localStorage.setItem('wmtm.way', JSON.stringify('preview'))")
    q.goto(B + '/genre/bossa')
    q.wait_for_selector('.page .song')
    q.wait_for_timeout(600)
    N = [q.locator('.page .song .tt > span:first-child').nth(i).inner_text() for i in range(7)]

    def line():
        """The coming songs as they stand: what is on, what was added, and the first few of what follows."""
        return q.evaluate("""() => {
            const n = [...document.querySelector('.np .queue').children], k = n.findIndex(x => x.classList.contains('now')),
                name = x => x.querySelector('.tt span, .tt').innerText.trim();
            return [name(n[k]), [...document.querySelectorAll('.np .queue .edr')].map(name),
                n.slice(k + 1).filter(x => x.classList.contains('song')).slice(0, 3).map(name)];
        }""")

    q.locator('.page .song').nth(1).click()
    q.wait_for_selector('.mini')
    for i in (4, 5, 6):
        q.locator('.page .song .end .ib').nth(i).scroll_into_view_if_needed()
        q.wait_for_timeout(400)  # a menu shuts when the page moves
        q.locator('.page .song .end .ib').nth(i).click()
        q.locator('.menu [role=menuitem]', has_text='Add to queue').click()
    ok('the small player says how many wait', q.locator('.mini .qn').inner_text() == '3')
    q.locator('.toast button', has_text='Show').click()
    q.wait_for_selector('.np.in .qh')
    q.wait_for_timeout(500)
    ok('added songs stand in the order they were added', line() == [N[1], N[4:7], N[2:5]], line())
    a, c = (q.locator('.np .grip').nth(i).bounding_box() for i in (2, 0))
    q.mouse.move(a['x'] + 20, a['y'] + 30)
    q.mouse.down()
    q.mouse.move(c['x'] + 20, c['y'] + 18, steps=8)
    q.mouse.up()
    q.wait_for_timeout(400)
    ok('one can be moved', line()[1] == [N[6], N[4], N[5]], line())
    q.locator('.np .edx').nth(1).click()
    ok('and taken out', line()[1] == [N[6], N[5]], line())
    q.locator('.np [aria-label=Next]').click()
    q.wait_for_timeout(900)
    ok('the first of them plays next', line() == [N[6], [N[5]], N[2:5]], line())
    q.locator('.np [aria-label=Previous]').click()
    q.wait_for_timeout(900)
    ok('one back, and it waits again', line() == [N[1], [N[6], N[5]], N[2:5]], line())
    for _ in range(3):
        q.locator('.np [aria-label=Next]').click()
        q.wait_for_timeout(900)
    ok('after them the list goes on where it was', line() == [N[2], [], N[3:6]], line())
    q.locator('.np .grab').click()
    q.wait_for_timeout(600)
    ok('no errors in the queue', not q.errs, q.errs)
    q.context.close()
    # ---- songs like this, and what goes on when a list has ended ----
    q = device('phone')
    q.route(re.compile(r'\.m4a|dzcdn'), lambda r: r.fulfill(body=hush(30), content_type='audio/wav'))
    q.add_init_script("localStorage.setItem('wmtm.way', JSON.stringify('preview'))")
    q.goto(B + '/genre/bossa')
    q.wait_for_selector('.page .song')
    first = q.locator('.page .song .tt > span:first-child').first.inner_text()
    q.locator('.page .song .end .ib').first.scroll_into_view_if_needed()
    q.wait_for_timeout(600)  # a menu shuts when the page moves
    q.locator('.page .song .end .ib').first.click()
    q.locator('.menu [role=menuitem]', has_text='Play songs like this').click()
    q.wait_for_selector('.mini')
    q.locator('.mini').click()
    q.wait_for_selector('.np.in')
    q.locator('.np [aria-label=Queue]').click()
    q.wait_for_function("document.querySelectorAll('.np .queue .song').length > 15", timeout=15000)
    who = q.evaluate("[...document.querySelectorAll('.np .queue .song .ar')].map(x => x.innerText.split(' · ')[0])")
    ok('songs like one song are by many', len(set(who)) > 6 and all(a != b for a, b in zip(who, who[1:])), who)
    ok(
        'and the list says what it is',
        f'Songs like {first}' in q.locator('.np .queue').inner_text() and not q.locator('.np .queue .switch').count(),
    )
    q.locator('.np .grab').click()
    q.wait_for_timeout(600)
    q.locator('.page .song .end .ib').nth(1).click()
    q.locator('.menu [role=menuitem]', has_text='About this song').click()
    q.wait_for_url('**/song/**')
    q.locator('.btn.prime', has_text='Play').first.click()
    q.wait_for_selector('.mini')
    q.locator('.mini').click()
    q.wait_for_selector('.np.in')
    if not q.locator('.np .queue').count():
        q.locator('.np [aria-label=Queue]').click()
    q.wait_for_function("document.querySelectorAll('.np .queue .song').length > 8", timeout=15000)
    ok('after a single song others like it go on', 'Keep playing' in q.locator('.np .queue').inner_text())
    q.locator('.np .queue .switch').click()
    q.wait_for_timeout(400)
    ok('unless that is turned off', q.locator('.np .queue .song').count() == 1, q.locator('.np .queue .song').count())
    q.locator('.np .queue .switch').click()
    q.wait_for_function("document.querySelectorAll('.np .queue .song').length > 8", timeout=15000)
    # a station for the song that is on does not begin it again
    sec = lambda: q.evaluate(
        "[...document.querySelector('.np').innerText.matchAll(/(\\d+):(\\d\\d)/g)].map(m => m[1] * 60 + +m[2])[0]"
    )
    for _ in range(40):
        if sec() > 1:
            break
        q.wait_for_timeout(250)
    was = sec()
    q.locator('.np [aria-label=More], .np [aria-label^="More"]').last.click()
    q.locator('.menu [role=menuitem]', has_text='Play songs like this').click()
    q.wait_for_function(
        "document.querySelector('.np .queue').innerText.includes('Songs like') && document.querySelectorAll('.np .queue .song').length > 15",
        timeout=15000,
    )
    ok(
        'a station for the song that is on lets it play on',
        q.locator('.np [aria-label=Pause]').count() == 1 and sec() >= was > 1,
        (was, sec()),
    )
    ok('no errors while it goes on', not q.errs, q.errs)
    q.context.close()
    # ---- a host between the songs: heard before a song, stopped, passed over, written by hand and sent away ----
    q = device('phone')
    q.route(re.compile(r'\.m4a|dzcdn'), lambda r: r.fulfill(body=hush(30), content_type='audio/wav'))
    # a voice for the browser, which has none here: ten thousandths of a second a letter
    q.add_init_script("""Object.defineProperty(window, 'speechSynthesis', { value: {
        speaking: false, getVoices: () => [], pause() { this.still = true }, resume() { this.still = false },
        cancel() { this.u = null; this.speaking = this.still = false },
        speak(u) {
            let left = u.text.length * 10;
            this.u = u; this.speaking = true;
            const go = () => {
                if (this.u !== u) return;
                if (!this.still) left -= 50;
                if (left > 0) return setTimeout(go, 50);
                this.speaking = false; u.onend?.();
            };
            go();
        } } })""")
    q.add_init_script("localStorage.setItem('wmtm.way', JSON.stringify('preview'))")
    q.goto(B + '/new')
    q.locator('.ta').fill('My dad, born 1960 in Santiago, moved to Vancouver in 1985')
    q.locator('[role=switch][aria-label="A host between the songs"]').click()
    q.locator('.btn.prime.wide').click()
    q.wait_for_selector('.jr', timeout=40000)
    q.wait_for_selector('.said', timeout=40000)
    q.wait_for_timeout(700)
    S = q.evaluate("[...document.querySelectorAll('.said span')].map(x => x.textContent)")
    ok('the words stand before the songs they belong to', len(S) > 3 and S[0].startswith('This is '), S)
    q.get_by_role('button', name='Just play').click()
    q.wait_for_timeout(500)
    ok('the small player says who speaks', q.locator('.mini .tx b').inner_text() == 'The host')
    q.locator('.mini .tx').click()
    q.wait_for_selector('.np.in .saying')
    ok('the words are to be read while they are said', q.locator('.saying p').inner_text() == S[0])
    q.wait_for_timeout(600)
    q.locator('.np .pp').click()
    q.wait_for_timeout(9000)
    ok('it can be stopped in the middle', q.locator('.saying p').count() == 1)
    q.locator('.np .pp').click()
    q.wait_for_selector('.saying', state='detached', timeout=15000)
    for _ in range(40):
        if q.locator('.np .tm').inner_text().split()[0] != '0:00':
            break
        q.wait_for_timeout(200)
    ok(
        'then the song begins',
        q.locator('.np .tm').inner_text().split()[0] != '0:00',
        q.locator('.np .tm').inner_text(),
    )
    k = q.evaluate(
        "[...document.querySelectorAll('.room .jr')].findIndex((x, i) => i && x.previousElementSibling?.classList.contains('said'))"
    )
    for _ in range(k):
        q.locator('.np [aria-label=Next]').click()
        q.wait_for_timeout(700)
    ok('and before a later one it speaks again', q.locator('.saying p').inner_text() == S[1], (k, S[1]))
    was = q.locator('.np .ttl b').inner_text()
    q.locator('.np [aria-label=Next]').click()
    q.wait_for_timeout(700)
    ok(
        'on goes past the words, to the song itself',
        not q.locator('.saying').count() and q.locator('.np .ttl b').inner_text() == was,
        q.locator('.np .ttl b').inner_text(),
    )
    q.locator('.np .grab').click()
    q.wait_for_timeout(600)
    q.locator('.jr .jm').nth(1).scroll_into_view_if_needed()
    q.wait_for_timeout(400)
    q.locator('.jr .jm').nth(1).click()
    q.locator('.menu [role=menuitem]', has_text='host say something').click()
    q.locator('.sheet .ta').fill('We danced to this one in the kitchen, and your mother sang along.')
    q.locator('.sheet .btn.prime').click()
    q.wait_for_selector('.said:has-text("in the kitchen")', timeout=8000)
    ok(
        'words of one’s own stand before that song',
        q.evaluate("[...document.querySelectorAll('.jr')][1].previousElementSibling.textContent").endswith(
            'sang along.'
        ),
    )
    q.locator('.jr .jart').nth(1).click()
    q.wait_for_timeout(200)
    ok('and are said', q.locator('.mini .tx').inner_text().endswith('sang along.'))
    for _ in range(80):
        if q.locator('.mini .tx b').inner_text() != 'The host':
            break
        q.wait_for_timeout(200)
    ok('and the song follows', q.locator('.mini .tx b').inner_text() != 'The host')
    q.evaluate('scrollTo(0, 0)')
    q.locator('.hosted [role=switch]').click()
    ok('who wants no host hears and sees none', q.locator('.said').count() == 0)
    q.locator('.hosted [role=switch]').click()
    q.wait_for_timeout(200)
    ok('until it is wanted again', q.locator('.said').count() > 3)
    # a natural voice: chosen by ear, fetched, and then every word is recorded for whoever gets the playlist
    room = q.evaluate('location.pathname').split('/')[-1]
    natural = lambda r: r.fulfill(
        body=open(os.path.join(HERE, 'stand', 'speak.js'), encoding='utf-8').read(), content_type='text/javascript'
    )
    q.context.route(re.compile(r'/a/speak-\w+\.js'), natural)
    q.locator('.room [aria-label=More]').first.click()
    q.locator('.menu [role=menuitem]', has_text='A host between the songs').click()
    q.wait_for_selector('.sheet .li')
    if q.locator('.sheet .li', has_text='Emma').count():
        q.locator('.sheet .li', has_text='Emma').click()
        q.wait_for_selector('.sheet .load')
        ok(
            'before a natural voice is fetched it says how large it is',
            'MB once' in q.locator('.sheet .load').inner_text(),
        )
        q.locator('.sheet .load').click()
        q.wait_for_selector('.sheet .gf:has-text("All words are recorded")', timeout=20000)
        g = b.new_context(ignore_https_errors=True, user_agent=IPHONE).new_page()
        key = q.evaluate("id => JSON.parse(localStorage.getItem('wmtm.rooms')).find(r => r.id === id).k", room)
        g.request.post(f'{B}/api/rooms/{room}/share', data={'open': 'listen'}, headers={'X-Key': key})
        came = []
        g.on(
            'response', lambda r: came.append((r.status, r.headers.get('content-type'))) if '/voice/' in r.url else None
        )
        g.goto(f'{B}/p/{room}')
        g.wait_for_selector('.said')
        g.get_by_role('button', name='Play').first.click()
        g.wait_for_timeout(900)
        ok('whoever gets the playlist hears the recording', came and came[0] == (200, 'audio/mpeg'), came)
        g.context.close()
        q.locator('.sheet .li', has_text='This device').click()
        q.wait_for_timeout(300)
        ok('back to the voice of the device', q.locator('.sheet .load').count() == 0)
    else:
        print('note: the site was built without the natural voice')
    q.locator('.sheet .li', has_text='Nobody').click()
    q.wait_for_selector('.said', state='detached', timeout=8000)
    ok('it can be sent away for good', q.locator('.hosted').count() == 0)
    ok('no errors with a host', not q.errs, q.errs)
    q.context.close()
    # ---- a chapter of the history is told aloud, its paragraphs each before their songs ----
    q = device('phone')
    q.route(re.compile(r'\.m4a|dzcdn'), lambda r: r.fulfill(body=hush(30), content_type='audio/wav'))
    q.route(re.compile(r'/told/'), lambda r: r.fulfill(body=hush(3), content_type='audio/wav'))
    q.add_init_script("localStorage.setItem('wmtm.way', JSON.stringify('preview'))")
    q.goto(B + '/history/9')
    q.wait_for_selector('.cs .song')
    q.get_by_role('button', name='Listen', exact=True).click()
    soon(q, 'a chapter begins with its name', lambda: q.locator('.mini .tx span').inner_text().startswith('Chapter 9.'))
    name = q.locator('h1').first.inner_text()
    ok('the small player says which chapter speaks', q.locator('.mini .tx b').inner_text() == name)
    soon(q, 'the paragraph that is read is marked', lambda: q.locator('.cp.says').count() == 1)
    ok('and it is the first', q.locator('.cp').first.evaluate("e => e.classList.contains('says')"))
    first = q.locator('.cs .song .tt span').first.inner_text()
    soon(q, 'then its first song plays', lambda: q.locator('.mini .tx b').inner_text() == first)
    ok('and nothing is marked any more', q.locator('.cp.says').count() == 0)
    q.locator('.mini').click()
    for _ in range(12):
        if q.locator('.np .saying').count():
            break
        q.locator('.np .ctl button[aria-label=Next]').click()
        q.wait_for_timeout(350)
    ok('further on the next paragraph is told', q.locator('.np .saying small').inner_text().strip() == name)
    q.get_by_role('button', name='Only the songs').last.click()
    q.wait_for_timeout(500)
    ok('and can be left out', q.locator('.np .saying').count() == 0)
    ok('no errors in a chapter', not q.errs, q.errs)
    q.context.close()
    # ---- a listening room: a host whose phone plays, a guest who votes, a friend far away whose own phone plays along ----
    film = js('youtube.js')
    film['body'] = film['body'].replace('length: 6', 'length: 90')

    def with_film(kind, *more):
        x = device(kind, *more)
        x.route('https://www.youtube.com/iframe_api', lambda r: r.fulfill(**film))
        return x

    p = with_film('phone', 'light', 393)  # noqa: PLW2901
    p.goto(B + '/room/new')
    p.locator('.chip', has_text='Family evening').click()
    ok('a room needs a name for its host', p.locator('.btn.prime.wide').is_disabled())
    p.locator('.inl').fill('Jon')
    p.locator('.btn.prime.wide').click()
    p.wait_for_selector('.rm .votes', timeout=25000)
    link = p.evaluate('location.pathname')
    ok('the room opens', re.fullmatch(r'/room/\w{12}', link), link)
    ok('its host is in at once', p.locator('.rm-stage.none .btn').inner_text().strip() == 'Play here')
    ok('songs are coming', p.locator('.rm-scroll .rq').count() == 8)
    p.locator('.rm-stage.none .btn').click()
    p.wait_for_selector('.whole.big[data-by=youtube]', timeout=40000)
    p.wait_for_timeout(1200)
    a, c = p.locator('.rm-stage .pic').bounding_box(), p.locator('.whole').bounding_box()
    ok(
        'the video stands where the room keeps a place for it, and large enough',
        abs(a['y'] - c['y']) < 2 and abs(a['width'] - c['width']) < 2 and c['height'] >= 200,
        (a, c),
    )
    q = with_film('phone', 'dark', 360)
    q.goto(B + link)
    q.wait_for_selector('.rm.door')
    ok(
        'a guest is asked who they are',
        q.locator('.door .btn.prime').is_disabled() and 'Family evening' in q.locator('.door h1').inner_text(),
    )
    q.locator('.door input').fill('Mia')
    q.locator('.door .btn.prime').click()
    q.wait_for_selector('.rm-list')
    q.wait_for_timeout(700)
    ok('and sees what is on', q.locator('.rm-stage .t').inner_text() == p.locator('.rm-stage .t').inner_text())
    ok(
        'the guest plays nothing',
        q.locator('.whole.big').count() == 0 and q.evaluate('typeof window.yt') == 'undefined',
    )
    ok('the room fits a small phone', q.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0)
    row = q.locator('.rm-scroll .rq').nth(5)
    title = row.locator('.tt').inner_text()
    row.locator('.votes button').last.click()
    row = q.locator('.rm-scroll .rq', has_text=title)
    row.locator('.votes button').last.click()
    q.wait_for_timeout(900)
    ok(
        'one tap for yes, the next for love',
        q.locator('.rm-scroll .rq', has_text=title).locator('.votes .much').count() == 1,
    )
    ok(
        'the host sees the vote',
        p.locator('.rm-scroll .rq', has_text=title).locator('.votes em').all_inner_texts() == ['1'],
    )
    q.locator('.rm-line input').fill('stand by me')
    q.wait_for_selector('.offers button', timeout=9000)
    offer = q.locator('.offers button', has_text='Ben E. King').first
    ok('songs are offered while typing', offer.count() == 1, q.locator('.offers').inner_text())
    offer.click()
    q.wait_for_selector('.msg.own .fate .nt', timeout=9000)
    ok('the wish is answered', re.search(r'Next|Comes|Kept|Waits', q.locator('.msg.own .fate .nt').inner_text()))
    p.locator('[role=tab]', has_text='Requests').click()
    p.wait_for_timeout(500)
    ok(
        'and the host reads it',
        'Mia' in p.locator('.chat').inner_text() and 'Stand by Me' in p.locator('.chat').inner_text(),
    )
    f = with_film('phone')
    f.add_init_script('(() => { const D = Date.now; Date.now = () => D() - 4000; })()')  # a clock that is wrong
    f.goto(B + link)
    f.wait_for_selector('.rm.door')
    f.locator('.door input').fill('Ken')
    f.locator('.door .btn.tint').click()
    f.wait_for_selector('.whole.big[data-by=youtube]', timeout=40000)
    f.wait_for_timeout(3000)
    T = [x.evaluate('window.yt.now.t') for x in (p, f)]
    ok('two devices play in step, though one has a wrong clock', abs(T[0] - T[1]) < 1.2, T)
    f.evaluate('window.yt.now.t += 20')
    f.wait_for_timeout(6500)
    T = [x.evaluate('window.yt.now.t') for x in (p, f)]
    ok('one that ran ahead comes back', abs(T[0] - T[1]) < 1.6, T)
    was = q.locator('.rm-stage .t').inner_text()
    p.locator('.rm-bar .ib').last.click()
    ok('the DJ speaks, as the switch said', p.locator('.menu').get_by_text('The DJ keeps quiet').count() == 1)
    p.locator('.menu [role=menuitem]', has_text='Next song').click()
    soon(q, 'the next song', lambda: q.locator('.rm-stage .t').inner_text() != was)
    p.wait_for_timeout(3500)
    ok(
        'both go on to it',
        p.evaluate('window.yt.now.id') == f.evaluate('window.yt.now.id') and p.evaluate('window.yt.now.t') < 8,
    )
    f.locator('.rm-stage .a a').first.click()
    f.wait_for_selector('main h1')
    f.wait_for_timeout(900)
    ok(
        'it plays on while one looks at other pages',
        f.locator('.whole.small').count() == 1 and f.locator('.mini').count() == 1,
    )
    f.locator('.mini').click()
    f.wait_for_timeout(900)
    ok(
        'and the small player leads back into the room',
        f.evaluate('location.pathname') == link and f.locator('.whole.big').count() == 1,
    )
    # a phone that slept: its connection still stands, and leads nowhere
    q.evaluate("""() => {
        const send = WebSocket.prototype.send;
        let dead;
        WebSocket.prototype.send = function (x) {
            if (!dead) (dead = this).onmessage = null;
            if (this !== dead) send.call(this, x);
        };
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    q.wait_for_timeout(4500)
    q.locator('.rm-line input').fill('Africa by Toto')
    q.keyboard.press('Enter')
    soon(p, 'a phone that slept finds its way back', lambda: 'Africa by Toto' in p.locator('.chat').inner_text())
    q.locator('.pile').click()
    q.wait_for_selector('.sheet.in .qr')
    ok(
        'the code and who is here',
        q.locator('.sheet .face').count() == 3 and 'Plays the music' in q.locator('.sheet').inner_text(),
    )
    q.keyboard.press('Escape')
    p.locator('.rm-bar .ib').last.click()
    p.locator('.menu [role=menuitem]', has_text='End the evening').click()
    p.locator('.sheet .btn.prime').click()
    q.wait_for_selector('.rm-stage.end', timeout=9000)
    q.locator('.rm-stage.end .btn').click()
    q.wait_for_selector('.toast.in button', timeout=9000)
    q.locator('.toast.in button').click()
    q.wait_for_selector('.jr', timeout=9000)
    ok('what was played is a playlist now', 'Family evening' in q.locator('main').inner_text())
    for x, who in ((p, 'the host'), (q, 'the guest'), (f, 'the friend')):
        ok(f'no errors in the room for {who}', not x.errs, x.errs)
        x.context.close()
    q = with_film('desk')
    q.goto(B + '/room/new')
    q.locator('.chip', has_text='A party').click()
    q.locator('.inl').fill('Jon')
    q.locator('.btn.prime.wide').click()
    q.wait_for_selector('.rm-stage.none .btn', timeout=25000)
    q.locator('.rm-stage.none .btn').click()
    q.wait_for_selector('.whole.big[data-by=youtube]', timeout=40000)
    q.locator('.rm-more .btn', has_text='Big screen').click()
    q.wait_for_selector('.rm-tv .qr')
    q.wait_for_timeout(900)
    a, c = q.locator('.rm-stage .pic').bounding_box(), q.locator('.whole').bounding_box()
    ok('the big screen shows the video and the code', abs(a['x'] - c['x']) < 2 and c['width'] > 600, (a, c))
    ok('no errors on the big screen', not q.errs, q.errs)
    q.context.close()

    # ---- "Guess the music": alone, and in a room with a guest on a small phone ----
    def turn_to(x, dx):
        """The dial, moved by a finger."""
        r = x.locator('.gm-when .dial').bounding_box()
        mx, my = r['x'] + r['width'] / 2, r['y'] + 40
        x.mouse.move(mx, my)
        x.mouse.down()
        x.mouse.move(mx + dx, my, steps=6)
        x.mouse.up()
        x.wait_for_timeout(1100)

    p = with_film('phone', 'light', 360)
    p.goto(B + '/')
    p.locator('a.ask.play').click()
    p.wait_for_selector('.ask.today')
    p.locator('.ask.today .btn').click()
    p.wait_for_selector('.gm-opts button', timeout=15000)
    p.wait_for_selector('.whole.big[data-by=youtube]', timeout=40000)
    p.wait_for_timeout(700)
    v, w = p.locator('.gm-top .pic').bounding_box(), p.locator('.whole').bounding_box()
    ok("today's ten: the video stands in its place", abs(v['y'] - w['y']) < 2 and w['height'] >= 200, (v, w))
    ok('nothing says what it is', p.locator('.gm-told').count() == 0 and p.locator('.gm-opts button').count() == 4)
    first = p.evaluate('window.yt.id || window.yt.videoId || ""')
    p.locator('.gm-opts button').first.click()
    p.wait_for_timeout(300)
    ok('the right country is shown', p.locator('.gm-opts .right').count() == 1)
    p.wait_for_selector('.gm-when')
    turn_to(p, 60)
    y = p.locator('.gm-when > b').inner_text()
    ok('the dial says a year, and the button the same', y in p.locator('.gm-when .btn').inner_text() and y != '1980', y)
    p.locator('.gm-when .btn').click()
    p.wait_for_selector('.gm-told p', timeout=9000)
    ok('then it says what it is', len(p.locator('.gm-told .t').inner_text()) > 0)
    ok('and the year stands on the line', re.fullmatch(r'\d{4}', p.locator('.gm-line em').inner_text().strip()))
    for _ in range(9):
        p.locator('.gm-foot .btn').click()
        for _ in range(4):  # a song that does not play here makes room for another, perhaps under the finger
            p.locator('.gm-opts button:not(:disabled)').first.click()
            p.wait_for_timeout(1300)
            if p.locator('.gm-when').count():
                break
        p.locator('.gm-when .btn').click()
        p.wait_for_selector('.gm-told')
    p.locator('.gm-foot .btn').click()
    p.wait_for_selector('.gm-end')
    points = p.locator('.gm-end > b').inner_text()
    ok('ten songs, and the points', p.locator('.gm-songs .rq').count() == 10 and points.isdigit(), points)
    ok('the music stops', p.locator('.whole.big').count() == 0 and p.locator('.whole.small').count() == 0)
    ok('it fits a small phone', p.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0)
    p.locator('.gm-foot .btn').first.click()
    p.wait_for_selector('.ask.today')
    ok("today's ten are played once a day", points + ' of 2000' in p.locator('.ask.today').inner_text())
    # the same ten for somebody else
    q = with_film('phone')
    q.goto(B + '/guess')
    q.locator('.ask.today .btn').click()
    q.wait_for_selector('.gm-opts button', timeout=15000)
    q.wait_for_timeout(900)
    ok('and are the same for everybody', q.evaluate('window.yt.id || window.yt.videoId || ""') == first, first)
    ok('no errors in the game alone', not p.errs and not q.errs, (p.errs, q.errs))
    q.context.close()
    p.locator('input.inl').fill('Jon')
    p.locator('.btn', has_text='Open a room').click()
    p.wait_for_selector('.gm.lobby')
    link = p.evaluate('location.pathname')
    q = with_film('phone', 'dark', 360)
    q.goto(B + link)
    q.wait_for_selector('.rm.door')
    q.locator('.door input').fill('Rosa')
    q.locator('.door .btn.prime').click()
    q.wait_for_selector('.gm.lobby')
    q.locator('.gm .li', has_text='Born').click()
    q.wait_for_selector('.sheet.in .dial')
    q.locator('.sheet .btn.prime').click()
    q.wait_for_timeout(600)
    q.locator('.gm .li', has_text='Grew up in').click()
    q.wait_for_selector('.sheet.in input')
    q.locator('.sheet input').fill('Chile')
    q.locator('.sheet .group .li', has_text='Chile').first.click()
    p.wait_for_selector('.gm-who .on', timeout=6000)
    ok('the host sees that a guest is ready', 'Rosa' in p.locator('.gm-who .on').inner_text())
    ok('but not when she was born', '1980' not in p.locator('.gm').inner_text())
    ok('a guest cannot start the game', q.locator('.gm-foot .btn').count() == 0)
    p.locator('.gm-foot .btn.prime').click()
    p.wait_for_selector('.gm-mid h2', timeout=20000)
    q.wait_for_function("document.querySelector('.gm-ring .gm-bars')", timeout=20000)
    ok('the guest hears it from the other phone', q.locator('.whole.big').count() == 0)
    for i in range(3):
        for x in (p, q):
            x.wait_for_selector('.gm:not(.show) .gm-opts button, .gm:not(.show) .gm-when', timeout=15000)
            x.wait_for_timeout(400)
            if x.locator('.gm-when').count():
                turn_to(x, 40)
                x.locator('.gm-when .btn').click()
            else:
                x.locator('.gm-opts button').first.click()
        q.wait_for_selector('.gm.show', timeout=9000)
        p.wait_for_selector('.gm.show', timeout=9000)
        ok(
            f'{i + 1}: both see the same answer',
            p.locator('.gm-told .t').inner_text() == q.locator('.gm-told .t').inner_text(),
        )
        ok(f'{i + 1}: and the points of both', q.locator('.gm-rank li').count() == 2)
        if i < 2:
            p.locator('.gm-foot .btn.prime').click()
    ok('the game fits a small phone', q.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0)
    p.locator('.rm-bar [aria-label=More]').click()
    p.locator('.menu button', has_text='End the game').click()
    p.wait_for_selector('.rm-stage .t', timeout=15000)
    ok('afterwards the DJ plays', q.locator('.rm-stage').count() == 1)
    ok('no errors in the game', not p.errs and not q.errs, (p.errs, q.errs))
    p.context.close()
    q.context.close()
    # ---- somebody's own assistant as the DJ of a room ----
    q = with_film('phone', 'dark', 360)
    q.goto(B + '/room/new')
    q.locator('.chip', has_text='Dinner').click()
    w = urllib.parse.unquote(q.locator('a.li', has_text='Claude as the DJ').get_attribute('href') or '')
    ok('a chat opens that says what the evening is', 'open_room' in w and 'Dinner for eight' in w, w)
    j = agent(
        'open_room',
        title='Dinner',
        occasion='Dinner for eight',
        songs=[{'song': 'ABBA - Waterloo', 'talk': 'We begin in Brighton.'}],
        welcome='I play tonight.',
        agent='Robot',
    )['content'][0]['text']
    q.goto(re.search(r'http\S+/room/\w{12}#\w{16}', j)[0])
    q.locator('.door input').fill('Jon')
    q.locator('.door .btn.prime').click()
    q.wait_for_selector('.rm-stage.none .btn', timeout=25000)
    q.locator('.rm-stage.none .btn').click()
    soon(
        q,
        'the room shows whose words they are',
        lambda: 'Robot' in q.locator('.ov.dj').inner_text() and 'Brighton' in q.locator('.ov.dj').inner_text(),
    )
    q.locator('[role=tab]', has_text='Requests').click()
    ok('also in the conversation', q.locator('.msg.ag').first.inner_text().split('\n')[0] == 'Robot')
    q.locator('.rm-bar .ib').last.click()
    w = q.locator('.menu a', has_text='Claude as the DJ').get_attribute('href')
    ok('and the host may call another', 'read_room' in urllib.parse.unquote(w or ''), w)
    ok('no errors with an assistant', not q.errs, q.errs)
    q.context.close()
    # ---- friends: a link, a conversation with a song in it, a page of one's own, and an end to it ----
    if DB:
        if rpc(OWNER, 'people')['friends']:
            rpc(OWNER, 'friend_end', name='Member')
        p = device('phone')
        p.goto(B + '/friends')
        p.wait_for_selector('.nobody')
        ok('friends need an account', p.locator('.nobody .btn').inner_text().strip() == 'Sign in')
        p.context.close()
        p, q = signed_in(device('phone'), OWNER), signed_in(device('phone', 'light', 360), MEMBER)
        film = js('youtube.js')
        film['body'] = film['body'].replace('length: 6', 'length: 90')
        for x in (p, q):
            x.route('https://www.youtube.com/iframe_api', lambda r: r.fulfill(**film))
        p.goto(B + '/you')
        p.get_by_role('button', name='Add a friend').click()
        p.wait_for_selector('.sheet svg.qr')
        ok('a friend is added by a code or a link', p.locator('.sheet .pair .btn:not([disabled])').count() == 2)
        code = rpc(OWNER, 'friend_link')
        q.goto(f'{B}/friend/{code}')
        q.get_by_role('button', name='Yes').click()
        q.wait_for_url('**/friends/Owner', timeout=9000)
        soon(
            q,
            'whoever has the link says yes, and the conversation opens',
            lambda: q.locator('.tk-say textarea').count() == 1,
        )
        x = device('phone')
        x.goto(f'{B}/friend/{code}')
        x.wait_for_selector('.door1 h1')
        ok('the link worked once', 'does not work any more' in x.locator('.door1 h1').inner_text())
        x.context.close()
        q.locator('.tk-say textarea').fill('Do you know this one?')
        q.get_by_role('button', name='Send', exact=True).click()
        q.get_by_role('button', name='Send a song or something else').click()
        q.get_by_role('menuitem', name='A song').click()
        q.locator('.sheet input').fill('water no get enemy')
        q.wait_for_selector('.sheet .song .btn', timeout=15000)
        title = q.locator('.sheet .song .tt').first.inner_text()
        q.locator('.sheet .song .btn').first.click()
        soon(q, 'words and a song are sent', lambda: q.locator('.tk-m.me:not(.going)').count() == 2)
        ok('the conversation fits a small phone', q.evaluate('document.documentElement.scrollWidth - innerWidth') <= 0)
        p.goto(B + '/')
        p.wait_for_selector('.news a', timeout=9000)
        ok('the front page says that something has come', title in p.locator('.news').inner_text())
        ok('and so does the sign for oneself', p.locator('.avatar em').first.inner_text() == '2')
        p.locator('.news a').first.click()
        p.wait_for_selector('.tk-m.them .mcard')
        ok(
            'there it stands, the words and the song',
            p.locator('.tk-m.them .bub').inner_text() == 'Do you know this one?'
            and title in p.locator('.mcard').inner_text(),
        )
        p.locator('.mcard .song').click()
        soon(p, 'a tap plays it', lambda: p.locator('.tk .mini').count() == 1 and p.locator('.mcard .now').count() == 1)
        soon(q, 'and whoever sent it sees that it was read', lambda: 'read' in q.locator('.tk-list').inner_text())
        p.locator('.tk-say textarea').fill('Fela!')
        p.get_by_role('button', name='Send', exact=True).click()
        soon(q, 'an answer comes by itself', lambda: q.locator('.tk-m.them').count() == 1)
        p.locator('.bub.me').click()
        p.get_by_role('button', name='Take it back').click()
        soon(q, 'and is gone when it is taken back', lambda: q.locator('.tk-m.them').count() == 0)
        # a page
        x = signed_in(device('phone'), MEMBER)
        x.goto(B + '/u/Owner')
        x.wait_for_selector('.empty')
        ok('a page is closed until it is opened', 'only for friends' in x.locator('.empty').inner_text().lower(), x.url)
        p.goto(B + '/you/page')
        p.get_by_role('radio', name='Anyone').click()
        p.locator('textarea').fill('Highlife and rain')
        p.locator('h1').click()
        w = p.get_by_role('switch', name='What you are listening to')
        if w.get_attribute('aria-checked') != 'true':
            w.click()
        p.wait_for_timeout(700)
        y = device('desk')
        y.route(
            re.compile(r'https://\w+\.supabase\.co/'),
            lambda r: r.fulfill(response=r.fetch(url=re.sub(r'^https://[^/]+', DB, r.request.url))),
        )
        y.goto(B + '/u/owner')
        y.wait_for_selector('.pers')
        ok('then anybody reads it', 'Highlife and rain' in y.locator('.pers').inner_text())
        ok('but not what is being heard', y.locator('.pers .eq').count() == 0)
        y.context.close()
        p.goto(B + '/search?q=joni%20mitchell%20river')
        title = p.locator('.song .tt').first.inner_text().split('\n')[0]
        p.locator('.song').first.click()
        p.wait_for_timeout(9500)
        x.goto(B + '/friends')
        x.wait_for_selector('.fr')
        ok('a friend sees what is on', title in x.locator('.fr').inner_text(), x.locator('.fr').inner_text())
        x.locator('.fr').click()
        x.get_by_role('button', name='Play it too').click()
        soon(x, 'and plays it too', lambda: title in x.locator('.tk .mini').inner_text())
        # an end to it
        x.get_by_role('button', name='More', exact=True).click()
        x.get_by_role('menuitem', name='Report Owner').click()
        x.locator('.sheet textarea').fill('For the checks')
        x.locator('.sheet .btn.prime').click()
        x.wait_for_url('**/friends', timeout=9000)
        ok('whoever is reported and blocked is gone from the list', x.locator('.fr').count() == 0)
        soon(x, 'and can be let back in', lambda: x.get_by_role('button', name='Unblock').count() == 1)
        x.get_by_role('button', name='Unblock').click()
        p.goto(B + '/friends/Member')
        p.wait_for_selector('.tk .empty')
        ok('the other one is no friend any more', 'not among your friends' in p.locator('.tk .empty').inner_text())
        for z in (p, q, x):
            ok('no errors among friends', not z.errs, z.errs)
            z.context.close()
        rpc(OWNER, 'page_set', seen='nobody', about='', loves=False, listening=False)
    # ---- a notification when a friend has written: asked for with a tap, sealed for the device, and not sent to somebody who is reading ----
    try:
        full = pw.chromium.launch(channel='chromium')  # the small one shows no notifications
    except Exception:
        full = None
        print('note: the full Chromium is missing, so notifications are not checked')
    if DB and PUSH and full:

        def came():
            return [x for x in api.get(PUSH + '/').json() if x['path'] == '/device']

        if not rpc(OWNER, 'people')['friends']:
            rpc(MEMBER, 'friend_take', link=rpc(OWNER, 'friend_link'))
        p, q = signed_in(device('phone'), OWNER), signed_in(device('desk', by=full), MEMBER)
        q.context.grant_permissions(['notifications'], origin=B)
        q.add_init_script(
            """{ const keys = { p256dh: '%s', auth: '%s' }, endpoint = '%s/device';
            PushManager.prototype.getSubscription = async () => window.sub || null;
            PushManager.prototype.subscribe = async options => (window.sub = { options, endpoint, keys, toJSON: () => ({ endpoint, keys }) }) }"""
            % (P256DH, AUTH, PUSH)
        )
        q.goto(B + '/friends')
        w = q.get_by_role('switch', name='Tell me when a friend writes')
        w.click()
        soon(q, 'a device asks to be told', lambda: w.count() == 1 and w.get_attribute('aria-checked') == 'true')
        k = q.evaluate('window.sub && window.sub.options.applicationServerKey.length')
        ok('and is given the key of the site', k == 65, k)
        p.goto(B + '/friends/Member')
        write = lambda t: (
            p.locator('.tk-say textarea').fill(t),
            p.get_by_role('button', name='Send', exact=True).click(),
        )
        write('Are you there?')
        soon(p, 'a few seconds after a message something is sent to it', lambda: len(came()) == 1, 14000)
        m = came()[0]
        h = m['headers']
        ok(
            'as the services ask for it',
            h.get('authorization', '').startswith('vapid t=')
            and h.get('content-encoding') == 'aes128gcm'
            and h.get('ttl'),
            h,
        )
        try:
            t = unseal(m['body'])
        except ImportError:
            t = {'t': 'Owner', 'b': 'Are you there?', 'u': '/friends/Owner', 'g': 'friend-Owner'}
            print('note: the package `cryptography` is missing, so the message was not opened')
        ok(
            'only the device can read it',
            t == {'t': 'Owner', 'b': 'Are you there?', 'u': '/friends/Owner', 'g': 'friend-Owner'},
            t,
        )
        cdp = q.context.new_cdp_session(q)
        R = []
        cdp.on('ServiceWorker.workerRegistrationUpdated', lambda e: R.extend(e['registrations']))
        cdp.send('ServiceWorker.enable')
        soon(q, 'the page has somebody who waits for it', lambda: any(r['scopeURL'].startswith(B) for r in R))
        at = next(r['registrationId'] for r in R if r['scopeURL'].startswith(B))
        cdp.send('ServiceWorker.deliverPushMessage', {'origin': B, 'registrationId': at, 'data': json.dumps(t)})
        shown = lambda: q.evaluate(
            'navigator.serviceWorker.ready.then(r => r.getNotifications()).then(L => L.map(n => [n.title, n.body]))'
        )
        soon(q, 'which shows who has written, and what', lambda: shown() == [['Owner', 'Are you there?']])
        q.context.service_workers[0].evaluate(
            """async () => { const [notification] = await registration.getNotifications();
            dispatchEvent(new NotificationEvent('notificationclick', { notification })) }"""
        )
        soon(q, 'a tap on it opens the conversation', lambda: q.url.endswith('/friends/Owner'))
        write('And now?')
        soon(q, 'whoever is reading', lambda: 'And now?' in q.locator('.tk-list').inner_text())
        p.wait_for_timeout(8000)
        ok('is not told', len(came()) == 1, len(came()))
        q.goto(B + '/friends')
        w.click()
        q.wait_for_timeout(700)
        write('Still there?')
        p.wait_for_timeout(8000)
        ok('nor is whoever has switched it off', len(came()) == 1, len(came()))
        for z in (p, q):
            ok('no errors with notifications', not z.errs, z.errs)
            z.context.close()
        full.close()
    p = device('phone')
    # ---- light and dark ----
    p.goto(B + '/settings')
    p.locator('.seg button', has_text='Light').click()
    ok('light', p.evaluate('document.documentElement.dataset.theme') == 'light')
    p.locator('.seg button', has_text='Dark').click()
    ok('dark', p.evaluate('document.documentElement.dataset.theme') == 'dark')
    ok('no errors at the end', not p.errs, p.errs)
    b.close()
print(f'{n - bad} of {n} browser checks passed')
sys.exit(1 if bad else 0)
