/* Revisión a fondo de una malla: reúne lo que ya calcula topo() y añade cruces de un cuerpo consigo mismo, caras repetidas,
   caras vueltas, vértices casi pegados y cuerpos diminutos. Cada defecto lleva las esquinas afectadas agrupadas por zonas,
   para poder señalarlas y llevar la cámara hasta ellas. Se ejecuta en el Worker. */
interface Arbol { caja(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, f: (t: number) => void): void }
declare function arbol(P: Float32Array): Arbol;
/** ¿alguna arista del triángulo s atraviesa el triángulo t? */
declare function atraviesa(P: Float32Array, F: Float32Array, A: Int32Array, e: number): (s: number, t: number) => boolean;

namespace Diagnostico {
  /** ab: aristas abiertas · nm: aristas de más de dos caras · inv: caras vueltas · iv: cuerpos del revés · si: el cuerpo se cruza consigo mismo
      cr: cuerpos que se cruzan · vn: vértices que unen dos superficies · dt: triángulos repetidos · gr: vértices casi pegados · deg: triángulos sin superficie · mi: cuerpos diminutos */
  export type Codigo = "ab" | "nm" | "inv" | "iv" | "si" | "cr" | "vn" | "dt" | "gr" | "deg" | "mi";
  export interface Defecto {
    c: Codigo;
    /** elementos afectados: aristas, caras, vértices o cuerpos según el código */
    n: number;
    /** esquinas por elemento de e: 3 = triángulo, 2 = arista, 1 = vértice */
    k: 1 | 2 | 3;
    /** esquinas que hay que señalar (posición 3·e en la malla) */
    e: Uint32Array;
    /** principio de cada zona dentro de e, en elementos; la última entrada es el final */
    z: Uint32Array;
    /** zonas en total, aunque e solo guarde las mayores */
    nz: number;
  }
  export interface Resultado {
    D: Defecto[];
    /** 1: no se pudieron comparar todos los cuerpos entre sí */
    par: number;
    /** superficies de una sola cara, como una banda de Möbius: no tienen dentro ni fuera */
    una: number;
    /** distancia por debajo de la cual dos vértices sueltos cuentan como casi pegados */
    tol: number;
    /** tamaño por debajo del cual un cuerpo cuenta como diminuto */
    mini: number;
  }
  /** Lo que devuelve topo() cuando se le pide la revisión a fondo */
  export interface Topologia {
    W: Uint32Array; A: Int32Array;
    inf: { nv: number; mn: number[]; mx: number[]; deg: number; cu: number };
    x: {
      F: Float32Array; n2: Uint8Array;
      oc: { par: number; cr: number; iv: number; vn: number; D: Int32Array; Lv: number[]; Lc: number[]; Br: number[]; Bd: number[] };
    };
  }
  export type Aviso = (texto: string, parte: number) => void;

  /** Como mucho se guardan estos elementos por defecto; el recuento sigue siendo el real */
  const TOPE = 3e5;
  const sig = (h: number): number => h % 3 === 2 ? h - 2 : h + 1;

  class Grupos {
    private u: Int32Array;
    constructor(n: number) { this.u = new Int32Array(n); for (let i = 0; i < n; i++) this.u[i] = i; }
    de(x: number): number { const u = this.u; while (u[x] !== x) x = u[x] = u[u[x]]; return x; }
    une(a: number, b: number): void { this.u[this.de(a)] = this.de(b); }
  }
  /** Ordena los elementos por zonas, de la mayor a la menor. g[i] es la zona del elemento i */
  function reparte(c: Codigo, n: number, k: 1 | 2 | 3, E: ArrayLike<number>, g: ArrayLike<number>): Defecto {
    const m = new Map<number, number[]>(), ne = E.length / k;
    for (let i = 0; i < ne; i++) { const l = m.get(g[i]); if (l) l.push(i); else m.set(g[i], [i]); }
    const L = [...m.values()].sort((a, b) => b.length - a.length), e: number[] = [], z = [0]; let q = 0;
    for (const l of L) { if (q >= TOPE) break; for (const i of l) { if (q >= TOPE) break; for (let j = 0; j < k; j++) e.push(E[i * k + j]); q++; } z.push(q); }
    return { c, n, k, e: Uint32Array.from(e), z: Uint32Array.from(z), nz: L.length };
  }
  /** Zonas formadas por elementos que comparten algún vértice; P2 añade parejas que van juntas aunque no compartan ninguno */
  function porVertices(c: Codigo, n: number, k: 1 | 2 | 3, E: number[], W: Uint32Array, P2: number[] = []): Defecto {
    const ne = E.length / k, G = new Grupos(ne), v = new Map<number, number>();
    for (let i = 0; i < E.length; i++) { const w = W[E[i]], a = v.get(w), q = i / k | 0; if (a === undefined) v.set(w, q); else G.une(q, a); }
    for (let i = 0; i < P2.length; i += 2) G.une(P2[i], P2[i + 1]);
    return reparte(c, n, k, E, Array.from({ length: ne }, (_, i) => G.de(i)));
  }
  const cara = (E: number[], t: number): void => { E.push(t * 3, t * 3 + 1, t * 3 + 2); };

