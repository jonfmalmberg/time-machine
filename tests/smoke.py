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
    # not expected here: hidden in the picker until "Show all", still selectable, red chip
    b, p, errs = open_('?v=tree&p=cty:CA&y=1971&s=0')
    p.click('[data-fp="genre"]'); p.wait_for_timeout(500)
    p.fill('#fq', 'brega'); p.wait_for_timeout(300)
    assert p.evaluate("document.querySelectorAll('.flist [data-fg]').length") == 0, 'a genre not expected here is offered without asking'
    p.click('.gallb'); p.wait_for_timeout(300)
    p.click('.flist [data-fg^="mov:"]'); p.wait_for_timeout(500)
    assert p.evaluate('gState(FG).st') == 0
    assert p.evaluate("document.querySelector('[data-fp=\"genre\"]').parentNode.classList.contains('gs0')"), 'no red chip'
    assert not p.evaluate('document.documentElement.scrollWidth > innerWidth'), 'page scrolls sideways'
    assert not errs, errs
    b.close()
    print('ok genre states')

with sync_playwright() as pw:
    states(pw)
    run(pw, 'phone', {'width': 400, 'height': 800})
    run(pw, 'desktop', {'width': 1280, 'height': 800})
