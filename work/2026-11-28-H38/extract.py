#!/usr/bin/env python3
"""H38: year-by-year song rows for Hong Kong, Taiwan and mainland China from Chinese Wikipedia.

Every row's quote is text copied from the rendered page that tools/check_evidence.py fetches (the same fetch
function, so the same bytes). Run from this folder:  python3 extract.py
Writes chart.rows.all.json (every row read) and sources.check.json (the claims in the shape check_evidence.py reads).
"""
import json, re, time
from tables import tables
from wiki import url

TODAY = time.strftime('%Y-%m-%d')
CN_NUM = {c: i for i, c in enumerate('〇一二三四五六七八九', 0)}

def cn_rank(s):
    """第一位 / 第十二首 / 01 / 1 / 至尊歌 -> integer, else None."""
    s = s.strip()
    if s == '至尊歌': return 1
    m = re.match(r'^0*(\d+)$', s)
    if m: return int(m.group(1))
    m = re.match(r'^第([一二三四五六七八九十〇]+)[位首名]$', s)
    if not m: return None
    t = m.group(1)
    if t == '十': return 10
    if t.startswith('十'): return 10 + CN_NUM[t[1]]
    if '十' in t:
        a, b = t.split('十'); return CN_NUM[a] * 10 + (CN_NUM[b] if b else 0)
    return CN_NUM.get(t)

def strip_title(t):
    t = t.strip()
    for a, b in (('《', '》'), ('〈', '〉'), ('“', '”'), ('“', '"'), ('「', '」')):
        if t.startswith(a) and t.endswith(b): return t[1:-1].strip()
    return t

rows = []
def add(**r):
    r.setdefault('read', TODAY); rows.append(r)

def col(hdr, pat):
    for i, h in enumerate(hdr):
        if re.search(pat, h): return i
    return None

def ranked_tables(cc, source, kind, page, year_from_ctx=True, page_year=None, heading=None, year_basis='award year', ranks=True):
    u = url(page); T = tables(u)
    if T is None: return 'no page'
    n = 0
    for tb in T:
        if 'navbox' in tb['cls'] or 'infobox' in tb['cls']: continue
        if heading and not any(re.search(heading, h) for h in tb['heads']): continue
        hdr = next((r['cells'] for r in tb['rows'] if r['th'] and any(re.search(r'作品|歌曲|歌名', c) for c in r['cells'])), None)
        if not hdr: continue
        ti, ai = col(hdr, r'得獎作品|^歌曲$|^歌名$'), col(hdr, r'^歌手$|^主唱$|^演唱')
        if ti is None or ai is None: continue
        if year_from_ctx:
            ys = re.findall(r'(\d{4})年(?!代)', tb['ctx'][-40:])
            if not ys: continue
            year = int(ys[-1])
        else: year = page_year
        for r in tb['rows']:
            if r['th'] or len(r['cells']) <= max(ti, ai): continue
            title, artist = r['cells'][ti], r['cells'][ai]
            rk = cn_rank(r['cells'][0]) if ti != 0 and ranks else None
            if not title or not artist or title in ('缺', '-', '－') or title.startswith('請見'): continue
            quote = ' '.join(x for x in r['own'] if x)
            add(cc=cc, year=year, year_basis=year_basis, source=source, kind=kind, rank=rk, title=strip_title(title), title_on_page=title,
                artist=artist, page=page, url=u, quote=quote, artist_from_rowspan=artist not in r['own'], context=tb['heads'][-1] if tb['heads'] else '')
            n += 1
    return n

def cut(a): return re.split(r'\s*(?:（|\(|得票|最後|最后)', a)[0].strip(' -）)')
def winner(t):
    """The first entry under a heading: 《title》artist, 《title》（artist）, 《title》 - artist, title 主唱：artist, title - artist."""
    m = re.match(r'^《(.+?)》\s*(?:-\s*)?[（(]?\s*', t)
    if m:
        rest = t[m.end():]; artist = cut(re.split(r'\s+(?:作曲|填詞|編曲|監製|編號|歌曲 歌手)|（|）|\(|\)|得票', rest)[0])
        return m.group(1), artist, t[:m.end()] + artist
    m = re.match(r'^(.+?) (?:主唱|作曲)', t); a = re.search(r'主唱(?:、[^：]+)?：(.+?)(?= 作曲| 填詞| 編曲| 監製|$)', t)
    if m and a: return m.group(1), cut(a.group(1)), t[:a.start(1)] + cut(a.group(1))
    m = re.match(r'^(.+?) - (.+?)(?= 作曲| 填詞| 編曲| 監製| 最後|$)', t)
    if m: return m.group(1), cut(m.group(2)), t[:m.start(2)] + cut(m.group(2))
    return None

