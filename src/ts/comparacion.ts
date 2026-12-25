/* Comparación de dos versiones: qué cambia en los números y si están colocadas para que el mapa de diferencias diga la verdad.
   No mueve nada: solo mira las cajas y propone. La versión 1 es la azul y la 2, la naranja */
namespace Compara {
  type V3 = [number, number, number];
  export interface Version { mn: V3; mx: V3; }
  export interface Relacion {
    /** cuántas veces mayor es la naranja, si lo es por igual en los tres ejes (si no, 0) */
    k: number;
    /** unidad que explicaría esa diferencia de tamaño: factor por el que hay que multiplicar la naranja */
    unidad: { f: number; n: "pulgadas" | "centímetros" | "metros" | "milímetros" } | null;
    /** mismas medidas, en otro orden: una de las dos está girada */
    girada: boolean;
    /** ejes (0, 1, 2) en los que no coinciden ni el centro ni ninguno de los bordes */
    lejos: number[];
    /** distancia entre los centros de las dos cajas */
    centros: number;
  }
  export type Punto = "centro" | "base" | "esquina";
  const mide = (v: Version): V3 => [v.mx[0] - v.mn[0], v.mx[1] - v.mn[1], v.mx[2] - v.mn[2]];
  const diag = (d: V3): number => Math.hypot(d[0], d[1], d[2]);
  /** Factores que aparecen al confundir unidades. Al exportar en pulgadas y leer en milímetros, la pieza sale 25,4 veces menor */
  const UNI: [number, "pulgadas" | "centímetros" | "metros"][] = [[25.4, "pulgadas"], [10, "centímetros"], [1000, "metros"]];

  export function mira(a: Version, b: Version): Relacion {
    const A = mide(a), B = mide(b), D = Math.max(diag(A), diag(B)), r: Relacion = { k: 0, unidad: null, girada: false, lejos: [], centros: 0 };
    /* un eje sin grosor en las dos versiones no dice nada del tamaño */
    const R: number[] = []; let nula = false;
    for (let i = 0; i < 3; i++) { const p = A[i] <= diag(A) * 1e-6, q = B[i] <= diag(B) * 1e-6; if (p !== q) nula = true; else if (!p) R.push(B[i] / A[i]); }
    if (!nula && R.length) { const m = R.reduce((s, x) => s + x, 0) / R.length; if (R.every(x => Math.abs(x / m - 1) < .002)) r.k = m; }
    /* aquí se admite algo más: además de las unidades puede haber un retoque */
    if (!nula && R.length) for (const [f, n] of UNI) {
      if (R.every(x => Math.abs(x * f - 1) < .03)) r.unidad = { f, n }; else if (R.every(x => Math.abs(x / f - 1) < .03)) r.unidad = { f: 1 / f, n: "milímetros" };
    }
    const o = (d: V3): number[] => [...d].sort((x, y) => x - y), so = o(A), sp = o(B), igual = (x: number, y: number): boolean => Math.abs(x - y) <= D * 1e-3;
    r.girada = so.every((x, i) => igual(x, sp[i])) && !A.every((x, i) => igual(x, B[i]));
    const c: number[] = [];
    for (let i = 0; i < 3; i++) {
      const x = a.mn[i] - b.mn[i], y = a.mx[i] - b.mx[i], z = (x + y) / 2; c.push(z);
      if (Math.min(Math.abs(x), Math.abs(y), Math.abs(z)) > D * 1e-3) r.lejos.push(i);
    }
    r.centros = Math.hypot(c[0], c[1], c[2]); return r;
  }
  /** Lo que hay que mover la naranja para que coincida con la azul por el centro, por la base o por la esquina de menores coordenadas */
  export function mueve(a: Version, b: Version, p: Punto): V3 {
    const c = (i: number): number => (a.mn[i] + a.mx[i] - b.mn[i] - b.mx[i]) / 2, e = (i: number): number => a.mn[i] - b.mn[i];
    return p === "esquina" ? [e(0), e(1), e(2)] : [c(0), c(1), p === "base" ? e(2) : c(2)];
  }
  /** Parte de la superficie que se aparta más de «tol». S: triángulos medidos; E: distancia de cada uno */
  export function fuera(S: Float32Array, E: Float32Array, tol: number): number {
    let a = 0, b = 0;
    for (let t = 0, i = 0; t < E.length; t++, i += 9) {
      const ux = S[i + 3] - S[i], uy = S[i + 4] - S[i + 1], uz = S[i + 5] - S[i + 2], vx = S[i + 6] - S[i], vy = S[i + 7] - S[i + 1], vz = S[i + 8] - S[i + 2],
        s = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      b += s; if (Math.abs(E[t]) > tol) a += s;
    }
    return b ? a / b : 0;
  }
}
