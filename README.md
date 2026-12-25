# Visor 3D online

Abre un modelo 3D en el navegador para **mirarlo, medirlo, cortarlo y comprobar si está listo para imprimir**. Lee 20 formatos, no hay que instalar nada, no pide cuenta y el archivo no sale de tu dispositivo.

![Visor 3D de EXPERTOS3D con una pieza cortada y medida](portada.jpg)

👉 **Úsalo online:** https://expertos3d.com/software-3d/visor-3d-online (con guía y preguntas frecuentes)

🛠️ **Solo quieres arreglar un STL:** https://expertos3d.com/software-3d/reparar-stl-online (el mismo programa, abierto en la reparación)

El motor es propio, sobre WebGL 2 y sin bibliotecas: el visor completo ocupa **284 KB, 110 KB comprimido con gzip**.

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
- **Reparar:** cierra agujeros sencillos, une vértices sueltos, encaja uniones en T, gira caras y cuerpos vueltos y quita triángulos repetidos, sin área y láminas sin grosor. Si lo pides, une los cuerpos que se cruzan. Trabaja con una copia: se puede alternar entre el original y la versión reparada, ver los cambios en color y guardar cualquiera de las dos. Al terminar revisa el resultado y dice qué queda pendiente.
- **Analizar:** centro de masas, mapa de voladizos y mapa de grosor de pared.
- **Imprimir:** diez comprobaciones con la impresora y el material que elijas: malla, tamaño, apoyo, voladizos, zonas que empiezan en el aire, paredes finas, huecos cerrados, posición, restos y unidades. Si hay una posición que parece mejor, la compara con la actual y deja probarla y volver. También escala, giro, apoyar en una cara, peso y coste aproximados.
- **Comparar:** dos versiones superpuestas o una junto a otra, con una tabla de lo que cambia en medidas, volumen, superficie y triángulos. El mapa de diferencias se ve sobre cualquiera de las dos y dice qué parte de la superficie se aparta más de lo que indiques. Avisa si están desplazadas, giradas o en unidades distintas y las alinea por el centro, la base o la esquina.
- **G-code:** recorrido por capas, con paredes, relleno y soportes en colores distintos.
- **Exportar:** STL, 3MF, OBJ, PLY, GLB, PNG, vídeo girando e informe para imprimir en PDF y JSON. Los archivos se preparan en segundo plano, sin parar la página.
- **Seguir en el editor 3D:** en expertos3d.com, un botón pasa la pieza al [editor 3D online](https://expertos3d.com/software-3d/editor-3d-online) y otro la trae de vuelta, sin guardar el archivo y sin enviarla a ningún servidor. El formato está en [`docs/PUENTE.md`](docs/PUENTE.md). En una copia suelta el botón no aparece.
- **Cancelar:** se puede parar la apertura, la exportación y los análisis largos; el modelo abierto no se pierde.

## Qué no hace

- No arregla cualquier malla. Deja como están los agujeros muy grandes o irregulares, las láminas sin grosor, las superficies de una sola cara y las que se cruzan consigo mismas. Las tapas son lisas: no recuperan el detalle perdido. Las piezas de más de 2 millones de triángulos no se reparan.
- Al reparar, los contactos en un punto o en una arista se separan unas micras. Un programa que una vértices con mucha tolerancia puede volver a juntarlos.
- La revisión no ve cruces más pequeños que una cienmilésima del tamaño del modelo, caras superpuestas en un mismo plano ni cruces entre piezas distintas de un ensamblaje. Las piezas de más de 4 millones de triángulos no se revisan.
- Al editor 3D solo pasan sólidos cerrados, hasta 500.000 triángulos y 100 piezas a la vez, sin texturas.
- Una malla correcta no garantiza una buena impresión.
- El informe para imprimir no genera soportes ni capas y no calcula el tiempo: eso lo hace el laminador. No mira si las piezas de un ensamblaje chocan entre sí, ni la longitud de los puentes, la resistencia o la contracción. Los límites de «poco apoyo», «voladizo» o «pared fina» son criterios nuestros, no una norma. Con más de 4 millones de triángulos por pieza solo comprueba el tamaño.
- La comparación mide en la posición que ves: alinea las piezas por su caja, no busca el mejor encaje entre dos formas giradas de cualquier manera.
- El peso es una estimación con 0,8 mm de pared y el relleno que elijas. Frente a 29 piezas laminadas (dos paredes, 15 % de relleno), la desviación media fue del 7 % y la peor, del 33 %.
- No abre SLDPRT, F3D, DWG ni SKP: expórtalos a STEP, DXF o STL.
- STEP e IGES se convierten en malla, así que las curvas se miden con una pequeña aproximación.
- No reproduce animaciones ni muestra los textos de un DXF.
- Un OBJ, un XYZ o un G-code cortado a medias se abre sin aviso, porque esos formatos no marcan dónde acaban. En los demás, el visor avisa o explica que el archivo está dañado.

Probado en Mac con piezas de medidas conocidas y con archivos dañados a propósito: en Chrome, en Firefox 162 y con el motor de Safari (WebKit). Todavía no lo hemos comprobado en la propia aplicación Safari ni en un teléfono real; si algo falla, abre una incidencia.

## Usarlo en tu ordenador

Descarga [`index.html`](index.html) y ábrelo en el navegador. Es un solo archivo y no necesita conexión para STL, 3MF, AMF, OBJ, PLY, OFF, DXF, G-code, XYZ, GLB ni glTF sin comprimir. Con los demás formatos, y para unir cuerpos al reparar, descarga un módulo desde jsDelivr.

Con `index.html?modo=reparar` se abre en la reparación, con una pieza de ejemplo que tiene defectos. Esta copia no envía estadísticas; en expertos3d.com solo se cuenta qué funciones se usan si aceptas las cookies de análisis, nunca el archivo ni su nombre.

Para cambiar el código, edita los archivos de `src/` y ejecuta `python3 build.py` (legible) o `python3 build.py --min` (comprimido).

- `src/lectores.js`: lectura de formatos
- `src/malla.js`: topología, secciones, grosor y comparación (en un Worker)
- `src/ts/diagnostico.ts`: revisión de la malla a fondo (en el Worker, en TypeScript)
- `src/ts/reparacion.ts`: reparación de la malla (en el Worker, en TypeScript)
- `src/ts/informe.ts`: medidas y criterios del informe para imprimir (en TypeScript)
- `src/ts/comparacion.ts`: diferencias, alineación y avisos al comparar dos versiones (en TypeScript)
- `src/ts/puente.ts`: paso de piezas al editor 3D y vuelta (en TypeScript)
- `src/ts/exportar.ts`: exportación a STL, OBJ, PLY, 3MF y GLB (en el Worker, en TypeScript)
- `src/motor.js`: dibujo con WebGL 2
- `src/ui.js`, `src/app.html`, `src/estilos.css`: interfaz

## Licencias

- **Código** (este repositorio): licencia MIT, ver [LICENSE](LICENSE).
- Módulos que se descargan solo cuando hacen falta, no incluidos en el repositorio: [occt-import-js](https://github.com/kovacsv/occt-import-js) 0.0.23 (LGPL 2.1) para STEP e IGES, [web-ifc](https://github.com/ThatOpen/engine_web-ifc) 0.0.77 (MPL 2.0) para IFC, [three.js](https://github.com/mrdoob/three.js) 0.187.0 (MIT) para FBX, DAE, 3DS, WRL, USDZ, 3DM y GLB con Draco, [rhino3dm](https://github.com/mcneel/rhino3dm) 8.32.1 (MIT) para 3DM, [meshoptimizer](https://github.com/zeux/meshoptimizer) 0.22.0 (MIT) para GLB con meshopt y [Manifold](https://github.com/elalish/manifold) 4.0.0 (Apache 2.0) para unir cuerpos.

Hecho por [EXPERTOS3D](https://expertos3d.com), guías de impresión 3D en español.

---

**EN:** Lightweight browser-based 3D viewer with its own WebGL 2 engine (110 KB gzipped, no libraries). Opens 20 formats (STL, 3MF, OBJ, STEP, IGES, G-code, GLB, FBX, IFC, DXF…), measures distances, diameters, wall thickness and angles, cuts filled cross-sections, lists mesh defects (open or non-manifold edges, self-intersections, flipped or duplicate faces) and shows where they are, repairs common ones on a copy (holes, flipped faces, loose vertices, duplicates) with a before/after switch, maps overhangs and thin walls, checks printability (bed fit, footing, overhangs, islands, thin walls, better orientation) with a PDF and JSON report, compares two versions (overlay or side by side, change table, deviation map, alignment and unit warnings), hands parts over to the online editor and back, and converts to STL, 3MF, OBJ, PLY or GLB. Spanish interface. No account; your files stay in your browser. Tested in Chrome on macOS only. Online: https://expertos3d.com/software-3d/visor-3d-online
