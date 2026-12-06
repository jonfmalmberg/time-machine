#!/usr/bin/env python3
"""Write H50's made-there answers onto data/presence.json (lead, 6 Dec; decision D63).

  python3 work/2026-12-06-H50-ingest/apply.py           dry run
  python3 work/2026-12-06-H50-ingest/apply.py --write

Each country-level presence record outside the genre's home country gets `made` (yes, no or unsure) and `made_basis`,
which says that the answer is a model's judgement with no source. The page's Made there, at Known, keeps only `yes`
(and the home country). Six rows copied from H46 are brought into line with D61 (2) as H50 read it: a genre named after
a nation (British beat, Norwegian black metal, K-pop) is not made elsewhere unless a source names local acts as playing
it by that name. Britpop in Finland keeps H46's yes: its source says The Crash turned to Britpop.
"""
import collections, json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P = os.path.join(ROOT, 'data', 'presence.json')
M = json.load(open(os.path.join(ROOT, 'work', '2026-12-06-H50', 'made.json'), encoding='utf-8'))
ALIGN = {('britbeat', 'CA'), ('britbeat', 'JP'), ('britbeat', 'SE'), ('norwegianblackmeta', 'SE'), ('kpop', 'JP'), ('kpop', 'KZ')}
pres = json.load(open(P, encoding='utf-8'))
idx = {(p['genre'], p['place']): p for p in pres}
n = collections.Counter()
for m in M:
    p = idx[(m['genre'], m['place'])]
    v = 'no' if (m['genre'], m['place']) in ALIGN else m['made']
    who = 'H50, ' + m['settled_by'] + (', set to no by the lead under D61 (2)' if (m['genre'], m['place']) in ALIGN else '')
    p['made'] = v
    p['made_basis'] = 'model judgement, no source (%s)' % who
    n[v] += 1
print(dict(n), 'aligned', len(ALIGN))
if '--write' in sys.argv:
    with open(P, 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False, separators=(',', ':')) for p in pres) + '\n]\n')
    print('written')