  /** Caras vueltas: en cada superficie, las que van al contrario que la mayoría */
  function vueltas(W: Uint32Array, A: Int32Array, n2: Uint8Array): { E: number[]; una: number } {
    const nt = W.length / 3, s = new Int8Array(nt).fill(-1), E: number[] = []; let una = 0;
    for (let t0 = 0; t0 < nt; t0++) {
      if (s[t0] >= 0) continue; s[t0] = 0; const L = [t0]; let uno = 0, mala = 0;
      for (let i = 0; i < L.length; i++) {
        const t = L[i];
        for (let j = 0; j < 3; j++) {
          const h = t * 3 + j, g = A[h]; if (g < 0 || (n2[h] || n2[g]) !== 2) continue;
          const u = g / 3 | 0, r = s[t] ^ (W[h] === W[g] ? 1 : 0);
          if (s[u] < 0) { s[u] = r; uno += r; L.push(u); } else if (s[u] !== r) mala = 1;
        }
      }
      /* una sola cara: no hay un lado bueno con el que comparar */
      if (mala) { una++; continue; }
      if (uno) { const q = uno * 2 > L.length ? 0 : 1; for (const t of L) if (s[t] === q) cara(E, t); }
    }
    return { E, una };
  }
  function repetidos(W: Uint32Array): number[] {
    const nt = W.length / 3, E: number[] = []; let z = 1024; while (z < nt * 2) z *= 2;
    const H = new Int32Array(z).fill(-1), o = (t: number): [number, number, number] => {
      const a = W[t * 3], b = W[t * 3 + 1], c = W[t * 3 + 2], x = Math.min(a, b, c), y = Math.max(a, b, c); return [x, a + b + c - x - y, y];
    };
    for (let t = 0; t < nt; t++) {
      const [a, b, c] = o(t); if (a === b || b === c) continue;
      let k = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); k = (k ^ k >>> 14) & z - 1;
      for (;;) { const q = H[k]; if (q < 0) { H[k] = t; break; } const [x, y, w] = o(q); if (x === a && y === b && w === c) { cara(E, t); break; } k = k + 1 & z - 1; }
    }
    return E;
  }
  /** Vértices de aristas abiertas que tienen otro a menos de tol */
  function pegados(P: Float32Array, W: Uint32Array, B: number[], tol: number): Defecto | null {
    const uno = new Map<number, number>(); for (const c of B) if (!uno.has(W[c])) uno.set(W[c], c);
    const L = [...uno.values()], ix = new Map(L.map((c, i) => [W[c], i])), G = new Grupos(L.length), si = new Uint8Array(L.length), R = new Map<string, number[]>();
    const q = (c: number, j: number): number => Math.floor(P[c * 3 + j] / tol);
    L.forEach((c, i) => {
      const x = q(c, 0), y = q(c, 1), z = q(c, 2);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) for (const j of R.get((x + a) + "," + (y + b) + "," + (z + d)) || []) {
        const o = L[j]; if (Math.hypot(P[o * 3] - P[c * 3], P[o * 3 + 1] - P[c * 3 + 1], P[o * 3 + 2] - P[c * 3 + 2]) <= tol) { si[i] = si[j] = 1; G.une(i, j); }
      }
      const k = x + "," + y + "," + z, l = R.get(k); if (l) l.push(i); else R.set(k, [i]);
    });
    for (let i = 0; i < B.length; i += 2) G.une(ix.get(W[B[i]])!, ix.get(W[B[i + 1]])!);
    const E = L.filter((_, i) => si[i]); return E.length ? reparte("gr", E.length, 1, E, E.map(c => G.de(ix.get(W[c])!))) : null;
  }

  export function analiza(P: Float32Array, T: Topologia, aviso: Aviso): Resultado {
    const { W, A, inf, x: { F, n2, oc } } = T, nc = W.length, nt = nc / 3, D: Defecto[] = [];
    const dg = Math.hypot(inf.mx[0] - inf.mn[0], inf.mx[1] - inf.mn[1], inf.mx[2] - inf.mn[2]) || 1, e = dg * 1e-5, tol = dg * 1e-4, mini = dg * .01;
    let u = performance.now(); const paso = (t: string, f: number): void => { const a = performance.now(); if (a - u > 120) { u = a; aviso(t, f); } };
    const pon = (d: Defecto | null): void => { if (d && d.n) D.push(d); };
    /* aristas y triángulos sin superficie */
    const ab: number[] = [], nm: number[] = [], dg0: number[] = [];
    for (let h = 0; h < nc; h++) if (n2[h] === 1) ab.push(h, sig(h)); else if (n2[h] > 2) nm.push(h, sig(h));
    for (let t = 0; t < nt; t++) { const i = t * 3; if (W[i] === W[i + 1] || W[i + 1] === W[i + 2] || W[i] === W[i + 2] || !(F[i] || F[i + 1] || F[i + 2])) cara(dg0, t); }
    pon(porVertices("ab", ab.length / 2, 2, ab, W)); pon(porVertices("nm", nm.length / 2, 2, nm, W));
    const v = vueltas(W, A, n2); pon(porVertices("inv", v.E.length / 3, 3, v.E, W));
    /* cuerpos: tamaño y triángulos de cada uno */
    const nb = oc.D.reduce((m, k) => Math.max(m, k + 1), 0), X = new Float64Array(nb * 6), ct = new Int32Array(nb); for (let i = 0; i < nb; i++) { X.fill(Infinity, i * 6, i * 6 + 3); X.fill(-Infinity, i * 6 + 3, i * 6 + 6); }
    for (let t = 0; t < nt; t++) { const k = oc.D[t]; if (k < 0) continue; ct[k]++; for (let j = 0; j < 9; j++) { const c = k * 6 + j % 3, q = P[t * 9 + j]; if (q < X[c]) X[c] = q; if (q > X[c + 3]) X[c + 3] = q; } }
    const deCuerpos = (c: Codigo, L: Iterable<number>, n: number, mas: number[] = [], zona: number[] = []): Defecto => {
      const s = new Set(L), E = mas.slice(), g = zona.slice(); if (s.size) for (let t = 0; t < nt; t++) if (s.has(oc.D[t])) { cara(E, t); g.push(-1 - oc.D[t]); } return reparte(c, n, 3, E, g);
    };
    if (oc.iv) pon(deCuerpos("iv", oc.Br, oc.iv));
    /* cruces de un cuerpo consigo mismo */
    {
      const R = arbol(P), pasa = atraviesa(P, F, A, e), E: number[] = [], ix = new Map<number, number>(), pr: number[] = [];
      const id = (t: number): number => { let i = ix.get(t); if (i === undefined) { ix.set(t, i = E.length / 3); cara(E, t); } return i; };
      for (let t = 0; t < nt; t++) {
        if (!(t & 1023)) paso("Buscando caras que se cruzan", t / nt);
        const k = oc.D[t]; if (k < 0) continue; const i = t * 9;
        R.caja(Math.min(P[i], P[i + 3], P[i + 6]), Math.min(P[i + 1], P[i + 4], P[i + 7]), Math.min(P[i + 2], P[i + 5], P[i + 8]), Math.max(P[i], P[i + 3], P[i + 6]), Math.max(P[i + 1], P[i + 4], P[i + 7]), Math.max(P[i + 2], P[i + 5], P[i + 8]),
          q => { if (q > t && oc.D[q] === k && (pasa(t, q) || pasa(q, t))) pr.push(id(t), id(q)); });
      }
      pon(porVertices("si", E.length / 3, 3, E, W, pr));
    }
    if (oc.cr) {
      /* una zona por cada pareja de cuerpos que se cruzan y otra por cada cuerpo metido dentro de otro */
      const E: number[] = [], g: number[] = [], ya = new Set<string>();
      for (let i = 0; i < oc.Lc.length; i += 2) { const a = oc.D[oc.Lc[i]], b = oc.D[oc.Lc[i + 1]], z = Math.min(a, b) * nb + Math.max(a, b); for (const t of [oc.Lc[i], oc.Lc[i + 1]]) { const k = z + ":" + t; if (!ya.has(k)) { ya.add(k); cara(E, t); g.push(z); } } }
      pon(deCuerpos("cr", oc.Bd, oc.cr, E, g));
    }
    if (oc.vn) pon(reparte("vn", oc.vn, 1, oc.Lv, oc.Lv.map((_, i) => i)));
    const dt = repetidos(W); pon(porVertices("dt", dt.length / 3, 3, dt, W));
    if (ab.length) pon(pegados(P, W, ab, tol));
    pon(porVertices("deg", dg0.length / 3, 3, dg0, W));
    /* restos: cuerpos mucho menores que el modelo. Si casi todo son trozos sueltos, el problema es otro y ya consta como aristas abiertas */
    const mi: number[] = []; for (let k = 0; k < nb; k++) if (ct[k] && Math.hypot(X[k * 6 + 3] - X[k * 6], X[k * 6 + 4] - X[k * 6 + 1], X[k * 6 + 5] - X[k * 6 + 2]) < mini) mi.push(k);
    if (mi.length && mi.length * 2 <= nb) pon(deCuerpos("mi", mi, mi.length));
    return { D, par: oc.par, una: v.una, tol, mini };
  }
}
