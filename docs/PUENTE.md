# Paso de piezas entre el visor y el editor 3D

El visor (`/software-3d/visor-3d-online`) y el editor (`/software-3d/editor-3d-online`) se pasan piezas sin descargar ni volver a abrir un archivo. Ninguno conoce el código del otro: solo comparten el registro y la dirección que se describen aquí. Otra herramienta del mismo dominio puede usar el mismo formato.

La pieza no sale del dispositivo. Se guarda un momento en el navegador y la pestaña que la recibe la borra.

## 1. El registro

Base IndexedDB `e3d-puente`, versión 1, almacén `p`. La clave es el destino: `"editor"` o `"visor"`. Solo hay un envío por destino; el nuevo sustituye al anterior.

```ts
interface Envio {
  v: 1;                       // versión del formato
  id: string;                 // único por envío
  de: "visor" | "editor";     // quién lo manda
  nombre: string;             // nombre del modelo, sin extensión
  unidad: "mm";               // siempre milímetros, con la escala ya aplicada
  creado: number;             // Date.now()
  panel?: "imprimir" | "revisar"; // panel que abre el visor
  piezas: {
    nombre: string;
    color: string;            // #rrggbb
    v: Float32Array;          // x, y, z de cada vértice, Z hacia arriba
    t: Uint32Array;           // tres índices por triángulo, cara exterior en sentido antihorario
  }[];
}
```

Las piezas llevan su posición real, así que un conjunto conserva la separación entre ellas.

## 2. El aviso

Quien envía guarda el registro y abre la otra página con un fragmento en la dirección:

| De | A | Dirección |
|---|---|---|
| visor | editor | `…/editor-3d-online#desde=visor&n=<id>` |
| editor | visor | `…/visor-3d-online#desde=editor&n=<id>` |

La página que recibe quita el fragmento con `history.replaceState`, para que recargar no repita el envío.

- El visor abre el editor en la ventana `e3d-editor`. Si ya hay un editor abierto con ese nombre, se reutiliza la pestaña (evento `hashchange`) y la pieza se añade al proyecto en un solo paso de «Deshacer».
- El editor abre el visor siempre en una pestaña nueva. No sustituye un modelo abierto.
- Si el navegador bloquea la pestaña, se muestra un enlace con la misma dirección.

## 3. Reglas de quien recibe

1. Leer el registro de su clave. Si falta, si el `id` no coincide o si tiene más de una hora, avisar de que ya no está disponible.
2. Comprobar la forma antes de usarlo: versión, unidad, tipos de los arrays, índices dentro de rango y coordenadas finitas. Los nombres se tratan como texto, nunca como HTML.
3. Borrarlo después de usarlo, solo si el `id` sigue siendo el mismo.
4. Si la página recupera un trabajo guardado, leerlo antes de aceptar la pieza. Al revés, la pieza podría pisar el proyecto.

Quien envía también lo borra a los diez minutos si su pestaña sigue abierta. Si se cierran las dos antes, el registro queda en el navegador hasta el siguiente envío o hasta que se borren los datos del sitio, pero pasada una hora ya no se usa.

## 4. Límites

- **Editor:** 500.000 triángulos y 100 piezas por envío, y solo sólidos cerrados y al derecho. El visor lo comprueba antes de enviar con la misma tolerancia que usa el editor (vértices idénticos y después 0,00001, 0,0001 y 0,001 mm). Una pieza abierta no se envía: se ofrece repararla.
- **Visor:** admite mallas abiertas. El editor le manda así un STL que no ha podido abrir, con `panel: "revisar"`.
- **Se pierden** las texturas, los colores por vértice y el historial del editor (medidas editables, uniones y restas). El proyecto del editor no cambia al enviarlo.
- **Mismo navegador y mismo dominio.** En una ventana privada o con el almacenamiento bloqueado puede no funcionar; se avisa y se propone guardar el STL.

## 5. Dos pestañas del editor

El editor guarda su proyecto solo en `e3d-editor`. Si hay dos pestañas, en cuanto una guarda, la otra deja de hacerlo (canal `BroadcastChannel("e3d-editor")`) y muestra un aviso con el botón «Traer aquí lo último».

## 6. Dónde aparece el botón

El visor solo muestra «Abrir en el editor 3D» si la página que lo contiene le manda el mensaje `{visor3d:"editor", url}`. El editor muestra «Revisar en el visor 3D» en expertos3d.com o si su elemento raíz tiene `data-visor="<ruta>"`. En una copia suelta no hay botón.

## 7. Código

- Visor: `src/ts/puente.ts` (formato, comprobaciones, IndexedDB), `src/ui.js` (`alEditor`, `deEditor`). La dirección la lee la página que contiene el visor en la web, que no forma parte del repositorio.
- Editor: `src/ui.js`, sección «paso de piezas con el visor 3D».

Si cambia el formato, hay que subir `v` y publicar antes la página que recibe.
