/* Reparación prudente de una malla. La malla original no se toca: se trabaja con una copia y se devuelve otra.
   Reglas: cada paso se mide y se deshace si empeora la malla; solo se cierran agujeros sencillos; lo que no se puede arreglar
   con seguridad se deja como está y se cuenta. Al final la malla se vuelve a revisar entera con Diagnostico, igual que un archivo recién abierto.
   Se ejecuta en el Worker. */
declare function topo(P: Float32Array, o: { fondo: 1 }): Reparacion.Topo;

namespace Reparacion {
  export interface Topo extends Diagnostico.Topologia { grande?: number; inf: Diagnostico.Topologia["inf"] & { vol: number; area: number; [k: string]: unknown } }
  export interface Opciones { agujeros: boolean; restos: boolean; unir: boolean }
  /** degenerados: triángulos sin superficie quitados · repetidos: copias quitadas · soldar: vértices unidos · tes: aristas partidas donde había un vértice a medio camino
      laminas: caras sin grosor pegadas a la pieza · vueltas: caras giradas · agujeros: cerrados · reves: cuerpos girados · separar: puntos de contacto separados · restos: cuerpos diminutos · unir: cuerpos fundidos */
  export type Clave = "degenerados" | "repetidos" | "soldar" | "tes" | "laminas" | "vueltas" | "agujeros" | "reves" | "separar" | "restos" | "unir";
  export type Veredicto = "sana" | "reparada" | "comprobar" | "parte" | "nada";
  export interface Resultado {
    v: Veredicto;
    /** malla nueva (sopa de triángulos). Con v = "sana" o "nada" es la original */
    P: Float32Array; C: Uint8Array | null; UV: Float32Array | null;
    pasos: { c: Clave; n: number }[];
    /** agujeros que se han dejado abiertos y por qué */
    abiertos: { grandes: number; cruzan: number; laminas: number; raros: number };
    /** triángulos añadidos, en la malla nueva; y quitados que no eran copias ni triángulos sin superficie, en la original */
    nuevos: Uint32Array; quitados: Uint32Array;
    /** partes de la superficie original: tapas añadidas y caras quitadas */
    tapas: number; fuera: number;
    /** lo máximo que se ha movido un vértice, en milímetros */
    mov: number;
    dia: Diagnostico.Resultado;
    /** topología de la malla nueva */
    T: Topo | null;
    /** motivo por el que no se han podido unir los cuerpos */
    sinUnir?: string;
  }

  const sig = (h: number): number => h % 3 === 2 ? h - 2 : h + 1, ant = (h: number): number => h % 3 === 0 ? h + 2 : h - 1;
  /** Aristas graves y avisos que este módulo sabe tratar */
  const GRAVES: Diagnostico.Codigo[] = ["ab", "nm", "inv", "iv"], ARREGLA: Diagnostico.Codigo[] = [...GRAVES, "vn", "dt", "gr", "deg"];
  /** Un agujero cuya tapa supera esta parte de la superficie no es un agujero: es una lámina abierta */
  const LAMINA = 1 / 3;

