#!/usr/bin/env python3
"""Une src/* en index.html. Uso: python3 build.py (legible) o python3 build.py --min (comprimido con terser).
Los módulos src/ts/*.ts se comprueban y compilan con TypeScript: un error de tipos detiene la construcción. Necesita Google Chrome y, la primera vez, conexión."""
import pathlib, sys
R = pathlib.Path(__file__).resolve().parent; s = lambda f: (R / 'src' / f).read_text(encoding='utf-8')
sys.path.insert(0, str(R)); from minimiza import js, css, ts
T = {f.name: f.read_text(encoding='utf-8') for f in sorted((R / 'src/ts').glob('*.ts'))}
nuc = s('lectores.js') + (ts(T) if T else '') + s('malla.js'); app = s('motor.js') + s('ui.js')
if '--min' in sys.argv:
    nuc, app = js([nuc, app]); est = css(s('estilos.css'))
else: est = s('estilos.css')
for t in (nuc, app): assert '</script' not in t.lower()
html = ('<!doctype html>\n<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Visor 3D online · EXPERTOS3D</title><meta name="robots" content="noindex">'
        '<link rel="canonical" href="https://expertos3d.com/software-3d/visor-3d-online"><style>' + est + '</style></head><body>\n' + s('app.html')
        + '<script id="nucleo">' + nuc + '</script>\n<script>' + app + '</script>\n</body></html>\n')
(R / 'index.html').write_text(html, encoding='utf-8')
import gzip; print('index.html', len(html.encode()), 'gzip', len(gzip.compress(html.encode(), 9)))
