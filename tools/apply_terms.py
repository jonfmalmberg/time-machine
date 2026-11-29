#!/usr/bin/env python3
"""Apply reviewed term decisions to the data: other names for a genre (aliases), narrower styles folded into a
genre (subgenres) and umbrella terms that cover several genres (data/groups.json).

  python3 tools/apply_terms.py work/<folder>/decided.json [--write]

decided.json is a list of {term, kind, genres, sure}: kind 'same' (one genre), 'part' (one genre), 'group' (two or
more), 'missing' with at least one nearest genre (stored in groups.json with "kind":"near": a style the tree does
not hold yet, found by search and pointed at its nearest genres). 'skip', 'missing' with no genre and anything
marked sure: false are left alone. A term already present anywhere is not added twice."""
import json, os, re, sys, unicodedata
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GP, UP = os.path.join(ROOT, 'data', 'genres.json'), os.path.join(ROOT, 'data', 'groups.json')
def nm(s): return re.sub(r'[\W_]+', ' ', ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).casefold()).strip()
def dump_lines(path, rows):
    open(path, 'w').write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n]\n')
def main():
    src, write = sys.argv[1], '--write' in sys.argv
    G = json.load(open(GP)); by = {g['id']: g for g in G}
    U = json.load(open(UP)) if os.path.exists(UP) else []
    seen = {nm(g['name']) for g in G} | {nm(x) for g in G for f in ('aliases', 'subgenres') for x in g.get(f, [])} | {nm(u['name']) for u in U}
    n = {'same': 0, 'part': 0, 'group': 0, 'missing': 0, 'already': 0, 'bad': 0}
    for d in json.load(open(src)):
        k, ids = d.get('kind'), [x for x in d.get('genres', []) if x in by]
        if k not in ('same', 'part', 'group', 'missing') or d.get('sure') is False or (k == 'missing' and not ids): continue
        name = d.get('show') or d['term']
        if nm(name) in seen: n['already'] += 1; continue
        if k == 'group' and len(set(ids)) >= 2: U.append({'name': name, 'genres': sorted(set(ids))})
        elif k == 'missing': U.append({'name': name, 'genres': ids[:2], 'kind': 'near', 'what': (d.get('note') or '').strip()})
        elif k in ('same', 'part') and len(ids) == 1: by[ids[0]].setdefault('aliases' if k == 'same' else 'subgenres', []).append(name)
        else: n['bad'] += 1; print('not applied:', d); continue
        seen.add(nm(name)); n[k] += 1
    print(n)
    if write:
        dump_lines(GP, G); dump_lines(UP, sorted(U, key=lambda u: nm(u['name'])))
if __name__ == '__main__': main()
