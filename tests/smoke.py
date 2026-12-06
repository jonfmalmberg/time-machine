#!/usr/bin/env python3
"""Smoke test: the built page loads, every tab opens, and nothing throws.

Needs Python Playwright with Chromium. Run after build.py: python3 tests/smoke.py
"""
import os, sys
from playwright.sync_api import sync_playwright

PAGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist', 'index.html')

def run(pw, name, viewport):
    errors = []
    browser = pw.chromium.launch()
    page = browser.new_page(viewport=viewport)
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Other sites (fonts, map outlines, cover art) are not part of this test.
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    page.goto('file://' + os.path.abspath(PAGE), wait_until='domcontentloaded')
    page.wait_for_timeout(800)
    tabs = page.evaluate("[...document.querySelectorAll('nav.tabbar .tab-link')].map(b=>b.id)")
    assert len(tabs) >= 5, 'tab bar missing: %r' % tabs
    for t in tabs:
        page.click('#' + t)
        page.wait_for_timeout(250)
        assert page.get_attribute('#' + t, 'aria-selected') == 'true', t + ' did not open'
    page.click('#whobtn'); page.wait_for_timeout(250)
    assert page.evaluate('curView()') == 'me', 'account button did not open the Account page'
    wide = page.evaluate('document.documentElement.scrollWidth > innerWidth')
    assert not wide, 'page scrolls sideways'
    browser.close()
    assert not errors, 'page errors: %r' % errors
    print('ok', name, len(tabs), 'tabs')

