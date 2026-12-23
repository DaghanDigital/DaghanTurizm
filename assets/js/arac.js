// Dağhan Tur araçları. Kaporta, yandan görünüş çizgisinden örülür; cam, dama şeridi ve
// yazılar gerçek araçlardaki yerlerine göre tuvale çizilir.
import * as T from '../vendor/three.min.js';
import { lerp, clamp, smooth, rbox, box, cyl, M, Batch, canvas } from './geo.js';

export const KIRMIZI = '#C21F30';
export const DALGA = { value: new T.Vector2(0, 1e6) }; // [merkez, yarıçap]: filonun farları bu daire büyüdükçe yanar
const YAZI = '"Hepta Slab", Rockwell, Georgia, serif';
const AMBLEM = new Path2D('M95.38 248.41c-1.75,-6.24 6.1,-11.41 13.44,-18.76 8.61,-8.61 12.42,-15.32 18.69,-12.13 1.71,6.31 -6.07,11.41 -13.45,18.8 -8.57,8.58 -12.47,15.38 -18.68,12.09zm37.8 -37.07c-1.7,-6.34 6.04,-11.39 13.46,-18.81 8.61,-8.61 12.45,-15.35 18.68,-12.09 1.59,5.68 -2.37,7.7 -5.23,10.55l-16.77 16.78c-3.03,3.05 -4.79,6.29 -10.14,3.57zm36.43 -36.44c-1.79,-6.24 6.09,-11.41 13.43,-18.76 8.64,-8.66 12.42,-15.31 18.67,-12.09 1.75,6.24 -6.09,11.41 -13.43,18.76 -8.58,8.58 -12.46,15.37 -18.67,12.09zm39.24 -37.81c-1.75,-6.26 6.1,-11.43 13.44,-18.78 8.61,-8.61 12.45,-15.35 18.68,-12.09 1.77,6.25 -6.09,11.42 -13.43,18.77 -8.57,8.58 -12.49,15.38 -18.69,12.1zm-132.74 -26.5c0,10.14 0.95,15.72 7.43,23.98 14.17,18.07 41.15,12.42 68.94,12.42 -2.1,3.13 -6.87,7.21 -9.81,10.17l-21.42 19.98c-3.69,3.41 -6.64,6.95 -10.33,10.36 -6.23,5.76 -28.27,25.74 -31.22,30.88 -15.1,26.42 6,52.08 26.39,52.08 17.02,0 20.58,-4.23 31.21,-14.47l41.76 -39.6c3.58,-3.59 6.73,-6.02 10.35,-9.63 3.53,-3.54 6.45,-7.47 10.89,-9.81 0,14.38 -1.79,41.01 1.41,52.12 3.57,12.37 16.99,23.54 29.99,23.54 11.78,0 18.69,-1.9 26.59,-9.81 10.16,-10.16 10.52,-22.31 10.52,-37.3l0 -48.53c-0.01,-6.04 0.75,-9.63 0.73,-14.97l-0.01 -48.55c0.11,-19.79 -15.83,-34.25 -30.69,-34.25l-131.32 0c-15.61,0 -31.4,15.8 -31.4,31.4z');

/* ---------- çizim yardımcıları ---------- */
function yol(c, pts, r) { // köşeleri yuvarlak çokgen
  const n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.beginPath(); c.moveTo(...m(pts[n - 1], pts[0]));
  for (let i = 0; i < n; i++) c.arcTo(...pts[i], ...m(pts[i], pts[(i + 1) % n]), Array.isArray(r) ? r[i] : r);
  c.closePath();
}
export function dama(c, x, y, w, h, renk = KIRMIZI, zemin = '#0c0c0e') {
  const s = h / 2; c.fillStyle = zemin; c.fillRect(x, y, w, h); c.fillStyle = renk;
  for (let i = 0; i * s < w; i++) c.fillRect(x + i * s, y + (i % 2 ? s : 0), Math.min(s, w - i * s), s);
}
function marka(c, x, y, h, { amblem = true, hiza = 'left' } = {}) { // araçtaki kırmızı yazı
  c.save(); c.font = `900 ${h}px ${YAZI}`; c.textBaseline = 'alphabetic'; c.fillStyle = KIRMIZI;
  const w = c.measureText('DAĞHAN TUR').width, a = amblem ? h * 0.95 : 0, top = w + a;
  let sx = hiza === 'center' ? x - top / 2 : hiza === 'right' ? x - top : x;
  if (amblem) { c.save(); c.translate(sx - h * 0.18, y - h * 0.92); c.scale(h / 205, h / 205); c.translate(-60, -75); c.fill(AMBLEM, 'evenodd'); c.restore(); }
  c.fillText('DAĞHAN TUR', sx + a, y); c.restore();
}

/* ---------- kaporta örgüsü ---------- */
function siluet(pts, K = 8, adim = 0.18) {
  const out = [], n = pts.length;
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const r = Math.min(p.r ?? 0.05, d(a, p) * 0.49, d(p, b) * 0.49);
    const A = { x: lerp(p.x, a.x, r / d(a, p)), y: lerp(p.y, a.y, r / d(a, p)) }, B = { x: lerp(p.x, b.x, r / d(p, b)), y: lerp(p.y, b.y, r / d(p, b)) };
    const prev = a.tag;
    for (let k = 0; k <= K; k++) {
      const t = k / K, u = 1 - t;
      out.push({ x: u * u * A.x + 2 * u * t * p.x + t * t * B.x, y: u * u * A.y + 2 * u * t * p.y + t * t * B.y, tag: k < K / 2 ? prev : p.tag });
    }
    const C = { x: lerp(b.x, p.x, Math.min(b.r ?? 0.05, d(p, b) * 0.49) / d(p, b)), y: lerp(b.y, p.y, Math.min(b.r ?? 0.05, d(p, b) * 0.49) / d(p, b)) };
    const L = d(B, C), S = Math.floor(L / adim);
    for (let k = 1; k < S; k++) out.push({ x: lerp(B.x, C.x, k / S), y: lerp(B.y, C.y, k / S), tag: p.tag });
  }
  const N = out.length;
  out.forEach((p, i) => { const a = out[(i + N - 1) % N], b = out[(i + 1) % N]; let dx = b.x - a.x, dy = b.y - a.y; const l = Math.hypot(dx, dy) || 1; p.nx = dy / l; p.ny = -dx / l; });
  // ilk etiketin başından başlat
  let k = out.findIndex((p, i) => p.tag === pts[0].tag && out[(i + N - 1) % N].tag !== pts[0].tag);
  return out.slice(k).concat(out.slice(0, k));
}

