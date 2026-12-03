# static server with gzip and ETag/304, like the host: python3 srv.py <dir> <port>
import sys,os,gzip,hashlib,http.server,socketserver,mimetypes
ROOT=sys.argv[1]; PORT=int(sys.argv[2]); CACHE={}
class H(http.server.BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(s,*a): pass
    def do_GET(s):
        p=s.path.split('?')[0]; p='/index.html' if p=='/' else p; f=os.path.join(ROOT,p.lstrip('/'))
        if not os.path.isfile(f): s.send_response(404); s.send_header('Content-Length','0'); s.end_headers(); return
        k=(f,os.path.getmtime(f))
        if k not in CACHE: b=open(f,'rb').read(); CACHE[k]=(gzip.compress(b,6),'"'+hashlib.md5(b).hexdigest()+'"')
        z,et=CACHE[k]
        if s.headers.get('If-None-Match')==et: s.send_response(304); s.send_header('ETag',et); s.send_header('Content-Length','0'); s.end_headers(); return
        s.send_response(200); s.send_header('Content-Type',mimetypes.guess_type(f)[0] or 'application/octet-stream'); s.send_header('Content-Encoding','gzip')
        s.send_header('ETag',et); s.send_header('Cache-Control','public, max-age=31536000, immutable' if '/app.' in p or '/data.' in p or '/world.' in p else 'public, max-age=0, must-revalidate'); s.send_header('Content-Length',str(len(z))); s.end_headers(); s.wfile.write(z)
class T(socketserver.ThreadingMixIn,http.server.HTTPServer): daemon_threads=True; allow_reuse_address=True
T(('127.0.0.1',PORT),H).serve_forever()
