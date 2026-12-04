"""Step 2: split each credit into the artists it names, most chart rows first.
A name the chart page links is taken as that article; the split follows links where the page has them."""
import json, re, sys, collections
rows = json.load(open(sys.argv[1], encoding='utf-8'))
L = json.load(open('links.json', encoding='utf-8'))
NOT = {'－休榜－', '－待补充－', '群星', '第二週冠軍'}
cnt = collections.Counter(r['artist'] for r in rows)
by_cc = collections.defaultdict(collections.Counter)
for r in rows: by_cc[r['artist']][r['cc']] += 1

def clean(s):
    s = re.sub(r'\s+[与與]\s+', '、', s.strip())         # "许茹芸 与 阿穆隆"
    # "陳 豪", "黃 妍": a space inside a two-character name is dropped; "张碧晨 杨宗纬": two names, kept apart
    s = re.sub(r'(?<![㐀-鿿])([㐀-鿿])\s+([㐀-鿿])(?![㐀-鿿])', r'\1\2', s)
    s = re.sub(r'([㐀-鿿]{2,})\s+([㐀-鿿]{2,})', r'\1、\2', s)
    s = re.sub(r'[（(](空降|合唱)[)）]$', '', s).strip()
    return s

def link(name):
    if name in L:
        t = L[name]; return max(t, key=t.get)
    return None

def split(credit):
    """-> list of (shown name, linked title or None, how)"""
    c = clean(credit)
    if c in NOT: return []
    if link(c): return [(c, link(c), 'linked whole')]
    m = re.match(r'^(.+?)\s*\((.+)\)$', c)         # "AAA (HYUKOH & 落日飛車)": a one-off billing of two acts
    if m: c = m.group(2)
    c = re.sub(r'^[^：]{1,8}：', '', c)              # "華星群星：..." label before the names
    out = []
    for part in re.split(r'\s*(?:、|／|/|，|,)\s*', c):
        part = part.strip()
        if not part: continue
        if link(part): out.append((part, link(part), 'linked')); continue
        for p2 in re.split(r'(?i)\s*(?:\bf(?:ea)?t\.\s*|\bfeat\b\.?\s*|\bfeaturing\s+)', part):
            p2 = p2.strip()
            if not p2: continue
            if link(p2): out.append((p2, link(p2), 'linked')); continue
            pieces = [x.strip() for x in re.split(r'\s*[&＆]\s*', p2)] if not link(p2) else [p2]
            if len(pieces) > 1 and not all(link(x) for x in pieces):
                out.append((p2, None, 'unlinked, kept whole (may be one act)'))
                continue
            for x in pieces:
                if '@' in x:                            # "6號@RubberBand": a member credited with the band
                    member = x.split('@')[0]
                    out.append((x, link(x) or link(member), 'member@band'))
                    continue
                if x in NOT: continue
                out.append((x, link(x), 'linked' if link(x) else 'by name'))
    return out

res = []
for credit, n in cnt.most_common():
    parts = split(credit)
    res.append({'credit': credit, 'rows': n, 'cc': dict(by_cc[credit]), 'parts': [{'shown': a, 'link': b, 'how': h} for a, b, h in parts],
                'multi': len(parts) > 1})
json.dump(res, open('credits.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
arts = collections.Counter()
for r in res:
    for p in r['parts']: arts[(p['link'] or p['shown'])] += r['rows']
print('credits', len(res), 'multi', sum(r['multi'] for r in res), 'artists', len(arts))
print(collections.Counter(p['how'] for r in res for p in r['parts']))
