"""Draws the site's icons from the mark into src/static/. Needs Playwright.   python3 tools/brand/icons.py"""

import os, struct

from playwright.sync_api import sync_playwright

from mark import *

S = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'src/static/')
svg = icon(14)
open(S + 'icon.svg', 'w').write(svg)
sq = icon(0)
small = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>{G}{BG}</defs><rect width="64" height="64" rx="0" fill="url(#b)"/><g transform="translate(32 32) scale(.8) translate(-32 -32)">{bars()}</g></svg>'
fav = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>{G}{BG}</defs><rect width="64" height="64" rx="14" fill="url(#b)"/>{bars(R=23, w=6.4, step=9.4, n=2, over=5)}</svg>'
with sync_playwright() as pw:
    b = pw.chromium.launch()

    def png(x, n, path=None):
        p = b.new_page(viewport={'width': n, 'height': n})
        p.set_content(
            f'<body style="margin:0;background:transparent">{x.replace("<svg ", f"<svg width={n} height={n} style=display:block ", 1)}'
        )
        d = p.screenshot(omit_background=True)
        p.close()
        if path:
            open(S + path, 'wb').write(d)
        return d

    png(sq, 180, 'apple-touch-icon.png')
    png(sq, 180, 'apple-touch-icon-precomposed.png')
    png(svg, 192, 'icon-192.png')
    png(svg, 512, 'icon-512.png')
    png(small, 512, 'icon-mask.png')
    P = [(n, png(fav, n)) for n in (16, 32, 48)]
    off = 6 + 16 * len(P)
    o = struct.pack('<HHH', 0, 1, len(P))
    body = b''
    for n, d in P:
        o += struct.pack('<BBBBHHII', n, n, 0, 0, 1, 32, len(d), off + len(body))
        body += d
    open(S + 'favicon.ico', 'wb').write(o + body)
    b.close()
