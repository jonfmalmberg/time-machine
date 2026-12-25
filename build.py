#!/usr/bin/env python3
"""Builds the site into dist/. Cloudflare runs this file; so can you (python3 serve.py builds and serves it locally).

1. the page's script and styles, joined and shrunk by esbuild (src/app)
2. the music data, cut into small files (tools/site_data.py)
3. pictures, fonts and the globe's textures (src/static)
4. src/worker/generated.js, which tells the Worker which data version it belongs to
5. the natural voice, and the chapters of the history that were recorded with it (tools/voice), each from a branch of its own"""

import glob, hashlib, json, os, re, shutil, subprocess, sys, time

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, 'dist')
sys.path.insert(0, os.path.join(ROOT, 'tools'))


def sh(*a):
    subprocess.run(a, cwd=ROOT, check=True)


def data_stamp():
    """Changes when any data file or the data builder changes, so a rebuild of the page alone does not redo the data."""
    h = hashlib.sha256()
    for f in sorted(glob.glob(os.path.join(ROOT, 'data', '**', '*.json'), recursive=True)) + [
        os.path.join(ROOT, 'tools', 'site_data.py')
    ]:
        s = os.stat(f)
        h.update(f'{f}{s.st_size}{s.st_mtime_ns}'.encode())
    return h.hexdigest()


# Files that are large and seldom change lie on branches of their own, and this is the commit of each: `voice`, the natural voice, which a
# device keeps; and `told`, the recorded chapters, apart from it, so that a new recording does not send anybody the voice again.
VOICE = '0e7adbb3c9ac11bf88d81be7a5fd1962fa36abf3'
TOLD = '4e535de28a37d3b8ade0cb0967480f0462686996'
HOME = 'https://github.com/jonfmalmberg/time-machine'


def brought(name, commit):
    """The address in the site of files that stand on a branch of their own, as they were in that commit, or '' when they cannot be had:
    then the page does without."""
    kept = os.path.join(ROOT, '.cache', f'{name}-{commit[:8]}')
    at = os.path.join(name, commit[:8])
    if not os.path.isdir(kept):
        new = kept + '.new'
        shutil.rmtree(new, ignore_errors=True)
        git = lambda *a: subprocess.run(['git', '-C', new, *a], check=True, timeout=300, capture_output=True)
        try:
            os.makedirs(new)
            git('init', '-q')
            git('fetch', '-q', '--depth', '1', HOME, commit)
            git('checkout', '-q', 'FETCH_HEAD')
            shutil.rmtree(os.path.join(new, '.git'))
            os.rename(new, kept)
        except (subprocess.SubprocessError, OSError) as e:
            print(f'the files of the branch {name} are left out:', getattr(e, 'stderr', b'') or e)
            return ''
    if not os.path.isdir(os.path.join(DIST, at)):
        shutil.rmtree(os.path.join(DIST, name), ignore_errors=True)
        try:
            shutil.copytree(kept, os.path.join(DIST, at), copy_function=os.link)
        except OSError:
            shutil.copytree(kept, os.path.join(DIST, at), dirs_exist_ok=True)
    return f'/{at}/'


def widget():
    """The playlist player that opens inside a chat: one page, script and styles inside it."""
    one = lambda f, *a: subprocess.run(
        ['node_modules/.bin/esbuild', f, '--bundle', '--minify', '--legal-comments=none', '--charset=utf8', *a],
        cwd=ROOT,
        check=True,
        capture_output=True,
    ).stdout.decode()
    js = one(
        'src/widget/widget.jsx',
        '--format=iife',
        '--target=es2022',
        '--jsx=automatic',
        '--jsx-import-source=preact',
        '--loader:.svg=text',
    ).replace('</script', '<\\/script')
    css = one('src/widget/widget.css')
    return f'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Playlist</title><style>{css}</style></head><body><div id="app"><p class="wait">Getting the playlist</p></div><script>{js}</script></body></html>'


def public(t):
    """What the site publishes does not name who hosts it, which is the owner's rule."""
    return re.sub(r'Cloudflare(?: dashboard)?', 'the host', re.sub(r'Supabase', 'the accounts database', t))


def plan():
    """docs/ROADMAP.md as data, for the Plan page in Admin. A line reads: - [x] 1.2 **Title.** Detail.   x done, ~ partly, blank to do, - dropped."""
    out = []
    mark = {'x': 'done', '~': 'part', ' ': 'open', '-': 'drop'}
    for l in open(os.path.join(ROOT, 'docs', 'ROADMAP.md'), encoding='utf-8'):
        m = re.match(r'^## (.+)', l)
        if m:
            out.append({'t': m[1].strip(), 'items': []})
            continue
        m = re.match(r'^- \[([x~ -])\] ([\w.]+) \*\*(.+?)\*\*\s*(.*)', l)
        if m and out:
            out[-1]['items'].append(
                {
                    's': mark[m[1]],
                    'id': m[2],
                    't': m[3].rstrip('.'),
                    'b': re.sub(r'`|\*\*|\[([^\]]+)\]\([^)]+\)', lambda q: q[1] or '', m[4]).strip(),
                }
            )
    return {'sections': [s for s in out if s['items']]}


