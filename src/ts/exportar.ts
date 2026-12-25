/* Exportación a STL, OBJ, PLY, 3MF y GLB. Se ejecuta en el Worker para no parar la página.
   Los formatos de texto se escriben por trozos: así una malla de millones de triángulos no se guarda entera en memoria como texto. */
namespace Exportar {
  export type Formato = "stl" | "obj" | "ply" | "3mf" | "glb";
  export type Terna = [number, number, number];
  export interface Pieza {
    nombre: string;
    /** 9 números por triángulo, en milímetros */
    P: Float32Array;
    /** vértice único de cada esquina; null si la malla es demasiado grande y no se calculó */
    W: Uint32Array | null;
    /** normales empaquetadas, 4 bytes por esquina; solo hacen falta en GLB */
    N: Int8Array | null;
    /** colores RGBA por esquina; solo hacen falta en GLB */
    C: Uint8Array | null;
    /** color visible, de 0 a 1 */
    color: Terna;
    /** color y opacidad del material */
    col: number[];
    metal: number;
    rug: number;
  }
  export interface Archivo { b: Blob; ext: string }
  export type Aviso = (texto: string, parte: number) => void;
  interface Malla { V: Float32Array; I: Uint32Array }
  type Bytes = Uint8Array<ArrayBuffer>;

  const cod = new TextEncoder();
  const num = (x: number): number => Math.round(x * 1e5) / 1e5 || 0;
  const xml = (s: string): string => s.replace(/[&<>"\u0000-\u001f]/g, c => c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === '"' ? "&quot;" : " ");
  const linea = (s: string): string => s.replace(/[\r\n]+/g, " ").trim() || "Pieza";
  const hex = (c: Terna): string => "#" + c.map(x => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();

  /** Une las esquinas que tienen exactamente las mismas coordenadas */
  export function une(P: Float32Array): Uint32Array {
    const n = P.length / 3, B = new Int32Array(P.buffer, P.byteOffset, P.length), W = new Uint32Array(n), K = new Uint32Array(n);
    let t = 1024; while (t < n * 1.5) t *= 2;
    const H = new Int32Array(t).fill(-1); let nv = 0;
    /* −0 y 0 son el mismo punto */
    const bit = (i: number): number => B[i] === -2147483648 ? 0 : B[i];
    for (let i = 0; i < n; i++) {
      const x = bit(i * 3), y = bit(i * 3 + 1), z = bit(i * 3 + 2);
      let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791); h = (h ^ h >>> 15) & t - 1;
      for (;;) {
        const e = H[h];
        if (e < 0) { H[h] = nv; K[nv] = i; W[i] = nv++; break; }
        const j = K[e] * 3;
        if (bit(j) === x && bit(j + 1) === y && bit(j + 2) === z) { W[i] = e; break; }
        h = h + 1 & t - 1;
      }
    }
    return W;
  }
  function indexa(p: Pieza): Malla {
    const I = p.W || une(p.P); let nv = 0;
    for (let i = 0; i < I.length; i++) if (I[i] >= nv) nv = I[i] + 1;
    const V = new Float32Array(nv * 3);
    for (let i = 0; i < I.length; i++) { const w = I[i] * 3; V[w] = p.P[i * 3]; V[w + 1] = p.P[i * 3 + 1]; V[w + 2] = p.P[i * 3 + 2]; }
    return { V, I };
  }
  function normal(P: Float32Array, i: number): Terna {
    const a = P[i + 3] - P[i], b = P[i + 4] - P[i + 1], c = P[i + 5] - P[i + 2], d = P[i + 6] - P[i], e = P[i + 7] - P[i + 1], f = P[i + 8] - P[i + 2];
    const x = b * f - c * e, y = c * d - a * f, z = a * e - b * d, l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  }

  /* ---------- ZIP ---------- */
  const CRC = (() => { const T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; T[n] = c >>> 0; } return T; })();
  /** Lee un flujo en memoria. Response.blob() no sirve: con poco espacio en disco Chrome corta el flujo y el archivo se pierde */
  async function junta(r: ReadableStream<Bytes>): Promise<Blob> {
    const L: Bytes[] = [], l = r.getReader();
    for (;;) { const { done, value } = await l.read(); if (done) return new Blob(L); L.push(value); }
  }
  class Zip {
    private L: BlobPart[] = []; private C: BlobPart[] = []; private o = 0; private n = 0;
    async mete(nombre: string, trozos: Iterable<string>): Promise<void> {
      const cs = new CompressionStream("deflate-raw"), w = cs.writable.getWriter(), sal = junta(cs.readable);
      let c = ~0, tam = 0;
      for (const t of trozos) { const u = cod.encode(t); for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ c >>> 8; tam += u.length; await w.write(u); }
      await w.close(); const z = await sal; c = ~c >>> 0;
      if (tam > 4e9 || this.o + z.size > 4e9) throw Error("el archivo pasaría de 4 GB. Reduce la malla.");
      const nb = cod.encode(nombre), h = new DataView(new ArrayBuffer(30)), d = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 8, true); h.setUint16(12, 33, true); h.setUint32(14, c, true); h.setUint32(18, z.size, true); h.setUint32(22, tam, true); h.setUint16(26, nb.length, true);
      d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(10, 8, true); d.setUint16(14, 33, true); d.setUint32(16, c, true); d.setUint32(20, z.size, true); d.setUint32(24, tam, true); d.setUint16(28, nb.length, true); d.setUint32(42, this.o, true);
      this.L.push(h.buffer, nb, z); this.C.push(d.buffer, nb); this.o += 30 + nb.length + z.size; this.n++;
    }
    fin(): Blob {
      const c = new Blob(this.C), e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(8, this.n, true); e.setUint16(10, this.n, true); e.setUint32(12, c.size, true); e.setUint32(16, this.o, true);
      return new Blob([...this.L, c, e.buffer]);
    }
  }
  /** Reparte en trozos el texto de n elementos */
  function* serie(n: number, uno: (i: number) => string): Generator<string> {
    let q: string[] = [];
    for (let i = 0; i < n; i++) { q.push(uno(i)); if (q.length >= 16384) { yield q.join(""); q = []; } }
    if (q.length) yield q.join("");
  }