function govde(spec, az = false) { // az: uzaktan görülen filo için hafif örgü
  const { W, r, H } = spec, S = az ? siluet(spec.pts, 4, 0.6) : siluet(spec.pts), KE = az ? 2 : 5, DU = az ? 4 : 10;
  const bend = (x, y, z) => {
    const q = z / W, tw = smooth(spec.belt, H, y);
    return [x - (spec.plan * q * q + 0.06 * Math.pow(Math.abs(q), 6)) * smooth(spec.fx0, spec.fx1, x) + 0.05 * q * q * smooth(spec.rx, spec.rx - 0.4, x),
      y + spec.crown * (1 - q * q) * smooth(H - 0.7, H, y), z * (1 - spec.tumble * tw)];
  };
  // enine kesit
  const sec = [[-(W - 0.008), r + 0.03]];
  for (let j = 0; j <= KE; j++) { const a = (j / KE) * Math.PI / 2; sec.push([-(W - r + r * Math.cos(a)), r * (1 - Math.sin(a))]); }
  for (let j = 1; j < DU; j++) sec.push([lerp(-(W - r), W - r, j / DU), 0]);
  for (let j = KE; j >= 0; j--) { const a = (j / KE) * Math.PI / 2; sec.push([W - r + r * Math.cos(a), r * (1 - Math.sin(a))]); }
  sec.push([W - 0.008, r + 0.03]);

  const parca = {};
  const tags = [...new Set(S.map(p => p.tag))];
  for (const tag of tags) {
    const i0 = S.findIndex(p => p.tag === tag), rows = S.filter(p => p.tag === tag);
    rows.push(S[(i0 + rows.length) % S.length]); if (i0 > 0) rows.unshift(S[i0 - 1]);
    let L = 0; const len = rows.map((p, i) => (L += i ? Math.hypot(p.x - rows[i - 1].x, p.y - rows[i - 1].y) : 0));
    const P = [], U = [], I = [], m = sec.length;
    rows.forEach((p, i) => sec.forEach(([z, ins]) => { P.push(...bend(p.x - p.nx * ins, p.y - p.ny * ins, z)); tag === 'arka' ? U.push((W + z) / (2 * W), 1 - len[i] / L) : U.push((W - z) / (2 * W), len[i] / L); }));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    parca[tag] = g;
  }
  // yan yüzler
  const Q = S.map(p => [p.x - p.nx * r, p.y - p.ny * r]), xs = Q.map(q => q[0]), x0 = Math.min(...xs) + 1e-3, x1 = Math.max(...xs) - 1e-3;
  const span = x => { let lo = 9, hi = -9; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const y = lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); lo = Math.min(lo, y); hi = Math.max(hi, y); } } return [lo, hi]; };
  const cx = spec.camlar.flat().map(p => p[0]), cy = spec.camlar.flat().map(p => p[1]), cam = [Math.min(...cx) - 0.12, Math.max(...cx) + 0.12, Math.min(...cy) - 0.08, Math.max(...cy) + 0.08];
  const yan = (sgn, iceri = 0) => { const nx = iceri ? (az ? 12 : 44) : az ? 20 : 64, ny = iceri ? (az ? 3 : 6) : az ? 5 : 14;
    const P = [], U = [], I = [];
    for (let i = 0; i <= nx; i++) { const x = iceri ? lerp(Math.max(x0, cam[0]), Math.min(x1, cam[1]), i / nx) : lerp(x0, x1, i / nx); let [lo, hi] = span(x); if (iceri) { lo = Math.max(lo, cam[2]); hi = Math.max(lo + 1e-3, Math.min(hi, cam[3])); }
      for (let j = 0; j <= ny; j++) { const y = lerp(lo, hi, j / ny); P.push(...bend(x, y, sgn * (W - iceri))); U.push((x - spec.X0) / (spec.X1 - spec.X0), y / H); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; sgn > 0 ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  return { parca, sag: yan(1), sol: yan(-1), camSag: yan(1, 0.018), camSol: yan(-1, 0.018) };
}

/* ---------- boya ---------- */
const BEYAZ = '#f4f5f3';
const boyaDeposu = new Map(); // aynı doku bir kez üretilir
function yanBoya(spec, ayna, cam) {
  const k = `${spec.W}${ayna}${cam}`; if (!boyaDeposu.has(k)) boyaDeposu.set(k, yanCizim(spec, ayna, cam)); return boyaDeposu.get(k);
}
function yanCizim(spec, ayna, cam) { // metre ölçüsünde çizer
  const px = (spec === minibus ? 280 : 150) * (cam ? 0.7 : 1), w = Math.round((spec.X1 - spec.X0) * px), h = Math.round(spec.H * px);
  return canvas(w, h, (c) => {
    if (ayna) { c.translate(w, 0); c.scale(-1, 1); } // sol yanda yazılar düz dursun
    const X = x => ((ayna ? spec.X1 - x : x - spec.X0)) * px, Y = y => (spec.H - y) * px;
    const k = { c, X, Y, px, ayna, poly: (p, r = 0.06) => yol(c, p.map(([x, y]) => [X(x), Y(y)]), r * px), rect: (xa, xb, ya, yb) => [Math.min(X(xa), X(xb)), Y(yb), Math.abs(xb - xa) * px, (yb - ya) * px], marka: (x, y, hh, o) => marka(c, X(x), Y(y), hh * px, o) };
    cam ? spec.camCiz(k) : spec.yanCiz(k);
  });
}
const kes = (k, f) => { k.c.save(); k.c.globalCompositeOperation = 'destination-out'; k.c.fillStyle = '#000'; f(); k.c.restore(); };

const minibus = {
  W: 1.03, H: 2.74, r: 0.13, belt: 1.35, tumble: 0.13, plan: 0.3, fx0: 0.9, fx1: 2.9, rx: -2.8, crown: 0.05, X0: -3.4, X1: 3.05,
  pts: [{ x: 2.88, y: 0.3, r: 0.08, tag: 'burun' }, { x: 3.0, y: 0.52, r: 0.15, tag: 'burun' }, { x: 2.96, y: 0.98, r: 0.25, tag: 'burun' }, { x: 2.7, y: 1.2, r: 0.16, tag: 'kaput' },
    { x: 1.98, y: 1.45, r: 0.08, tag: 'oncam' }, { x: 1.12, y: 2.22, r: 0.12, tag: 'alin' }, { x: 0.5, y: 2.6, r: 0.4, tag: 'tavan' }, { x: -0.3, y: 2.74, r: 0.5, tag: 'tavan' },
    { x: -3.12, y: 2.71, r: 0.22, tag: 'arka' }, { x: -3.32, y: 1.6, r: 0.3, tag: 'arka' }, { x: -3.34, y: 0.34, r: 0.08, tag: 'alt' }],
  teker: [2.02, -1.78], tr: 0.36, tw: 0.23,
  camlar: [[[1.9, 1.46], [0.74, 1.44], [0.74, 2.14], [1.2, 2.14]], [[0.5, 1.4], [-3.02, 1.4], [-3.02, 2.16], [0.5, 2.16]]],
  yanCiz(k) {
    const { c, X, Y, px, poly, rect } = k;
    const g = c.createLinearGradient(0, Y(2.74), 0, Y(0.3)); g.addColorStop(0, '#fbfcfb'); g.addColorStop(0.55, BEYAZ); g.addColorStop(0.56, '#e9ebe9'); g.addColorStop(1, '#d9dcdb');
    c.fillStyle = g; c.fillRect(0, 0, 9999, 9999);
    // gövde kıvrımı
    c.strokeStyle = 'rgba(40,50,60,.16)'; c.lineWidth = 0.022 * px; c.beginPath(); c.moveTo(X(2.4), Y(1.1)); c.quadraticCurveTo(X(0.8), Y(1.24), X(-3.3), Y(1.2)); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.012 * px; c.beginPath(); c.moveTo(X(2.4), Y(1.125)); c.quadraticCurveTo(X(0.8), Y(1.265), X(-3.3), Y(1.225)); c.stroke();
    // gri yan kaplama
    c.fillStyle = '#5b6065'; c.fillRect(...rect(-3.4, 3.05, 0.52, 0.8)); c.fillStyle = '#74797e'; c.fillRect(...rect(-3.4, 3.05, 0.765, 0.8));
    c.fillStyle = '#2a2d31'; c.fillRect(...rect(2.42, 3.05, 0, 0.86)); c.fillRect(...rect(-3.4, -3.12, 0, 0.72)); c.fillStyle = '#c9cdcc'; c.fillRect(...rect(-1.3, 1.55, 0.3, 0.5)); c.fillStyle = '#2a2d31'; c.fillRect(...rect(-1.3, 1.55, 0.3, 0.36));
    // kapı çizgileri
    c.strokeStyle = 'rgba(25,30,36,.55)'; c.lineWidth = 0.012 * px;
    poly([[1.98, 1.4], [1.6, 0.5], [0.62, 0.5], [0.62, 2.24], [1.16, 2.24]], 0.1); c.stroke();
    if (!k.ayna) { poly([[0.56, 0.5], [-0.78, 0.5], [-0.78, 2.26], [0.56, 2.26]], 0.1); c.stroke(); c.fillStyle = '#aeb3b3'; c.fillRect(...rect(-2.7, -0.85, 1.29, 1.32)); }
    c.fillStyle = '#23262a'; for (const hx of k.ayna ? [0.74] : [0.74, 0.4]) { poly([[hx, 1.17], [hx + 0.2, 1.17], [hx + 0.2, 1.23], [hx, 1.23]], 0.025); c.fill(); }
    // sinyal ve yan işaret lambaları
    c.fillStyle = '#e8622a'; for (const lx of [1.3, -0.4, -2.75]) { poly([[lx, 0.63], [lx + 0.13, 0.63], [lx + 0.13, 0.69], [lx, 0.69]], 0.02); c.fill(); }
    // stop dönüşü
    c.fillStyle = '#a81222'; poly([[-3.4, 0.86], [-3.12, 0.86], [-3.16, 1.62], [-3.4, 1.62]], 0.05); c.fill();
    // araçtaki yazılar
    k.ayna ? k.marka(-3.0, 1.225, 0.15, { hiza: 'left' }) : k.marka(-3.02, 1.225, 0.15);
    c.font = `600 ${0.15 * px}px Archivo, Arial, sans-serif`; c.fillStyle = '#1d3a78'; c.textAlign = 'center'; c.fillText('26 S', X(1.18), Y(0.95));
    // cam pervazı
    c.fillStyle = '#15181b'; for (const p of minibus.camlar) { const e = 0.03; poly(p.map(([x, y], i) => [x + (x > (p[0][0] + p[1][0]) / 2 ? e : -e), y + (y > 1.8 ? e : -e)]), 0.12); c.fill(); }
    kes(k, () => { for (const p of minibus.camlar) { poly(p, 0.1); c.fill(); } for (const t of minibus.teker) { c.beginPath(); c.arc(X(t), Y(0.37), 0.46 * px, 0, 7); c.fill(); } });
  },
  camCiz(k) {
    const { c, X, poly, rect } = k;
    for (const p of minibus.camlar) { poly(p.map(([x, y], i) => [x + (i === 0 || i === 3 ? 0.05 : -0.05), y + (y > 1.8 ? 0.05 : -0.05)]), 0.1); c.fillStyle = 'rgba(13,20,24,.72)'; c.fill(); }
    c.fillStyle = '#0b0d0f'; for (const d of [-0.78, -1.9]) c.fillRect(...rect(d - 0.035, d + 0.035, 1.35, 2.2)); c.fillRect(...rect(1.36, 1.41, 1.4, 2.2));
    c.save(); poly(minibus.camlar[1], 0.1); c.clip(); const [x, y, w, h] = rect(-3.02, 0.5, 1.4, 1.55); dama(c, x, y, w, h); c.restore();
  },
  burunCiz(c, w, h, isik) {
    const far = (s) => { const p = [[0.03, 0.12], [0.2, 0.15], [0.275, 0.34], [0.06, 0.33]].map(([u, v]) => [(s ? 1 - u : u) * w, v * h]); return p; };
    if (isik) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); for (const s of [0, 1]) { yol(c, far(s), 14); c.save(); c.clip(); const x = (s ? 0.82 : 0.18) * w, g = c.createRadialGradient(x, 0.24 * h, 4, x, 0.24 * h, 0.13 * w); g.addColorStop(0, '#fff'); g.addColorStop(0.5, '#cfd8e0'); g.addColorStop(1, '#4a5560'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore(); } return; }
    c.fillStyle = BEYAZ; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a2d31'; c.fillRect(0, 0.56 * h, w, h);                                        // tampon altı
    c.fillStyle = '#111316'; yol(c, [[0.3 * w, 0.16 * h], [0.7 * w, 0.16 * h], [0.755 * w, 0.5 * h], [0.69 * w, 0.8 * h], [0.31 * w, 0.8 * h], [0.245 * w, 0.5 * h]], 26); c.fill(); // ızgara
    c.strokeStyle = '#4b5157'; c.lineWidth = h * 0.022; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo((0.31 - i * 0.008) * w, (0.27 + i * 0.105) * h); c.lineTo((0.69 + i * 0.008) * w, (0.27 + i * 0.105) * h); c.stroke(); }
    for (const s of [0, 1]) { yol(c, far(s), 14); c.fillStyle = '#23282d'; c.fill(); const x = (s ? 0.82 : 0.18) * w; for (const [dx, rr] of [[0, 0.036], [s ? 0.075 : -0.075, 0.026]]) { c.beginPath(); c.arc(x + dx * w, 0.24 * h, rr * w, 0, 7); c.fillStyle = '#dfe8ee'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#8c979f'; c.stroke(); }
      c.beginPath(); c.arc((s ? 0.87 : 0.13) * w, 0.72 * h, 0.026 * w, 0, 7); c.fillStyle = '#c8d2d8'; c.fill(); }
    c.fillStyle = KIRMIZI; c.beginPath(); c.ellipse(w / 2, 0.075 * h, 0.05 * w, 0.055 * h, 0, 0, 7); c.fill();
    plaka(c, w / 2, 0.62 * h, 0.25 * w);
  },
  alinCiz(c, w, h) { c.fillStyle = BEYAZ; c.fillRect(0, 0, w, h); marka(c, w / 2, h * 0.86, h * 0.36, { amblem: false, hiza: 'center' }); },
  arkaCiz(c, w, h, isik) {
    const L = s => [[0.012, 0.44], [0.1, 0.44], [0.1, 0.76], [0.012, 0.76]].map(([u, v]) => [(s ? 1 - u : u) * w, v * h]);
    if (isik) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff1a24'; for (const s of [0, 1]) { yol(c, L(s), 14); c.save(); c.clip(); c.fillRect(0, 0.44 * h, w, 0.12 * h); c.fillRect(0, 0.68 * h, w, 0.08 * h); c.restore(); } c.fillRect(0.4 * w, 0.025 * h, 0.2 * w, 0.012 * h); return; }
    c.fillStyle = BEYAZ; c.fillRect(0, 0, w, h);
    c.fillStyle = '#15191c'; for (const q of [0, 1]) { yol(c, [[0.15, 0.2], [0.48, 0.2], [0.48, 0.5], [0.15, 0.5]].map(([u, v]) => [(q ? 1 - u : u) * w, v * h]), 34); c.fill(); }
    marka(c, w / 2, 0.145 * h, 0.075 * h, { amblem: false, hiza: 'center' });
    c.strokeStyle = 'rgba(25,30,36,.6)'; c.lineWidth = 3; c.strokeRect(0.11 * w, 0.05 * h, 0.78 * w, 0.77 * h); c.beginPath(); c.moveTo(w / 2, 0.05 * h); c.lineTo(w / 2, 0.82 * h); c.stroke();
    c.fillStyle = '#2a2d31'; c.fillRect(0, 0.82 * h, w, h); c.fillStyle = '#3a3e43'; c.fillRect(0.1 * w, 0.84 * h, 0.8 * w, 0.03 * h);
    for (const s of [0, 1]) { yol(c, L(s), 14); c.save(); c.clip(); c.fillStyle = '#a80f1f'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9ecee'; c.fillRect(0, 0.6 * h, w, 0.08 * h); c.fillStyle = '#e8622a'; c.fillRect(0, 0.56 * h, w, 0.04 * h); c.restore(); }
    c.fillStyle = '#23262a'; c.fillRect(0.53 * w, 0.6 * h, 0.12 * w, 0.02 * h); plaka(c, w / 2, 0.7 * h, 0.26 * w);
  },
};
function plaka(c, x, y, w) { // gerçek bir plaka değil: 26 (Eskişehir) ve marka
  const h = w * 0.21; c.fillStyle = '#fff'; yol(c, [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]], 4); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#1b4bb0'; c.fillRect(x - w / 2 + 2, y + 2, w * 0.09, h - 4); c.fillStyle = '#111'; c.font = `700 ${h * 0.72}px Archivo, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('26 DAĞHAN', x + w * 0.045, y + h * 0.54);
}

const otobus = {
  W: 1.2, H: 3.25, r: 0.14, belt: 1.5, tumble: 0.05, plan: 0.28, fx0: 3.9, fx1: 4.8, rx: -4.4, crown: 0.05, X0: -4.9, X1: 4.9,
  pts: [{ x: 4.68, y: 0.34, r: 0.1, tag: 'burun' }, { x: 4.84, y: 0.6, r: 0.2, tag: 'burun' }, { x: 4.84, y: 1.35, r: 0.2, tag: 'oncam' }, { x: 4.6, y: 2.8, r: 0.3, tag: 'alin' }, { x: 4.2, y: 3.2, r: 0.35, tag: 'tavan' }, { x: -4.55, y: 3.25, r: 0.25, tag: 'arka' }, { x: -4.8, y: 1.8, r: 0.4, tag: 'arka' }, { x: -4.78, y: 0.36, r: 0.1, tag: 'alt' }],
  teker: [3.05, -2.75], tr: 0.48, tw: 0.3,
  camlar: [[[4.25, 1.5], [-4.6, 1.5], [-4.6, 2.75], [4.05, 2.75]]],
  yanCiz(k) {
    const { c, X, Y, px, poly, rect } = k; c.fillStyle = BEYAZ; c.fillRect(0, 0, 9999, 9999);
    c.fillStyle = '#3b3f45'; c.fillRect(...rect(-4.9, 4.9, 0, 0.5)); c.strokeStyle = 'rgba(25,30,36,.4)'; c.lineWidth = 0.012 * px;
    for (let i = -3; i < 3; i++) c.strokeRect(...rect(i * 0.8 + 0.2, i * 0.8 + 0.95, 0.52, 1.12));
    if (!k.ayna) { poly([[4.55, 0.45], [3.72, 0.45], [3.72, 2.8], [4.35, 2.8]], 0.06); c.stroke(); }
    k.marka(k.ayna ? 1.9 : -2.0, 0.86, 0.42, { hiza: 'left' });
    c.fillStyle = '#e8622a'; for (const x of [4.2, 1.6, -1.4, -4.4]) c.fillRect(...rect(x, x + 0.13, 0.56, 0.61));
    c.fillStyle = '#15181b'; poly([[4.3, 1.46], [-4.65, 1.46], [-4.65, 2.8], [4.08, 2.8]], 0.12); c.fill();
    kes(k, () => { poly(otobus.camlar[0], 0.1); c.fill(); for (const t of otobus.teker) { c.beginPath(); c.arc(X(t), Y(0.48), 0.6 * px, 0, 7); c.fill(); } });
  },
  camCiz(k) { const { c, poly, rect } = k; poly([[4.3, 1.45], [-4.65, 1.45], [-4.65, 2.8], [4.1, 2.8]], 0.1); c.fillStyle = 'rgba(13,20,24,.8)'; c.fill(); c.save(); c.clip(); c.fillStyle = '#0b0d0f'; for (let i = -3; i < 4; i++) c.fillRect(...rect(i * 1.35 - 0.03, i * 1.35 + 0.03, 1.3, 2.9)); const [x, y, w, h] = rect(-4.7, 4.3, 1.5, 1.7); dama(c, x, y, w, h); c.restore(); },
  burunCiz(c, w, h, isik) {
    if (isik) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#e6eef4'; for (const u of [0.13, 0.87]) { c.beginPath(); c.ellipse(u * w, 0.62 * h, 0.07 * w, 0.07 * h, 0, 0, 7); c.fill(); } return; }
    c.fillStyle = BEYAZ; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2d31'; c.fillRect(0, 0.84 * h, w, h); c.fillStyle = '#23282d'; for (const s of [0, 1]) { yol(c, [[0.04, 0.52], [0.24, 0.52], [0.22, 0.72], [0.06, 0.72]].map(([u, v]) => [(s ? 1 - u : u) * w, v * h]), 16); c.fill(); c.fillStyle = '#dfe8ee'; c.beginPath(); c.arc((s ? 0.87 : 0.13) * w, 0.62 * h, 0.03 * w, 0, 7); c.fill(); c.fillStyle = '#23282d'; }
    marka(c, w / 2, 0.34 * h, 0.17 * h, { amblem: false, hiza: 'center' }); plaka(c, w / 2, 0.7 * h, 0.22 * w);
  },
  alinCiz(c, w, h) { c.fillStyle = '#14171a'; c.fillRect(0, 0, w, h); c.fillStyle = BEYAZ; c.fillRect(0, 0, w, 0.35 * h); },
  arkaCiz(c, w, h, isik) {
    if (isik) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff1a24'; for (const u of [0.04, 0.88]) c.fillRect(u * w, 0.6 * h, 0.08 * w, 0.18 * h); return; }
    c.fillStyle = BEYAZ; c.fillRect(0, 0, w, h); c.fillStyle = '#14181b'; yol(c, [[0.1 * w, 0.14 * h], [0.9 * w, 0.14 * h], [0.9 * w, 0.42 * h], [0.1 * w, 0.42 * h]], 24); c.fill(); marka(c, w / 2, 0.55 * h, 0.075 * h, { amblem: false, hiza: 'center' });
    c.fillStyle = '#a80f1f'; for (const u of [0.04, 0.88]) c.fillRect(u * w, 0.6 * h, 0.08 * w, 0.18 * h); c.fillStyle = '#2a2d31'; c.fillRect(0, 0.88 * h, w, h); plaka(c, w / 2, 0.74 * h, 0.22 * w);
  },
};

/* ---------- tekerlek ---------- */
function tekerGeo(r, w, az = false) { // az: filo; yalnız dıştan görünen yüzü
  const n = az ? 12 : 26, k6 = az ? 3 : 5;
  const b = new Batch(), pr = [[r * 0.62, -w / 2 + 0.01], [r * 0.72, -w / 2], [r * 0.93, -w / 2 + 0.012], [r, -w / 2 + 0.05], [r, w / 2 - 0.05], [r * 0.93, w / 2 - 0.012], [r * 0.72, w / 2], [r * 0.62, w / 2 - 0.01]].map(([a, y]) => new T.Vector2(a, y));
  b.add(new T.LatheGeometry(pr, n), '#1a1b1d', M(0, 0, 0, Math.PI / 2));
  if (!az) for (let i = 0; i < 26; i++) { const a = (i / 26) * 2 * Math.PI; b.add(box(0.012, 0.02, w * 0.72), '#0e0f10', M(Math.cos(a) * (r - 0.004), Math.sin(a) * (r - 0.004), 0, 0, 0, a)); }
  for (const s of az ? [1] : [1, -1]) {
    b.add(new T.CircleGeometry(r * 0.64, n), '#8f959a', M(0, 0, s * w * 0.31, 0, s > 0 ? 0 : Math.PI));
    if (!az) b.add(new T.TorusGeometry(r * 0.62, 0.014, k6, n), '#c3c8cb', M(0, 0, s * w * 0.44));
    if (!az || s > 0) for (let i = 0; i < (az ? 5 : 10); i++) { const a = (i / (az ? 5 : 10)) * 2 * Math.PI; b.add(new T.CircleGeometry(r * (az ? 0.11 : 0.075), az ? 5 : 9), '#17191b', M(Math.cos(a) * r * 0.47, Math.sin(a) * r * 0.47, s * w * 0.32, 0, s > 0 ? 0 : Math.PI)); }
    b.add(cyl(r * 0.24, r * 0.3, 0.06, az ? 6 : 14), '#aab0b4', M(0, 0, s * w * 0.36, s * Math.PI / 2));
    if (!az) for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI + 0.3; b.add(cyl(0.013, 0.013, 0.05, 5), '#5c6165', M(Math.cos(a) * r * 0.24, Math.sin(a) * r * 0.24, s * w * 0.42, Math.PI / 2)); }
  }
  return b.build();
}