def build(dev=False):
    t0 = time.time()
    os.makedirs(DIST, exist_ok=True)
    keep = os.path.join(ROOT, '.cache', 'data.json')
    st = data_stamp()
    ver = None
    try:
        c = json.load(open(keep))
        if c['stamp'] == st and os.path.isdir(os.path.join(DIST, 'd', c['ver'])):
            ver = c['ver']
    except (OSError, ValueError, KeyError):
        pass
    if not ver:
        import site_data

        shutil.rmtree(os.path.join(DIST, 'd'), ignore_errors=True)
        ver, n, size, _ = site_data.build(DIST)
        os.makedirs(os.path.dirname(keep), exist_ok=True)
        json.dump({'stamp': st, 'ver': ver}, open(keep, 'w'))
        print(f'data {ver}: {n} files, {size / 1e6:.1f} MB')
    if not os.path.isdir(os.path.join(ROOT, 'node_modules', 'preact')):
        sh('npm', 'ci', '--no-audit', '--no-fund')
    now = json.load(open(os.path.join(DIST, 'd', ver, 'core.json'), encoding='utf-8'))[
        'now'
    ]  # the library's newest year
    a = os.path.join(DIST, 'a')
    shutil.rmtree(a, ignore_errors=True)
    sh(
        'node_modules/.bin/esbuild',
        'src/app/voice/speak.js',
        '--bundle',
        '--format=esm',
        '--target=es2022',
        '--minify',
        '--legal-comments=none',
        '--outdir=dist/a',
        '--entry-names=[name]-[hash]',
        '--log-level=warning',
    )
    speak = os.path.basename(glob.glob(os.path.join(a, 'speak-*.js'))[0])
    sh(
        'node_modules/.bin/esbuild',
        'src/app/main.jsx',
        '--bundle',
        '--format=esm',
        '--target=es2022',
        '--jsx=automatic',
        '--jsx-import-source=preact',
        '--loader:.svg=text',
        '--external:/a/*',
        f'--define:__DATA__="{ver}"',
        f'--define:__NOW__={now}',
        f'--define:__VOICE__="{brought("voice", VOICE)}"',
        f'--define:__TOLD__="{brought("told", TOLD)}"',
        f'--define:__SPEAK__="/a/{speak}"',
        '--outdir=dist/a',
        '--entry-names=[name]-[hash]',
        '--log-level=warning',
        '--alias:react=preact/compat',
        *([] if dev else ['--minify', '--legal-comments=none']),
        *(['--sourcemap'] if dev else []),
    )
    js = os.path.basename(glob.glob(os.path.join(a, 'main-*.js'))[0])
    css = os.path.basename(glob.glob(os.path.join(a, 'main-*.css'))[0])
    F = os.path.join(ROOT, 'node_modules', '@fontsource-variable')
    for s, d in (
        ('inter/files/inter-latin-wght-normal.woff2', 'inter.woff2'),
        ('inter/files/inter-latin-ext-wght-normal.woff2', 'inter-ext.woff2'),
        ('newsreader/files/newsreader-latin-wght-normal.woff2', 'newsreader.woff2'),
    ):
        shutil.copy(os.path.join(F, s), os.path.join(a, d))
    shutil.copytree(os.path.join(ROOT, 'src', 'static'), DIST, dirs_exist_ok=True)
    page = (
        open(os.path.join(ROOT, 'src', 'index.html'), encoding='utf-8')
        .read()
        .replace('@DATA@', ver)
        .replace('@JS@', js)
        .replace('@CSS@', css)
    )
    if os.environ.get('APPLE_KEY'):  # Apple Music for those who pay for it (src/app/core/apple.js)
        made = subprocess.run(['node', 'tools/apple_pass.mjs'], cwd=ROOT, capture_output=True, text=True)
        if made.returncode:
            print('Apple: the key was not understood, so its music is not offered')
        else:
            open(os.path.join(DIST, 'apple.json'), 'w').write(made.stdout)
            page = page.replace('<html lang="en">', '<html lang="en" data-apple="1">')
    open(os.path.join(DIST, 'index.html'), 'w', encoding='utf-8').write(page)
    for f in glob.glob(os.path.join(DIST, 'app.*.js')) + [os.path.join(DIST, 'names.json')]:
        if os.path.exists(f):
            os.remove(f)
    open(os.path.join(DIST, 'notes.json'), 'w', encoding='utf-8').write(
        public(open(os.path.join(ROOT, 'docs', 'releases', 'notes.json'), encoding='utf-8').read())
    )
    open(os.path.join(DIST, 'plan.json'), 'w', encoding='utf-8').write(public(json.dumps(plan(), ensure_ascii=False)))
    open(os.path.join(ROOT, 'src', 'worker', 'generated.js'), 'w').write(
        f"/* Written by build.py. */\nglobalThis.__NOW__ = {now};\nexport const DATA = '{ver}';\nexport const WIDGET = {json.dumps(widget())};\n"
    )
    print(
        f'page {js} {os.path.getsize(os.path.join(a, js)) / 1e3:.0f} KB, {css} {os.path.getsize(os.path.join(a, css)) / 1e3:.0f} KB, {time.time() - t0:.1f} s'
    )
    return ver


if __name__ == '__main__':
    build(dev='--dev' in sys.argv)