def states(pw):
    """The genre picker's three states (D51): has songs, known but not collected, not expected here."""
    def open_(q):
        errors = []
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': 400, 'height': 800})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
        page.goto('file://' + os.path.abspath(PAGE) + q, wait_until='domcontentloaded')
        page.wait_for_timeout(1200)
        return browser, page, errors
    # has songs: the playlist holds exactly the counted songs, all from the genre's own lists and inside the years
    b, p, errs = open_('?v=tree&p=cty:US&y=1958&s=2&g=mov:rocknroll')
    st = p.evaluate('gState(FG)')
    assert st['st'] == 2 and st['n'] > 0, st
    pr = p.evaluate("(()=>{ const r=stPrompt(); return {n:r.seeds.length, gst:r.gst, bad:N.filter(n=>fMember(n.id)).flatMap(n=>gSongsOf(n.id)).filter(x=>x.y<1956||x.y>1960).length}; })()")
    assert pr['gst'] == 2 and 0 < pr['n'] <= st['n'] and pr['bad'] == 0, pr
    assert not p.evaluate("document.querySelector('[data-fp=\"genre\"]').parentNode.className.includes('gs')"), 'chip coloured although songs exist'
    assert not errs, errs
    b.close()
    # known, not collected: yellow chip, a prompt with no songs, a research request offered
    b, p, errs = open_('?v=tree&p=cty:CA&y=1971&s=0&g=band:rock')
    assert p.evaluate('gState(FG).st') == 1
    assert p.evaluate("document.querySelector('[data-fp=\"genre\"]').parentNode.classList.contains('gs1')"), 'no yellow chip'
    p.click('.fmoment'); p.wait_for_timeout(700)
    assert p.evaluate("stPrompt().seeds.length") == 0
    assert 'Tracks:' not in p.evaluate("document.getElementById('stprompt').value")
    assert 'Not collected' in p.evaluate("document.getElementById('stsrc').textContent")
    assert not errs, errs
    b.close()
    # not expected here: hidden in the picker until the rigour is set to All, still selectable, red chip
    b, p, errs = open_('?v=tree&p=cty:CA&y=1971&s=0')
    p.click('[data-fp="genre"]'); p.wait_for_timeout(500)
    p.fill('#fq', 'brega'); p.wait_for_timeout(300)
    assert p.evaluate("document.querySelectorAll('.flist [data-fg]').length") == 0, 'a genre not expected here is offered without asking'
    p.click('[data-fp="set"]'); p.wait_for_timeout(500)
    p.click('[data-rig="3"]'); p.wait_for_timeout(300)
    p.click('[data-fp="genre"]'); p.wait_for_timeout(500)
    p.fill('#fq', 'brega'); p.wait_for_timeout(300)
    p.click('.flist [data-fg^="mov:"]'); p.wait_for_timeout(500)
    assert p.evaluate('gState(FG).st') == 0
    assert p.evaluate("document.querySelector('[data-fp=\"genre\"]').parentNode.classList.contains('gs0')"), 'no red chip'
    assert not p.evaluate('document.documentElement.scrollWidth > innerWidth'), 'page scrolls sideways'
    assert not errs, errs
    b.close()
    b.close()
    # rigour: Songs keeps only genres with songs, Known adds the ones our records place there, All shows the rest; a place filter
    # is not "born there"; under a genre filter the branch stays in view
    b, p, errs = open_('?v=tree&p=cty:CA&y=1971&s=0')
    cnt = "[...STV.values()].filter(v=>!v.anc).length"
    known = p.evaluate(cnt)
    assert known > 5, 'Canada 1971 at Known shows %d genres' % known
    p.evaluate("FR=1; stApply()"); songs = p.evaluate(cnt)
    p.evaluate("FR=3; stApply()"); every = p.evaluate(cnt)
    assert songs <= known < every, (songs, known, every)
    p.evaluate("FR=2; FG={k:'mov',id:'rocknroll'}; stApply()")
    assert p.evaluate("STV.has('rocknroll')"), 'the filtered genre left the view'
    assert not errs, errs
    b.close()
    # two place slots (D55): music made in one country and heard in another comes from the second one's charts; all-of keeps
    # only songs on every chart; a list of several never holds a place and something inside it
    b, p, errs = open_('?v=map&p=cty:CA&y=1985&s=2&pm=heard&p2=cty:GB')
    x = p.evaluate("(()=>{ const R=crossSongs().rows, AH=artistHome(); return {n:R.length, bad:R.filter(r=>r.iso!=='CA'||!(AH.get(String(r.s[0]).toLowerCase())||new Set()).has('GB')).length, sub:stPrompt().seeds.length}; })()")
    assert x['n'] > 0 and x['bad'] == 0 and x['sub'] > 0, x
    assert 'p2=cty%3AGB' in p.evaluate("location.search") or 'p2=cty:GB' in p.evaluate("location.search")
    b.close()
    b, p, errs = open_('?v=map&p=multi:cty:CA+cty:US&y=1985&s=2&pm=heard&pa=1')
    both, any_ = p.evaluate("[crossSongs().rows.length, crossSongs(undefined,undefined,false).rows.length]")
    assert 0 < both < any_, (both, any_)
    p.click('[data-fp="place"]'); p.wait_for_timeout(500)
    p.click('[data-dr="reg:nam"]') if p.query_selector('[data-dr="reg:nam"]') else None
    p.evaluate("(()=>{ const c=CITIES.findIndex(c=>c.iso2==='CA'); document.querySelector('#fq').value=CITIES[c].name; document.querySelector('#fq').dispatchEvent(new Event('input')); })()"); p.wait_for_timeout(400)
    p.click('.flist [data-pl^="city:"]'); p.wait_for_timeout(400)
    assert p.evaluate("STP.items.filter(x=>x.k==='cty'&&x.iso==='CA').length") == 0, 'Canada and a place inside Canada are both chosen'
    assert not errs, errs
    b.close()
    # the two-handle time slider: Fit to the songs sets both ends to the first and last year with songs; typed years set a span
    b, p, errs = open_('?v=map&p=cty:CA&pm=heard')
    p.click('[data-fp="time"]'); p.wait_for_timeout(600)
    assert p.evaluate("document.querySelectorAll('#trange .trh').length") == 2
    p.click('#tfit'); p.wait_for_timeout(400)
    a0, b0 = p.evaluate("stRange()")
    assert p.evaluate("(()=>{ const L=YEARL.CA, ys=Object.keys(L).map(Number); return JSON.stringify([Math.min(...ys)<=%d, Math.max(...ys)]); })()" % a0) and a0 < b0, (a0, b0)
    p.fill('#tfrom', '1971'); p.fill('#tto', '1975'); p.press('#tto', 'Enter'); p.wait_for_timeout(400)
    assert p.evaluate("JSON.stringify(stRange())") == '[1971,1975]'
    p.focus('#trha'); p.keyboard.press('ArrowRight'); p.wait_for_timeout(200)
    assert p.evaluate("JSON.stringify(stRange())") == '[1972,1975]'
    assert not p.evaluate('document.documentElement.scrollWidth > innerWidth'), 'page scrolls sideways'
    assert not errs, errs
    b.close()
    # the playlist's years follow the rigour (D58): Songs fits them to the years with songs, All keeps them
    b, p, errs = open_('?v=tree&p=cty:US&g=mov:rocknroll&r=1')
    f = p.evaluate("stPrompt().fitted")
    assert f['fit'] and f['y0'] > 1900 and f['y1'] <= 2026, f
    assert ('from %d to %d' % (f['y0'], f['y1'])) in p.evaluate("stPrompt().txt"), 'the prompt does not ask for the fitted years'
    assert p.evaluate("JSON.stringify(stRange())") == '[-1500,2026]', 'fitting the prompt changed the years chosen'
    p.evaluate("FR=3; stApply()")
    assert not p.evaluate("stPrompt().fitted.fit")
    assert not errs, errs
    b.close()
    # made there (D63): K-pop was heard in Canada in 2015 and not made there
    b, p, errs = open_('?v=tree&p=cty:CA&y=2015&s=0&pm=heard')
    assert p.evaluate("STV.has('kpop')&&!STV.get('kpop').anc"), 'K-pop not heard in Canada in 2015'
    heard = p.evaluate("[...STV.values()].filter(v=>!v.anc).length")
    p.evaluate("FPL='made'; stApply()")
    assert not p.evaluate("STV.has('kpop')&&!STV.get('kpop').anc"), 'K-pop shown as made in Canada'
    assert p.evaluate("[...STV.values()].filter(v=>!v.anc).length") < heard
    assert not errs, errs
    print('ok genre states')

