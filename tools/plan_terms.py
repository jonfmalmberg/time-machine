#!/usr/bin/env python3
"""Write each not-in-the-tree style's place in the plan into data/groups.json: plan 'A1'..'A5' (new record, that helper
batch), 'B' (new record, later) or 'C' (known, not scheduled), and for A and B the record it will belong to.
The ranking is the lead's, in work/2026-11-28-terms/tiers.py (docs/DECISIONS.md D40). Run after changing the ranking."""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools')); sys.path.insert(0, os.path.join(ROOT, 'work', '2026-11-28-terms'))
import apply_terms as A, tiers
U = json.load(open(A.UP)); placed = {}
for bi, (name, terms) in enumerate(tiers.A):
    for t in (terms or [name]): placed[t.casefold()] = ('A%d' % (bi // 8 + 1), name)
for name, terms in tiers.B:
    for t in (terms or [name]): placed[t.casefold()] = ('B', name)
for u in U:
    if u.get('kind') != 'near': continue
    pl = placed.get(u['name'].casefold())
    if pl: u['plan'], u['record'] = pl
    else: u['plan'] = 'C'; u.pop('record', None)
A.dump_lines(A.UP, U)
