// Ortak geometri yardımcıları: her şey kodla çizilir, dış model dosyası yoktur.
import * as T from '../vendor/three.min.js';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Köşeleri yumuşatılmış kutu
export function rbox(w, h, d, r = 0.05, k = 2) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new T.BoxGeometry(w, h, d, k * 2 + 1, k * 2 + 1, k * 2 + 1);
  const p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
  const snap = (x, L) => { // düzgün bölünmüş ağı kenara topla
    const u = (x / L + 0.5) * (k * 2 + 1), i = Math.round(u);
    return i <= k ? -L / 2 + (r * i) / k : L / 2 - (r * (k * 2 + 1 - i)) / k;
  };
  for (let i = 0; i < p.count; i++) {
    v.set(snap(p.getX(i), w), snap(p.getY(i), h), snap(p.getZ(i), d));
    c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
    v.sub(c);
    if (v.lengthSq() < 1e-10) v.set(n.getX(i), n.getY(i), n.getZ(i));
    v.normalize(); n.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
export const box = (w, h, d) => new T.BoxGeometry(w, h, d);
export const cyl = (r1, r2, h, s = 16, open = false) => new T.CylinderGeometry(r1, r2, h, s, 1, open);
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));

// Çok sayıda parçayı köşe renkleriyle tek çizim çağrısında toplar
export class Batch {
  constructor() { this.items = []; }
  add(geo, color, m = null, color2 = null) { this.items.push({ geo, color: new T.Color(color), color2: color2 && new T.Color(color2), m }); return this; }
  build() {
    let nv = 0, ni = 0;
    for (const { geo } of this.items) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0; const v = new T.Vector3(), nm = new T.Matrix3();
    for (const { geo, color, color2, m } of this.items) {
      const p = geo.attributes.position, n = geo.attributes.normal;
      if (color2) geo.computeBoundingBox();
      const y0 = color2 ? geo.boundingBox.min.y : 0, yh = color2 ? geo.boundingBox.max.y - y0 : 1;
      if (m) nm.getNormalMatrix(m);
      for (let i = 0; i < p.count; i++) {
        const k = (vo + i) * 3;
        v.fromBufferAttribute(p, i); const f = color2 ? (v.y - y0) / yh : 0;
        if (m) v.applyMatrix4(m); P[k] = v.x; P[k + 1] = v.y; P[k + 2] = v.z;
        v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(nm).normalize(); N[k] = v.x; N[k + 1] = v.y; N[k + 2] = v.z;
        C[k] = color2 ? lerp(color.r, color2.r, f) : color.r; C[k + 1] = color2 ? lerp(color.g, color2.g, f) : color.g; C[k + 2] = color2 ? lerp(color.b, color2.b, f) : color.b;
      }
      if (geo.index) for (let i = 0; i < geo.index.count; i++) I[io + i] = geo.index.getX(i) + vo; else for (let i = 0; i < p.count; i++) I[io + i] = i + vo;
      io += geo.index ? geo.index.count : p.count; vo += p.count;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3));
    g.setIndex(new T.BufferAttribute(I, 1)); this.items = [];
    return g;
  }
}

export const ayar = { doku: 1 }; // telefonda çizimler daha küçük tuvale yapılır, ölçüler aynı kalır
export function canvas(w, h, draw, opt = {}) {
  const c = document.createElement('canvas'), q = opt.tam ? 1 : ayar.doku, x = c.getContext('2d'); c.width = Math.round(w * q); c.height = Math.round(h * q); x.scale(c.width / w, c.height / h);
  draw(x, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = opt.data ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = opt.aniso ?? 8;
  if (opt.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...opt.repeat); }
  return t;
}
