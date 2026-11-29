#!/usr/bin/env python3
"""Add a helper's new genre records, tree lines and presence to data/ (the step before tools/ingest.py).

  python3 tools/add_genres.py work/<folder> [--write]

Reads genres.add.json, parentage.add.json and presence.add.json from the folder, and lead.json: the lead's
decisions per genre id: {"<id>": {"judgements": {...}, "tier": n, "began_basis": "estimate"|"attested",
"aliases": [...], "subgenres": [...], "drop_parents": ["id", ...]}}. A genre without a lead.json entry is refused:
judgements and tier are the lead's, not the helper's. Evidence pointers are left to tools/ingest.py.
After --write run: python3 tools/layout/optimise.py place --write, then tools/ingest.py on the same folder."""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from apply_terms import dump_lines
D = os.path.join(ROOT, 'data')
def main():
    folder, write = sys.argv[1], '--write' in sys.argv
    rd = lambda n: json.load(open(os.path.join(folder, n)))
    lead = rd('lead.json')
    G = json.load(open(os.path.join(D, 'genres.json'))); ids = {g['id'] for g in G}
    P = json.load(open(os.path.join(D, 'parentage.json'))); R = json.load(open(os.path.join(D, 'presence.json')))
    new = []
    for a in rd('genres.add.json'):
        if a['id'] in ids: print('already there:', a['id']); continue
        if a['id'] not in lead: print('refused, no lead decision:', a['id']); continue
        L = lead[a['id']]
        g = {k: a[k] for k in ('id', 'name', 'region', 'family', 'tradition', 'began', 'ended', 'origin')}
        g['definition'] = {k: a['definition'][k] for k in ('window', 'sound', 'markers')}
        g['judgements'], g['tier'] = L['judgements'], L['tier']
        g['began_basis'] = L.get('began_basis') or ('attested' if a.get('attested') else 'estimate')
        for f in ('aliases', 'subgenres'):
            v = L.get(f, a.get(f) if f == 'aliases' else None)
            if v: g[f] = v
        new.append(g)
    nid = {g['id'] for g in new}; allid = ids | nid
    have = {(p['from'], p['to']) for p in P}; np = []
    for p in rd('parentage.add.json'):
        child = p['to'] if p['to'] in nid else p['from'] if p['from'] in nid else None
        if p.get('kind') not in ('principal', 'other') or p['from'] not in allid or p['to'] not in allid or child is None: continue
        if p['from'] in lead.get(p['to'], {}).get('drop_parents', []) or (p['from'], p['to']) in have: continue
        np.append({'from': p['from'], 'to': p['to'], 'kind': p['kind']})
    nr = [{k: v for k, v in r.items() if k != 'evidence'} for r in rd('presence.add.json') if r['genre'] in nid]
    print('genres', sorted(nid), '| tree lines', [(p['from'], p['to'], p['kind']) for p in np], '| presence', len(nr))
    if write:
        dump_lines(os.path.join(D, 'genres.json'), G + new)
        for name, rows in (('parentage.json', P + np), ('presence.json', R + nr)):
            raw = open(os.path.join(D, name)).read()
            if raw.startswith('[\n{'): dump_lines(os.path.join(D, name), rows)
            else: json.dump(rows, open(os.path.join(D, name), 'w'), ensure_ascii=False, indent=1)
if __name__ == '__main__': main()
