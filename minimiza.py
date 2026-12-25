"""TypeScript y compresión de JS sin Node: typescript y terser (jsDelivr, versiones fijas) se ejecutan en un Chrome aparte y sin ventana.
Las bibliotecas se guardan en .cache/. Los nombres de nivel superior no cambian: el núcleo se ejecuta en la página y en el Worker."""
import http.server, json, os, pathlib, re, shutil, signal, subprocess, tempfile, threading, urllib.request
C_ = pathlib.Path(__file__).resolve().parent / '.cache'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
def css(t):
    t = re.sub(r'/\*.*?\*/', '', t, flags=re.S); t = re.sub(r'\s*\n\s*', '', t); return re.sub(r'\s*([{};,])\s*', r'\1', t).replace(';}', '}')
def baja(ruta):
    f = C_ / ruta.replace('/', '__')
    if not f.exists():
        C_.mkdir(exist_ok=True); b = urllib.request.urlopen('https://cdn.jsdelivr.net/npm/' + ruta, timeout=60).read(); f.write_bytes(b)
    return f.read_bytes()
def chrome(guiones, codigo, datos):
    """Abre una página con los guiones, ejecuta codigo (recibe D y devuelve un objeto) y devuelve el resultado."""
    T = {'/%d' % i: b for i, b in enumerate(guiones)}
    T['/'] = ('<!doctype html><meta charset=utf-8>' + ''.join('<script src=/%d></script>' % i for i in range(len(guiones))) + '<script>(async()=>{const D=await(await fetch("/d")).json();' + codigo + '})().then(r=>({r}),e=>({e:e.message+" "+(e.line||"")+":"+(e.col||"")})).then(o=>fetch("/r",{method:"POST",body:JSON.stringify(o)}))</script>').encode()
    T['/d'] = json.dumps(datos).encode(); R = {}; fin = threading.Event()
    class H(http.server.BaseHTTPRequestHandler):
        def log_message(s, *a): pass
        def do_GET(s): b = T.get(s.path, b''); s.send_response(200 if b else 404); s.send_header('Content-Type', 'text/html' if s.path == '/' else 'text/javascript'); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
        def do_POST(s): R.update(json.loads(s.rfile.read(int(s.headers['Content-Length'])))); s.send_response(204); s.end_headers(); fin.set()
    v = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=v.serve_forever, daemon=True).start(); P = tempfile.mkdtemp(prefix='visor-')
    C = subprocess.Popen([CHROME, '--headless=new', '--disable-gpu', '--user-data-dir=' + P, '--no-first-run', 'http://127.0.0.1:%d/' % v.server_port], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    ok = fin.wait(90); C.terminate()
    try: C.wait(10)
    except subprocess.TimeoutExpired: pass
    try: os.killpg(C.pid, signal.SIGKILL)
    except (ProcessLookupError, PermissionError): pass
    v.shutdown(); shutil.rmtree(P, ignore_errors=True)
    assert ok and 'r' in R, R.get('e', 'Chrome no responde'); return R['r']
def js(L):
    return chrome([baja('@jridgewell/source-map@0.3.6/dist/source-map.umd.js'), baja('terser@5.36.0/dist/bundle.min.js')],
        'const r=[];for(const c of D){const z=await Terser.minify(c,{ecma:2020,compress:{passes:2,toplevel:false},mangle:{toplevel:false},format:{comments:false,ascii_only:false}});r.push(z.code);}return r;', L)
def ts(F):
    """Comprueba los tipos y compila. F: {nombre: código}. Con un solo error de tipos la construcción se detiene."""
    v = 'typescript@5.9.3/lib/'; lib, cola = {}, ['es2020', 'webworker', 'webworker.iterable']
    while cola:
        n = cola.pop()
        if 'lib.%s.d.ts' % n in lib: continue
        t = baja(v + 'lib.%s.d.ts' % n).decode(); lib['lib.%s.d.ts' % n] = t; cola += re.findall(r'<reference lib="([^"]+)"', t)
    r = chrome([baja(v + 'typescript.js')], '''const F={...D.lib,...D.F},S={},O={},op={target:ts.ScriptTarget.ES2020,strict:true,noUnusedLocals:true,noImplicitReturns:true,lib:["lib.es2020.d.ts","lib.webworker.d.ts","lib.webworker.iterable.d.ts"],types:[]};
const n=x=>x.split("/").pop(),h={getSourceFile:(f,l)=>F[n(f)]===undefined?undefined:S[n(f)]||(S[n(f)]=ts.createSourceFile(f,F[n(f)],l,true)),writeFile:(f,t)=>{O[n(f)]=t;},getDefaultLibFileName:()=>"lib.es2020.d.ts",getDefaultLibLocation:()=>"",useCaseSensitiveFileNames:()=>true,getCanonicalFileName:x=>x,getCurrentDirectory:()=>"",getNewLine:()=>"\\n",fileExists:f=>F[n(f)]!==undefined,readFile:f=>F[n(f)]};
const p=ts.createProgram(Object.keys(D.F),op,h),E=ts.getPreEmitDiagnostics(p).map(d=>{const q=d.file?d.file.getLineAndCharacterOfPosition(d.start):null;return(q?n(d.file.fileName)+":"+(q.line+1)+":"+(q.character+1)+" ":"")+ts.flattenDiagnosticMessageText(d.messageText," ");});p.emit();return{O,E};''', {'lib': lib, 'F': F})
    assert not r['E'], 'Errores de tipos:\n' + '\n'.join(r['E'][:30]); return ''.join(r['O'][k[:-3] + '.js'] for k in F)
