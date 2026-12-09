#!/usr/bin/env python3
"""Release years corrected or added from H44's checked findings (lead, 9 Dec; decision D70).

Only where the quote H44 recorded, found on its page by tools/check_evidence.py, itself states the year. Findings whose
quote does not state it (Kemarin, Mangu, Monolog, Barulho do Foguete, Leão, Lose Control) are not applied.
  python3 work/2026-12-09-H44-fixes/apply.py [--write]
"""
import glob, json, sys
FIX = {  # song id: (year, url, quote as H44 recorded it)
 's_9x0tenva4d': 1983, 's_yje0ep5mpk': 2023, 's_f1j0e9wq79': 2024, 's_5vx46m5wsm': 2023, 's_zm9znnm2dp': 2024,
 's_hjjwf7hj9z': 1959, 's_edz0k88mvz': 2021, 's_50m1cbdhsg': 2024, 's_5j2drxjyws': 2024, 's_cjkcymg6ce': 2024, 's_hfmsrpsgb0': 2024}
flags = json.load(open('work/2026-12-09-H44/flags.json', encoding='utf-8'))
src = {}
for f in flags:
    if f['song'] in FIX and f['song'] not in src and f.get('check') == 'found': src[f['song']] = {'url': f['url'], 'quote': f['quote']}
assert set(src) == set(FIX), set(FIX) - set(src)
n = 0
for p in sorted(glob.glob('data/songs/*.json')):
    lines = open(p, encoding='utf-8').read().split('\n'); ch = False
    for i, l in enumerate(lines):
        for sid, y in FIX.items():
            if l.startswith('{"id":"%s"' % sid):
                r = json.loads(l.rstrip(',')); old = (r.get('released') or {}).get('year'); r['released'] = dict(r.get('released') or {}, year=y)
                lines[i] = json.dumps(r, ensure_ascii=False, separators=(',', ':')) + (',' if l.endswith(',') else '')
                print(sid, r['title'][:30], old, '->', y); n += 1; ch = True
    if ch and '--write' in sys.argv: open(p, 'w', encoding='utf-8').write('\n'.join(lines))
json.dump(src, open('work/2026-12-09-H44-fixes/sources.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(n, 'songs', 'written' if '--write' in sys.argv else '(dry run)')
