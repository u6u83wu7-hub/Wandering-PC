from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote
import os
os.chdir(Path(__file__).resolve().parent)
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path=unquote(urlsplit(self.path).path)
        allowed={'/','/index.html','/navigation.html','/explore.html','/footprints.html','/journal.html','/memories.html','/avatar.html'}
        if path=='/api/status':
            self.send_response(200); self.send_header('Content-Type','application/json'); self.end_headers(); self.wfile.write(b'{"ai_enabled":false}'); return
        if path not in allowed and not (path.startswith('/assets/') and '..' not in Path(path).parts):
            self.send_error(404); return
        super().do_GET()
    def do_HEAD(self): self.send_error(405)
print('Wandering demo: http://127.0.0.1:8000',flush=True)
ThreadingHTTPServer(('127.0.0.1',8000),Handler).serve_forever()
