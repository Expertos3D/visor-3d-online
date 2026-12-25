/* Informe de impresión. analiza() mide la pieza en la posición en que está (Worker) y valora() convierte esas medidas en una lista
   de avisos (página). Lo que sale de aquí son medidas del modelo y recomendaciones: nada garantiza el resultado de una impresión. */
interface Arbol {
  /** distancia al primer triángulo; con sal=1 solo cuentan las caras vistas por detrás. rayo.t: triángulo alcanzado */
  rayo: { (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t0: number, tm: number, sal: number): number; t: number };
  /** todos los cruces de un rayo: f(triángulo, distancia, +1 si sale o −1 si entra) */
  todos(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t0: number, f: (t: number, d: number, s: number) => void): void;
}
/** E: espesor en cada triángulo de S; −1 si el rayo no sale de la pieza y −2 si las dos caras no están enfrentadas */
declare function espesor(P: Float32Array, dg: number, T?: Arbol, tope?: number): { S: Float32Array; E: Float32Array; k: number };

namespace Informe {
  type V3 = [number, number, number];
  /** Límites de voladizo que se calculan de una vez, en grados desde la vertical: los mismos que ofrece el panel */
  export const ANG = [20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80];
  /** Altura de la primera capa, y también lo mínimo que debe colgar una zona para contar como suelta, en milímetros */
  export const CAPA = .2;
  /** Por debajo de esta relación entre la primera capa y el cuadrado de la altura se avisa de que hay poco apoyo. Criterio propio, no una norma */
  export const APOYO = .04;
  /** Inclinación mínima, en grados, que debe aguantar la pieza sin volcar para no avisar */
  export const VUELCO = 3;

  export interface Postura {
    /** matriz de giro por columnas, lista para transforma() */
    m: number[];
    /** medidas en esa posición: X, Y y altura */
    d: V3;
    /** superficie de la sección a la altura de la primera capa */
    capa: number;
    /** superficie de caras planas sobre la cama */
    plana: number;
    /** grados que se puede inclinar antes de volcar; negativo si el centro de masas queda fuera del apoyo */
    inc: number;
    /** por cada límite de ANG: superficie en voladizo y volumen vertical que queda debajo de ella */
    sop: number[]; vs: number[];
  }
  export interface Resultado {
    area: number; vol: number; cm: V3;
    /** la primera es la posición actual */
    pos: Postura[];
    /** zonas que empiezan en el aire: x, y, z y altura a la que se unen con el resto */
    isla: Float32Array; islas: number;
    /** superficies cerradas que encierran un hueco o un cuerpo del revés: volumen negativo */
    neg: number;
    /** espesor medido: valor y superficie de cada muestra, y proporción de la superficie que se ha podido medir */
    E: Float32Array; A: Float32Array; medida: number;
  }
  const punto = (a: ArrayLike<number>, i: number, b: V3) => a[i] * b[0] + a[i + 1] * b[1] + a[i + 2] * b[2];
  const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  /** Contorno convexo de puntos x,y en sentido antihorario */
  function contorno(Q: number[]): number[][] {
    const L: number[][] = []; for (let i = 0; i < Q.length; i += 2) L.push([Q[i], Q[i + 1]]);
    L.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const giro = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const medio = (l: number[][]) => { const r: number[][] = []; for (const p of l) { while (r.length > 1 && giro(r[r.length - 2], r[r.length - 1], p) <= 0) r.pop(); r.push(p); } r.pop(); return r; };
    return L.length < 3 ? [] : [...medio(L), ...medio(L.reverse())];
  }

