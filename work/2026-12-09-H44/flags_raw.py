"""Collect every seed a listener flagged, with what our data says about it. Writes flags_raw.json."""
import json, glob, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
sys.path.insert(0, os.path.join(ROOT, 'tools')); from legacy_data import legacy_data
D = legacy_data(os.path.join(ROOT, 'data')); Y, SRC, ERA = D['yearl'], D['ysrc'], D['era']
C = {c['id']: c for c in json.load(open(os.path.join(HERE, 'cases.json')))}
R = {}
for p in sorted(glob.glob(os.path.join(HERE, 'results', 'judge_*.json'))): R.update(json.load(open(p)))
out = []
for cid in sorted(R, key=lambda x: int(x[1:])):
    c, r = C[cid], R[cid]
    for s, cs in zip(r['seeds'], c['seeds']):
        f = []
        if s['knew'] == 'no': f.append('not known')
        if s['origin'] == 'foreign': f.append('foreign')
        if s.get('anachronism'): f.append('released after the year')
        if s['when'] in ('later', 'throwback'): f.append(s['when'])
        if not f: continue
        a, t = cs['artist'], cs['title']
        where = []
        for y, L in Y.get(c['iso'], {}).items():
            for row in L['songs']:
                if row[0] == a and row[1] == t:
                    where.append({'list': f"{c['iso']} {y}", 'released': row[2], 'role': row[3], 'rank': row[4], 'source': SRC[row[5]][1] if row[5] is not None else None, 'quote': row[6]})
        for d, L in ERA.get(c['iso'], {}).items():
            for row in L['songs']:
                if row[0] == a and row[1] == t: where.append({'list': f"{c['iso']} {d}s decade list", 'released': row[2], 'role': row[3]})
        out.append({'case': cid, 'list': f"{c['place']} {c['year']}", 'iso': c['iso'], 'year': c['year'], 'n': cs['n'], 'song': cs['song'], 'artist': a, 'title': t,
                    'seed_from': cs['from'], 'flagged': f, 'listener': s, 'our_data': where})
json.dump(out, open(os.path.join(HERE, 'flags_raw.json'), 'w'), ensure_ascii=False, indent=1)
print(len(out))
