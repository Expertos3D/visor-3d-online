/* Paso de piezas entre el visor y el editor 3D. Las dos herramientas no se conocen por dentro: solo comparten este registro,
   guardado en el navegador (IndexedDB «e3d-puente»). Nada sale del dispositivo. El contrato está en docs/PUENTE.md */
namespace Puente {
  export type Destino = "editor" | "visor";
  export interface Pieza {
    nombre: string;
    /** #rrggbb */
    color: string;
    /** vértices x, y, z en milímetros, Z hacia arriba */
    v: Float32Array;
    /** tres índices por triángulo */
    t: Uint32Array;
  }
  export interface Envio {
    v: 1;
    id: string;
    de: Destino;
    nombre: string;
    unidad: "mm";
    /** Date.now(): pasada una hora ya no se usa */
    creado: number;
    piezas: Pieza[];
    /** panel que abre el visor al recibirla */
    panel?: "imprimir" | "revisar";
  }
  /** Lo que admite el editor */
  export const MAXT = 5e5, MAXP = 100;
  const HORA = 36e5;

  /* ---------- Preparar (Worker) ---------- */
  /** Une vértices como lo hace el editor: primero los idénticos y, si la malla no cierra, con tolerancia de 0,00001, 0,0001 y 0,001 mm.
      Devuelve null si con ninguna tolerancia queda un sólido cerrado y al derecho. */
  export function suelda(P: Float32Array): { v: Float32Array; t: Uint32Array } | null {
    for (const q of [0, 1e5, 1e4, 1e3]) { const m = indexa(P, q); if (m.t.length && cierra(m.v.length / 3, m.t) && volumen(m.v, m.t) > 0) return m; }
    return null;
  }
  function indexa(P: Float32Array, q: number): { v: Float32Array; t: Uint32Array } {
    const n = P.length / 3; let T = 1024; while (T < n * 1.5) T *= 2;
    const H = new Int32Array(T).fill(-1), K = new Float64Array(n * 3), W = new Uint32Array(n), v = new Float32Array(n * 3); let nv = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 3, x = (q ? Math.round(P[o] * q) : P[o]) + 0, y = (q ? Math.round(P[o + 1] * q) : P[o + 1]) + 0, z = (q ? Math.round(P[o + 2] * q) : P[o + 2]) + 0;
      let h = Math.imul(pica(x), 73856093) ^ Math.imul(pica(y), 19349663) ^ Math.imul(pica(z), 83492791); h = (h ^ h >>> 15) & T - 1;
      for (;;) {
        const e = H[h];
        if (e < 0) { H[h] = nv; K[nv * 3] = x; K[nv * 3 + 1] = y; K[nv * 3 + 2] = z; v[nv * 3] = P[o]; v[nv * 3 + 1] = P[o + 1]; v[nv * 3 + 2] = P[o + 2]; W[i] = nv++; break; }
        if (K[e * 3] === x && K[e * 3 + 1] === y && K[e * 3 + 2] === z) { W[i] = e; break; }
        h = h + 1 & T - 1;
      }
    }
    const t = new Uint32Array(n); let k = 0;
    for (let i = 0; i < n; i += 3) { const a = W[i], b = W[i + 1], c = W[i + 2]; if (a !== b && b !== c && a !== c) { t[k++] = a; t[k++] = b; t[k++] = c; } }
    return { v: v.slice(0, nv * 3), t: t.slice(0, k) };
  }
  const f1 = new Float32Array(1), i1 = new Int32Array(f1.buffer);
  const pica = (x: number): number => { f1[0] = x; return i1[0]; };
  /** Cada arista se recorre tantas veces en un sentido como en el otro: es lo que pide el motor de sólidos del editor */
  function cierra(nv: number, t: Uint32Array): boolean {
    let T = 1024; while (T < t.length * 1.5) T *= 2;
    const A = new Int32Array(T).fill(-1), B = new Int32Array(T), S = new Int32Array(T); let vivas = 0;
    for (let i = 0; i < t.length; i++) {
      const p = t[i], r = t[i % 3 === 2 ? i - 2 : i + 1], a = p < r ? p : r, b = p < r ? r : p, d = p < r ? 1 : -1;
      if (b >= nv) return false;
      let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663); h = (h ^ h >>> 15) & T - 1;
      while (A[h] >= 0 && (A[h] !== a || B[h] !== b)) h = h + 1 & T - 1;
      if (A[h] < 0) { A[h] = a; B[h] = b; }
      const s = S[h]; S[h] = s + d; if (!s) vivas++; else if (!S[h]) vivas--;
    }
    return !vivas;
  }
  function volumen(v: Float32Array, t: Uint32Array): number {
    const x0 = v[0], y0 = v[1], z0 = v[2]; let s = 0;
    for (let i = 0; i < t.length; i += 3) {
      const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3, ax = v[a] - x0, ay = v[a + 1] - y0, az = v[a + 2] - z0, bx = v[b] - x0, by = v[b + 1] - y0, bz = v[b + 2] - z0, cx = v[c] - x0, cy = v[c + 1] - y0, cz = v[c + 2] - z0;
      s += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    }
    return s / 6;
  }
  /** Piezas listas para el editor. malas: posición de las que no son un sólido cerrado */
  export function prepara(L: { nombre: string; color: string; P: Float32Array }[], av: (texto: string, parte: number) => void): { piezas: Pieza[]; malas: number[] } {
    const piezas: Pieza[] = [], malas: number[] = [], n = L.reduce((s, p) => s + p.P.length, 0); let h = 0;
    L.forEach((p, i) => { av("Comprobando que son sólidos cerrados", h / n); const m = suelda(p.P); if (m) piezas.push({ nombre: p.nombre, color: p.color, v: m.v, t: m.t }); else malas.push(i); h += p.P.length; });
    return { piezas, malas };
  }

  /* ---------- Guardar y leer (página) ---------- */
  export const nuevoId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function base<T>(f: (s: IDBObjectStore) => IDBRequest<T>, modo: IDBTransactionMode): Promise<T> {
    return new Promise((si, no) => {
      const r = indexedDB.open("e3d-puente", 1);
      r.onupgradeneeded = () => { r.result.createObjectStore("p"); };
      r.onerror = () => no(r.error);
      r.onblocked = () => no(Error("La base del navegador está ocupada."));
      r.onsuccess = () => {
        const d = r.result, t = d.transaction("p", modo), q = f(t.objectStore("p"));
        t.oncomplete = () => { d.close(); si(q.result); };
        t.onerror = t.onabort = () => { d.close(); no(t.error || q.error); };
      };
    });
  }
  export const guarda = (para: Destino, e: Envio): Promise<unknown> => base(s => s.put(e, para), "readwrite");
  /** Borra el envío solo si sigue siendo ese: puede haber llegado otro después */
  export const borra = async (para: Destino, id: string): Promise<void> => { const e = await base(s => s.get(para), "readonly"); if (e && e.id === id) await base(s => s.delete(para), "readwrite"); };
  export async function lee(para: Destino, id: string): Promise<Envio | null> {
    const e = await base(s => s.get(para), "readonly");
    if (!e || e.id !== id || !(Date.now() - e.creado < HORA)) return null;
    return valida(e);
  }
  /** Comprueba la forma del envío antes de usarlo */
  export function valida(e: Envio): Envio {
    const mal = (): never => { throw Error("La pieza ha llegado dañada. Envíala otra vez."); };
    if (e.v !== 1 || e.unidad !== "mm" || !Array.isArray(e.piezas) || !e.piezas.length || e.piezas.length > 1e4) mal();
    const piezas = e.piezas.map(p => {
      if (!(p.v instanceof Float32Array) || !(p.t instanceof Uint32Array) || !p.t.length || p.t.length % 3 || p.v.length % 3) mal();
      const nv = p.v.length / 3; for (let i = 0; i < p.t.length; i++) if (p.t[i] >= nv) mal();
      for (let i = 0; i < p.v.length; i++) if (!Number.isFinite(p.v[i])) mal();
      return { nombre: String(p.nombre || "Pieza").slice(0, 60), color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#9db2ce", v: p.v, t: p.t };
    });
    return { v: 1, id: e.id, de: e.de, nombre: String(e.nombre || "pieza").slice(0, 60), unidad: "mm", creado: e.creado, piezas, panel: e.panel === "revisar" ? "revisar" : "imprimir" };
  }
  /** 9 números por triángulo, como guarda las piezas el visor */
  export function sopa(p: Pieza): Float32Array { const S = new Float32Array(p.t.length * 3); for (let i = 0; i < p.t.length; i++) { const a = p.t[i] * 3; S[i * 3] = p.v[a]; S[i * 3 + 1] = p.v[a + 1]; S[i * 3 + 2] = p.v[a + 2]; } return S; }
}
