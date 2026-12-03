#!/usr/bin/env python3
"""Build the site: src/template.html + src/mods/* + data/ -> dist/index.html

No dependencies beyond the Python standard library. Run: python3 build.py
The page still reads the data shape of 23 November 2026; tools/legacy_data.py makes it from the
data model's files (docs/proposals/2026-11-23-schema.md).
"""
import glob
import shutil, json, os, sys, hashlib

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(ROOT, 'dist')

sys.path.insert(0, os.path.join(ROOT, 'tools'))
from legacy_data import legacy_data

HEAD = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n'
        '<meta name="description" content="Explore the world&#39;s music by place and time, and find sounds you would never have heard.">\n'
        # Link previews and icons. The Worker (src/worker/index.js) rewrites the title, description, address and
        # image address for a shared view; these are what a plain visit shows.
        '<meta property="og:site_name" content="World Music Time Machine">\n'
        '<meta property="og:type" content="website">\n'
        '<meta property="og:title" content="World Music Time Machine">\n'
        '<meta property="og:description" content="Explore the world&#39;s music by place and time, and find sounds you would never have heard.">\n'
        '<meta property="og:url" content="">\n'
        '<meta property="og:image" content="/share.png">\n'
        '<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
        '<meta name="twitter:card" content="summary_large_image">\n'
        '<meta name="twitter:title" content="World Music Time Machine">\n'
        '<meta name="twitter:description" content="Explore the world&#39;s music by place and time, and find sounds you would never have heard.">\n'
        '<meta name="twitter:image" content="/share.png">\n'
        '<link rel="icon" href="/icon.svg" type="image/svg+xml">\n'
        '<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n'
        '<meta name="apple-mobile-web-app-title" content="Time Machine">\n'
        '<meta name="theme-color" content="#f2f2f7" media="(prefers-color-scheme: light)">\n'
        '<meta name="theme-color" content="#000000" media="(prefers-color-scheme: dark)">\n'
        '<style>:root{color-scheme:light;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)}'
        'body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>\n')


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


MAIN_OPEN = '<script>\nconst DATA = '


def lazy_data(data):
    """The data as the page's script reads it: DATA.<name>, as before, but each part is kept as text and read into
    memory the first time something asks for it. Reading text this way is several times faster than having the
    browser compile it as script, and a visit that never opens a year list never pays for the year lists (the largest
    part, kept per country for the same reason)."""
    js = lambda v: json.dumps(json.dumps(v, ensure_ascii=False, separators=(',', ':')), ensure_ascii=False)
    parts = []
    for k, v in data.items():
        if k == 'yearl' and isinstance(v, dict):
            parts.append(json.dumps(k) + ':{' + ','.join(json.dumps(i) + ':' + js(x) for i, x in v.items()) + '}')
        else:
            parts.append(json.dumps(k) + ':' + js(v))
    return ('(()=>{ const lazy=R=>{ const D={}; Object.keys(R).forEach(k=>{ const put=v=>Object.defineProperty(D,k,{value:v,writable:true,enumerable:true,configurable:true});\n'
            '  Object.defineProperty(D,k,{enumerable:true,configurable:true,set:put,get(){ const r=R[k]; R[k]=null; const v=typeof r===\'string\'?JSON.parse(r):lazy(r); put(v); return v; }}); }); return D; };\n'
            '  return lazy({' + ',\n'.join(parts) + '}); })()')