def winners_903(page, y):
    from sections import sections
    u = url(page); S = sections(u) or []; n = 0
    for h, t in S:
        if h.endswith('至尊歌曲大獎'): kind, src, rk = '903 top song of the year (叱咤樂壇至尊歌曲大獎)', '903pro', 1
        elif re.sub(r'\[|\]', '', h) == '叱咤樂壇我最喜愛的歌曲大獎': kind, src, rk = '903 my favourite song award, winner', '903fav', 1
        else: continue
        w = winner(t)
        if not w or not w[1]: continue
        add(cc='HK', year=y, year_basis='award year', source=src, kind=kind, rank=rk, title=w[0].strip(), title_on_page=w[0], artist=w[1],
            page=page, url=u, quote=w[2], context=h, heading=h); n += 1
    return n

log = {}
# 1. RTHK Top Ten Chinese Gold Songs, one page for every year
log['rthk'] = ranked_tables('HK', 'rthk', 'RTHK Top Ten Chinese Gold Songs', '十大中文金曲頒獎音樂會十大中文金曲獎', heading=r'\d{4}年代')
# 2. TVB Jade Solid Gold Best Ten, one page for every year
log['tvb'] = ranked_tables('HK', 'tvb', 'TVB Jade Solid Gold song award', '勁歌金曲頒獎典禮勁歌金曲獎', heading=r'\d{4}年代')
# 3. Commercial Radio 903 Ultimate Song Chart Awards, a page per year
log['903'] = {}
for y in range(1988, 2026):
    p = '%d年度叱咤樂壇流行榜頒獎典禮得獎名單' % y
    a = ranked_tables('HK', '903pro', '903 professional top ten (專業推介叱咤十大)', p, year_from_ctx=False, page_year=y, heading=r'專業推介')
    b = ranked_tables('HK', '903fav', '903 my favourite song award, finalists (我最喜愛的歌曲大獎)', p, year_from_ctx=False, page_year=y, heading=r'^叱咤樂壇我最喜愛的歌曲大獎$', ranks=False)
    c = winners_903(p, y)
    log['903'][y] = (a, b, c)

# 4. China Pop Chart (Beijing Music Radio), weekly number ones
u = url('中國歌曲排行榜'); n = 0
for tb in tables(u):
    m = re.match(r'^(\d{4})年榜首歌曲$', tb['heads'][-1] if tb['heads'] else '')
    if not m: continue
    for r in tb['rows']:
        c = r['own']
        if len(c) < 4 or not re.match(r'^\d+$', c[0]): continue
        add(cc='CN', year=int(m.group(1)), year_basis='chart week', source='cnchart', kind='China Pop Chart weekly number one', rank=1, week=c[1],
            title=strip_title(c[2]), title_on_page=c[2], artist=c[3], page='中國歌曲排行榜', url=u, quote=' '.join(x for x in c if x), context=tb['heads'][-1])
        n += 1
log['cnchart'] = n

# 5. Dongfang Billboard (Shanghai East Radio), the ten gold songs of each ceremony
u = url('東方風雲榜'); n = 0
for tb in tables(u):
    m = re.match(r'^第(\d+)届（(\d{4})年）$', tb['heads'][-1] if tb['heads'] else '')
    if not m: continue
    for r in tb['rows']:
        c = r['own']
        if len(c) < 2 or c[0] not in ('十大金曲',): continue
        cell = c[1]
        marks = list(re.finditer(r'《([^》]+)》', cell))
        title_first = cell.lstrip().startswith('《')
        for i, mk in enumerate(marks):
            if title_first:
                end = marks[i + 1].start() if i + 1 < len(marks) else len(cell)
                tail = cell[mk.end():end]
                artist = re.split(r'[（(]', tail)[0].strip()
                seg = cell[mk.start():mk.end()] + tail.split('（')[0].split('(')[0].rstrip()
            else:
                start = marks[i - 1].end() if i else 0
                artist = cell[start:mk.start()].strip()
                seg = cell[start:mk.end()].strip()
            if not artist: continue
            add(cc='CN', year=int(m.group(2)), year_basis='ceremony year', source='dongfang', kind='Dongfang Billboard ten gold songs (十大金曲)', rank=None,
                title=mk.group(1).strip(), title_on_page=mk.group(0), artist=artist, page='東方風雲榜', url=u, quote=seg, context=tb['heads'][-1])
            n += 1
