# Visor 3D online

Abre un modelo 3D en el navegador para **mirarlo, medirlo, cortarlo y comprobar si está listo para imprimir**. Lee 20 formatos, no hay que instalar nada, no pide cuenta y el archivo no sale de tu dispositivo.

![Visor 3D de EXPERTOS3D con una pieza cortada y medida](portada.jpg)

👉 **Úsalo online:** https://expertos3d.com/software-3d/visor-3d-online (con guía y preguntas frecuentes)

El motor es propio, sobre WebGL 2 y sin bibliotecas: el visor completo ocupa **197 KB, 77 KB comprimido con gzip**.

## Formatos

| Uso | Formatos |
|---|---|
| Impresión 3D | STL, 3MF, AMF, OBJ (con MTL y texturas), PLY, OFF, G-code |
| CAD | STEP, IGES, DXF, 3DM |
| Web y animación | GLB, glTF, FBX, DAE, USDZ, 3DS, WRL |
| Edificación | IFC |
| Nubes de puntos | XYZ, PLY |

También abre un ZIP o varios archivos a la vez.

## Qué hace

- **Piezas:** medidas, volumen, área, color, transparencia, aislar, vista explosionada y separar cuerpos sueltos.
- **Medir:** distancias, diámetros, grosor de pared, ángulos, separación entre caras y área; notas; copia y CSV.
- **Cortar:** planos X, Y, Z o paralelos a una cara, con la sección rellena y su área; contorno en SVG o DXF a tamaño real.
- **Revisar la malla:** lista de defectos con su gravedad, qué significan, qué hacer y dónde están en el modelo. Busca aristas abiertas, mal unidas o invertidas, cuerpos del revés o que se cruzan, superficies que se atraviesan a sí mismas, vértices compartidos o casi pegados, triángulos repetidos o sin área, restos diminutos y normales del STL que no coinciden.
- **Analizar:** centro de masas, mapa de voladizos y mapa de grosor de pared.
- **Imprimir:** cabe o no en la cama, escala, giro, apoyar en una cara, peso y coste aproximados.
- **Comparar:** superpone dos versiones y colorea la diferencia en milímetros.
- **G-code:** recorrido por capas, con paredes, relleno y soportes en colores distintos.
- **Exportar:** STL, 3MF, OBJ, PLY, GLB, PNG, vídeo girando e informe en PDF. Los archivos se preparan en segundo plano, sin parar la página.
- **Cancelar:** se puede parar la apertura, la exportación y los análisis largos; el modelo abierto no se pierde.

## Qué no hace

- No repara mallas: señala el error y dice cómo corregirlo.
- La revisión no ve cruces más pequeños que una cienmilésima del tamaño del modelo, caras superpuestas en un mismo plano ni cruces entre piezas distintas de un ensamblaje. Las piezas de más de 4 millones de triángulos no se revisan.
- Una malla correcta no garantiza una buena impresión.
- No abre SLDPRT, F3D, DWG ni SKP: expórtalos a STEP, DXF o STL.
- STEP e IGES se convierten en malla, así que las curvas se miden con una pequeña aproximación.
- No reproduce animaciones ni muestra los textos de un DXF.

Probado en Chrome para Mac con piezas de medidas conocidas. Todavía no lo hemos comprobado en Safari, Firefox ni en un teléfono real; si algo falla, abre una incidencia.

## Usarlo en tu ordenador

Descarga [`index.html`](index.html) y ábrelo en el navegador. Es un solo archivo y no necesita conexión para STL, 3MF, AMF, OBJ, PLY, OFF, DXF, G-code, XYZ, GLB ni glTF sin comprimir. Con los demás formatos descarga un lector desde jsDelivr.

Para cambiar el código, edita los archivos de `src/` y ejecuta `python3 build.py` (legible) o `python3 build.py --min` (comprimido).

- `src/lectores.js`: lectura de formatos
- `src/malla.js`: topología, secciones, grosor y comparación (en un Worker)
- `src/ts/diagnostico.ts`: revisión de la malla a fondo (en el Worker, en TypeScript)
- `src/ts/exportar.ts`: exportación a STL, OBJ, PLY, 3MF y GLB (en el Worker, en TypeScript)
- `src/motor.js`: dibujo con WebGL 2
- `src/ui.js`, `src/app.html`, `src/estilos.css`: interfaz

## Licencias

- **Código** (este repositorio): licencia MIT, ver [LICENSE](LICENSE).
- Lectores que se descargan solo cuando hacen falta, no incluidos en el repositorio: [occt-import-js](https://github.com/kovacsv/occt-import-js) 0.0.23 (LGPL 2.1) para STEP e IGES, [web-ifc](https://github.com/ThatOpen/engine_web-ifc) 0.0.77 (MPL 2.0) para IFC, [three.js](https://github.com/mrdoob/three.js) 0.187.0 (MIT) para FBX, DAE, 3DS, WRL, USDZ, 3DM y GLB con Draco, [rhino3dm](https://github.com/mcneel/rhino3dm) 8.32.1 (MIT) para 3DM y [meshoptimizer](https://github.com/zeux/meshoptimizer) 0.22.0 (MIT) para GLB con meshopt.

Hecho por [EXPERTOS3D](https://expertos3d.com), guías de impresión 3D en español.

---

**EN:** Lightweight browser-based 3D viewer with its own WebGL 2 engine (77 KB gzipped, no libraries). Opens 20 formats (STL, 3MF, OBJ, STEP, IGES, G-code, GLB, FBX, IFC, DXF…), measures distances, diameters, wall thickness and angles, cuts filled cross-sections, lists mesh defects (open or non-manifold edges, self-intersections, flipped or duplicate faces) and shows where they are, maps overhangs and thin walls, compares two versions and converts to STL, 3MF, OBJ, PLY or GLB. Spanish interface. No account; your files stay in your browser. Tested in Chrome on macOS only. Online: https://expertos3d.com/software-3d/visor-3d-online
