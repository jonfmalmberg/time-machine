"""A push service for tests, in the place of Apple's or Google's: it takes what the site sends to a device and shows it to whoever asks.

    python3 tests/stand/push.py [port]      prints its address and runs until it is stopped

A device subscribes at `<address>/<anything>`. GET / answers with everything that came: [{path, headers, body (base64)}]. A device whose name
begins with `gone` is no longer there, as a service says of a browser that was removed."""

import base64
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Push:
    """Started and stopped by tests/run.py."""

    def __init__(self, port=0):
        got = self.got = []

        class H(BaseHTTPRequestHandler):
            protocol_version = 'HTTP/1.1'

            def log_message(self, *a):
                pass

            def say(self, status, text=''):
                b = text.encode()
                self.send_response(status)
                self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(b)))
                self.end_headers()
                self.wfile.write(b)

            def do_GET(self):
                self.say(200, json.dumps(got))

            def do_POST(self):
                b = self.rfile.read(int(self.headers.get('Content-Length') or 0))
                got.append(
                    {
                        'path': self.path,
                        'headers': {k.lower(): v for k, v in self.headers.items()},
                        'body': base64.b64encode(b).decode(),
                    }
                )
                self.say(410 if self.path.startswith('/gone') else 201)

        self.web = ThreadingHTTPServer(('127.0.0.1', port), H)
        self.address = f'http://127.0.0.1:{self.web.server_port}'
        threading.Thread(target=self.web.serve_forever, daemon=True).start()

    def stop(self):
        self.web.shutdown()


if __name__ == '__main__':
    P = Push(int(sys.argv[1]) if len(sys.argv) > 1 else 0)
    print(P.address, flush=True)
    while True:
        time.sleep(3600)