  /** P: triángulos de todas las piezas; W: vértice único de cada esquina */
  export function analiza(P: Float32Array, W: Uint32Array, av: (t: string, f: number) => void): Resultado {
    const nt = P.length / 9, N = new Float32Array(nt * 3), A = new Float32Array(nt), a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
    av("Midiendo la pieza", 0);
    for (let i = 0; i < P.length; i++) { const c = i % 3; if (P[i] < a[c]) a[c] = P[i]; if (P[i] > b[c]) b[c] = P[i]; }
    const diag = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, o: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    let area = 0, vol = 0; const cm: V3 = [0, 0, 0], ca: V3 = [0, 0, 0], vt = new Float64Array(nt);
    for (let t = 0, i = 0; t < nt; t++, i += 9) {
      const ax = P[i] - o[0], ay = P[i + 1] - o[1], az = P[i + 2] - o[2], bx = P[i + 3] - o[0], by = P[i + 4] - o[1], bz = P[i + 5] - o[2], cx = P[i + 6] - o[0], cy = P[i + 7] - o[1], cz = P[i + 8] - o[2];
      const x = (by - ay) * (cz - az) - (bz - az) * (cy - ay), y = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), z = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), l = Math.hypot(x, y, z);
      if (l) { N[t * 3] = x / l; N[t * 3 + 1] = y / l; N[t * 3 + 2] = z / l; } A[t] = l / 2; area += l / 2;
      const v = vt[t] = (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6; vol += v;
      cm[0] += v * (ax + bx + cx) / 4; cm[1] += v * (ay + by + cy) / 4; cm[2] += v * (az + bz + cz) / 4;
      ca[0] += l * (ax + bx + cx) / 6; ca[1] += l * (ay + by + cy) / 6; ca[2] += l * (az + bz + cz) / 6;
    }
    /* una lámina abierta no tiene volumen: se usa el centro de la superficie */
    const firme = Math.abs(vol) > 1e-6 * area * diag; for (let k = 0; k < 3; k++) cm[k] = o[k] + (firme ? cm[k] / vol : area ? ca[k] / area : 0);

    /* ---- una posición: U es la dirección del modelo que queda hacia arriba ---- */
    const SEN = ANG.map(g => -Math.sin((g + .25) * Math.PI / 180)), K = ANG.length;
    const postura = (U: V3): Postura => {
      const e = [0, 1, 2].sort((i, j) => Math.abs(U[i]) - Math.abs(U[j]) || i - j)[0], q: V3 = [0, 0, 0]; q[e] = 1;
      let X: V3 = [q[0] - U[0] * U[e], q[1] - U[1] * U[e], q[2] - U[2] * U[e]]; const lx = Math.hypot(...X); X = [X[0] / lx, X[1] / lx, X[2] / lx]; const Y = cruz(U, X);
      let lo = Infinity, hi = -Infinity, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < P.length; i += 3) { const h = punto(P, i, U), x = punto(P, i, X), y = punto(P, i, Y); if (h < lo) lo = h; if (h > hi) hi = h; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const alto = hi - lo, tol = Math.hypot(x1 - x0, y1 - y0, alto) / 2 * .004, hc = Math.min(CAPA, alto / 2), Q: number[] = [], sop = new Array(K).fill(0), vs = new Array(K).fill(0); let capa = 0, plana = 0;
      for (let t = 0, i = 0; t < nt; t++, i += 9) {
        const h0 = punto(P, i, U) - lo, h1 = punto(P, i + 3, U) - lo, h2 = punto(P, i + 6, U) - lo, m = (h0 + h1 + h2) / 3, nz = punto(N, t * 3, U);
        if (nz < SEN[0] && m > tol) { let k = 1; while (k < K && nz < SEN[k]) k++; sop[k - 1] += A[t]; vs[k - 1] -= A[t] * nz * m; }
        if (nz < -.9995 && Math.max(h0, h1, h2) < tol) plana += A[t];
        const s0 = h0 < hc, s1 = h1 < hc, s2 = h2 < hc; if (s0 === s1 && s1 === s2 || !A[t]) continue;
        /* corte con el plano de la primera capa: el contorno deja el material a la izquierda */
        const p: number[] = [], pon = (u: number, v: number, hu: number, hv: number) => { const f = (hc - hu) / (hv - hu), ux = punto(P, u, X), uy = punto(P, u, Y); p.push(ux + (punto(P, v, X) - ux) * f, uy + (punto(P, v, Y) - uy) * f); };
        if (s0 !== s1) pon(i, i + 3, h0, h1); if (s1 !== s2) pon(i + 3, i + 6, h1, h2); if (s2 !== s0) pon(i + 6, i, h2, h0);
        const s = (p[3] - p[1]) * punto(N, t * 3, X) - (p[2] - p[0]) * punto(N, t * 3, Y) < 0 ? -1 : 1; capa += s * (p[0] * p[3] - p[1] * p[2]) / 2; Q.push(...p);
      }
      for (let k = K - 2; k >= 0; k--) { sop[k] += sop[k + 1]; vs[k] += vs[k + 1]; }
      const C = contorno(Q), cx = punto(cm, 0, X), cy = punto(cm, 0, Y), ch = Math.max(1e-9, punto(cm, 0, U) - lo); let mg = C.length > 2 ? Infinity : -Infinity;
      for (let i = 0; i < C.length; i++) { const u = C[i], v = C[(i + 1) % C.length], l = Math.hypot(v[0] - u[0], v[1] - u[1]); if (l) mg = Math.min(mg, ((v[0] - u[0]) * (cy - u[1]) - (v[1] - u[1]) * (cx - u[0])) / l); }
      return { m: [X[0], Y[0], U[0], X[1], Y[1], U[1], X[2], Y[2], U[2]], d: [x1 - x0, y1 - y0, alto], capa: Math.max(0, capa), plana, inc: Math.atan2(mg, ch) * 180 / Math.PI, sop, vs };
    };

