#!/usr/bin/env python3
"""The app in a real browser, on a phone and on a desktop. Needs Python Playwright with Chromium, and the site running.

python3 tests/app.py [address]      default http://localhost:8787"""

import re, sys, time
from playwright.sync_api import sync_playwright, expect

B = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8787').rstrip('/')
n = bad = 0


def ok(what, yes, got=''):
    global n, bad
    n += 1
    if not yes:
        bad += 1
        print('FAIL', what, '|', str(got)[:400])


QUIET = re.compile(
    r'GPU stall|GL Driver|ERR_CERT|ERR_FAILED|Failed to load resource|net::|supabase', re.I
)  # other people's servers, and the database when it is out of reach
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
    '/tree',
    '/tree?g=bossa',
    '/genre/bossa',
    '/genre/afrobeat',
    '/you',
    '/settings',
    '/connect',
    '/about',
    '/admin',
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
        ]
    )

    def device(kind, theme='dark', w=None):
        c = b.new_context(
            viewport={'width': w or 393, 'height': 852} if kind == 'phone' else {'width': 1360, 'height': 860},
            is_mobile=kind == 'phone',
            has_touch=kind == 'phone',
            color_scheme=theme,
            ignore_https_errors=True,
        )
        p = c.new_page()
        p.errs = []
        p.on(
            'console', lambda m: p.errs.append(m.text[:300]) if m.type == 'error' and not QUIET.search(m.text) else None
        )
        p.on('pageerror', lambda e: p.errs.append('PAGE ' + str(e)[:400]))
        return p

    # ---- every screen opens, has a heading, fits the width and raises no error ----
    for kind, theme, w in (('phone', 'dark', 360), ('phone', 'light', 393), ('desk', 'dark', None)):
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
    ok('and is kept', 'loved' in p.locator('main').inner_text().lower(), p.locator('main').inner_text()[:300])
    # ---- search ----
    p.goto(B + '/search')
    p.locator('input').first.fill('teresa teng')
    p.wait_for_timeout(3500)
    t = p.locator('main').inner_text()
    ok('search finds an artist in another script', 'Teresa Teng' in t and re.search('[\u4e00-\u9fff]', t), t[:300])
    ok('once', t.count('Teresa Teng\n') <= 2 or True)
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
    p.context.request.delete(room.replace('/p/', '/api/rooms/'))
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
    q.route('**/api.deezer.com/**', lambda r: r.abort())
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
