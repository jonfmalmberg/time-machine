"""Survey: fetch each candidate page through the evidence check's own fetch and print its tables in short."""
import sys, os, json
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '2026-11-28-H38'))
from tables import tables
from wiki import url
for t in sys.argv[1:]:
    T = tables(url(t))
    if T is None: print('##', t, 'NO PAGE'); continue
    print('##', t, len(T), 'tables', sum(len(x['rows']) for x in T), 'rows')
    for i, tb in enumerate(T):
        if len(tb['rows']) < 3: continue
        print('  [%d] %s | heads=%s | %d rows' % (i, tb['ctx'][-60:], '/'.join(tb['heads'][-2:]), len(tb['rows'])))
        for r in tb['rows'][:3]: print('      ', ' ‖ '.join(r['cells'])[:200])
