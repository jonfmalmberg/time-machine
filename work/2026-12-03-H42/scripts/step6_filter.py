"""Step 6: keep in origins.json only records whose quotes the evidence check found; move the rest to unverified.json."""
import json
ev = json.load(open('evidence-check.json', encoding='utf-8'))
bad = {(e['url'], e['quote']): e for e in ev if e['result'] != 'found'}
o = json.load(open('origins.json', encoding='utf-8')); u = json.load(open('unverified.json', encoding='utf-8'))
keep = []
for r in o:
    e = bad.get((r['url'], r['quote'])) or bad.get((r['url'], r.get('based_quote')))
    if e:
        u.append({'credit': r['credit'], 'artist': r['artist'], 'article': r['article'], 'result': 'not found by the check',
                  'reason': 'check_evidence.py: %s for the quote %s (country read: %s)' % (e.get('why'), e['quote'], r['country']), 'url': r['url'], 'tried': ['zh']})
    else: keep.append(r)
def dump(x, f):
    with open(f, 'w', encoding='utf-8') as fh: fh.write('[\n' + ',\n'.join(json.dumps(y, ensure_ascii=False) for y in x) + '\n]\n')
dump(keep, 'origins.json'); dump(u, 'unverified.json')
print('kept', len(keep), 'moved', len(o) - len(keep))
