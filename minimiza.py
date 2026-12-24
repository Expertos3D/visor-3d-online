"""Comprime el JS con terser (desde jsDelivr) en un Chrome sin ventana, sin Node. No cambia los nombres de primer nivel:
el núcleo se ejecuta en la página y en un Worker, y la interfaz usa sus funciones."""
import http.server, json, re, shutil, subprocess, tempfile, threading, urllib.request
def css(t):
    t = re.sub(r'/\*.*?\*/', '', t, flags=re.S); t = re.sub(r'\s*\n\s*', '', t); return re.sub(r'\s*([{};,])\s*', r'\1', t).replace(';}', '}')
def js(L):
    u = 'https://cdn.jsdelivr.net/npm/'; T = {'/' + str(i): urllib.request.urlopen(u + x, timeout=40).read() for i, x in enumerate(('@jridgewell/source-map@0.3.6/dist/source-map.umd.js', 'terser@5.36.0/dist/bundle.min.js'))}
    T['/'] = b'''<!doctype html><meta charset=utf-8><script src=/0></script><script src=/1></script><script>(async()=>{const r=[];for(const c of await(await fetch('/c')).json()){const z=await Terser.minify(c,{ecma:2020,compress:{passes:2,toplevel:false},mangle:{toplevel:false},format:{comments:false,ascii_only:false}});r.push(z.code);}return{r};})().catch(e=>({e:e.message+' '+e.line+':'+e.col})).then(o=>fetch('/r',{method:'POST',body:JSON.stringify(o)}))</script>'''
    T['/c'] = json.dumps(L).encode(); R = {}; fin = threading.Event()
    class H(http.server.BaseHTTPRequestHandler):
        def log_message(s, *a): pass
        def do_GET(s): b = T.get(s.path, b''); s.send_response(200 if b else 404); s.send_header('Content-Type', 'text/html' if s.path == '/' else 'text/javascript'); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
        def do_POST(s): R.update(json.loads(s.rfile.read(int(s.headers['Content-Length'])))); s.send_response(204); s.end_headers(); fin.set()
    v = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=v.serve_forever, daemon=True).start(); P = tempfile.mkdtemp(prefix='terser-')
    C = subprocess.Popen(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '--headless=new', '--disable-gpu', '--user-data-dir=' + P, '--no-first-run', 'http://127.0.0.1:%d/' % v.server_port], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    ok = fin.wait(90); C.terminate(); C.wait(10); v.shutdown(); shutil.rmtree(P, ignore_errors=True)
    assert ok and 'r' in R, R.get('e', 'terser no responde'); return R['r']