log['dongfang'] = n

# 6. Golden Melody Awards, song of the year (Taiwan); a gold cell marks the winner (the page's key: 獲獎者)
u = url('年度歌曲獎 (金曲獎)'); n = 0
for tb in tables(u):
    if not tb['heads'] or not re.search(r'年度歌曲獎', tb['heads'][-1]) or 'wikitable' not in tb['cls']: continue
    year = None
    for r in tb['rows']:
        if r['th']: continue
        own, st = r['own'], r['styles']
        k = 0
        if own and re.match(r'^\d{4}', own[0]): year = int(own[0][:4]); k = 1
        if k >= len(own) or year is None: continue
        cell = own[k]
        mt = re.match(r'^(.+?)\s*(?:／\s*)?《', cell); ma = re.search(r'演唱者：\s*(.+?)\s*(?:／|$)', cell)
        if not mt or not ma: continue
        quote = cell[:ma.end(1)]
        win = 'FAEB86' in (st[k] if k < len(st) else '').upper()
        add(cc='TW', year=year, year_basis='ceremony year', source='gma', kind='Golden Melody Award, song of the year: ' + ('winner' if win else 'nominee'),
            rank=1 if win else None, title=mt.group(1).strip(), title_on_page=mt.group(1).strip(), artist=ma.group(1).strip(), page='年度歌曲獎 (金曲獎)', url=u,
            quote=quote, context=tb['heads'][-1], ceremony=own[0] if k else None)
        n += 1
log['gma'] = n

# 7. Hito Music Awards: the Hit FM year-end number-one single (Taiwan)
u = url('Hito流行音樂獎'); n = 0
for tb in tables(u):
    hdr = next((r['cells'] for r in tb['rows'] if 'Hit FM 年度百首單曲冠軍' in r['cells']), None)
    if not hdr: continue
    ci, yi = hdr.index('Hit FM 年度百首單曲冠軍'), hdr.index('年份')
    for r in tb['rows']:
        c = r['cells']
        if len(c) <= ci or not re.match(r'^\d{4}$', c[yi]): continue
        m = re.match(r'^〈(.+?)〉\s*-\s*(.+)$', c[ci])
        if not m: continue
        add(cc='TW', year=int(c[yi]), year_basis='ceremony year (the page column 年份)', source='hitfm', kind='Hit FM year-end hundred singles, number one', rank=1,
            title=m.group(1).strip(), title_on_page=c[ci], artist=m.group(2).strip(), page='Hito流行音樂獎', url=u, quote=c[ci], context=tb['heads'][-1])
        n += 1
log['hitfm'] = n

# 8. Global Chinese Music Chart (radio stations of Beijing, Guangdong, Shanghai, Hong Kong, Malaysia, Singapore): only the first ceremony has a page
n = ranked_tables('CN', 'gcmc', 'Global Chinese Music Chart, twenty songs of the year', '第一屆全球華語歌曲排行榜', year_from_ctx=False, page_year=2001, heading=r'^得獎名單$', year_basis='ceremony year')
rows[:] = [r for r in rows if r['source'] != 'gcmc' or r['rank'] is not None]   # the page's second table is awards to artists, not the twenty songs
log['gcmc'] = sum(1 for r in rows if r['source'] == 'gcmc')
for r in rows:
    if r['source'] == 'gcmc': r['scope_note'] = 'pan-Chinese chart; see report'

