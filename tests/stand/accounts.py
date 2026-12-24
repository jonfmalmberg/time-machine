#!/usr/bin/env python3
"""The accounts database for tests: the real db/*.sql files in a throwaway Postgres, behind the few addresses the site asks. What a person
may read and write is decided by the same rules as on the live site.

    python3 tests/stand/accounts.py [port]      prints its address and runs until it is stopped

A person signs in with the token `user:<id>`; OWNER and MEMBER below are two who are there from the start. Any other token is nobody's."""

import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qsl, unquote, urlsplit

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OWNER = '00000000-0000-0000-0000-00000000000a'
MEMBER = '00000000-0000-0000-0000-00000000000b'
SETUP = """
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key, email text, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
"""


def have():
    return bool(glob.glob('/usr/lib/postgresql/*/bin/initdb') or shutil.which('initdb'))


class Database:
    def __init__(self):
        self.dir = tempfile.mkdtemp()
        self.bin = (sorted(glob.glob('/usr/lib/postgresql/*/bin')) or [''])[-1]
        self.as_ = ['runuser', '-u', 'postgres', '--'] if os.getuid() == 0 else []
        if self.as_:
            shutil.chown(self.dir, 'postgres')
        self.run('initdb', '-D', self.dir + '/data', '-A', 'trust')
        self.run(
            'pg_ctl', '-D', self.dir + '/data', '-l', self.dir + '/log', '-w', 'start',
            '-o', f"-c listen_addresses='' -k {self.dir} -c fsync=off",
        )  # fmt: skip
        self.sql(SETUP)
        for f in sorted(glob.glob(ROOT + '/db/0*.sql')):
            if not f.endswith('make_owner.sql'):
                self.sql(open(f, encoding='utf-8').read())
        self.sql(
            f"insert into auth.users (id) values ('{OWNER}'), ('{MEMBER}');"
            f"update public.profiles set role = 'owner', status = 'active', handle = 'Owner' where id = '{OWNER}';"
            f"update public.profiles set handle = 'Member' where id = '{MEMBER}';"
        )

    def run(self, name, *a):
        subprocess.run([*self.as_, os.path.join(self.bin, name), *a], check=True, stdout=subprocess.DEVNULL)

    def sql(self, q, who=None):
        """`who`: None is the database's own keeper, '' a visitor, an id a person."""
        pre = (
            ''
            if who is None
            else f"set role {'authenticated' if who else 'anon'}; set request.jwt.claim.sub = '{who}';"
        )
        r = subprocess.run(
            [*self.as_, 'psql', '-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-h', self.dir, '-d', 'postgres'],
            input=pre + q,
            capture_output=True,
            text=True,
        )
        if r.returncode:
            raise ValueError(re.sub(r'^.*?ERROR:\s*', '', r.stderr.strip().split('\n')[0]))
        return r.stdout.strip()

    def stop(self):
        try:
            self.run('pg_ctl', '-D', self.dir + '/data', '-m', 'immediate', 'stop')
        finally:
            shutil.rmtree(self.dir, ignore_errors=True)


def lit(v):
    """A value from JSON as Postgres writes it, without a type, so it takes the type of the place it goes to."""
    if v is None:
        return 'null'
    if isinstance(v, list) and all(isinstance(x, str) for x in v):
        v = '{' + ','.join('"' + x.replace('\\', '\\\\').replace('"', '\\"') + '"' for x in v) + '}'
    elif isinstance(v, (dict, list)):
        v = json.dumps(v)
    elif isinstance(v, bool):
        v = 'true' if v else 'false'
    return "'" + str(v).replace("'", "''") + "'"


NAME = re.compile(r'^[a-z_][a-z0-9_]*$')


def name(x):
    if not NAME.match(x):
        raise ValueError('not a name: ' + x)
    return x