  /* ---------- Formatos ---------- */
  function stl(L: Pieza[], paso: (n: number) => void): Blob {
    const t = L.reduce((s, p) => s + p.P.length / 9, 0), B = new ArrayBuffer(84 + 50 * t), d = new DataView(B); d.setUint32(80, t, true); let o = 84;
    for (const p of L) for (let i = 0; i < p.P.length; i += 9) {
      const m = normal(p.P, i); for (let c = 0; c < 3; c++) d.setFloat32(o + c * 4, m[c], true); for (let c = 0; c < 9; c++) d.setFloat32(o + 12 + c * 4, p.P[i + c], true); o += 50;
      if (i % 1800000 === 0) paso(i / 9);
    }
    return new Blob([B]);
  }
  async function obj(L: Pieza[], n: string, paso: (n: number) => void): Promise<Blob> {
    const z = new Zip(), mt: string[] = [];
    await z.mete(n + ".obj", (function* () {
      yield "mtllib " + n + ".mtl\n"; let v = 1, h = 0;
      for (const [k, p] of L.entries()) {
        const { V, I } = indexa(p); mt.push(`newmtl m${k}\nKd ${p.color.map(x => x.toFixed(4)).join(" ")}\nd ${p.col[3]}\n`);
        yield `o ${linea(p.nombre)}\nusemtl m${k}\n`;
        for (const t of serie(V.length / 3, i => "v " + num(V[i * 3]) + " " + num(V[i * 3 + 1]) + " " + num(V[i * 3 + 2]) + "\n")) { paso(h); yield t; }
        let c = 0; for (const t of serie(I.length / 3, i => "f " + (I[i * 3] + v) + " " + (I[i * 3 + 1] + v) + " " + (I[i * 3 + 2] + v) + "\n")) { c += 16384; paso(h + Math.min(c, I.length / 3)); yield t; }
        v += V.length / 3; h += I.length / 3;
      }
    })());
    await z.mete(n + ".mtl", [mt.join("\n")]); return z.fin();
  }
  function ply(L: Pieza[], paso: (n: number) => void): Blob {
    const X = L.map(indexa), nv = X.reduce((s, x) => s + x.V.length / 3, 0), nt = X.reduce((s, x) => s + x.I.length / 3, 0);
    const h = cod.encode(`ply\nformat binary_little_endian 1.0\nelement vertex ${nv}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face ${nt}\nproperty list uchar int vertex_indices\nend_header\n`);
    const B = new ArrayBuffer(nv * 15 + nt * 13), d = new DataView(B); let o = 0, z = 0;
    X.forEach((x, k) => { const c = L[k].color.map(q => Math.round(q * 255)); for (let i = 0; i < x.V.length; i += 3) { for (let q = 0; q < 3; q++) d.setFloat32(o + q * 4, x.V[i + q], true); for (let q = 0; q < 3; q++) d.setUint8(o + 12 + q, c[q]); o += 15; } });
    paso(nt / 2);
    for (const x of X) { for (let i = 0; i < x.I.length; i += 3) { d.setUint8(o, 3); for (let q = 0; q < 3; q++) d.setInt32(o + 1 + q * 4, x.I[i + q] + z, true); o += 13; } z += x.V.length / 3; }
    return new Blob([h, B]);
  }
  async function tmf(L: Pieza[], n: string, paso: (n: number) => void): Promise<Blob> {
    const z = new Zip(), cab = '<?xml version="1.0" encoding="UTF-8"?>\n';
    await z.mete("[Content_Types].xml", [cab + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>']);
    await z.mete("_rels/.rels", [cab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>']);
    await z.mete("3D/3dmodel.model", (function* () {
      yield cab + '<model unit="millimeter" xml:lang="es" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<metadata name="Application">Visor 3D EXPERTOS3D</metadata>\n<resources>\n<basematerials id="1">' + L.map((p, i) => `<base name="Color ${i + 1}" displaycolor="${hex(p.color)}FF"/>`).join("") + "</basematerials>\n";
      let h = 0;
      for (const [k, p] of L.entries()) {
        const { V, I } = indexa(p);
        yield `<object id="${k + 2}" type="model" name="${xml(p.nombre)}" pid="1" pindex="${k}"><mesh><vertices>`;
        for (const t of serie(V.length / 3, i => '<vertex x="' + num(V[i * 3]) + '" y="' + num(V[i * 3 + 1]) + '" z="' + num(V[i * 3 + 2]) + '"/>')) { paso(h); yield t; }
        yield "</vertices><triangles>";
        /* el formato no admite triángulos con dos vértices iguales */
        let c = 0; for (const t of serie(I.length / 3, i => { const a = I[i * 3], b = I[i * 3 + 1], e = I[i * 3 + 2]; return a !== b && b !== e && a !== e ? '<triangle v1="' + a + '" v2="' + b + '" v3="' + e + '"/>' : ""; })) { c += 16384; paso(h + Math.min(c, I.length / 3)); yield t; }
        yield "</triangles></mesh></object>\n"; h += I.length / 3;
      }
      const u = L.length + 2;
      yield `<object id="${u}" type="model" name="${xml(n)}"><components>${L.map((_, k) => `<component objectid="${k + 2}"/>`).join("")}</components></object>\n</resources>\n<build><item objectid="${u}"/></build>\n</model>`;
    })());
    return z.fin();
  }
  /** glTF va en metros y con el eje Y hacia arriba */
  function glb(L: Pieza[], paso: (n: number) => void): Blob {
    const nodes: object[] = [], meshes: object[] = [], materials: object[] = [], accessors: object[] = [], bufferViews: object[] = [], Bs: Bytes[] = []; let o = 0, h = 0;
    const mete = (a: Float32Array<ArrayBuffer> | Bytes): number => {
      bufferViews.push({ buffer: 0, byteOffset: o, byteLength: a.byteLength, target: 34962 }); Bs.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); o += a.byteLength;
      const r = (4 - o % 4) % 4; if (r) { Bs.push(new Uint8Array(r)); o += r; } return bufferViews.length - 1;
    };
    L.forEach((p, k) => {
      const P = p.P, n = P.length / 3, V = new Float32Array(n * 3), N = new Float32Array(n * 3), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < n; i++) {
        V[i * 3] = P[i * 3] / 1000; V[i * 3 + 1] = P[i * 3 + 2] / 1000; V[i * 3 + 2] = -P[i * 3 + 1] / 1000;
        let x = 0, y = 0, z = 0, l = 0; if (p.N) { x = p.N[i * 4]; y = p.N[i * 4 + 2]; z = -p.N[i * 4 + 1]; l = Math.hypot(x, y, z); }
        if (l) { x /= l; y /= l; z /= l; } else { const m = normal(P, (i - i % 3) * 3); x = m[0]; y = m[2]; z = -m[1]; if (!x && !y && !z) y = 1; }
        N[i * 3] = x; N[i * 3 + 1] = y; N[i * 3 + 2] = z;
        for (let c = 0; c < 3; c++) { const w = V[i * 3 + c]; if (w < mn[c]) mn[c] = w; if (w > mx[c]) mx[c] = w; }
      }
      const a = accessors.length, at: Record<string, number> = { POSITION: a, NORMAL: a + 1 };
      accessors.push({ bufferView: mete(V), componentType: 5126, count: n, type: "VEC3", min: mn, max: mx }, { bufferView: mete(N), componentType: 5126, count: n, type: "VEC3" });
      if (p.C && p.C.length === n * 4) { accessors.push({ bufferView: mete(p.C.slice()), componentType: 5121, normalized: true, count: n, type: "VEC4" }); at.COLOR_0 = a + 2; }
      const c = p.col.map((x, i) => i < 3 ? Math.pow(x, 2.2) : x);
      materials.push({ name: p.nombre, pbrMetallicRoughness: { baseColorFactor: c, metallicFactor: p.metal, roughnessFactor: p.rug }, ...(c[3] < 1 ? { alphaMode: "BLEND" } : {}) });
      meshes.push({ primitives: [{ attributes: at, material: k }] }); nodes.push({ mesh: k, name: p.nombre }); h += n / 3; paso(h);
    });
    let j = JSON.stringify({ asset: { version: "2.0", generator: "Visor 3D EXPERTOS3D" }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials, accessors, bufferViews, buffers: [{ byteLength: o }] });
    let jb = cod.encode(j); if (jb.length % 4) { j += " ".repeat(4 - jb.length % 4); jb = cod.encode(j); }
    const a = new DataView(new ArrayBuffer(20)), b = new DataView(new ArrayBuffer(8));
    a.setUint32(0, 0x46546C67, true); a.setUint32(4, 2, true); a.setUint32(8, 28 + jb.length + o, true); a.setUint32(12, jb.length, true); a.setUint32(16, 0x4E4F534A, true); b.setUint32(0, o, true); b.setUint32(4, 0x004E4942, true);
    return new Blob([a.buffer, jb, b.buffer, ...Bs]);
  }

  export async function crea(f: Formato, n: string, L: Pieza[], aviso: Aviso): Promise<Archivo> {
    const t = L.reduce((s, p) => s + p.P.length / 9, 0) || 1; let u = 0;
    const paso = (k: number): void => { const a = performance.now(); if (a - u > 120) { u = a; aviso("Escribiendo los triángulos", k / t); } };
    switch (f) {
      case "stl": return { b: stl(L, paso), ext: "stl" };
      case "obj": return { b: await obj(L, n, paso), ext: "obj.zip" };
      case "ply": return { b: ply(L, paso), ext: "ply" };
      case "3mf": return { b: await tmf(L, n, paso), ext: "3mf" };
      case "glb": return { b: glb(L, paso), ext: "glb" };
    }
  }
}