/* ---------- mekanik ---------- */
function yay(L, h, w, t) { // yaprak makas
  const g = new T.BoxGeometry(L, t, w, 14, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (L / 2); p.setY(i, p.getY(i) - h * (1 - u * u)); } g.computeVertexNormals(); return g;
}
const boru = (pts, r, s = 6, n = 20) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), n, r, s);

function mekanik() {
  const guc = new Batch(), aks = new Batch(), kabin = new Batch(), taban = new Batch(), X = Math.PI / 2;
  // motor
  guc.add(rbox(0.62, 0.36, 0.5, 0.04), '#70777d', M(2.28, 0.72, 0)).add(rbox(0.66, 0.1, 0.42, 0.04), '#2c3136', M(2.28, 0.5, 0)).add(rbox(0.6, 0.16, 0.3, 0.05), KIRMIZI, M(2.28, 0.97, 0));
  for (let i = 0; i < 4; i++) guc.add(cyl(0.035, 0.035, 0.07, 12), '#1c1f22', M(2.06 + i * 0.15, 1.07, 0)).add(cyl(0.032, 0.032, 0.26, 10), '#a9afb3', M(2.06 + i * 0.15, 0.82, 0.33, X * 0.9));
  guc.add(boru([[1.98, 0.8, 0.44], [2.25, 0.84, 0.47], [2.55, 0.8, 0.42]], 0.055, 10), '#8a5b3c').add(cyl(0.13, 0.13, 0.06, 20), '#23272b', M(2.63, 0.62, 0, 0, 0, X)).add(cyl(0.08, 0.08, 0.06, 18), '#b8bec2', M(2.63, 0.84, 0.17, 0, 0, X)).add(cyl(0.07, 0.07, 0.06, 18), '#b8bec2', M(2.63, 0.82, -0.18, 0, 0, X));
  guc.add(new T.TorusGeometry(0.22, 0.012, 5, 30), '#0f1012', M(2.665, 0.75, 0, 0, X, 0, 1, 1.1, 1)).add(rbox(0.06, 0.5, 1.1, 0.02), '#3b4147', M(2.8, 0.74, 0)).add(box(0.02, 0.42, 0.98), '#9aa1a6', M(2.835, 0.74, 0));
  guc.add(rbox(0.2, 0.18, 0.16, 0.02), '#15181b', M(2.3, 0.92, -0.62)).add(cyl(0.012, 0.012, 0.04, 8), '#c9a43a', M(2.24, 1.03, -0.62)).add(cyl(0.012, 0.012, 0.04, 8), '#c9a43a', M(2.36, 1.03, -0.62));
  guc.add(cyl(0.2, 0.13, 0.5, 18), '#8b9196', M(1.72, 0.62, 0, 0, 0, X)).add(rbox(0.5, 0.24, 0.26, 0.05), '#7c8287', M(1.3, 0.58, 0)).add(cyl(0.045, 0.045, 2.75, 14), '#c0c5c8', M(-0.35, 0.52, 0, 0, 0, X)).add(cyl(0.075, 0.075, 0.12, 14), '#5a6065', M(0.95, 0.54, 0, 0, 0, X)).add(cyl(0.075, 0.075, 0.12, 14), '#5a6065', M(-0.4, 0.52, 0, 0, 0, X));
  guc.add(boru([[1.98, 0.62, 0.42], [1.2, 0.44, 0.45], [0.4, 0.42, 0.5], [-0.9, 0.42, 0.5]], 0.032), '#8a5b3c').add(cyl(0.12, 0.12, 0.7, 18), '#a4aaae', M(-0.55, 0.42, 0.5, 0, 0, X)).add(boru([[-0.9, 0.42, 0.5], [-1.5, 0.62, 0.5], [-2.2, 0.62, 0.5], [-3.1, 0.42, 0.55]], 0.03), '#a4aaae');
  guc.add(rbox(1.0, 0.24, 0.5, 0.07), '#23272b', M(0.1, 0.44, -0.55));
  // akslar, fren, makas
  for (const s of [1, -1]) {
    aks.add(yay(1.35, 0.17, 0.08, 0.018), '#474d53', M(-1.78, 0.6, s * 0.62)).add(yay(1.1, 0.14, 0.08, 0.018), '#565c62', M(-1.78, 0.555, s * 0.62)).add(yay(0.8, 0.09, 0.08, 0.018), '#474d53', M(-1.78, 0.49, s * 0.62)).add(rbox(0.12, 0.13, 0.12, 0.02), '#2a2e33', M(-1.78, 0.4, s * 0.62));
    aks.add(cyl(0.035, 0.035, 0.42, 12), KIRMIZI, M(-2.05, 0.62, s * 0.5, 0.15 * s, 0, 0.35)).add(cyl(0.02, 0.02, 0.6, 10), '#c9ced1', M(-2.05, 0.62, s * 0.5, 0.15 * s, 0, 0.35));
    aks.add(boru([...Array(41)].map((_, i) => { const a = (i / 40) * 5.5 * 2 * Math.PI; return [2.02 + Math.cos(a) * 0.075, 0.5 + (i / 40) * 0.4, s * 0.66 + Math.sin(a) * 0.075]; }), 0.011, 5, 110), KIRMIZI).add(cyl(0.03, 0.03, 0.55, 12), '#c9ced1', M(2.02, 0.7, s * 0.66)).add(rbox(0.4, 0.05, 0.12, 0.02), '#3a4046', M(2.02, 0.32, s * 0.5));
    for (const x of [2.02, -1.78]) aks.add(cyl(0.19, 0.19, 0.03, 28), '#c4cacd', M(x, 0.36, s * 0.76, X)).add(cyl(0.09, 0.09, 0.07, 16), '#6b7177', M(x, 0.36, s * 0.79, X)).add(rbox(0.12, 0.2, 0.1, 0.03), KIRMIZI, M(x - 0.17, 0.4, s * 0.76));
  }
  aks.add(cyl(0.05, 0.05, 1.4, 14), '#3a4046', M(-1.78, 0.36, 0, X)).add(new T.SphereGeometry(0.17, 18, 12), '#4b5157', M(-1.78, 0.38, 0, 0, 0, 0, 1, 1, 0.9)).add(rbox(0.12, 0.1, 1.05, 0.03), '#3a4046', M(2.02, 0.36, 0));
  // taban ve şasi
  taban.add(rbox(4.6, 0.05, 1.86, 0.02), '#3a3f45', M(-0.92, 0.86, 0)).add(rbox(4.5, 0.012, 1.76, 0.005), '#5b626a', M(-0.92, 0.892, 0));
  for (const s of [1, -1]) taban.add(rbox(5.6, 0.11, 0.09, 0.02), '#22262a', M(-0.35, 0.76, s * 0.46));
  for (const x of [-3, -2.4, -1.1, 0.2, 1.3]) taban.add(rbox(0.09, 0.08, 1.0, 0.02), '#22262a', M(x, 0.76, 0));
  // koltuklar, direksiyon
  const kol = (x, z, renk = '#a8202f') => kabin.add(rbox(0.44, 0.13, 0.43, 0.05, 1), renk, M(x, 1.2, z)).add(rbox(0.13, 0.62, 0.43, 0.05, 1), renk, M(x - 0.24, 1.5, z, 0, 0, 0.16)).add(rbox(0.11, 0.17, 0.27, 0.04, 1), '#23272c', M(x - 0.31, 1.88, z, 0, 0, 0.16)).add(box(0.3, 0.26, 0.05), '#22262a', M(x, 1.03, z));
  for (let i = 0; i < 5; i++) { const x = -0.12 - i * 0.68; for (const z of [-0.68, -0.22, 0.66]) if (!(i < 1 && z > 0)) kol(x, z); }
  kol(1.05, -0.5, '#2c3238'); kol(1.05, 0.5, '#2c3238');
  kabin.add(rbox(0.4, 0.3, 1.78, 0.09), '#2b3036', M(1.75, 1.33, 0)).add(new T.TorusGeometry(0.19, 0.018, 8, 26), '#14171a', M(1.45, 1.52, -0.5, 0, X, 0)).add(cyl(0.02, 0.02, 0.3, 8), '#14171a', M(1.6, 1.44, -0.5, 0, 0, 1.0)).add(rbox(0.03, 0.14, 0.24, 0.01), '#101315', M(1.54, 1.55, -0.02));
  return { guc: guc.build(), aks: aks.build(), kabin: kabin.build(), taban: taban.build() };
}