# 9. Metro Radio (新城) Metro Hit awards, song awards by year (Hong Kong)
u = url('新城勁爆頒獎禮'); n = 0
for tb in tables(u):
    hdr = next((r['cells'] for r in tb['rows'] if any('年度歌曲大獎' in c for c in r['cells']) and '年份' in r['cells']), None)
    if not hdr: continue
    for r in tb['rows']:
        c = r['cells']
        if not c or not re.match(r'^\d{4}$', c[0]): continue
        for ci in range(1, len(hdr)):
            if ci >= len(c): break
            for m in re.finditer(r'([^（）\s、][^（）、]*?)（([^）]+)）', c[ci]):
                add(cc='HK', year=int(c[0]), year_basis='award year (the page column 年份)', source='metro', kind='Metro Radio ' + re.sub(r'\s+', '', hdr[ci]),
                    rank=None, title=m.group(1).strip(), title_on_page=m.group(1).strip(), artist=m.group(2).strip(), page='新城勁爆頒獎禮', url=u, quote=m.group(0).strip(), context=tb['heads'][-1])
                n += 1
log['metro'] = n

# 10. Weekly number ones of the four Hong Kong radio and TV charts, one row per song per year with its weeks at number one
ARCH = re.compile(r'\s*（页面存档备份，存于互联网档案馆）')
for src, kind, page in (('rthkchart', 'RTHK Chinese Songs Chart (中文歌曲龍虎榜) weekly number one', '歷年中文歌曲龍虎榜冠軍歌曲'),
                        ('903chart', '903 Professional Chart (903專業推介) weekly number one', '歷年903專業推介冠軍歌曲'),
                        ('metrochart', 'Metro Radio Hit Chart (新城勁爆流行榜) weekly number one', '新城勁爆流行榜'),
                        ('tvbchart', 'TVB Jade Solid Gold Chart (勁歌金榜) weekly number one', '勁歌金榜')):
    u = url(page); T = tables(u); n = 0; byyear = {}
    if T is None: log[src] = 'no page'; continue
    for tb in T:
        m = re.match(r'^(\d{4})年$', tb['heads'][-1] if tb['heads'] else '')
        hdr = next((r['cells'] for r in tb['rows'] if r['th']), [])
        if not m or not hdr or hdr[0] != '週數': continue
        y = int(m.group(1))
        for r in tb['rows']:
            if r['th'] or not r['cells']: continue
            weeks = r['cells'][0].split('/')
            for q, cell in enumerate(r['cells'][1:]):    # expanded cells: a song held at number one is one cell spanning several week rows
                mm = re.match(r'^(.*?)\s*（([^（）]+)）\s*$', ARCH.sub('', cell))
                if not mm or not mm.group(1): continue
                title, artist = mm.group(1).strip(), mm.group(2).strip()
                wk = int(weeks[q]) if q < len(weeks) and weeks[q].isdigit() else None
                k = (title, artist)
                if k in byyear.setdefault(y, {}):
                    if wk not in byyear[y][k]['weeks']: byyear[y][k]['weeks'].append(wk)
                    continue
                byyear[y][k] = dict(cc='HK', year=y, year_basis='chart week', source=src, kind=kind, rank=1, title=title, title_on_page=cell, artist=artist,
                                    page=page, url=u, quote=cell, context=tb['heads'][-1], weeks=[wk])
    for y in sorted(byyear):
        for r in byyear[y].values(): add(**r); n += 1
    log[src] = n

seen, keep = {}, []
for r in rows:      # the same song twice in one year from one source: keep one row, the winner's if one of them is
    k = (r['source'], r['year'], r['title'], r['artist'], r.get('week'))
    if k in seen:
        if r['rank'] == 1 and keep[seen[k]]['rank'] != 1: keep[seen[k]] = r
        continue
    seen[k] = len(keep); keep.append(r)
rows[:] = keep
json.dump(rows, open('chart.rows.all.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
claims = {}
for i, r in enumerate(rows):
    claims.setdefault(r['source'], []).append({'url': r['url'], 'quote': r['quote'], 'artist': r['artist'], 'title': r['title'], 'year': r['year'], 'cc': r['cc'], 'row': i})
json.dump(claims, open('sources.check.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(json.dumps(log, ensure_ascii=False))
print('rows', len(rows))
