#!/usr/bin/env python3
"""H45: rows from the two sources chosen in the survey.

  Taiwan:   Hit FM year-end hundred singles (Hit Fm 年度百首單曲), 1998 to 2025, from hitoradio.com, two pages a year.
  Mainland: songs performed at the CCTV Spring Festival Gala (春节联欢晚会), 1983 to 2026, from each year's Chinese
            Wikipedia page, programme table.

Every page is read through the fetch of tools/check_evidence.py, so a quote is cut from the same text the check reads.
Run from this folder: python3 extract.py   -> chart.rows.json, sources.check.json, gala.left_out.json
"""
import html, json, os, re, sys, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '2026-11-28-H38')); sys.path.insert(0, os.path.join(HERE, '..', '..', 'tools'))
from tables import tables          # H38's table reader (rowspans filled for meaning; 'own' = the cells the row itself carries)
from wiki import url
from check_evidence import fetch
TODAY = time.strftime('%Y-%m-%d')
rows, left = [], []

# ---------- Taiwan: Hit FM year-end hundred ----------
HIT = 'https://www.hitoradio.com/newweb/chart_2.php?ch_year=%d&pageNum_rsList=%d'
def cell(x): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', x))).strip()
def hitfm():
    for y in range(1998, 2026):
        got = 0
        for p in (0, 1):
            u = HIT % (y, p); m, b = fetch(u)
            if not b: left.append({'source': 'hitfm', 'year': y, 'url': u, 'why': 'no page: %s' % m.get('error')}); continue
            for tr in re.findall(r'(?is)<tr[^>]*>(.*?)</tr>', b):
                c = [cell(x) for x in re.findall(r'(?is)<td[^>]*>(.*?)</td>', tr)]
                if len(c) != 4 or not re.fullmatch(r'\d{1,3}', c[0]): continue
                rk, title, album, artist = int(c[0]), c[1], c[2], c[3]
                if not title or not artist: left.append({'source': 'hitfm', 'year': y, 'rank': rk, 'cells': c, 'why': 'empty title or artist'}); continue
                rows.append(dict(cc='TW', year=y, year_basis='the year voted on (the vote closes at the end of that year)', source='hitfm',
                                 kind='Hit FM year-end hundred singles (listener vote)', rank=rk, title=title, title_on_page=title, artist=artist,
                                 album=album, page='Hit Fm 年度百首單曲 %d' % y, url=u, quote=' '.join(c), read=TODAY))
                got += 1
        if got != 100: left.append({'source': 'hitfm', 'year': y, 'why': '%d rows read, not 100' % got})

# ---------- Mainland: Spring Festival Gala ----------
SONG = re.compile(r'歌|唱|曲')                                   # a programme type that is sung
NOT = re.compile(r'戏|戲|剧|劇|相声|相聲|小品|曲艺|曲藝|粤曲|粵曲|鼓|器乐|器樂|评书|評書|朗诵|朗誦|魔术|魔術|杂技|雜技|舞蹈$')
ROLE = re.compile(r'^(演唱|歌唱|領唱|领唱|合唱|主唱|独唱|獨唱|說唱|说唱)：')
def gala_title(y): return '%d年%s春节联欢晚会' % (y, '中国中央电视台' if y < 2019 else '中央广播电视总台')
def singers(a):
    """The performer cell. Where it names roles (演唱：… 表演：…) keep the singing roles, and the unlabelled names at the
    start of the cell; if no part names singing, the 表演 (performers) part; otherwise the whole cell."""
    if '：' not in a: return a
    parts = [p for p in re.split(r'\s+(?=[^\s：；]{1,10}：)|；', a.strip()) if p]
    keep, other = [], []
    for i, p in enumerate(parts):
        if '：' not in p:
            if i == 0: keep.append(p)
            continue
        label, val = p.split('：', 1)
        if not val.strip() and i + 1 < len(parts) and '：' in parts[i + 1]: val = parts[i + 1].split('：', 1)[1]   # 演唱： 北京主会场：names
        if ROLE.match(label + '：'): keep.append(val.strip())
        elif label in ('表演', '演出'): other.append(val.strip())
    return ' '.join(x for x in (keep or other) if x).strip()

def gala():
    for y in range(1983, 2027):
        page = gala_title(y); u = url(page); T = tables(u)
        if T is None: left.append({'source': 'gala', 'year': y, 'url': u, 'why': 'no page'}); continue
        tb, hdr = None, None
        for t in T:
            h = next((r['cells'] for r in t['rows'][:3] if any(re.match(r'^节目|^節目', c) for c in r['cells'])), None)
            if h and any('表演' in c for c in h) and len(t['rows']) > 15: tb, hdr = t, h; break
        if tb is None: left.append({'source': 'gala', 'year': y, 'url': u, 'why': 'no programme table on the page'}); continue
        ti = next((i for i, c in enumerate(hdr) if c in ('类型', '類型')), None)
        pi = next(i for i, c in enumerate(hdr) if re.match(r'^节目|^節目', c)); ai = next(i for i, c in enumerate(hdr) if '表演' in c)
        seen = set()
        for r in tb['rows']:
            c = r['cells']
            if c == hdr or len(c) <= max(pi, ai): continue
            prog, perf = c[pi], c[ai]
            if ti is not None: typ = c[ti]
            else:                                       # 2020, 2022: the type is written before the title in the programme cell
                m = re.match(r'^([^《]*)《', prog); typ = m.group(1) if m else ''
            titles = re.findall(r'《([^》]+)》', prog)
            if not titles: continue
            if not typ or not SONG.search(typ) or NOT.search(typ):
                if typ and SONG.search(typ): left.append({'source': 'gala', 'year': y, 'type': typ, 'programme': prog, 'why': 'type names singing but also theatre, opera, comedy or instruments'})
                continue
            artist = singers(perf)
            if not artist or artist == prog: left.append({'source': 'gala', 'year': y, 'type': typ, 'programme': prog, 'performers': perf, 'why': 'no singer named'}); continue
            key = (prog, perf)
            if key in seen: continue
            seen.add(key)
            quote = ' '.join(x for x in r['own'] if x)
            for t in titles:
                rows.append(dict(cc='CN', year=y, year_basis='the gala year (broadcast on lunar new year\'s eve, January or February)', source='cctvgala',
                                 kind='CCTV Spring Festival Gala, song performed', rank=None, title=t.strip(), title_on_page='《%s》' % t, artist=artist,
                                 performers_on_page=perf, programme_type=typ, several_titles=len(titles) > 1, artist_from_rowspan=perf not in r['own'],
                                 page=page, url=u, quote=quote, read=TODAY))

hitfm(); gala()
with open(os.path.join(HERE, 'chart.rows.json'), 'w', encoding='utf-8') as f:
    f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in rows) + '\n]\n')
claims = {}
for r in rows: claims.setdefault(r['source'], []).append({k: r[k] for k in ('url', 'quote', 'artist', 'title', 'kind')})
json.dump(claims, open(os.path.join(HERE, 'sources.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump(left, open(os.path.join(HERE, 'gala.left_out.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
import collections
print(collections.Counter(r['source'] for r in rows), len(left), 'left out')
