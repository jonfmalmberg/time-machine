"""Draws the two pictures of the countries that the globe needs, from one source, so that what is lit and its outline are the same shape:

  src/static/earth/ids.png     4096 by 2048; each pixel is the number of a country in data/countries.json, counted from 1
  src/static/earth/lines.bin   the borders (1) and coasts (0): for each line the number of points and its kind, then longitude and latitude

Borders are Natural Earth's (public domain, 1:10 million). It cuts them where the date line crosses Russia, Fiji and Antarctica. The ice
shelves are drawn as Antarctica, because the photograph shows them white as the rest. Needed again only when the list of countries changes.

    pip install pillow shapely
    python3 tools/earth.py folder        the folder holds ne_10m_admin_0_countries, ne_10m_admin_0_map_units and
                                         ne_10m_antarctic_ice_shelves_polys, from github.com/nvkelso/natural-earth-vector, folder geojson"""

import collections, json, math, os, struct, sys

from PIL import Image, ImageDraw
from shapely.geometry import LineString, MultiPolygon, Polygon, shape
from shapely.ops import linemerge, unary_union

W, H = 4096, 2048
FINE = 0.04  # degrees; half a pixel of the picture
STEP = 2  # degrees; a longer line is given points on the way, or it would cut straight through the globe instead of following the parallel
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = REPO + '/src/static/earth/'
ids = [c['id'] for c in json.load(open(REPO + '/data/countries.json', encoding='utf-8'))]
OTHER = {'KOS': 'XK', 'CYN': 'CY', 'CNM': 'CY', 'ESB': 'CY', 'WSB': 'CY', 'SOL': 'SO', 'KAB': 'KZ'}
source = lambda name: json.load(open(f'{sys.argv[1]}/ne_10m_{name}.geojson', encoding='utf-8'))['features']


def country(p):
    return next((p[k] for k in ('ISO_A2_EH', 'ISO_A2') if p.get(k) in ids), OTHER.get(p['ADM0_A3']))


# ---- the shape of every country ----
parts = collections.defaultdict(list)
apart = {}  # the second file has the places that lie apart from their state: French Guiana, Réunion, Greenland
for x in source('admin_0_countries'):
    parts[country(x['properties'])].append(shape(x['geometry']))
for x in source('admin_0_map_units'):
    c = country(x['properties'])
    if c not in parts:
        apart.setdefault(c, []).append(shape(x['geometry']))
for g in apart.values():
    whole = unary_union(g)
    for k, L in parts.items():
        parts[k] = [p.difference(whole) if p.intersects(whole) else p for p in L]
parts.update(apart)
ice = [shape(x['geometry']) for x in source('antarctic_ice_shelves_polys')]
parts['AQ'] = [unary_union([p.buffer(0) for p in parts['AQ'] + ice]).buffer(0.03).buffer(-0.03)]
land = {}
for c, L in parts.items():
    if c in ids:
        g = L[0] if len(L) == 1 else unary_union(L)
        land[c] = [
            p for p in (g.geoms if isinstance(g, MultiPolygon) else [g]) if isinstance(p, Polygon) and not p.is_empty
        ]

# ---- the picture ----
im = Image.new('L', (W, H), 0)
draw = ImageDraw.Draw(im)
at = lambda r: [((x + 180) / 360 * W - 0.5, (90 - y) / 180 * H - 0.5) for x, y in r.coords]
for size, c, p in sorted(
    ((-p.area, c, p) for c, L in land.items() for p in L), key=lambda t: t[:2]
):  # the small ones over the large
    n = ids.index(c) + 1
    if not p.interiors:
        draw.polygon(at(p.exterior), fill=n)
        continue
    hole = Image.new('L', (W, H), 0)
    q = ImageDraw.Draw(hole)
    q.polygon(at(p.exterior), fill=255)
    for r in p.interiors:
        q.polygon(at(r), fill=0)
    im.paste(n, (0, 0), hole)
im.save(OUT + 'ids.png', optimize=True)
seen = {n for _, n in im.getcolors(256)}
print(
    'countries drawn',
    len(seen - {0}),
    'too small or not in the data',
    [c for i, c in enumerate(ids, 1) if i not in seen],
)

# ---- the lines ----
owner = {}  # a stretch between two neighbouring points -> the countries that have it
near = lambda p: (round(p[0], 4), round(p[1], 4))
for c, L in land.items():
    small = sum(p.area for p in L) < 1
    for p in L:
        x0, y0, x1, y1 = p.bounds
        if max(x1 - x0, y1 - y0) < 0.25 and not small:
            continue  # an islet of a large country
        for r in (p.exterior, *p.interiors):
            for a, b in zip(r.coords, r.coords[1:]):
                a, b = near(a), near(b)
                if a == b or (abs(a[0]) > 179.99 and abs(b[0]) > 179.99) or min(a[1], b[1]) < -89.9:
                    continue  # the cut along the date line, and the pole
                owner.setdefault((a, b) if a < b else (b, a), set()).add(c)
out, points = bytearray(), collections.Counter()
for kind in (0, 1):
    m = linemerge([LineString(s) for s, who in owner.items() if (len(who) > 1) == bool(kind)])
    for l in m.geoms if hasattr(m, 'geoms') else [m]:
        pts = list(l.simplify(FINE).coords)
        full = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            n = max(1, math.ceil(max(abs(a[0] - b[0]), abs(a[1] - b[1])) / STEP))
            full += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
        for i in range(0, len(full) - 1, 60000):
            part = full[i : i + 60001]
            out += struct.pack('<HH', len(part), kind)
            for x, y in part:
                out += struct.pack('<hh', round(x / 180 * 32767), round(y / 90 * 32767))
            points[kind] += len(part)
open(OUT + 'lines.bin', 'wb').write(out)
print('points on coasts', points[0], 'on borders', points[1], 'bytes', len(out))