function levhaCiz(c, w, h) { // okul taşıtı levhası: yalnız okul durağında takılı
    c.save(); yol(c, [[0.13 * w, 0.18 * h], [0.87 * w, 0.18 * h], [0.87 * w, 0.52 * h], [0.13 * w, 0.52 * h]], 40); c.fillStyle = '#101114'; c.fill(); c.clip(); // okul taşıtı levhası
    c.strokeStyle = '#f7c915'; c.lineWidth = 0.045 * h; const m = 0.35 * h;
    for (const d of [0.075, 0.165, 0.255]) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, m + s * d * h + s * -0.5 * w * -0.42); c.lineTo(w / 2, m + s * d * h); c.lineTo(w, m + s * d * h + s * 0.5 * w * 0.42); c.stroke(); }
    c.fillStyle = '#101114'; c.fillRect(0, m - 0.042 * h, w, 0.084 * h); c.fillStyle = '#fff'; c.font = `700 ${0.062 * h}px Archivo, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OKUL TAŞITI', w / 2, m + 3); c.restore();
}

/* ---------- birleştir ---------- */
const std = o => new T.MeshStandardMaterial({ roughness: 0.32, metalness: 0, ...o });
export function dalgaKat(mat, son, yer) { // farlar sırayla yanar
  mat.onBeforeCompile = o => { o.uniforms.dalga = DALGA;
    o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying float vYol;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 yk = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nyk = instanceMatrix * yk;\n#endif\nvYol = (modelMatrix * yk).x;');
    o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vYol; uniform vec2 dalga;').replace(yer, yer + '\nfloat dk = dalga.y - abs(vYol - dalga.x); ' + son); }; mat.customProgramCacheKey = () => 'dalga' + yer;
}
const malzemeDeposu = new Map();
function malzeme(spec, seffaf) { const ad = `${spec.W}${seffaf}`; if (!malzemeDeposu.has(ad)) malzemeDeposu.set(ad, malzemeKur(spec, seffaf)); return malzemeDeposu.get(ad); }
function malzemeKur(spec, seffaf) {
  const tex = (w, h, f, i) => { const k = `${spec.W}${f.name}${i}${f.name ? '' : seffaf}`; if (!boyaDeposu.has(k)) boyaDeposu.set(k, canvas(w, h, c => f(c, w, h, i))); return boyaDeposu.get(k); };
  const m = {
    sag: std({ map: yanBoya(spec, false), alphaTest: 0.5 }), sol: std({ map: yanBoya(spec, true), alphaTest: 0.5 }), boya: std({ color: BEYAZ }),
    burun: std({ map: tex(1024, 480, spec.burunCiz, false), emissiveMap: tex(512, 240, spec.burunCiz, true), emissive: '#fff', emissiveIntensity: 0 }),
    alin: std({ map: tex(1024, 320, spec.alinCiz) }), arka: std({ map: tex(900, 1040, spec.arkaCiz, false), emissiveMap: tex(450, 520, spec.arkaCiz, true), emissive: '#fff', emissiveIntensity: 0 }),
    camSag: std({ map: yanBoya(spec, false, true), roughness: 0.07, transparent: seffaf, alphaTest: 0.1 }), camSol: std({ map: yanBoya(spec, true, true), roughness: 0.07, transparent: seffaf, alphaTest: 0.1 }),
    oncam: std({ map: tex(512, 320, (c, w, h) => { c.fillStyle = seffaf ? 'rgba(16,24,29,.62)' : '#141b20'; c.fillRect(0, 0, w, h); c.strokeStyle = '#0a0c0e'; c.lineWidth = 34; c.strokeRect(0, 0, w, h); c.lineWidth = 5; c.strokeStyle = '#08090a'; for (const x of [0.2, 0.58]) { c.beginPath(); c.moveTo(x * w, h * 0.93); c.lineTo((x + 0.24) * w, h * 0.72); c.stroke(); } }), roughness: 0.06, transparent: seffaf }),
    trim: std({ vertexColors: true, roughness: 0.55 }), teker: std({ vertexColors: true, roughness: 0.72 }),
  };
  if (!seffaf) dalgaKat(m.burun, 'totalEmissiveRadiance *= smoothstep(0., 2., dk) * (1. + 2. * exp(-max(dk, 0.) * .16));', '#include <emissivemap_fragment>');
  for (const a of ['sag', 'sol']) m[a].side = seffaf ? T.DoubleSide : T.FrontSide;
  return m;
}
function donati(spec, az = false) { // ayna, klima, çamurluk
  const b = new Batch(), van = spec === minibus, q = az ? 0 : 2, rb = (w, h, e, r, k = az ? 0 : 1) => k ? rbox(w, h, e, r, k) : box(w, h, e), kn = az ? 8 : 18;
  for (const s of [1, -1]) {
    if (van) b.add(rb(0.12, 0.42, 0.24, 0.05, q), '#16181b', M(1.72, 1.62, s * 1.24)).add(rb(0.1, 0.13, 0.05, 0.02), '#ef7d1c', M(1.74, 1.55, s * 1.36)).add(rb(0.07, 0.07, 0.2, 0.02), '#16181b', M(1.72, 1.5, s * 1.08)).add(box(0.01, 0.34, 0.18), '#9fb4c0', M(1.657, 1.63, s * 1.24));
    else b.add(rb(0.16, 0.62, 0.22, 0.07, q), BEYAZ, M(4.95, 2.45, s * 1.3)).add(boru([[4.5, 3.0, s * 1.1], [4.85, 3.05, s * 1.28], [4.95, 2.75, s * 1.3]], 0.035, 4, 5), '#16181b');
    for (const x of spec.teker) { const R = spec.tr + 0.1; b.add(new T.TorusGeometry(R, 0.028, az ? 3 : 5, az ? 7 : 18, Math.PI), '#26292d', M(x, spec.tr + 0.01, s * (spec.W - 0.01))).add(new T.CylinderGeometry(R, R, 0.34, kn, 1, true, Math.PI / 2, Math.PI).scale(-1, 1, 1), '#0c0d0e', M(x, spec.tr, s * (spec.W - 0.18), Math.PI / 2)); }
  }
  if (van) { b.add(cyl(0.3, 0.42, 0.14, az ? 8 : 22), '#d8cfae', M(-0.4, 2.86, 0)).add(rb(1.3, 0.05, 0.05, 0.02), '#dfe2e1', M(-1.9, 2.79, 0.5)).add(rb(1.3, 0.05, 0.05, 0.02), '#dfe2e1', M(-1.9, 2.79, -0.5)).add(cyl(0.006, 0.006, 0.5, 5), '#1b1d20', M(0.6, 2.86, 0.3, 0, 0, 0.5)); for (const z of [-0.34, 0.34]) b.add(rb(0.12, 0.02, 0.34, 0.01), '#1b1e21', M(2.2, 1.402, z, 0, 0, -0.335)); }
  else b.add(rb(1.7, 0.18, 1.5, 0.08), '#e4e7e6', M(0.6, 3.36, 0)).add(rb(0.9, 0.12, 0.9, 0.05), '#dfe2e1', M(-2.6, 3.34, 0));
  return b.build();
}

/* Gölge kalıbı: ekranda görünmez, güneşe karşı aracın yerine geçer. Gölge aynı kalır, üçgen sayısı yüzde birine iner. */
const kalipMal = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
function golgeKalibi(spec, ince) {
  const S = siluet(spec.pts, ince ? 4 : 1, 99), n = S.length, w = spec.W * 0.95, P = [], I = [], u = (y, z) => z * (1 - spec.tumble * smooth(spec.belt, spec.H, y));
  for (const z of [w, -w]) for (const p of S) { const x = p.x - p.nx * 0.03, y = p.y - p.ny * 0.03; P.push(x, y, u(y, z)); }
  for (let i = 0; i < n; i++) { const a = i, b = (i + 1) % n; I.push(a, b, a + n, b, b + n, a + n); if (i > 0 && i < n - 1) I.push(0, i + 1, i, n, n + i, n + i + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const nr = g.attributes.normal, ps = g.attributes.position; let yon = 0; for (let i = 0; i < n; i++) yon += Math.sign(nr.getZ(i) * ps.getZ(i)) || 0; if (yon < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); }
  return g;
}

export function* minibusYap() { // ana araç: açılan katmanlarıyla; parça parça kurulur ki sayfa donmasın
  const s = minibus, g = govde(s), kok = new T.Group(), kat = {}; yield;
  const m = malzeme(s, true); yield; const mk = mekanik(); yield;
  for (const ad of ['kabuk', 'kabin', 'taban', 'guc', 'aks']) { kat[ad] = new T.Group(); kok.add(kat[ad]); }
  const ek = (grup, geo, mat) => { const o = new T.Mesh(geo, mat); o.receiveShadow = grup !== 'kabin'; kat[grup].add(o); return o; };
  ek('kabuk', g.sag, m.sag); ek('kabuk', g.sol, m.sol); const bo = m.boya; bo.side = T.DoubleSide;
  ek('kabuk', g.parca.kaput, bo); ek('kabuk', g.parca.tavan, bo); ek('kabuk', g.parca.burun, m.burun); ek('kabuk', g.parca.alin, m.alin); ek('kabuk', g.parca.arka, m.arka);
  for (const [ge, ma] of [[g.camSag, m.camSag], [g.camSol, m.camSol], [g.parca.oncam, m.oncam]]) ek('kabuk', ge, ma).renderOrder = 2;
  ek('kabuk', donati(s), m.trim); yield;
  const golge = new T.Mesh(golgeKalibi(s, true), kalipMal); golge.castShadow = true; kat.kabuk.add(golge);
  // sürgülü kapı: kapalıyken gövdenin parçası; açılırken gövdede yeri boşalır, aynı yüzey kayar
  const ks = { value: 0 }, kapi = new T.Group(); kapi.visible = false; kat.kabuk.add(kapi);
  const kes_ = (mat, tut) => { mat.onBeforeCompile = o => { o.uniforms.kapi = ks; o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nuniform float kapi;').replace('#include <map_fragment>', `{ vec2 q = abs(vec2(vMapUv.x * ${(s.X1 - s.X0).toFixed(3)} + ${s.X0.toFixed(3)}, vMapUv.y * ${s.H.toFixed(3)}) - vec2(-.11, 1.38)) - vec2(.57, .78); float kd = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .1; if (${tut ? 'kd > 0.' : 'kapi > .001 && kd < 0.'}) discard; }\n#include <map_fragment>`); }; mat.customProgramCacheKey = () => 'kapi' + tut; return mat; };
  kapi.add(new T.Mesh(g.sag, kes_(m.sag.clone(), true)), new T.Mesh(g.camSag, kes_(m.camSag.clone(), true))); kes_(m.sag, false); kes_(m.camSag, false); kapi.children[1].renderOrder = 2; kapi.children[1].material.depthWrite = true;
  const eb = new Batch(); eb.add(box(1.3, 0.05, 0.42), '#3b4046', M(-0.11, 0.52, 0.78)).add(box(1.3, 0.34, 0.04), '#1c1f23', M(-0.11, 0.7, 0.58)).add(box(1.24, 0.02, 0.05), '#f0c419', M(-0.11, 0.555, 0.95)).add(box(1.3, 0.05, 0.2), '#22262a', M(-0.11, 2.3, 0.86)); for (const q of [-1, 1]) eb.add(box(0.05, 1.75, 0.2), '#22262a', M(-0.11 + q * 0.655, 1.4, 0.88)); const esik = ek('kabuk', eb.build(), m.trim); esik.visible = false;
  const kapiAc = v => { ks.value = v; kapi.visible = esik.visible = v > 0.001; kapi.position.set(-1.16 * smooth(0.12, 1, v), 0, 0.075 * smooth(0, 0.22, v)); };
  // levha yukarı doğru toplanır
  const lv = { value: 1 }, lm = std({ map: canvas(900, 1040, c => { c.clearRect(0, 0, 900, 1040); levhaCiz(c, 900, 1040); }), alphaTest: 0.5 }); lm.onBeforeCompile = o => { o.uniforms.acik = lv; o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nuniform float acik;').replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.y < mix(.83, .47, acik)) discard;'); }; lm.customProgramCacheKey = () => 'levha';
  const levha = ek('kabuk', g.parca.arka, lm); levha.position.x = -0.02; const levhaTak = v => { lv.value = v; levha.visible = v > 0.01; };
  // direksiyondaki kaptan
  const sb = new Batch(); sb.add(rbox(0.24, 0.6, 0.42, 0.1, 1), '#e9ecee', M(1.02, 1.5, -0.5)).add(box(0.02, 0.34, 0.07), KIRMIZI, M(1.145, 1.56, -0.5)).add(new T.SphereGeometry(0.13, 12, 8), '#dba98a', M(1.05, 1.96, -0.5, 0, 0, 0, 1, 1.12, 1)).add(new T.SphereGeometry(0.14, 12, 6, 0, 7, 0, 1.45), '#2a1d16', M(1.02, 1.99, -0.5)); for (const q of [-1, 1]) sb.add(rbox(0.42, 0.1, 0.1, 0.04, 1), '#e9ecee', M(1.24, 1.55, -0.5 + q * 0.2, 0, q * 0.16, -0.08)); const kaptan = new T.Mesh(sb.build(), m.trim); kat.kabin.add(kaptan);
  const met = std({ vertexColors: true, roughness: 0.38, metalness: 0.35 }), ic = std({ vertexColors: true, roughness: 0.8, emissive: '#ffb066', emissiveIntensity: 0 });
  ek('kabin', mk.kabin, ic); ek('taban', mk.taban, met); ek('guc', mk.guc, met); ek('aks', mk.aks, met);
  const tg = tekerGeo(s.tr, s.tw), tk = cyl(s.tr, s.tr, s.tw, 12).rotateX(Math.PI / 2), tekerler = [];
  for (const x of s.teker) for (const z of [1, -1]) { const o = new T.Mesh(tg, m.teker), k = new T.Mesh(tk, kalipMal); k.castShadow = true; o.add(k); o.position.set(x, s.tr, z * (s.W - s.tw / 2 - 0.02)); o.receiveShadow = true; o.userData = { x, z: z * (s.W - s.tw / 2 - 0.02), s: z }; kok.add(o); tekerler.push(o); }
  return { kok, kat, tekerler, far: m.burun, stop: m.arka, ic, spec: s, kapiAc, levhaTak, kaptan };
}