  class Grupos {
    u: Int32Array;
    constructor(n: number) { this.u = new Int32Array(n); for (let i = 0; i < n; i++) this.u[i] = i; }
    de(x: number): number { const u = this.u; while (u[x] !== x) x = u[x] = u[u[x]]; return x; }
    une(a: number, b: number): void { this.u[this.de(a)] = this.de(b); }
  }
  /** Rejilla de celdas para buscar vértices cercanos */
  class Rejilla {
    private H: Int32Array; private N: Int32Array; private z: number;
    constructor(private X: Float64Array, private B: number[], private l: number) {
      let z = 1024; while (z < B.length * 2) z *= 2; this.z = z; this.H = new Int32Array(z).fill(-1); this.N = new Int32Array(B.length);
      B.forEach((v, i) => { const k = this.k(Math.floor(X[v * 3] / l), Math.floor(X[v * 3 + 1] / l), Math.floor(X[v * 3 + 2] / l)); this.N[i] = this.H[k]; this.H[k] = i; });
    }
    private k(a: number, b: number, c: number): number { const h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); return (h ^ h >>> 15) & this.z - 1; }
    /** f recibe la posición en B de cada vértice de las 27 celdas alrededor del punto */
    cerca(x: number, y: number, z: number, f: (i: number) => void): void {
      const { X, B, l } = this, a = Math.floor(x / l), b = Math.floor(y / l), c = Math.floor(z / l);
      for (let i = a - 1; i < a + 2; i++) for (let j = b - 1; j < b + 2; j++) for (let k = c - 1; k < c + 2; k++)
        for (let q = this.H[this.k(i, j, k)]; q >= 0; q = this.N[q]) { const v = B[q] * 3; if (Math.floor(X[v] / l) === i && Math.floor(X[v + 1] / l) === j && Math.floor(X[v + 2] / l) === k) f(q); }
    }
  }
  interface Copia { X: Float64Array; nv: number; I: Int32Array; O: Int32Array; K: Uint8Array; nt: number; mov: number }
  interface Nota { ab: number; nm: number; inv: number }

  /** Malla con vértices compartidos. O: triángulo original del que viene cada uno; K: 1 si es nuevo (tapa) */
  class Malla {
    X: Float64Array; nv = 0; I: Int32Array; O: Int32Array; K: Uint8Array; nt: number; mov = 0;
    /* aristas: E arista de cada media arista; c cuántas caras tiene; l[s[e]…] sus medias aristas; R la primera; H tabla */
    E = new Int32Array(0); c = new Int32Array(0); s = new Int32Array(0); l = new Int32Array(0); ne = 0; private R = new Int32Array(0); private H = new Int32Array(0);
    constructor(P: Float32Array, W: Uint32Array) {
      const nc = W.length; this.nt = nc / 3; let nv = 0; for (let i = 0; i < nc; i++) if (W[i] >= nv) nv = W[i] + 1;
      this.nv = nv; this.X = new Float64Array(nv * 3); this.I = Int32Array.from(W); this.O = new Int32Array(this.nt); this.K = new Uint8Array(this.nt); const y = new Uint8Array(nv);
      for (let i = 0; i < nc; i++) { const v = W[i]; if (!y[v]) { y[v] = 1; for (let k = 0; k < 3; k++) this.X[v * 3 + k] = P[i * 3 + k]; } }
      for (let t = 0; t < this.nt; t++) this.O[t] = t;
    }
    copia(): Copia { const { nv, nt, mov } = this; return { X: this.X.slice(0, nv * 3), nv, I: this.I.slice(0, nt * 3), O: this.O.slice(0, nt), K: this.K.slice(0, nt), nt, mov }; }
    vuelve(g: Copia): void { Object.assign(this, g); this.aristas(); }
    vertice(x: number, y: number, z: number): number {
      if (this.nv * 3 + 3 > this.X.length) { const X = new Float64Array(Math.max(300, this.X.length * 1.5 | 0)); X.set(this.X.subarray(0, this.nv * 3)); this.X = X; }
      this.X[this.nv * 3] = x; this.X[this.nv * 3 + 1] = y; this.X[this.nv * 3 + 2] = z; return this.nv++;
    }
    pon(a: number, b: number, c: number, o: number, k: number): void {
      const t = this.nt; if (t + 1 > this.O.length) { const n = Math.max(64, this.O.length * 1.3 | 0) + 1, I = new Int32Array(n * 3), O = new Int32Array(n), K = new Uint8Array(n); I.set(this.I.subarray(0, t * 3)); O.set(this.O.subarray(0, t)); K.set(this.K.subarray(0, t)); this.I = I; this.O = O; this.K = K; }
      this.I[t * 3] = a; this.I[t * 3 + 1] = b; this.I[t * 3 + 2] = c; this.O[t] = o; this.K[t] = k; this.nt++;
    }
    quita(q: Uint8Array): number {
      const { I, O, K, nt } = this; let n = 0;
      for (let t = 0; t < nt; t++) { if (q[t]) continue; if (n !== t) { I[n * 3] = I[t * 3]; I[n * 3 + 1] = I[t * 3 + 1]; I[n * 3 + 2] = I[t * 3 + 2]; O[n] = O[t]; K[n] = K[t]; } n++; }
      this.nt = n; return nt - n;
    }
    gira(t: number): void { const x = this.I[t * 3 + 1]; this.I[t * 3 + 1] = this.I[t * 3 + 2]; this.I[t * 3 + 2] = x; }
    private k(a: number, b: number): number { const h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663); return (h ^ h >>> 13) & this.H.length - 1; }
    aristas(): void {
      const { I, nt } = this, nc = nt * 3; let z = 1024; while (z < nc * 1.4) z *= 2;
      if (this.H.length === z) this.H.fill(-1); else this.H = new Int32Array(z).fill(-1);
      const H = this.H, E = this.E = new Int32Array(nc), R = this.R = new Int32Array(nc), c = new Int32Array(nc); let ne = 0;
      for (let h = 0; h < nc; h++) {
        const p = I[h], q = I[sig(h)], a = p < q ? p : q, b = p < q ? q : p; let k = this.k(a, b);
        for (;;) { const e = H[k]; if (e < 0) { H[k] = ne; R[ne] = h; c[ne] = 1; E[h] = ne++; break; } const g = R[e], x = I[g], y = I[sig(g)]; if ((x < y ? x : y) === a && (x < y ? y : x) === b) { c[e]++; E[h] = e; break; } k = k + 1 & z - 1; }
      }
      this.ne = ne; this.c = c.subarray(0, ne); const s = this.s = new Int32Array(ne + 1), l = this.l = new Int32Array(nc); for (let e = 0; e < ne; e++) s[e + 1] = s[e] + c[e];
      const o = s.slice(0, ne); for (let h = 0; h < nc; h++) l[o[E[h]]++] = h;
    }
    /** arista entre dos vértices, o −1 */
    busca(a: number, b: number): number {
      if (a > b) { const x = a; a = b; b = x; } const { I, H, R } = this; let k = this.k(a, b);
      for (;;) { const e = H[k]; if (e < 0) return -1; const g = R[e], x = I[g], y = I[sig(g)]; if ((x < y ? x : y) === a && (x < y ? y : x) === b) return e; k = k + 1 & H.length - 1; }
    }
    nota(): Nota { let ab = 0, nm = 0, inv = 0; for (let e = 0; e < this.ne; e++) { const n = this.c[e]; if (n === 1) ab++; else if (n > 2) nm++; else if (this.I[this.l[this.s[e]]] === this.I[this.l[this.s[e] + 1]]) inv++; } return { ab, nm, inv }; }
    dist(a: number, b: number): number { const X = this.X; return Math.hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2]); }
    /** normal sin normalizar de un triángulo cualquiera: su longitud es el doble del área */
    normal(a: number, b: number, c: number): [number, number, number] {
      const X = this.X, x = X[a * 3], y = X[a * 3 + 1], z = X[a * 3 + 2], ux = X[b * 3] - x, uy = X[b * 3 + 1] - y, uz = X[b * 3 + 2] - z, vx = X[c * 3] - x, vy = X[c * 3 + 1] - y, vz = X[c * 3 + 2] - z;
      return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    }
    area(t: number): number { const I = this.I, n = this.normal(I[t * 3], I[t * 3 + 1], I[t * 3 + 2]); return Math.hypot(n[0], n[1], n[2]) / 2; }
    /** seis veces el volumen con signo que aporta un triángulo */
    vol(t: number): number { const { X, I } = this, a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; return X[a] * (X[b + 1] * X[c + 2] - X[b + 2] * X[c + 1]) + X[a + 1] * (X[b + 2] * X[c] - X[b] * X[c + 2]) + X[a + 2] * (X[b] * X[c + 1] - X[b + 1] * X[c]); }
    sopa(): Float32Array { const n = this.nt * 3, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = this.I[i] * 3; P[i * 3] = this.X[v]; P[i * 3 + 1] = this.X[v + 1]; P[i * 3 + 2] = this.X[v + 2]; } return P; }
    /** cuerpo de cada triángulo, unidos por vértices */
    cuerpos(): { D: Int32Array; n: number } { const g = new Grupos(this.nv), { I, nt } = this; for (let t = 0; t < nt; t++) { g.une(I[t * 3], I[t * 3 + 1]); g.une(I[t * 3], I[t * 3 + 2]); } const id = new Int32Array(this.nv).fill(-1), D = new Int32Array(nt); let n = 0; for (let t = 0; t < nt; t++) { const r = g.de(I[t * 3]); if (id[r] < 0) id[r] = n++; D[t] = id[r]; } return { D, n }; }
    /** Cambia el triángulo t por los que salen de insertar vértices en sus lados. S: [media arista, vértices en orden] */
    parte(t: number, S: [number, number[]][]): void {
      const I = this.I, q0 = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]], L: number[][] = [q0];
      for (const [h, V] of S) {
        let a = q0[h % 3]; const b = q0[(h + 1) % 3];
        for (const v of V) { const i = L.findIndex(q => q[0] === a && q[1] === b || q[1] === a && q[2] === b || q[2] === a && q[0] === b); if (i < 0) break; const c = L[i].find(x => x !== a && x !== b)!; L.splice(i, 1, [a, v, c], [v, b, c]); a = v; }
      }
      const o = this.O[t], k = this.K[t]; for (let i = 0; i < 3; i++) I[t * 3 + i] = L[0][i]; for (let i = 1; i < L.length; i++) this.pon(L[i][0], L[i][1], L[i][2], o, k);
    }
  }

  /* ---------- Pasos ---------- */
  /** Quita los triángulos con dos esquinas en el mismo vértice */
  function sinEsquina(m: Malla): number { const q = new Uint8Array(m.nt), I = m.I; for (let t = 0; t < m.nt; t++) if (I[t * 3] === I[t * 3 + 1] || I[t * 3 + 1] === I[t * 3 + 2] || I[t * 3] === I[t * 3 + 2]) q[t] = 1; return m.quita(q); }

  /** Une los vértices de aristas abiertas que están a menos de tol. Nunca junta los dos extremos de una arista ni vértices más lejanos que un cuarto de sus aristas */
  function suelda(m: Malla, tol: number): number {
    const { I, X } = m, L = new Float64Array(m.nv).fill(Infinity), B: number[] = [];
    for (let e = 0; e < m.ne; e++) if (m.c[e] === 1) { const h = m.l[m.s[e]], a = I[h], b = I[sig(h)], d = m.dist(a, b); for (const v of [a, b]) { if (L[v] === Infinity) B.push(v); if (d < L[v]) L[v] = d; } }
    if (B.length < 2) return 0;
    const G = new Rejilla(X, B, tol), pa: number[] = [], pb: number[] = [], pd: number[] = [];
    B.forEach((v, i) => G.cerca(X[v * 3], X[v * 3 + 1], X[v * 3 + 2], j => { if (j <= i) return; const w = B[j], d = m.dist(v, w); if (d <= tol && d <= Math.min(L[v], L[w]) / 4) { pa.push(v); pb.push(w); pd.push(d); } }));
    if (!pa.length) return 0;
    const g = new Grupos(m.nv), o = Array.from(pd.keys()).sort((i, j) => pd[i] - pd[j]); let n = 0;
    for (const i of o) { const a = g.de(pa[i]), b = g.de(pb[i]); if (a === b || m.busca(a, b) >= 0 || m.busca(pa[i], pb[i]) >= 0) continue; g.une(a, b); n++; }
    if (!n) return 0;
    /* cada grupo queda en su punto medio */
    const S = new Map<number, number[]>(); for (const v of B) { const r = g.de(v); const s = S.get(r); if (s) { s[0] += X[v * 3]; s[1] += X[v * 3 + 1]; s[2] += X[v * 3 + 2]; s[3]++; } else S.set(r, [X[v * 3], X[v * 3 + 1], X[v * 3 + 2], 1]); }
    for (const v of B) { const s = S.get(g.de(v))!; if (s[3] > 1) m.mov = Math.max(m.mov, Math.hypot(X[v * 3] - s[0] / s[3], X[v * 3 + 1] - s[1] / s[3], X[v * 3 + 2] - s[2] / s[3])); }
    for (const [r, s] of S) if (s[3] > 1) for (let k = 0; k < 3; k++) X[r * 3 + k] = s[k] / s[3];
    for (let i = 0; i < m.nt * 3; i++) I[i] = g.de(I[i]); sinEsquina(m); return n;
  }

  /** Uniones en T: una arista abierta que pasa por encima de vértices del otro borde se parte en ellos */
  function uneT(m: Malla, tol: number): number {
    const { I, X } = m, hs: number[] = [], y = new Uint8Array(m.nv), B: number[] = []; let s = 0;
    for (let e = 0; e < m.ne; e++) if (m.c[e] === 1) { const h = m.l[m.s[e]]; hs.push(h); s += m.dist(I[h], I[sig(h)]); for (const v of [I[h], I[sig(h)]]) if (!y[v]) { y[v] = 1; B.push(v); } }
    if (hs.length < 3) return 0;
    const l = Math.max(s / hs.length, tol * 2), G = new Rejilla(X, B, l), vi = new Int32Array(B.length).fill(-1), S = new Map<number, [number, number[]][]>(), abierta = (a: number, b: number): boolean => { const e = m.busca(a, b); return e >= 0 && m.c[e] === 1; }; let n = 0;
    for (const h of hs) {
      const a = I[h], b = I[sig(h)], c = I[ant(h)], ax = X[a * 3], ay = X[a * 3 + 1], az = X[a * 3 + 2], ux = X[b * 3] - ax, uy = X[b * 3 + 1] - ay, uz = X[b * 3 + 2] - az, d = Math.hypot(ux, uy, uz), k = Math.ceil(d / l), V: [number, number][] = []; if (!(d > tol * 2) || k > 2e4) continue;
      for (let i = 0; i <= k; i++) G.cerca(ax + ux * i / k, ay + uy * i / k, az + uz * i / k, j => {
        if (vi[j] === h) return; vi[j] = h; const v = B[j]; if (v === a || v === b || v === c) return; const x = X[v * 3] - ax, z = X[v * 3 + 1] - ay, w = X[v * 3 + 2] - az, f = (x * ux + z * uy + w * uz) / (d * d);
        if (f * d > tol && (1 - f) * d > tol && Math.hypot(x - ux * f, z - uy * f, w - uz * f) <= tol) V.push([f, v]);
      });
      if (!V.length) continue; V.sort((p, q) => p[0] - q[0]); const W = V.map(p => p[1]);
      /* tiene que haber otro borde que encaje */
      if (![a, ...W].some((v, i) => abierta(v, W[i] ?? b))) continue;
      const t = h / 3 | 0, q = S.get(t); if (q) q.push([h, W]); else S.set(t, [[h, W]]); n += W.length;
    }
    for (const [t, q] of S) m.parte(t, q); return n;
  }

  /** Triángulos repetidos: de las copias queda una; una pared doble entre dos cuerpos se quita entera */
  function repetidos(m: Malla): { n: number; dobles: number[] } {
    const { I, nt } = m; let z = 1024; while (z < nt * 1.5) z *= 2; const H = new Int32Array(z).fill(-1), M = new Map<number, number[]>();
    const o = (t: number): [number, number, number, number] => { let a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2]; if (b < a && b < c) { const x = a; a = b; b = c; c = x; } else if (c < a && c < b) { const x = c; c = b; b = a; a = x; } return b < c ? [a, b, c, 1] : [a, c, b, -1]; };
    for (let t = 0; t < nt; t++) { const [a, b, c] = o(t); let k = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791); k = (k ^ k >>> 14) & z - 1; for (;;) { const q = H[k]; if (q < 0) { H[k] = t; break; } const [x, y, w] = o(q); if (x === a && y === b && w === c) { const l = M.get(q); if (l) l.push(t); else M.set(q, [q, t]); break; } k = k + 1 & z - 1; } }
    if (!M.size) return { n: 0, dobles: [] };
    const q = new Uint8Array(nt), dob: number[][] = []; let n = 0;
    for (const L of M.values()) {
      const s = L.reduce((x, t) => x + o(t)[3], 0), par = [0, 1, 2].every(j => (m.c[m.E[L[0] * 3 + j]] - L.length) % 2 === 0);
      if (!s && par) { dob.push(L); continue; }
      const u = s < 0 ? L.find(t => o(t)[3] < 0)! : L.find(t => o(t)[3] > 0)!; for (const t of L) if (t !== u) { q[t] = 1; n++; }
    }
    /* un trozo suelto que es todo pared doble no encierra nada y también sobra, salvo que sea buena parte del modelo */
    const d: number[] = []; if (dob.length) { const { D, n: nb } = m.cuerpos(), v = new Uint8Array(nb), en = new Uint8Array(nt), a = new Float64Array(nb); let s = 0; for (const L of dob) for (const t of L) en[t] = 1; for (let t = 0; t < nt; t++) { const x = m.area(t); a[D[t]] += x; s += x; if (!en[t]) v[D[t]] = 1; } for (const L of dob) if (v[D[L[0]]] || a[D[L[0]]] < s * LAMINA) for (const t of L) { q[t] = 1; d.push(m.O[t]); } }
    m.quita(q); return { n, dobles: d };
  }

  /** Triángulos sin superficie con tres vértices distintos: se quitan sin abrir la malla */
  function agujas(m: Malla): number {
    const f = Math.fround; let n = 0;
    for (let v = 0; v < 4; v++) {
      m.aristas(); const { X } = m, q = new Uint8Array(m.nt), y = new Uint8Array(m.nt), nt = m.nt; let k = 0;
      for (let t = 0; t < nt; t++) {
        const I = m.I, p = [I[t * 3] * 3, I[t * 3 + 1] * 3, I[t * 3 + 2] * 3], u = [0, 1, 2].map(i => f(X[p[1] + i]) - f(X[p[0] + i])), w = [0, 1, 2].map(i => f(X[p[2] + i]) - f(X[p[0] + i]));
        if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-14 || y[t]) continue;
        const e = [0, 1, 2].map(j => m.E[t * 3 + j]);
        if (e.filter(x => m.c[x] & 1).length > 1) { for (const x of e) m.c[x]--; q[t] = y[t] = 1; k++; continue; }
        /* el lado largo se parte en el vértice de en medio, en el triángulo vecino */
        const L = [0, 1, 2].map(j => m.dist(I[t * 3 + j], I[t * 3 + (j + 1) % 3])), h = t * 3 + L.indexOf(Math.max(...L)), a = m.E[h]; if (m.c[a] !== 2) continue;
        const g = m.l[m.s[a]] === h ? m.l[m.s[a] + 1] : m.l[m.s[a]], r = g / 3 | 0, c = I[ant(h)], d = I[ant(g)]; if (y[r] || I[g] === I[h] || c === d || m.busca(c, d) >= 0) continue;
        m.parte(r, [[g, [c]]]); q[t] = y[t] = y[r] = 1; k++;
      }
      if (!k) break; const z = new Uint8Array(m.nt); z.set(q); m.quita(z); n += k;
    }
    m.aristas(); return n;
  }

  /** Láminas sin grosor pegadas a la pieza: aletas y paredes interiores. Solo se quitan si todas sus aristas malas quedan bien */
  function laminas(m: Malla): number {
    let n = 0;
    for (let v = 0; v < 8; v++) {
      m.aristas(); const { nt, c, E, l, s } = m; if (!c.some(x => x > 2)) break;
      const pa = new Int32Array(nt).fill(-1), Z: { L: number[]; a: number; b: Map<number, number> }[] = [], { D, n: nb } = m.cuerpos(), at = new Float64Array(nb); for (let t = 0; t < nt; t++) at[D[t]] += m.area(t);
      for (let t0 = 0; t0 < nt; t0++) {
        if (pa[t0] >= 0) continue; const L = [t0], b = new Map<number, number>(); let a = 0; pa[t0] = Z.length;
        for (let i = 0; i < L.length; i++) { const t = L[i]; a += m.area(t); for (let j = 0; j < 3; j++) { const e = E[t * 3 + j]; if (c[e] !== 2) { b.set(e, (b.get(e) || 0) + 1); continue; } for (let k = s[e]; k < s[e + 1]; k++) { const u = l[k] / 3 | 0; if (pa[u] < 0) { pa[u] = Z.length; L.push(u); } } } }
        Z.push({ L, a, b });
      }
      const q = new Uint8Array(nt); let k = 0;
      for (const z of Z.filter(z => z.b.size && z.a <= at[D[z.L[0]]] * LAMINA).sort((p, r) => p.a - r.a)) {
        let nm = 0, ok = true; for (const [e, x] of z.b) { if (c[e] > 2) nm++; if (!(c[e] & 1) || c[e] - x & 1) ok = false; } if (!ok || !nm) continue;
        for (const [e, x] of z.b) c[e] -= x; for (const t of z.L) q[t] = 1; k += z.L.length;
      }
      if (!k) break; m.quita(q); n += k;
    }
    m.aristas(); return n;
  }

  /** Trozos cerrados que no encierran nada: caras aplastadas una contra otra */
  function planas(m: Malla): number {
    const { nt, c, E, l, s } = m, y = new Uint8Array(nt), q = new Uint8Array(nt); let total = 0, n = 0; for (let t = 0; t < nt; t++) total += m.area(t);
    for (let t0 = 0; t0 < nt; t0++) {
      if (y[t0]) continue; const L = [t0]; let a = 0, v = 0, ab = false; y[t0] = 1;
      for (let i = 0; i < L.length; i++) { const t = L[i]; a += m.area(t); v += m.vol(t); for (let j = 0; j < 3; j++) { const e = E[t * 3 + j]; if (c[e] !== 2) { ab = true; continue; } for (let k = s[e]; k < s[e + 1]; k++) { const u = l[k] / 3 | 0; if (!y[u]) { y[u] = 1; L.push(u); } } } }
      if (!ab && a < total * LAMINA && Math.abs(v / 6) < 1e-5 * a ** 1.5) { for (const t of L) q[t] = 1; n += L.length; }
    }
    if (n) { m.quita(q); m.aristas(); } return n;
  }

  /** Pone de acuerdo a las caras vecinas: en cada superficie giran las menos numerosas. una[t] = 1 en las superficies de una sola cara */
  function orienta(m: Malla): { n: number; una: Uint8Array } {
    const { nt, E, c, l, s, I } = m, g = new Int8Array(nt).fill(-1), una = new Uint8Array(nt), G: number[] = [];
    for (let t0 = 0; t0 < nt; t0++) {
      if (g[t0] >= 0) continue; g[t0] = 0; const L = [t0]; let u = 0, mala = false;
      for (let i = 0; i < L.length; i++) { const t = L[i]; for (let j = 0; j < 3; j++) { const h = t * 3 + j, e = E[h]; if (c[e] !== 2) continue; const o = l[s[e]] === h ? l[s[e] + 1] : l[s[e]], w = o / 3 | 0, r = g[t] ^ (I[h] === I[o] ? 1 : 0); if (g[w] < 0) { g[w] = r; u += r; L.push(w); } else if (g[w] !== r) mala = true; } }
      if (mala) { for (const t of L) una[t] = 1; continue; } if (u) { const q = u * 2 > L.length ? 0 : 1; for (const t of L) if (g[t] === q) G.push(t); }
    }
    for (const t of G) m.gira(t); if (G.length) m.aristas(); return { n: G.length, una };
  }

  /** Cuerpos mucho menores que el modelo */
  function restos(m: Malla, mini: number): number {
    const { D, n } = m.cuerpos(), { X, I, nt } = m, B = new Float64Array(n * 6); for (let i = 0; i < n; i++) { B.fill(Infinity, i * 6, i * 6 + 3); B.fill(-Infinity, i * 6 + 3, i * 6 + 6); }
    for (let i = 0; i < nt * 3; i++) { const k = D[i / 3 | 0] * 6, v = I[i] * 3; for (let c = 0; c < 3; c++) { if (X[v + c] < B[k + c]) B[k + c] = X[v + c]; if (X[v + c] > B[k + 3 + c]) B[k + 3 + c] = X[v + c]; } }
    const p = new Uint8Array(n); let k = 0; for (let i = 0; i < n; i++) if (Math.hypot(B[i * 6 + 3] - B[i * 6], B[i * 6 + 4] - B[i * 6 + 1], B[i * 6 + 5] - B[i * 6 + 2]) < mini) { p[i] = 1; k++; }
    if (!k || k * 2 > n) return 0; const q = new Uint8Array(nt); for (let t = 0; t < nt; t++) q[t] = p[D[t]]; m.quita(q); m.aristas(); return k;
  }

  /* ---------- Agujeros ---------- */
  /** Triangula un contorno cerrado con la menor superficie, evitando astillas, pliegues y diagonales que ya existen. h: media arista de la malla en cada lado */
  function minima(m: Malla, L: number[], h: number[]): number[] | null {
    const n = L.length, W = new Float64Array(n * n), K = new Int32Array(n * n), N = h.map(x => { const t = x / 3 | 0, q = m.normal(m.I[t * 3], m.I[t * 3 + 1], m.I[t * 3 + 2]), l = Math.hypot(q[0], q[1], q[2]) || 1; return [q[0] / l, q[1] / l, q[2] / l]; });
    /* diagonales que ya son aristas de la malla: usarlas daría aristas de cuatro caras */
    const no = new Uint8Array(n * n); for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!(i === 0 && j === n - 1) && m.busca(L[i], L[j]) >= 0) no[i * n + j] = 1;
    const X = m.X, d2 = (a: number, b: number): number => { const x = X[a * 3] - X[b * 3], y = X[a * 3 + 1] - X[b * 3 + 1], z = X[a * 3 + 2] - X[b * 3 + 2]; return x * x + y * y + z * z; };
    const coste = (i: number, k: number, j: number): number => {
      const q = m.normal(L[i], L[k], L[j]), l = Math.hypot(q[0], q[1], q[2]), a = d2(L[i], L[k]), b = d2(L[k], L[j]), c = d2(L[i], L[j]), g = Math.max(a, b, c); let w = l / 2 + 1e-4 * (a + b + c); if (l < 2e-4 * g) w += 1e3 * g;
      const dobla = (x: number): void => { const p = N[x]; if (l && (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / l < -.995) w += 1e3 * g; }; if (k === i + 1) dobla(i); if (j === k + 1) dobla(k); if (i === 0 && j === n - 1) dobla(n - 1); return w;
    };
    for (let g = 2; g < n; g++) for (let i = 0; i + g < n; i++) { const j = i + g; let b = Infinity, bk = -1; if (!no[i * n + j]) for (let k = i + 1; k < j; k++) { const p = W[i * n + k] + W[k * n + j]; if (p >= b) continue; const w = p + coste(i, k, j); if (w < b) { b = w; bk = k; } } W[i * n + j] = b; K[i * n + j] = bk; }
    if (W[n - 1] === Infinity) return null; const T: number[] = [], S: [number, number][] = [[0, n - 1]]; while (S.length) { const [i, j] = S.pop()!; if (j - i < 2) continue; const k = K[i * n + j]; T.push(L[i], L[k], L[j]); S.push([i, k], [k, j]); } return T;
  }
  /** Contornos grandes: solo si son planos. Recorta orejas en el plano */
  function plano(m: Malla, L: number[]): number[] | null {
    const n = L.length, X = m.X; let nx = 0, ny = 0, nz = 0, cx = 0, cy = 0, cz = 0; for (let i = 0; i < n; i++) { const a = L[i] * 3, b = L[(i + 1) % n] * 3; nx += (X[a + 1] - X[b + 1]) * (X[a + 2] + X[b + 2]); ny += (X[a + 2] - X[b + 2]) * (X[a] + X[b]); nz += (X[a] - X[b]) * (X[a + 1] + X[b + 1]); cx += X[a] / n; cy += X[a + 1] / n; cz += X[a + 2] / n; }
    const l = Math.hypot(nx, ny, nz); if (!l) return null; nx /= l; ny /= l; nz /= l; let r = 0, d = 0; for (const v of L) { const x = X[v * 3] - cx, y = X[v * 3 + 1] - cy, z = X[v * 3 + 2] - cz; r = Math.max(r, Math.hypot(x, y, z)); d = Math.max(d, Math.abs(x * nx + y * ny + z * nz)); } if (d > r * .01) return null;
    const ex = Math.abs(nz) < .9 ? [ny, -nx, 0] : [0, nz, -ny], el = Math.hypot(ex[0], ex[1], ex[2]), e = ex.map(x => x / el), f = [ny * e[2] - nz * e[1], nz * e[0] - nx * e[2], nx * e[1] - ny * e[0]], U = L.map(v => { const x = X[v * 3] - cx, y = X[v * 3 + 1] - cy, z = X[v * 3 + 2] - cz; return [x * e[0] + y * e[1] + z * e[2], x * f[0] + y * f[1] + z * f[2]]; });
    const cr = (a: number, b: number, c: number): number => (U[b][0] - U[a][0]) * (U[c][1] - U[a][1]) - (U[b][1] - U[a][1]) * (U[c][0] - U[a][0]), sg = L.map((_, i) => (i + 1) % n), at = L.map((_, i) => (i + n - 1) % n), T: number[] = [], lm = r * r * 1e-9; let k = n, i = 0, sin = 0, laxo = false;
    while (k > 3) {
      const a = at[i], c = sg[i]; let ok = cr(a, i, c) > (laxo ? -lm : lm) && m.busca(L[a], L[c]) < 0;
      if (ok) for (let j = sg[c]; j !== a; j = sg[j]) if (cr(at[j], j, sg[j]) <= lm && cr(a, i, j) >= -lm && cr(i, c, j) >= -lm && cr(c, a, j) >= -lm) { ok = false; break; }
      if (ok) { T.push(L[a], L[i], L[c]); sg[a] = c; at[c] = a; k--; i = a; sin = 0; laxo = false; } else { i = c; if (++sin > k) { if (laxo) return null; laxo = true; sin = 0; } }
    }
    T.push(L[at[i]], L[i], L[sg[i]]); return T;
  }

  function agujeros(m: Malla, una: Uint8Array, dg: number, ab: Resultado["abiertos"]): number {
    const { I, c, s, l, ne } = m, nt0 = m.nt, H = new Int32Array(m.nv).fill(-1), N = new Int32Array(nt0 * 3), us = new Uint8Array(nt0 * 3), hs: number[] = [];
    /* el borde del agujero se recorre al contrario que la cara: de b a a */
    for (let e = 0; e < ne; e++) if (c[e] === 1) { const h = l[s[e]]; if (una[h / 3 | 0]) continue; const b = I[sig(h)]; N[h] = H[b]; H[b] = h; hs.push(h); }
    if (!hs.length) return 0; const C: { L: number[]; h: number[] }[] = [];
    for (const h0 of hs) {
      if (us[h0]) continue; const v: number[] = [], h: number[] = [], pos = new Map<number, number>(); let x = I[sig(h0)];
      for (;;) {
        let q = H[x]; while (q >= 0 && us[q]) q = N[q]; H[x] = q < 0 ? -1 : N[q]; if (q < 0) { ab.raros++; break; } us[q] = 1; pos.set(x, v.length); v.push(x); h.push(q); x = I[q];
        const p = pos.get(x); if (p !== undefined) { const L = v.splice(p), g = h.splice(p); for (const w of L) pos.delete(w); C.push({ L, h: g }); if (!v.length) break; }
      }
    }
    const { D, n: nb } = m.cuerpos(), at = new Float64Array(nb), T: { t: number; n: number; a: number; b: number }[] = []; for (let t = 0; t < nt0; t++) at[D[t]] += m.area(t);
    const lam = new Set<number>(), bo = new Int32Array(nb); /* láminas y bordes de cada cuerpo */
    for (const { L, h } of C) {
      const n = L.length, t = h[0] / 3 | 0; bo[D[t]]++; if (n < 3) { ab.raros++; continue; } if (n === 3 && h.every(x => (x / 3 | 0) === t)) { lam.add(D[t]); continue; }
      const G = n <= 500 ? minima(m, L, h) : n <= 6000 ? plano(m, L) : null; if (!G) { ab.grandes++; continue; }
      const i = m.nt; for (let k = 0; k < G.length; k += 3) m.pon(G[k], G[k + 1], G[k + 2], m.O[t], 1); let a = 0; for (let k = i; k < m.nt; k++) a += m.area(k); T.push({ t: i, n: m.nt - i, a, b: D[t] });
    }
    /* láminas abiertas: tapas demasiado grandes para la superficie que hay, o cuerpos que quedarían cerrados y sin volumen */
    const q = new Uint8Array(m.nt), fuera = (z: typeof T[0]): void => { for (let k = 0; k < z.n; k++) q[z.t + k] = 1; z.n = 0; }, gr = new Float64Array(nb), vo = new Float64Array(nb), ar = new Float64Array(nb);
    for (const z of T) if (z.a > at[z.b] * .02) gr[z.b] += z.a; for (const z of T) if (z.a > at[z.b] * .02 && gr[z.b] > at[z.b] * LAMINA) { fuera(z); lam.add(z.b); }
    for (let t = 0; t < nt0; t++) { vo[D[t]] += m.vol(t); ar[D[t]] += m.area(t); } for (const z of T) if (z.n) bo[z.b]--; for (const z of T) for (let k = 0; k < z.n; k++) { vo[z.b] += m.vol(z.t + k); ar[z.b] += m.area(z.t + k); }
    for (const z of T) if (z.n && !bo[z.b] && Math.abs(vo[z.b] / 6) < 1e-5 * ar[z.b] ** 1.5) { fuera(z); lam.add(z.b); } ab.laminas += lam.size;
    /* una tapa no puede atravesar la pieza ni otra tapa */
    if (T.some(z => z.n)) {
      m.aristas(); const P = m.sopa(), F = new Float32Array(m.nt * 3), A = new Int32Array(m.nt * 3).fill(-1); for (let t = 0; t < m.nt; t++) { const o = m.normal(m.I[t * 3], m.I[t * 3 + 1], m.I[t * 3 + 2]), w = Math.hypot(o[0], o[1], o[2]); if (w > 1e-14) for (let k = 0; k < 3; k++) F[t * 3 + k] = o[k] / w; }
      for (let e = 0; e < m.ne; e++) if (m.c[e] === 2) { const x = m.l[m.s[e]], y = m.l[m.s[e] + 1]; A[x] = y; A[y] = x; }
      const R = arbol(P), pasa = atraviesa(P, F, A, dg * 1e-5), mn = (i: number, k: number): number => Math.min(P[i + k], P[i + 3 + k], P[i + 6 + k]), mx = (i: number, k: number): number => Math.max(P[i + k], P[i + 3 + k], P[i + 6 + k]);
      for (const z of T.slice().sort((a, b) => b.a - a.a)) { let mal = false; for (let k = 0; k < z.n && !mal; k++) { const t = z.t + k, i = t * 9; R.caja(mn(i, 0), mn(i, 1), mn(i, 2), mx(i, 0), mx(i, 1), mx(i, 2), u => { if (!mal && u !== t && !q[u] && (pasa(t, u) || pasa(u, t))) mal = true; }); } if (mal) { fuera(z); ab.cruzan++; } }
    }
    m.quita(q); m.aristas(); return T.filter(z => z.n).length;
  }

  /* ---------- Aristas de varias caras, sentido de los cuerpos y contactos ---------- */
  /** Pareja de cada media arista. En las de más de dos caras se emparejan las que encierran el mismo material; −1: arista abierta, −2: no se puede decidir */
  function parejas(m: Malla): Int32Array {
    const { I, X, c, s, l } = m, Q = new Int32Array(m.nt * 3).fill(-1);
    for (let e = 0; e < m.ne; e++) {
      const n = c[e], i0 = s[e]; if (n < 2) continue; if (n === 2) { Q[l[i0]] = l[i0 + 1]; Q[l[i0 + 1]] = l[i0]; continue; }
      const h0 = l[i0], a = Math.min(I[h0], I[sig(h0)]), b = Math.max(I[h0], I[sig(h0)]), u = [0, 1, 2].map(k => X[b * 3 + k] - X[a * 3 + k]), d = Math.hypot(u[0], u[1], u[2]) || 1; for (let k = 0; k < 3; k++) u[k] /= d;
      const x = Math.abs(u[2]) < .9 ? [-u[1], u[0], 0] : [0, -u[2], u[1]], xl = Math.hypot(x[0], x[1], x[2]); for (let k = 0; k < 3; k++) x[k] /= xl; const y = [u[1] * x[2] - u[2] * x[1], u[2] * x[0] - u[0] * x[2], u[0] * x[1] - u[1] * x[0]];
      const L = Array.from(l.subarray(i0, i0 + n), h => { const v = I[ant(h)], w = [0, 1, 2].map(k => X[v * 3 + k] - X[a * 3 + k]); return { h, s: I[h] === a ? 1 : -1, g: Math.round(Math.atan2(w[0] * y[0] + w[1] * y[1] + w[2] * y[2], w[0] * x[0] + w[1] * x[1] + w[2] * x[2]) * 1e6) }; }).sort((p, q) => p.g - q.g || q.s - p.s);
      const us = new Uint8Array(n), pon = (i: number, j: number): void => { us[i] = us[j] = 1; Q[L[i].h] = L[j].h; Q[L[j].h] = L[i].h; };
      for (let v = 0; v < n; v++) { let k = 0; for (let i = 0; i < n; i++) { if (us[i] || L[i].s < 0) continue; let j = (i - 1 + n) % n; while (us[j] && j !== i) j = (j - 1 + n) % n; if (j !== i && L[j].s < 0) { pon(i, j); k++; } } if (!k) break; }
      /* si no cuadran, no se toca la arista: todas sus caras siguen juntas */
      if (us.some(x => !x)) for (const z of L) Q[z.h] = -2;
    }
    return Q;
  }
  /** Piezas enteras sin grosor (dos caras iguales, espalda con espalda): no se tocan. Devuelve cuántas hay */
  function sinGrosor(m: Malla, Q: Int32Array): number {
    const { D, n } = m.cuerpos(), V = new Float64Array(n), A = new Float64Array(n), y = new Uint8Array(n); for (let t = 0; t < m.nt; t++) { V[D[t]] += m.vol(t) / 6; A[D[t]] += m.area(t); } let k = 0;
    for (let h = 0; h < m.nt * 3; h++) { const d = D[h / 3 | 0]; if (m.c[m.E[h]] > 2 && Math.abs(V[d]) < 1e-5 * A[d] ** 1.5) { Q[h] = -2; if (!y[d]) { y[d] = 1; k++; } } } return k;
  }
  /** Cuerpos del revés: se giran. Un hueco interior está dentro de otro cuerpo y mira hacia dentro: se queda como está */
  function sentido(m: Malla, Q: Int32Array, dg: number): number {
    const nt = m.nt, g = new Grupos(nt); for (let h = 0; h < nt * 3; h++) if (Q[h] >= 0) g.une(h / 3 | 0, Q[h] / 3 | 0);
    const id = new Int32Array(nt).fill(-1), D = new Int32Array(nt); let n = 0; for (let t = 0; t < nt; t++) { const r = g.de(t); if (id[r] < 0) id[r] = n++; D[t] = id[r]; }
    const V = new Float64Array(n), ab = new Uint8Array(n), T: number[][] = Array.from({ length: n }, () => []); for (let t = 0; t < nt; t++) { V[D[t]] += m.vol(t); T[D[t]].push(t); for (let j = 0; j < 3; j++) if (Q[t * 3 + j] < 0) ab[D[t]] = 1; }
    const G: number[] = []; if (n === 1) { if (!ab[0] && V[0] < 0) G.push(0); } else {
      const P = m.sopa(), R = arbol(P) as Arbol & { todos(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t0: number, f: (t: number, d: number, s: number) => void): void }, e = dg * 1e-5;
      for (let k = 0; k < n; k++) {
        if (ab[k]) continue; const L = T[k], p = Math.max(1, L.length / 32); let si = 0, no = 0;
        for (let i = 0; i < L.length; i += p) { const o = L[i | 0] * 9; let w = 0, roza = false; R.todos((P[o] + P[o + 3] + P[o + 6]) / 3, (P[o + 1] + P[o + 4] + P[o + 7]) / 3, (P[o + 2] + P[o + 5] + P[o + 8]) / 3, .3713906764, .5570860145, .7427813527, -e, (u, d, s) => { if (D[u] === k || ab[D[u]]) return; if (d < e) roza = true; w += s; }); if (!roza) (V[k] < 0 ? w <= 0 : w < 0) ? si++ : no++; }
        if (si > no) G.push(k);
      }
    }
    for (const k of G) for (const t of T[k]) m.gira(t); if (G.length) m.aristas(); return G.length;
  }
  /** Dos partes que solo se tocan en un punto o en una arista se separan unas milésimas: el STL no puede guardar ese contacto de otra forma */
  function separa(m: Malla, Q: Int32Array, dg: number): number {
    const nc = m.nt * 3, I = m.I, g = new Grupos(nc), junta = (h: number, o: number): void => { if (I[h] === I[o]) { g.une(h, o); g.une(sig(h), sig(o)); } else { g.une(h, sig(o)); g.une(sig(h), o); } };
    for (let h = 0; h < nc; h++) if (Q[h] > h) junta(h, Q[h]); for (let e = 0; e < m.ne; e++) if (m.c[e] > 2 && Q[m.l[m.s[e]]] === -2) for (let k = m.s[e] + 1; k < m.s[e + 1]; k++) junta(m.l[m.s[e]], m.l[k]);
    const un = new Int32Array(m.nv).fill(-1), va = new Set<number>(); for (let i = 0; i < nc; i++) { const v = I[i], r = g.de(i); if (un[v] < 0) un[v] = r; else if (un[v] !== r) va.add(v); }
    const nm: number[] = []; for (let e = 0; e < m.ne; e++) if (m.c[e] > 2 && Q[m.l[m.s[e]]] >= 0) nm.push(e); if (!va.size && !nm.length) return 0;
    const paso = dg * 2e-6, un1 = (a: number[]): number[] => { const l = Math.hypot(a[0], a[1], a[2]); return l ? a.map(x => x / l) : a; }; let n = 0;
    /* cada abanico tiene su vértice, un poco hacia dentro de su propio material */
    if (va.size) {
      const M = new Map<number, { v: number; n: number[]; e: number[]; l: number; C: number[] }>();
      for (let i = 0; i < nc; i++) { const v = I[i]; if (!va.has(v)) continue; const r = g.de(i); let q = M.get(r); if (!q) M.set(r, q = { v, n: [0, 0, 0], e: [0, 0, 0], l: Infinity, C: [] }); q.C.push(i); const X = m.X, b = I[sig(i)], c = I[ant(i)], u = [0, 1, 2].map(k => X[b * 3 + k] - X[v * 3 + k]), w = [0, 1, 2].map(k => X[c * 3 + k] - X[v * 3 + k]), lu = Math.hypot(u[0], u[1], u[2]), lw = Math.hypot(w[0], w[1], w[2]); if (!lu || !lw) continue; q.l = Math.min(q.l, lu, lw); const f = un1(m.normal(v, b, c)), a = Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / lu / lw))); for (let k = 0; k < 3; k++) { q.n[k] += f[k] * a; q.e[k] += u[k] / lu + w[k] / lw; } }
      const pr = new Set<number>();
      for (const q of M.values()) { const a = un1(q.n), b = un1(q.e), d = un1([0, 1, 2].map(k => -a[k] + b[k] / 2)), l = Math.min(paso, q.l * .2), X = m.X, x = X[q.v * 3] + d[0] * l, y = X[q.v * 3 + 1] + d[1] * l, z = X[q.v * 3 + 2] + d[2] * l; m.mov = Math.max(m.mov, l); let w = q.v; if (pr.has(w)) w = m.vertice(x, y, z); else { pr.add(w); (q as { p?: number[] }).p = [x, y, z]; } for (const i of q.C) m.I[i] = w; }
      for (const q of M.values()) { const p = (q as { p?: number[] }).p; if (p) for (let k = 0; k < 3; k++) m.X[q.v * 3 + k] = p[k]; } n += va.size;
    }
    /* la arista sigue compartida si sus extremos no se han podido separar: cada pareja recibe su propio punto medio */
    if (nm.length) {
      const S = new Map<number, [number, number[]][]>(), J = m.I; let k = 0;
      for (const e of nm) {
        const ya = new Map<string, number>(), L: [number, number][] = []; for (let i = m.s[e]; i < m.s[e + 1]; i++) { const h = m.l[i], o = Q[h]; if (o > h) L.push([h, o]); }
        for (const [h] of L) { const c = Math.min(J[h], J[sig(h)]) + "," + Math.max(J[h], J[sig(h)]); ya.set(c, (ya.get(c) || 0) + 1); }
        for (const [h, o] of L) {
          const a = J[h], b = J[sig(h)]; if (ya.get(Math.min(a, b) + "," + Math.max(a, b))! < 2) continue; const f = un1(m.normal(a, b, J[ant(h)])), w = un1(m.normal(J[o], J[sig(o)], J[ant(o)])), d = un1([0, 1, 2].map(i => -f[i] - w[i])), l = Math.min(paso, m.dist(a, b) * .2), X = m.X;
          const v = m.vertice(...[0, 1, 2].map(i => (X[a * 3 + i] + X[b * 3 + i]) / 2 + d[i] * l) as [number, number, number]); m.mov = Math.max(m.mov, l); for (const q of [h, o]) { const t = q / 3 | 0, z = S.get(t); if (z) z.push([q, [v]]); else S.set(t, [[q, [v]]]); } k++;
        }
      }
      for (const [t, z] of S) m.parte(t, z); n += k;
    }
    m.aristas(); return n;
  }

  /* ---------- Reparación completa ---------- */
  const areaDe3 = (Q: Float32Array, t: number): number => { const i = t * 9, ux = Q[i + 3] - Q[i], uy = Q[i + 4] - Q[i + 1], uz = Q[i + 5] - Q[i + 2], vx = Q[i + 6] - Q[i], vy = Q[i + 7] - Q[i + 1], vz = Q[i + 8] - Q[i + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; };
  interface Nucleo { m: Malla; pasos: Map<Clave, number>; ab: Resultado["abiertos"]; areaFuera: number; fuera: Set<number> }
  const suma = (n: Nota): number => n.ab + n.nm + n.inv;
  function nucleo(P: Float32Array, W: Uint32Array, o: Opciones, dg: number, mini: number, aviso: Diagnostico.Aviso): Nucleo {
    const m = new Malla(P, W), pasos = new Map<Clave, number>(), ab = { grandes: 0, cruzan: 0, laminas: 0, raros: 0 }, fuera = new Set<number>(), area0 = (t: number): number => areaDe3(P, t); let areaFuera = 0;
    /* hace un paso; si la malla queda peor, lo deshace */
    const paso = (c: Clave, f: () => number, mejora = false, quita = false): number => {
      const g = m.copia(), a = suma(m.nota()), n = f(); if (!n) { if (m.nt !== g.nt || m.nv !== g.nv) m.vuelve(g); return 0; } m.aristas(); const b = suma(m.nota()); if (mejora ? b >= a : b > a) { m.vuelve(g); return 0; }
      if (quita) { const s = new Uint8Array(P.length / 9); for (let t = 0; t < m.nt; t++) s[m.O[t]] = 1; for (let t = 0; t < g.nt; t++) if (!s[g.O[t]] && !fuera.has(g.O[t])) { fuera.add(g.O[t]); areaFuera += area0(g.O[t]); } }
      pasos.set(c, (pasos.get(c) || 0) + n); return n;
    };
    m.aristas(); paso("degenerados", () => sinEsquina(m)); let una: Uint8Array = new Uint8Array(m.nt);
    for (let v = 0; v < 3; v++) {
      const a = JSON.stringify([m.nt, m.nota()]); aviso("Uniendo vértices", .05 + v * .2);
      for (const tol of [1e-6, 1e-5, 1e-4]) if (m.nota().ab) paso("soldar", () => suelda(m, dg * tol), true); for (const tol of [1e-6, 1e-5, 1e-4]) if (m.nota().ab) paso("tes", () => uneT(m, dg * tol), true);
      aviso("Quitando copias y láminas", .1 + v * .2); { const g = m.copia(), x = suma(m.nota()), r = repetidos(m), d = r.dobles.length; if (r.n || d) { m.aristas(); if (suma(m.nota()) > x) m.vuelve(g); else { if (r.n) pasos.set("repetidos", (pasos.get("repetidos") || 0) + r.n); if (d) pasos.set("laminas", (pasos.get("laminas") || 0) + d); for (const t of r.dobles) if (!fuera.has(t)) { fuera.add(t); areaFuera += area0(t); } } } }
      paso("degenerados", () => agujas(m)); paso("laminas", () => laminas(m), true, true); if (!v) paso("laminas", () => planas(m), false, true);
      if (o.restos && !v) paso("restos", () => restos(m, mini), false, true);
      { const q = orienta(m); una = q.una; if (q.n) pasos.set("vueltas", (pasos.get("vueltas") || 0) + q.n); }
      if (o.agujeros) { aviso("Cerrando agujeros", .15 + v * .2); ab.grandes = ab.cruzan = ab.laminas = ab.raros = 0; paso("agujeros", () => agujeros(m, una, dg, ab), true); }
      if (JSON.stringify([m.nt, m.nota()]) === a) break;
    }
    aviso("Orientando los cuerpos", .65); let Q = parejas(m); const r = sentido(m, Q, dg); if (r) { pasos.set("reves", r); Q = parejas(m); } ab.laminas += sinGrosor(m, Q);
    { const g = m.copia(), x = suma(m.nota()), n = separa(m, Q, dg); if (n) { if (suma(m.nota()) > x) m.vuelve(g); else pasos.set("separar", n); } }
    return { m, pasos, ab, areaFuera, fuera };
  }

  /** Colores y texturas de la malla nueva: cada esquina toma el valor que tenía ese punto en el triángulo original */
  function atributos(P0: Float32Array, P: Float32Array, O: Int32Array, C: Uint8Array | null, UV: Float32Array | null): { C: Uint8Array | null; UV: Float32Array | null } {
    if (!C && !UV) return { C: null, UV: null }; const n = P.length / 3, c = C && new Uint8Array(n * 4), v = UV && new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const o = O[i / 3 | 0], p = o * 9, ax = P0[p], ay = P0[p + 1], az = P0[p + 2], ux = P0[p + 3] - ax, uy = P0[p + 4] - ay, uz = P0[p + 5] - az, wx = P0[p + 6] - ax, wy = P0[p + 7] - ay, wz = P0[p + 8] - az, x = P[i * 3] - ax, y = P[i * 3 + 1] - ay, z = P[i * 3 + 2] - az;
      const a = ux * ux + uy * uy + uz * uz, b = ux * wx + uy * wy + uz * wz, d = wx * wx + wy * wy + wz * wz, e = x * ux + y * uy + z * uz, f = x * wx + y * wy + z * wz, D = a * d - b * b; let s = 0, t = 0; if (D > 0) { s = Math.max(0, Math.min(1, (e * d - f * b) / D)); t = Math.max(0, Math.min(1, (f * a - e * b) / D)); if (s + t > 1) { const k = s + t; s /= k; t /= k; } }
      const g = 1 - s - t; if (c) for (let k = 0; k < 4; k++) c[i * 4 + k] = Math.round(C![o * 12 + k] * g + C![o * 12 + 4 + k] * s + C![o * 12 + 8 + k] * t); if (v) for (let k = 0; k < 2; k++) v[i * 2 + k] = UV![o * 6 + k] * g + UV![o * 6 + 2 + k] * s + UV![o * 6 + 4 + k] * t;
    }
    return { C: c, UV: v };
  }

  /* ---------- Unión de cuerpos con Manifold ---------- */
  export interface Pieza { status(): string; getMesh(): { numProp: number; vertProperties: Float32Array; triVerts: Uint32Array }; delete(): void }
  export interface Manifold { Manifold: { new(m: unknown): Pieza; union(L: Pieza[]): Pieza }; Mesh: new (o: { numProp: number; vertProperties: Float32Array; triVerts: Uint32Array }) => unknown }
  /** Funde los cuerpos que se cruzan o están dentro de otro, cada uno con sus huecos. Los demás triángulos no cambian */
  function unir(P: Float32Array, T: Topo, M: Manifold): { P: Float32Array; O: Int32Array; n: number } | null {
    const { D, Lc, Bd } = T.x.oc, nt = P.length / 9, nb = D.reduce((a, k) => Math.max(a, k + 1), 0), V = new Float64Array(nb), pr = new Int32Array(nb).fill(-1), S = new Set<number>();
    for (let t = 0, i = 0; t < nt; t++, i += 9) { const k = D[t]; if (k < 0) continue; if (pr[k] < 0) pr[k] = t; V[k] += P[i] * (P[i + 4] * P[i + 8] - P[i + 5] * P[i + 7]) + P[i + 1] * (P[i + 5] * P[i + 6] - P[i + 3] * P[i + 8]) + P[i + 2] * (P[i + 3] * P[i + 7] - P[i + 4] * P[i + 6]); }
    for (const t of Lc) S.add(D[t]); for (const k of Bd) S.add(k); if (!S.size) return null;
    const R = arbol(P) as Arbol & { todos(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, t0: number, f: (t: number, d: number, s: number) => void): void };
    /* cuerpos que envuelven a k, del menor al mayor */
    const fuera = (k: number): number[] => { const i = pr[k] * 9, w = new Map<number, number>(); R.todos((P[i] + P[i + 3] + P[i + 6]) / 3, (P[i + 1] + P[i + 4] + P[i + 7]) / 3, (P[i + 2] + P[i + 5] + P[i + 8]) / 3, .3713906764, .5570860145, .7427813527, 0, (u, _d, s) => { if (D[u] !== k && D[u] >= 0) w.set(D[u], (w.get(D[u]) || 0) + s); }); return [...w].filter(x => x[1] > 0 && V[x[0]] > 0).map(x => x[0]).sort((a, b) => V[a] - V[b]); };
    for (const k of Bd) { const f = fuera(k)[0]; if (f !== undefined) S.add(f); }
    const due = new Map<number, number>(); for (let k = 0; k < nb; k++) if (V[k] < 0 && !S.has(k)) { const f = fuera(k)[0]; if (f !== undefined && S.has(f)) { due.set(k, f); } } for (const k of S) if (V[k] <= 0) return null; /* un hueco que cruza la pared de otro cuerpo no se puede fundir */
    const L = new Map<number, number[]>(); let resto = 0; for (let t = 0; t < nt; t++) { const k = due.get(D[t]) ?? D[t]; if (!S.has(k)) { resto++; continue; } const l = L.get(k); if (l) l.push(t); else L.set(k, [t]); }
    const A: Pieza[] = []; let r: Pieza | null = null;
    try {
      for (const l of L.values()) { const ix = new Map<number, number>(), v: number[] = [], q = new Uint32Array(l.length * 3); l.forEach((t, i) => { for (let j = 0; j < 3; j++) { const w = T.W[t * 3 + j]; let x = ix.get(w); if (x === undefined) { ix.set(w, x = ix.size); v.push(P[t * 9 + j * 3], P[t * 9 + j * 3 + 1], P[t * 9 + j * 3 + 2]); } q[i * 3 + j] = x; } }); const p = new M.Manifold(new M.Mesh({ numProp: 3, vertProperties: Float32Array.from(v), triVerts: q })); A.push(p); if (p.status() !== "NoError") return null; }
      r = M.Manifold.union(A); if (r.status() !== "NoError") return null; const g = r.getMesh(), n = g.triVerts.length / 3; if (!n) return null; const N = new Float32Array((resto + n) * 9), O = new Int32Array(resto + n).fill(-1); let k = 0;
      for (let t = 0; t < nt; t++) if (!S.has(due.get(D[t]) ?? D[t])) { N.set(P.subarray(t * 9, t * 9 + 9), k * 9); O[k++] = t; } for (let i = 0; i < n * 3; i++) { const v = g.triVerts[i] * g.numProp; for (let c = 0; c < 3; c++) N[(k * 3 + i) * 3 + c] = g.vertProperties[v + c]; } return { P: N, O, n: L.size };
    } finally { for (const p of A) p.delete(); if (r) r.delete(); }
  }

  /** Repara una copia de P y dice con franqueza cómo ha quedado. antes: revisión de la malla original */
  export async function repara(P: Float32Array, W: Uint32Array, C: Uint8Array | null, UV: Float32Array | null, antes: Diagnostico.Resultado, o: Opciones, manifold: () => Promise<Manifold>, aviso: Diagnostico.Aviso): Promise<Resultado> {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const c = i % 3; if (P[i] < mn[c]) mn[c] = P[i]; if (P[i] > mx[c]) mx[c] = P[i]; }
    const dg = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1, de = (d: Diagnostico.Resultado, c: Diagnostico.Codigo): number => (d.D.find(x => x.c === c) || { n: 0 }).n, mira: Diagnostico.Codigo[] = [...ARREGLA, ...(o.restos ? ["mi" as const] : []), ...(o.unir ? ["cr" as const] : [])], cuenta = (d: Diagnostico.Resultado, L: Diagnostico.Codigo[]): number => L.reduce((s, c) => s + de(d, c), 0);
    const nada = { P, C, UV, pasos: [], abiertos: { grandes: 0, cruzan: 0, laminas: 0, raros: 0 }, nuevos: new Uint32Array(0), quitados: new Uint32Array(0), tapas: 0, fuera: 0, mov: 0, dia: antes, T: null };
    if (!cuenta(antes, mira)) return { v: "sana", ...nada };
    const hayBase = cuenta(antes, ARREGLA) || o.restos && de(antes, "mi"); let N: Float32Array = P, O: Int32Array = Int32Array.from({ length: P.length / 9 }, (_, i) => i), K: Uint8Array = new Uint8Array(P.length / 9), n: Nucleo | null = null, pasos = new Map<Clave, number>(), mov = 0;
    if (hayBase) { n = nucleo(P, W, o, dg, antes.mini, aviso); N = n.m.sopa(); O = n.m.O.slice(0, n.m.nt); K = n.m.K.slice(0, n.m.nt); pasos = n.pasos; mov = n.m.mov; if (!N.length) return { v: "nada", ...nada }; }
    let areaT = 0; for (let t = 0; t < K.length; t++) if (K[t]) areaT += areaDe3(N, t);
    aviso("Comprobando el resultado", .75); let T = topo(N, { fondo: 1 }), dia = Diagnostico.analiza(N, T, (x, f) => aviso(x, .75 + f * .2)), sinUnir: string | undefined, fundido = false;
    if (o.unir && de(dia, "cr")) {
      if (GRAVES.some(c => de(dia, c)) || dia.una) sinUnir = "abierta"; else {
        aviso("Uniendo los cuerpos", .8); let M: Manifold | null = null; try { M = await manifold(); } catch { sinUnir = "red"; }
        if (M) { let u: ReturnType<typeof unir> = null; try { u = unir(N, T, M); } catch { u = null; } if (!u) sinUnir = "fallo"; else {
          /* el resultado se repasa: la unión puede dejar contactos en una arista o triángulos sin superficie */
          const T2 = topo(u.P, { fondo: 1 }), q = nucleo(u.P, T2.W, { agujeros: false, restos: false, unir: false }, dg, 0, () => undefined), N2 = q.m.sopa(), T3 = topo(N2, { fondo: 1 }), d3 = Diagnostico.analiza(N2, T3, () => undefined);
          if (!N2.length || GRAVES.some(c => de(d3, c)) || de(d3, "cr") >= de(dia, "cr") || de(d3, "si") > de(dia, "si")) sinUnir = "fallo"; else { const O2 = q.m.O.slice(0, q.m.nt), K2 = new Uint8Array(O2.length); O = O2.map((x, i) => { const y = u!.O[x]; if (y < 0) return -1; K2[i] = K[y]; return O[y]; }); K = K2; N = N2; T = T3; dia = d3; fundido = true; pasos.set("unir", u.n); mov = Math.max(mov, q.m.mov); }
        } }
      }
    }
    const antesG = cuenta(antes, GRAVES) + antes.una, despG = cuenta(dia, GRAVES) + dia.una, antesT = cuenta(antes, mira) + antes.una, despT = cuenta(dia, mira) + dia.una;
    if (!pasos.size || despG > antesG || despT >= antesT) return { v: "nada", ...nada, abiertos: n ? n.ab : nada.abiertos, sinUnir };
    let total = 0; for (let t = 0; t < P.length / 9; t++) total += areaDe3(P, t); const tapas = areaT / total, fuera = n ? n.areaFuera / total : 0, med = [0, 1, 2].map(k => { let a = Infinity, b = -Infinity; for (let i = k; i < N.length; i += 3) { if (N[i] < a) a = N[i]; if (N[i] > b) b = N[i]; } return Math.abs(b - a - mx[k] + mn[k]); });
    const cambia = tapas > .02 || fuera > .01 || Math.max(...med) > dg * 1e-3 || de(dia, "si") > de(antes, "si"), nuevos: number[] = []; for (let t = 0; t < K.length; t++) if (K[t]) nuevos.push(t);
    const at = fundido ? { C: null, UV: null } : atributos(P, N, O, C, UV);
    return { v: despT ? "parte" : cambia ? "comprobar" : "reparada", P: N, ...at, pasos: [...pasos].map(([c, x]) => ({ c, n: x })), abiertos: n ? n.ab : nada.abiertos, nuevos: Uint32Array.from(nuevos), quitados: n ? Uint32Array.from(n.fuera) : new Uint32Array(0), tapas, fuera, mov, dia, T, sinUnir };
  }
}