    /* ---- otras posiciones: los seis lados y las caras planas sobre las que se puede apoyar ---- */
    const D: V3[] = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], nueva = (u: V3) => !D.some(d => d[0] * u[0] + d[1] * u[1] + d[2] * u[2] > .9995);
    {
      const G = new Float32Array(1 << 21), M = new Int32Array(1 << 21), q = (x: number) => Math.round(x * 50) + 64;
      for (let t = 0; t < nt; t++) if (A[t]) { const k = q(N[t * 3]) | q(N[t * 3 + 1]) << 7 | q(N[t * 3 + 2]) << 14; if (!G[k] || A[t] > A[M[k]]) M[k] = t; G[k] += A[t]; }
      const L: number[] = []; for (let k = 0; k < G.length; k++) if (G[k] > area * .004) L.push(k); L.sort((x, y) => G[y] - G[x]);
      const paso = Math.max(1, Math.floor(nt * 3 / 3e4)) * 3;
      for (const k of L.slice(0, 80)) {
        const t = M[k], n: V3 = [N[t * 3], N[t * 3 + 1], N[t * 3 + 2]], u: V3 = [-n[0], -n[1], -n[2]]; if (D.length > 19) break; if (!nueva(u)) continue;
        const w = punto(P, t * 9, n) + diag * .001; let apoya = 1; for (let i = 0; i < P.length; i += paso) if (punto(P, i, n) > w) { apoya = 0; break; } if (apoya) D.push(u);
      }
    }
    const pos: Postura[] = []; D.forEach((u, i) => { av("Comparando posiciones", i / D.length); const p = postura(u); if (i < 6 || p.plana) pos.push(p); });

    /* ---- espesor ---- */
    av("Midiendo el espesor de las paredes", 0); const T = arbol(P), e = espesor(P, diag, T, 4e5), ne = e.E.length, EA = new Float32Array(ne); let mide = 0, todo = 0;
    for (let t = 0, i = 0; t < ne; t++, i += 9) {
      const S = e.S, x = (S[i + 4] - S[i + 1]) * (S[i + 8] - S[i + 2]) - (S[i + 5] - S[i + 2]) * (S[i + 7] - S[i + 1]), y = (S[i + 5] - S[i + 2]) * (S[i + 6] - S[i]) - (S[i + 3] - S[i]) * (S[i + 8] - S[i + 2]), z = (S[i + 3] - S[i]) * (S[i + 7] - S[i + 1]) - (S[i + 4] - S[i + 1]) * (S[i + 6] - S[i]);
      EA[t] = Math.hypot(x, y, z) / 2 * e.k; todo += EA[t]; if (e.E[t] !== -1) mide += EA[t];
    }

    /* ---- zonas que empiezan en el aire: mínimos de altura de la superficie. Cada uno crece hacia arriba hasta unirse con otro más bajo ---- */
    av("Buscando zonas en el aire", 0);
    let nv = 0; for (let i = 0; i < W.length; i++) if (W[i] >= nv) nv = W[i] + 1;
    const z = new Float32Array(nv), usa = new Uint8Array(nv), baja = new Float32Array(nv), u = new Int32Array(nv), mn = new Int32Array(nv), vo = new Float64Array(nv), lo = a[2], alto = b[2] - a[2], tol = diag / 2 * .004, donde = new Int32Array(nv);
    for (let i = 0; i < W.length; i++) { const v = W[i]; z[v] = P[i * 3 + 2]; usa[v] = 1; donde[v] = i; baja[v] += N[(i / 3 | 0) * 3 + 2] * A[i / 3 | 0]; } for (let v = 0; v < nv; v++) u[v] = mn[v] = v;
    const raiz = (x: number) => { while (u[x] !== x) x = u[x] = u[u[x]]; return x; }, C: number[] = [], mira = (m: number, h: number) => { if (h >= CAPA && z[m] > lo + tol && baja[m] < 0) C.push(m, h); };
    const NQ = 1 << 18, cu = new Int32Array(NQ + 1), ev = new Int32Array(nt * 2), niv = new Int32Array(nt * 2), q = alto ? (NQ - 1) / alto : 0, tr = new Int32Array(nt * 3);
    for (let t = 0; t < nt; t++) { let i = W[t * 3], j = W[t * 3 + 1], k = W[t * 3 + 2], w; if (z[i] > z[j]) { w = i; i = j; j = w; } if (z[j] > z[k]) { w = j; j = k; k = w; } if (z[i] > z[j]) { w = i; i = j; j = w; } tr[t * 3] = i; tr[t * 3 + 1] = j; tr[t * 3 + 2] = k; cu[(niv[t * 2] = Math.floor((z[j] - lo) * q)) + 1]++; cu[(niv[t * 2 + 1] = Math.floor((z[k] - lo) * q)) + 1]++; }
    for (let i = 0; i < NQ; i++) cu[i + 1] += cu[i]; for (let i = 0; i < niv.length; i++) ev[cu[niv[i]]++] = i;
    for (let i = 0; i < ev.length; i++) {
      const t = ev[i] >> 1, s = ev[i] & 1, x = raiz(tr[t * 3 + s]), y = raiz(tr[t * 3 + s + 1]); if (x === y) continue;
      const vive = z[mn[x]] <= z[mn[y]] ? x : y, cae = vive === x ? y : x; mira(mn[cae], z[tr[t * 3 + s + 1]] - z[mn[cae]]); u[cae] = vive;
    }
    for (let v = 0; v < nv; v++) if (usa[v] && u[v] === v) mira(mn[v], alto); for (let t = 0; t < nt; t++) vo[raiz(W[t * 3])] += vt[t];
    let neg = 0; for (let v = 0; v < nv; v++) if (vo[v] < 0) neg++;
    /* no cuentan si justo debajo hay material: dentro de otro cuerpo o apoyada sobre él */
    const I: number[][] = [], ep = diag * 2e-6;
    for (let i = 0; i < C.length; i += 2) {
      const c = donde[C[i]] * 3, t = (c / 9 | 0) * 9, x = P[c] + ((P[t] + P[t + 3] + P[t + 6]) / 3 - P[c]) * .013, y = P[c + 1] + ((P[t + 1] + P[t + 4] + P[t + 7]) / 3 - P[c + 1]) * .013; let s = 0, cerca = Infinity;
      if (i < 8000) T.todos(x, y, P[c + 2] - ep, .0031, .0017, -1, 0, (_, d, g) => { s += g; if (d < cerca) cerca = d; });
      if (s <= 0 && cerca > CAPA) I.push([P[c], P[c + 1], P[c + 2], C[i + 1]]);
    }
    I.sort((x, y) => y[3] - x[3]);
    return { area, vol, cm, pos, isla: Float32Array.from(I.slice(0, 200).flat()), islas: I.length, neg, E: e.E, A: EA, medida: todo ? mide / todo : 0 };
  }

  /* ---------------- valoración ---------------- */
  export type Nivel = "grave" | "aviso" | "dato" | "bien" | "falta";
  export type Clave = "malla" | "cama" | "apoyo" | "voladizos" | "islas" | "paredes" | "huecos" | "restos" | "unidad" | "postura";
  export interface Fila { c: Clave; n: Nivel; /** variante del texto */ v?: string; /** cifras del texto */ x: Record<string, number>; /** la malla tiene defectos que pueden falsear la medida */ dud?: boolean }
  export interface Contexto {
    /** estado de la malla: 0 correcta, 1 con avisos, 2 con errores, −1 sin revisar */
    malla: number;
    /** aristas abiertas · caras o cuerpos vueltos · cruces o aristas de más de dos caras */
    abierta: boolean; vuelta: boolean; cruza: boolean;
    d: V3; cama: number[] | null; ang: number; em: number; resina: boolean; unidad: boolean; mini: number; reves: number;
  }
  /** 0: no cabe · 1: cabe tal cual · 2: cabe girándola 90° sobre la cama */
  export const cabe = (d: ArrayLike<number>, c: ArrayLike<number>): number => d[2] > c[2] + .01 ? 0 : d[0] <= c[0] + .01 && d[1] <= c[1] + .01 ? 1 : d[1] <= c[0] + .01 && d[0] <= c[1] + .01 ? 2 : 0;
  const lim = (ang: number) => Math.max(0, ANG.indexOf(ang));

  /** La mejor de las posiciones comparadas, o −1 si ninguna es claramente mejor que la actual */
  export function elige(r: Resultado, x: Contexto): number {
    const k = lim(x.ang), P = r.pos, a = P[0], caja = a.d[0] * a.d[1] * a.d[2] || 1, hm = Math.max(...P.map(p => p.d[2])) || 1, sabe = !x.abierta && !x.vuelta;
    const poco = (p: Postura) => p.capa < APOYO * p.d[2] ** 2, cae = (p: Postura) => sabe && p.inc < VUELCO;
    /* volumen bajo los voladizos, superficie en voladizo y altura; lo demás son castigos por no apoyar, volcar o no caber */
    const coste = (p: Postura) => p.vs[k] / caja + p.sop[k] / (r.area || 1) + .15 * p.d[2] / hm + (poco(p) ? .5 : 0) + (cae(p) ? 1 : 0) + (x.cama && !cabe(p.d, x.cama) ? 5 : 0);
    let m = 0; for (let i = 1; i < P.length; i++) if (coste(P[i]) < coste(P[m]) - 1e-9) m = i;
    if (!m || coste(P[m]) > coste(a) - .05) return -1;
    const b = P[m], menos = a.sop[k] > .02 * r.area && b.vs[k] < .7 * a.vs[k] && b.sop[k] < .8 * a.sop[k], entra = !!x.cama && !cabe(a.d, x.cama) && !!cabe(b.d, x.cama), firme = (cae(a) || poco(a)) && !cae(b) && !poco(b) && b.vs[k] <= a.vs[k] + .03 * caja;
    return menos || entra || firme ? m : -1;
  }

  export function valora(r: Resultado | null, x: Contexto): { t: "mal" | "avi" | "falta" | "bien"; F: Fila[]; mejor: number } {
    const F: Fila[] = [], pon = (c: Clave, n: Nivel, v?: string, q: Record<string, number> = {}, dud = false) => F.push({ c, n, v, x: q, ...(dud ? { dud } : {}) }), k = lim(x.ang); let mejor = -1;
    pon("malla", x.malla < 0 ? "falta" : x.malla === 2 ? "grave" : x.malla ? "aviso" : "bien");
    if (!x.cama) pon("cama", "falta");
    else { const c = cabe(x.d, x.cama), C = x.cama, d = x.d; pon("cama", c ? "bien" : "grave", c === 2 ? "gira" : undefined, { esc: Math.min(C[2] / d[2], Math.max(Math.min(C[0] / d[0], C[1] / d[1]), Math.min(C[1] / d[0], C[0] / d[1]))) }); }
    if (r) {
      const p = r.pos[0], raro = x.vuelta, s = p.sop[k], f = r.area ? s / r.area : 0;
      if (x.abierta || x.vuelta) pon("apoyo", "falta");
      else if (p.inc < VUELCO) pon("apoyo", x.resina ? "dato" : "aviso", "vuelca", { capa: p.capa, alto: p.d[2] });
      else pon("apoyo", p.capa < APOYO * p.d[2] ** 2 ? x.resina ? "dato" : "aviso" : "bien", p.capa < APOYO * p.d[2] ** 2 ? "poco" : undefined, { capa: p.capa, alto: p.d[2] });
      pon("voladizos", f >= .01 ? "aviso" : s > 0 ? "dato" : "bien", undefined, { area: s, parte: f }, raro);
      pon("islas", r.islas ? "aviso" : "bien", undefined, { n: r.islas }, raro || x.abierta);
      let fina = 0, min = Infinity; const { E, A } = r; for (let i = 0; i < E.length; i++) if (E[i] >= 0 && E[i] < x.em) fina += A[i];
      if (fina) { /* la más fina que ocupa algo de superficie, para no dar el valor de una esquina suelta */ const L: number[] = []; for (let i = 0; i < E.length; i++) if (E[i] >= 0 && E[i] < x.em) L.push(i); L.sort((i, j) => E[i] - E[j]); let q = 0; for (const i of L) { q += A[i]; min = E[i]; if (q >= fina * .01) break; } }
      if (r.medida < .5) pon("paredes", "falta"); else pon("paredes", fina > Math.max(r.area * .001, .5) ? "aviso" : "bien", undefined, { area: fina, parte: r.area ? fina / r.area : 0, min }, x.abierta || x.cruza || raro);
      const h = Math.max(0, r.neg - x.reves); if (x.abierta || x.vuelta) pon("huecos", "falta"); else pon("huecos", h ? x.resina ? "aviso" : "dato" : "bien", undefined, { n: h });
      /* en resina se suele inclinar la pieza: comparar caras planas no ayuda */
      if (!x.resina) { mejor = elige(r, x); const b = mejor < 0 ? null : r.pos[mejor], q: Record<string, number> = { n: r.pos.length }; if (b) Object.assign(q, { s0: f, s1: r.area ? b.sop[k] / r.area : 0, h0: p.d[2], h1: b.d[2], c0: p.capa, c1: b.capa }); pon("postura", b ? "dato" : "bien", undefined, q, raro); }
    } else for (const c of ["apoyo", "voladizos", "islas", "paredes", "huecos"] as Clave[]) pon(c, "falta");
    pon("restos", x.malla < 0 ? "falta" : x.mini ? "dato" : "bien", undefined, { n: x.mini }); pon("unidad", x.unidad ? "bien" : "dato");
    const hay = (n: Nivel) => F.some(f => f.n === n && f.c !== "cama");
    return { t: F.some(f => f.n === "grave") ? "mal" : hay("aviso") ? "avi" : hay("falta") ? "falta" : "bien", F, mejor };
  }
}