const filoDeposu = new Map();
function filoGeo(s) { // tek araçlık hafif örgü; bütün filolar bunu paylaşır
  if (filoDeposu.has(s)) return filoDeposu.get(s);
  const g = govde(s, true), p = g.parca, tg = tekerGeo(s.tr, s.tw, true), ms = [];
  for (const x of s.teker) for (const z of [1, -1]) ms.push(M(x, s.tr, z * (s.W - s.tw / 2 - 0.02), 0, z > 0 ? 0 : Math.PI));
  const o = { sag: g.sag, sol: g.sol, boya: p.kaput ? birlesik([p.kaput, p.tavan]) : p.tavan, burun: p.burun, alin: p.alin, arka: p.arka, oncam: p.oncam, camSag: g.camSag, camSol: g.camSol, trim: donati(s, true), teker: tekerBirlestir(tg, ms), kalip: golgeKalibi(s, false) };
  filoDeposu.set(s, o); return o;
}
export function filoYap(tur, yerler) { // aynı araçtan çok sayıda; yerler: [x, z, yön]
  const s = tur === 'otobus' ? otobus : minibus, g = filoGeo(s), m = malzeme(s, false), kok = new T.Group(), n = yerler.length;
  for (const k in g) { const o = new T.InstancedMesh(g[k], k === 'kalip' ? kalipMal : m[k], n); o.castShadow = k === 'kalip'; yerler.forEach(([x, z, y], i) => o.setMatrixAt(i, M(x, 0.03, z, 0, y))); o.computeBoundingSphere(); kok.add(o); }
  return { kok, far: m.burun, stop: m.arka };
}
function birlesik(gs) { const b = new Batch(); gs.forEach(g => b.add(g, '#fff')); const r = b.build(); r.deleteAttribute('color'); return r; }
function tekerBirlestir(g, ms) { // köşe renklerini koruyarak çoğalt
  const n = g.attributes.position.count, k = ms.length, out = new T.BufferGeometry(), P = new Float32Array(n * 3 * k), N = new Float32Array(n * 3 * k), C = new Float32Array(n * 3 * k), I = [];
  const v = new T.Vector3();
  ms.forEach((m, a) => { for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m).toArray(P, (a * n + i) * 3); v.fromBufferAttribute(g.attributes.normal, i).toArray(N, (a * n + i) * 3); v.fromBufferAttribute(g.attributes.color, i).toArray(C, (a * n + i) * 3); } for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + a * n); });
  out.setAttribute('position', new T.BufferAttribute(P, 3)); out.setAttribute('normal', new T.BufferAttribute(N, 3)); out.setAttribute('color', new T.BufferAttribute(C, 3)); out.setIndex(I); return out;
}
