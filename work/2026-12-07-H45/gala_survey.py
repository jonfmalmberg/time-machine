import sys, os, collections, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '2026-11-28-H38'))
from tables import tables
from wiki import url
def title(y): return '%d年%s春节联欢晚会' % (y, '中国中央电视台' if y < 2019 else '中央广播电视总台')
types = collections.Counter(); heads = {}
for y in range(1983, 2027):
    T = tables(url(title(y)))
    if T is None: print(y, 'NO PAGE', flush=True); continue
    found = []
    for tb in T:
        for r in tb['rows'][:3]:
            if any('节目' in c or '節目' in c for c in r['cells']) and any('表演' in c or '演' in c for c in r['cells']):
                found.append((tb, r['cells'])); break
    print(y, len(T), 'tables;', [(len(tb['rows']), h) for tb, h in found], flush=True)
    for tb, h in found:
        ti = next((i for i, c in enumerate(h) if c in ('类型', '類型', '节目类型', '節目類型', '类别', '類別')), None)
        if ti is not None:
            for r in tb['rows']:
                if len(r['cells']) > ti: types[r['cells'][ti]] += 1
print(types.most_common(80))
