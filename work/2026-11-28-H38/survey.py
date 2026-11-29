import sys, re
from tables import tables; from wiki import url
for t in sys.argv[1:]:
    T = tables(url(t))
    print('#####', t, None if T is None else len(T))
    for i, tb in enumerate(T or []):
        if 'navbox' in tb['cls'] or 'infobox' in tb['cls']: continue
        hdr = next((r['cells'] for r in tb['rows'] if r['th']), [])
        print(i, '|', tb['heads'][-1:] , '|', re.findall(r'\d{4}', tb['ctx'][-60:])[-1:], '| rows', len(tb['rows']), '| hdr', hdr[:7], '|', (tb['rows'][1]['own'][:5] if len(tb['rows'])>1 else ''))
