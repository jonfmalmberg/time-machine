#!/usr/bin/env python3
"""Runs the whole site on this computer and rebuilds it whenever a source file changes.

    python3 serve.py            then open http://localhost:8000
    python3 serve.py 8080       another port

Needs Python 3.10 or later and Node 20 or later. The first run fetches the build tools and Cloudflare's own local runner
(npm). Nothing is uploaded and no Cloudflare build is used. A local copy uses the dev database, keeps its playlists on
this computer, and makes them with the rules alone, because the model runs at Cloudflare only.
Stop with Ctrl+C."""

import json, os, re, shutil, subprocess, sys, time
import build

ROOT = os.path.dirname(os.path.abspath(__file__))
WATCH = ('src', 'data', 'docs')


def stamp():
    """The newest change in the sources. What the build itself writes does not count."""
    t = 0
    for d in WATCH:
        for f, _, names in os.walk(os.path.join(ROOT, d)):
            for n in names:
                if n == 'generated.js':
                    continue
                try:
                    t = max(t, os.stat(os.path.join(f, n)).st_mtime_ns)
                except OSError:
                    pass
    return t


def dev_database():
    """The address and the publishable key of the dev database, from the settings of the previews (wrangler.jsonc)."""
    with open(os.path.join(ROOT, 'wrangler.jsonc'), encoding='utf-8') as f:
        text = re.sub(r'^\s*//.*$', '', f.read(), flags=re.M)
    v = json.loads(text)['previews']['vars']
    return v['DB_URL'], v['DB_KEY']


def runner(port, database=None, model=None, push=None, state=None):
    """The command that runs the site here. Without word of a database it is the dev one: the settings' own is the live site's. `model` is
    the address of something that answers in the model's place (tests/stand/model.py), `push` of a push service (tests/stand/push.py), and
    `state` the folder where playlists and rooms are kept, if it is not to be the usual one."""
    have = shutil.which('wrangler')
    npx = shutil.which('npx')
    if not have and not npx:
        sys.exit('Node is missing. Install it from https://nodejs.org and run this again.')
    url, key = database or dev_database()
    return ([have] if have else [npx, '--yes', 'wrangler@4']) + [
        'dev',
        '--local',
        '--port',
        str(port),
        '--log-level',
        'warn',
        '--var',
        'DB_URL:' + url,
        '--var',
        'DB_KEY:' + key,
        *(['--var', 'MODEL:' + model] if model else []),
        *(['--var', 'PUSH:' + push] if push else []),
        *(['--persist-to', state] if state else []),
    ]


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    build.build(dev=True)
    p = subprocess.Popen(runner(port), cwd=ROOT, env={**os.environ, 'WRANGLER_HIDE_BANNER': 'true'})
    print(f'http://localhost:{port}  (Ctrl+C to stop)')
    seen = stamp()
    try:
        while p.poll() is None:
            time.sleep(1)
            now = stamp()
            if now != seen:
                seen = now
                try:
                    build.build(dev=True)
                    print(time.strftime('%H:%M:%S'), 'rebuilt, reload the page')
                except Exception as e:
                    print('build failed:', e)  # a half-saved file must not stop the server
    except KeyboardInterrupt:
        p.terminate()
        print()