def rows(db, who, method, table, q, body, prefer):
    """The part of the database's web address language that the site uses."""
    sel, order, limit, where, on = '*', '', '', [], ''
    for k, v in parse_qsl(q, keep_blank_values=True):
        if k == 'select':
            sel = v if v == '*' else ','.join(name(c) for c in v.split(','))
        elif k == 'order':
            order = ' order by ' + ','.join(
                f'{name(p.split(".")[0])} {"desc" if ".desc" in p else "asc"}' for p in v.split(',')
            )
        elif k == 'limit':
            limit = f' limit {int(v)}'
        elif k == 'on_conflict':
            on = ','.join(name(c) for c in v.split(','))
        else:
            op, _, x = v.partition('.')
            if op == 'in':
                where.append(f'{name(k)} in ({",".join(lit(y) for y in x.strip("()").split(","))})')
            else:
                where.append(f'{name(k)} {dict(eq="=", gt=">", lt="<", gte=">=", lte="<=", neq="<>")[op]} {lit(x)}')
    w = ' where ' + ' and '.join(where) if where else ''
    t = 'public.' + name(table)
    if method == 'GET':
        return db.sql(f"select coalesce(json_agg(x), '[]') from (select {sel} from {t}{w}{order}{limit}) x;", who)
    if method == 'DELETE':
        return db.sql(f'delete from {t}{w};', who)
    if method == 'PATCH':
        return db.sql(f'update {t} set {", ".join(f"{name(k)} = {lit(v)}" for k, v in body.items())}{w};', who)
    for r in body if isinstance(body, list) else [body]:
        c = [name(k) for k in r]
        up = ''
        if on:
            up = f' on conflict ({on}) do ' + (
                'update set ' + ', '.join(f'{k} = excluded.{k}' for k in c) if 'merge' in prefer else 'nothing'
            )
        db.sql(f'insert into {t} ({", ".join(c)}) values ({", ".join(lit(v) for v in r.values())}){up};', who)
    return ''


def handler(db):
    class H(BaseHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *a):
            pass

        def say(self, status, text=''):
            b = text.encode()
            self.send_response(status)
            for k, v in {
                'Content-Type': 'application/json',
                'Content-Length': str(len(b)),
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': '*, authorization, apikey, content-type, prefer',
                'Access-Control-Allow-Methods': '*, GET, POST, PATCH, DELETE',
            }.items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(b)

        def do(self):
            u = urlsplit(self.path)
            n = int(self.headers.get('Content-Length') or 0)
            raw = self.rfile.read(n) if n else b''
            body = json.loads(raw) if raw else {}
            m = re.fullmatch(r'Bearer user:([0-9a-f-]{36})', self.headers.get('Authorization') or '')
            who = m[1] if m else ''
            try:
                if u.path == '/auth/v1/user':
                    return self.say(200, json.dumps({'id': who})) if who else self.say(401, '{"msg":"no"}')
                if u.path.startswith('/auth/'):
                    return self.say(200, '{}')
                if u.path.startswith('/rest/v1/rpc/'):
                    a = ', '.join(f'{name(k)} => {lit(v)}' for k, v in body.items())
                    return self.say(200, db.sql(f'select to_json(public.{name(u.path[13:])}({a}));', who) or 'null')
                if u.path.startswith('/rest/v1/'):
                    t = rows(
                        db, who, self.command, unquote(u.path[9:]), u.query, body, self.headers.get('Prefer') or ''
                    )
                    return self.say(200 if self.command == 'GET' else 201, t)
                self.say(404, '{"message":"not here"}')
            except (ValueError, KeyError) as e:
                self.say(403 if 'denied' in str(e) or 'policy' in str(e) else 400, json.dumps({'message': str(e)}))

        do_GET = do_POST = do_PATCH = do_DELETE = do

        def do_OPTIONS(self):
            self.say(200)

    return H


class Accounts:
    """Started and stopped by tests/run.py."""

    def __init__(self, port=0):
        self.db = Database()
        self.web = ThreadingHTTPServer(('127.0.0.1', port), handler(self.db))
        self.address = f'http://127.0.0.1:{self.web.server_port}'
        threading.Thread(target=self.web.serve_forever, daemon=True).start()

    def stop(self):
        self.web.shutdown()
        self.db.stop()


if __name__ == '__main__':
    A = Accounts(int(sys.argv[1]) if len(sys.argv) > 1 else 0)
    print(A.address, flush=True)
    try:
        while True:
            time.sleep(3600)
    finally:
        A.stop()
