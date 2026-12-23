"""Writes data/han.json: which character stands for which when titles and names are compared. Traditional Chinese and Japanese forms
become the simplified one, so either way of writing a title finds it. The tables are OpenCC's (Apache 2.0).
python3 tools/library/han.py"""

import json, os

import opencc

D = os.path.join(os.path.dirname(opencc.__file__), 'dictionary')
pairs = lambda name: (
    l.rstrip('\n').split('\t') for l in open(os.path.join(D, name + '.txt'), encoding='utf-8') if '\t' in l
)
simple = {a: b.split()[0] for a, b in pairs('TSCharacters')}
for old, new in pairs('JPVariants'):  # a Japanese form goes by way of the traditional one it stands for
    for n in new.split():
        if len(n) == 1 and n not in simple and n != old:
            simple[n] = simple.get(old, old)
simple['妳'] = '你'
for a in list(simple):  # no chains: every character ends at the form that stands for itself
    while simple[a] in simple and simple[simple[a]] != simple[a]:
        simple[a] = simple[simple[a]]
out = [a + b for a, b in sorted(simple.items()) if a != b and len(a) == len(b) == 1]
json.dump(
    {
        'what': 'Traditional Chinese and Japanese characters and the simplified one each is compared as, in pairs. Made from OpenCC tables (Apache 2.0) by tools/library/han.py.',
        'pairs': ''.join(out),
    },
    open(
        os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'data', 'han.json'),
        'w',
        encoding='utf-8',
    ),
    ensure_ascii=False,
)
print(len(out), 'pairs')