def legs(pw):
    """A life's leg is entered from the filters and can be put back onto them (roadmap 9.1b)."""
    errors = []
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 400, 'height': 800})
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    page.goto('file://' + os.path.abspath(PAGE) + '?v=map&p=cty:JP&y=1990&s=from:1982', wait_until='domcontentloaded')
    page.wait_for_timeout(1200)
    page.evaluate("location.hash='journey'"); page.wait_for_timeout(600)
    page.click('.j4kind button[data-kind="life"]'); page.wait_for_timeout(300)
    page.evaluate("(()=>{ const d=document.querySelector('#j4set details'); if(d) d.open=true; })()")
    n0 = page.evaluate("document.querySelectorAll('.j4leg').length")
    page.click('[data-act=legfilters]'); page.wait_for_timeout(300)
    leg = page.evaluate("(()=>{ const L=[...document.querySelectorAll('.j4leg')], g=L[L.length-1]; return [L.length, g.querySelector('[data-f=\"leg.from\"]').value, g.querySelector('[data-f=\"leg.to\"]').value]; })()")
    assert leg == [n0 + 1, '1982', '1990'], leg
    page.evaluate("resetFilters('all')"); page.wait_for_timeout(300)
    assert page.evaluate("!document.querySelector('[data-act=legfilters]')"), 'offers a leg with no filters set'
    page.evaluate("[...document.querySelectorAll('[data-act=legtof]')].pop().click()"); page.wait_for_timeout(700)
    assert page.evaluate("JSON.stringify([curView(),STP.iso,stRange()])") == '["map","JP",[1982,1990]]'
    assert not page.evaluate('document.documentElement.scrollWidth > innerWidth'), 'page scrolls sideways'
    browser.close()
    assert not errors, errors
    print('ok life legs from filters')

with sync_playwright() as pw:
    states(pw)
    legs(pw)
    run(pw, 'phone', {'width': 400, 'height': 800})
    run(pw, 'desktop', {'width': 1280, 'height': 800})
