#!/usr/bin/env python3
"""Every check, one after another.

    python3 tests/run.py               all of them, about four minutes
    python3 tests/run.py quick         without the browser and the database, about one minute
    python3 tests/run.py data canon    only the ones named

It builds the site, starts it on this computer on a free port, and stops it again. Nothing is uploaded.

    data     the music data keeps its own rules                              Python
    layout   the family tree's stored rows are valid                         Python
    build    the site builds                                                 Node
    unit     names, addresses, charts, the playlist engine, the export text  Node
    canon    the songs everyone would expect are in the library              Node
    worker   playlists, the agent connection, shared links, from outside     the running site
    app      every screen in a real browser, phone and desktop               Python Playwright with Chromium
    db       who may read and write what in the accounts database            a local Postgres server"""

import os
import shutil
import socket
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from serve import runner  # noqa: E402

PY = sys.executable


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def step(name, cmd):
    t = time.time()
    r = subprocess.run(cmd, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    lines = r.stdout.strip().splitlines()
    print(
        f'{"ok  " if r.returncode == 0 else "FAIL"} {name:7} {time.time() - t:6.1f} s  {lines[-1][:150] if lines else ""}',
        flush=True,
    )
    if r.returncode:
        print('     ' + '\n     '.join(lines[-25:]))
    return r.returncode == 0


ALL = ('data', 'layout', 'build', 'unit', 'canon', 'worker', 'app', 'db')


def main():
    args = sys.argv[1:]
    want = [x for x in ALL if x in args] or [x for x in ALL if 'quick' not in args or x not in ('app', 'db')]
    if {'unit', 'canon', 'worker', 'app'} & set(want) and 'build' not in want:
        want.append('build')
    good = []
    run = lambda name, cmd: name in want and good.append(step(name, cmd))
    run('data', [PY, 'tests/data.py'])
    run('layout', [PY, 'tests/layout.py'])
    run('build', [PY, 'build.py', '--dev'])
    if 'build' not in want or good[-1]:
        run('unit', ['node', 'tests/unit.mjs'])
        run('canon', ['node', 'tests/canon.mjs'])
        if {'worker', 'app'} & set(want):
            served(run)
    if 'db' in want:
        if shutil.which('psql') or os.path.isdir('/usr/lib/postgresql'):
            run('db', ['bash', 'db/test.sh'])
        else:
            print('     db left out: no Postgres on this computer')
    left = [x for x in ALL if x not in want]
    if left:
        print('     left out:', ', '.join(left))
    print('all good' if all(good) else f'{good.count(False)} of {len(good)} failed')
    return 0 if all(good) else 1


def served(run):
    """The checks that need the site running: it is started here on a free port and stopped again."""
    port = free_port()
    address = f'http://localhost:{port}'
    site = subprocess.Popen(
        runner(port), cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True
    )
    try:
        for _ in range(90):
            try:
                urllib.request.urlopen(address + '/api/health', timeout=3).read()
                break
            except OSError:
                time.sleep(1)
        run('worker', [PY, 'tests/worker.py', address])
        run('app', [PY, 'tests/app.py', address])
    finally:
        os.killpg(site.pid, 15)


if __name__ == '__main__':
    sys.exit(main())
