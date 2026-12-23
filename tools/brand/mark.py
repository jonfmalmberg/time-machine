import math
from playwright.sync_api import sync_playwright


def bars(R=21.5, w=4.6, step=6.35, n=3, col='url(#g)', mid='#fff8ec', over=6.2, cx=32, cy=32):
    o = ''
    for k in range(-n, n + 1):
        x = cx + k * step
        h = math.sqrt(max(0, R * R - (k * step) ** 2))
        if k == 0:
            o += f'<rect x="{x - w / 2:.2f}" y="{cy - R - over:.2f}" width="{w}" height="{2 * (R + over):.2f}" rx="{w / 2}" fill="{mid}"/>'
        else:
            o += f'<rect x="{x - w / 2:.2f}" y="{cy - h:.2f}" width="{w}" height="{2 * h:.2f}" rx="{w / 2}" fill="{col}"/>'
    return o


G = '<linearGradient id="g" x1="0" y1="8" x2="0" y2="56" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffc661"/><stop offset="1" stop-color="#ee7a12"/></linearGradient>'
BG = '<radialGradient id="b" cx=".5" cy=".28" r=".95"><stop offset="0" stop-color="#3a2a1c"/><stop offset=".55" stop-color="#17120f"/><stop offset="1" stop-color="#0b0a0c"/></radialGradient>'


def icon(r=14):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>{G}{BG}</defs><rect width="64" height="64" rx="{r}" fill="url(#b)"/>{bars()}</svg>'


A = icon()
B = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>{G}</defs><rect width="64" height="64" rx="14" fill="#fbf7ef"/>{bars(mid="#1b1510")}</svg>'
C = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>{G}{BG}</defs><rect width="64" height="64" rx="14" fill="url(#b)"/>{bars(w=3.5, step=4.85, n=4, over=6.5)}</svg>'
if __name__ == '__main__':
    H = ''.join(
        f'<div style="display:flex;gap:26px;align-items:center;margin:20px">'
        + ''.join(
            f'<span style="width:{s}px;height:{s}px;display:block">{x.replace('id="g"', f'id="g{i}"').replace("url(#g)", f"url(#g{i})")}</span>'
            for s in (200, 120, 60, 32, 18)
        )
        + '</div>'
        for i, x in enumerate((A, B, C))
    )
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        p = b.new_page(viewport={'width': 640, 'height': 760}, device_scale_factor=1.5)
        p.set_content(f'<body style="margin:0;background:#8b8b90">{H}')
        p.screenshot(path='try.png')
        b.close()