def main():
    data = legacy_data(DATA)

    # Modules are added in file-name order. Each script module runs in its own
    # function so a fault in one module cannot stop the others.
    mods = sorted(glob.glob(os.path.join(SRC, 'mods', '*.js')) + glob.glob(os.path.join(SRC, 'mods', '*.css')))
    js = '\n'.join(
        '/* ---- module ' + os.path.basename(m) + ' ---- */\n;(function(){\ntry{\n' + read(m)
        + '\n}catch(e){ console.error("module ' + os.path.basename(m) + '",e); }\n})();'
        for m in mods if m.endswith('.js'))
    css = '\n'.join(read(m) for m in mods if m.endswith('.css'))

    # The words for a link ("Canada · 1980–2020 · Country") come from one function shared with the Worker.
    title_fn = read(os.path.join(SRC, 'worker', 'title.js')).replace('export function', 'function')
    js = 'var LINKTITLE=(function(){\n' + title_fn + '\nreturn linkTitle;\n})();\n' + js

    page = (read(os.path.join(SRC, 'template.html'))
            .replace('/*@MODS@*/', js)
            .replace('/*@MODCSS@*/', css)
            .replace('__DATA__', lazy_data(data)))

    # The template starts with <title> and <style>; they belong in <head>.
    i = page.index('</style>') + len('</style>')
    html = HEAD + page[:i] + '\n</head>\n<body>\n' + page[i:] + '\n</body>\n</html>\n'

    os.makedirs(OUT, exist_ok=True)
    # The page that arrives first is small: markup, styles and the opening screen. The data and the script go in one
    # file beside it, fetched without holding the page up and named after its contents, so a browser that has it never
    # asks for it again and a new build is a new name (src/static/_headers lets it be kept for a year).
    a = html.index(MAIN_OPEN); b = html.rindex('</script>')
    app = html[a + len('<script>'):b]
    name = 'app.' + hashlib.sha256(app.encode('utf-8')).hexdigest()[:12] + '.js'
    for old in glob.glob(os.path.join(OUT, 'app.*.js')):
        os.remove(old)
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        f.write(app)
    html = (html[:a] + '<script>/* the opening screen is drawn first, then the script is run (the browser has been fetching it meanwhile) */\n'
            '(function(){ var go=function(){ var s=document.createElement("script"); s.src="' + name + '"; document.body.appendChild(s); };\n'
            '  if(window.requestAnimationFrame) requestAnimationFrame(function(){ setTimeout(go,0); }); else go(); setTimeout(function(){ if(!window.__going){ window.__going=1; } },0); })();</script>'
            + html[b + len('</script>'):]
            ).replace('</head>', '<link rel="preload" href="' + name + '" as="script">\n</head>', 1)
    with open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8') as f:
        f.write(html)
    print('dist/index.html', len(html.encode('utf-8')), 'bytes;', name, len(app.encode('utf-8')), 'bytes')

    # Names the Worker needs to describe a shared link, and the icon and preview image.
    def rows(name):
        return [json.loads(l.rstrip(',')) for l in read(os.path.join(DATA, name)).splitlines() if l.strip().startswith('{')]
    names = {'t1': 2026,
             'cty': {r['id']: r['name'] for r in rows('countries.json')},
             'reg': {r['id']: r['name'] for r in rows('regions.json')},
             'band': {r['id']: r['name'] for r in rows('families.json')},
             'trad': {r['id']: r['name'] for r in rows('traditions.json')},
             'mov': {r['id']: r['name'] for r in rows('genres.json')}}
    with open(os.path.join(OUT, 'names.json'), 'w', encoding='utf-8') as f:
        json.dump(names, f, ensure_ascii=False, separators=(',', ':'))
    # the roadmap and the coverage figures for the owner's Admin page: read from docs/ROADMAP.md and data/ at every build
    # (tools/roadmap.py). The repository is public, so this file says nothing that is not already public.
    try:
        sys.path.insert(0, os.path.join(ROOT, 'tools'))
        import roadmap
        with open(os.path.join(OUT, 'roadmap.json'), 'w', encoding='utf-8') as f:
            json.dump(roadmap.doc(), f, ensure_ascii=False, separators=(',', ':'))
    except Exception as e:                                  # the site must build even if the roadmap cannot be read
        print('roadmap.json not written:', e)
    # the release notes the owner reviews in Admin, Review (docs/releases/notes.json), newest round first
    try:
        notes = json.load(open(os.path.join(ROOT, 'docs', 'releases', 'notes.json'), encoding='utf-8'))
        with open(os.path.join(OUT, 'release.json'), 'w', encoding='utf-8') as f:
            json.dump(notes, f, ensure_ascii=False, separators=(',', ':'))
    except Exception as e:
        print('release.json not written:', e)
    for p in sorted(glob.glob(os.path.join(SRC, 'static', '*'))):
        shutil.copy(p, os.path.join(OUT, os.path.basename(p)))


if __name__ == '__main__':
    main()
