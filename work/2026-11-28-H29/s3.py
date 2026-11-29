import json, os, time
from w import search
C = json.load(open('countries.todo.json'))
out = json.load(open('en_titles.json')) if os.path.exists('en_titles.json') else {}
for rnd in range(2):
    for c in C:
        o = out.get(c['cc'])
        if o and not any(str(x).startswith('ERROR') for x in o['number_one']): continue
        a = search('en', 'intitle:number-one intitle:"%s"' % c['name'], 20)
        out[c['cc']] = {'name': c['name'], 'number_one': a}
        print(c['cc'], c['name'], a[:5], flush=True)
        json.dump(out, open('en_titles.json', 'w'), ensure_ascii=False, indent=0)
