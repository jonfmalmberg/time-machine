#!/usr/bin/env python3
"""Every check, one after another.

    python3 tests/run.py            all of them, about four minutes
    python3 tests/run.py quick      without the browser and the database, about one minute

It builds the site, starts it on this computer on a free port, and stops it again. Nothing is uploaded.

    data     the music data keeps its own rules                              Python
    layout   the family tree's stored rows are valid                         Python
    build    the site builds                                                 Node
    unit     names, addresses, charts, the playlist engine, the export text  Node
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


def main():
    quick = 'quick' in sys.argv[1:]
    good = [
        step('data', [PY, 'tests/data.py']),
        step('layout', [PY, 'tests/layout.py']),
        step('build', [PY, 'build.py', '--dev']),
    ]
    if good[-1]:
        good.append(step('unit', ['node', 'tests/unit.mjs']))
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
            good.append(step('worker', [PY, 'tests/worker.py', address]))
            if not quick:
                good.append(step('app', [PY, 'tests/app.py', address]))
        finally:
            os.killpg(site.pid, 15)
    if quick:
        print('     app and db left out')
    elif shutil.which('psql') or os.path.isdir('/usr/lib/postgresql'):
        good.append(step('db', ['bash', 'db/test.sh']))
    else:
        print('     db left out: no Postgres on this computer')
    print('all good' if all(good) else f'{good.count(False)} of {len(good)} failed')
    return 0 if all(good) else 1


if __name__ == '__main__':
    sys.exit(main())
