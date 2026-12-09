"""Choose the 48 country-years and write cases.json from survey.json.

Rule for the countries: the six most populous countries (UN World Population Prospects 2024, 2025 estimate, as in
work/2026-11-23-H6/population.json) that have year lists in which the page builds a Made there list. India is the most
populous country with year lists but none of its songs is marked home-grown, so its Made there list is never built from
its year lists; it is left out. That gives China, the United States, Indonesia, Nigeria, Brazil and Mexico.

Rule for the years: a year is eligible when the page's Made there prompt for that single year is built from the year list
(stPrompt().era == 'year') and the page did not move the request to another year. The eligible years of a country are
sorted, and the k-th case (k = 0..7) takes the year at position round(k*(n-1)/7): first, last and six evenly spaced between.

The seed list of a case is the first 16 seeds the page gives (stPrompt().seeds), in the page's order. `own` says how many
of them come from the year list itself (and the three top hits of the year before, which the page adds); the rest are the
page's fill (earlier years' hits, the decade list, genre reference tracks).
"""
import glob, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from legacy_data import legacy_data

S = json.load(open(os.path.join(HERE, 'survey.json')))
NAMES = {'CN': 'China', 'US': 'United States', 'ID': 'Indonesia', 'NG': 'Nigeria', 'BR': 'Brazil', 'MX': 'Mexico'}

# (credit, title) -> song id, from the year-list and decade-list links of each country, then any song
songs = {}
for p in sorted(glob.glob(os.path.join(ROOT, 'data', 'songs', '*.json'))): songs.update({r['id']: r for r in json.load(open(p))})
artists = {}
for p in sorted(glob.glob(os.path.join(ROOT, 'data', 'artists', '*.json'))): artists.update({r['id']: r for r in json.load(open(p))})
def credit(r):
    if 'credit_text' in r: return r['credit_text']
    a = r['credits'][0]; a = a['artist'] if isinstance(a, dict) else a
    return artists[a]['name']
byPair = {}
for sid, r in songs.items():
    try: byPair.setdefault((credit(r), r['title']), []).append(sid)
    except Exception: pass

cases, n = [], 0
for iso in ['CN', 'US', 'ID', 'NG', 'BR', 'MX']:
    ys = sorted(int(y) for y, v in S[iso].items() if v['era'] == 'year' and (not v['fitted'] or v['fitted'] == [int(y), int(y)]))
    pick = []
    for k in range(8):
        y = ys[round(k * (len(ys) - 1) / 7)]
        if y not in pick: pick.append(y)
    assert len(pick) == 8, (iso, ys)
    for y in pick:
        n += 1; v = S[iso][str(y)]
        seeds = [{'n': i + 1, 'artist': a, 'title': t, 'song': (byPair.get((a, t)) or [None])[0] if len(byPair.get((a, t)) or []) <= 1 else byPair[(a, t)],
                  'from': 'year list' if i < v['own'] else 'fill'} for i, (a, t) in enumerate(v['seeds'])]
        prompt = f"Seed songs (home-grown only, {NAMES[iso]} {y}):\n" + '\n'.join(f"{s['n']}. {s['artist']} - {s['title']}" for s in seeds)
        cases.append({'id': f'h{n}', 'place': NAMES[iso], 'iso': iso, 'year': y, 'when': str(y), 'mode': 'home', 'variant': 'A',
                      'prompt': prompt, 'own': v['own'], 'seeds': seeds})
    print(iso, pick, 'eligible', len(ys))
json.dump(cases, open(os.path.join(HERE, 'cases.json'), 'w'), ensure_ascii=False, indent=1)
miss = [(c['id'], s['artist'], s['title']) for c in cases for s in c['seeds'] if not s['song'] or isinstance(s['song'], list)]
print(len(cases), 'cases;', sum(len(c['seeds']) for c in cases), 'seeds; no single song id:', len(miss)); print(miss[:10])
