"""Step 1: raw text of every chart page H38 read; map each linked name on those pages to the article it links to."""
import json, re, sys, collections
from lib import raw, resolve
rows = json.load(open(sys.argv[1], encoding='utf-8'))
pages = sorted(set(r['page'] for r in rows))
links = collections.defaultdict(collections.Counter)   # shown text -> Counter(target)
for p in pages:
    t = raw(p)
    if t and t.startswith('#'):
        m = re.match(r'#\S+\s*\[\[([^\]]+)\]\]', t); t = raw(m.group(1)) if m else t
    if not t:
        print('no page', p); continue
    for m in re.finditer(r'\[\[([^\[\]|#]+)(?:#[^\[\]|]*)?(?:\|([^\[\]]+))?\]\]', t):
        tgt = m.group(1).strip(); shown = (m.group(2) or m.group(1)).strip()
        if ':' in tgt: continue
        links[shown][tgt] += 1
json.dump({k: dict(v) for k, v in links.items()}, open('links.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(pages), 'pages', len(links), 'linked names')
