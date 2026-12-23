// Eskişehir'den geçen yol: çamlı sokak, fabrikalar, Odunpazarı evleri, bozkır, atölye ve filo alanı.
// Dünya bölümlere ayrılır: her bölüm kendi c aralığında çizilir ve parça parça kurulur.
import * as T from '../vendor/three.min.js';
import { lerp, clamp, smooth, rng, rbox, box, cyl, M, Batch, canvas } from './geo.js';
import { filoYap, dama, dalgaKat, KIRMIZI } from './arac.js';

export const DURAK = [0, 86, 176, 310, 452, 560, 690]; // her bölümün yol üstündeki yeri
export const YOL = 4.6; // yarı genişlik
const lam = o => new T.MeshLambertMaterial({ vertexColors: true, ...o });

const gur = (x, z) => Math.sin(x * 0.031 + z * 0.017) * 0.5 + Math.sin(x * 0.013 - z * 0.041 + 2) * 0.35 + Math.sin(x * 0.083 + z * 0.071 + 5) * 0.15;
const bozkir = x => smooth(200, 245, x) * (1 - smooth(395, 425, x));
function yukseklik(x, z) {
  const d = Math.abs(z), k = smooth(16, 120, d), b = bozkir(x);
  const uzak = z < 0 ? 1 : 0.35;
  return k * (6 + 9 * gur(x, z) + d * 0.075) * uzak * lerp(0.75, 1.15, b) + b * smooth(9, 30, d) * (1.4 + 1.2 * gur(x * 3, z * 3)) - 0.02;
}


const ZS = [-350, -285, -230, -185, -150, -122, -100, -82, -67, -55, -45, -37, -30, -24, -18, -13, -8, 0, 8, 13, 18, 24, 30, 37, 45, 55, 67, 82, 100, 130, 170]; // yola yakın sık, uzakta seyrek
function zemin(a, b, mat) { // yolun a ile b arasındaki arazi
  const nx = Math.ceil((b - a) / 7), nz = ZS.length, n = (nx + 1) * nz, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3), I = [], v = new T.Vector3(), k = new T.Color(), c = new T.Color();
  const yesil = new T.Color('#8a9a5e'), koyu = new T.Color('#69825a'), saman = new T.Color('#d9b45f'), saman2 = new T.Color('#b98f45'), gri = new T.Color('#c3c3bd');
  for (let i = 0; i <= nx; i++) for (let j = 0; j < nz; j++) {
    const o = i * nz + j, x = lerp(a, b, i / nx), z = ZS[j]; P.set([x, yukseklik(x, z), z], o * 3); U.set([x / 26, z / 26], o * 2);
    v.set(yukseklik(x - 3, z) - yukseklik(x + 3, z), 6, yukseklik(x, z - 3) - yukseklik(x, z + 3)).normalize().toArray(N, o * 3); // komşu parçalarla dikişsiz
    const g = clamp(gur(x * 2.3, z * 2.3) * 0.7 + 0.5), bz = bozkir(x); k.copy(yesil).lerp(koyu, g); c.copy(saman).lerp(saman2, g); if (Math.sin(z * 0.16 + x * 0.02) > 0.75) c.lerp(koyu, 0.35); k.lerp(c, bz);
    const sehir = (1 - smooth(18, 60, Math.abs(z))) * (smooth(48, 62, x) * (1 - smooth(130, 150, x)) + smooth(425, 435, x) * (1 - smooth(625, 640, x))); k.lerp(gri, clamp(sehir) * 0.85).toArray(C, o * 3);
    if (i < nx && j < nz - 1) I.push(o, o + 1, o + nz, o + 1, o + nz + 1, o + nz);
  }
  const g = new T.BufferGeometry(); for (const [ad, d, e] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(ad, new T.BufferAttribute(d, e)); g.setIndex(I);
  const m = new T.Mesh(g, mat); m.receiveShadow = true; return m;
}
const zeminDoku = () => canvas(512, 512, (k, w) => { k.fillStyle = '#ececec'; k.fillRect(0, 0, w, w); const r = rng(12); for (let i = 0; i < 5200; i++) { const v = r() > 0.5 ? 255 : 150; k.fillStyle = `rgba(${v},${v},${v},${0.1 + r() * 0.2})`; const x = r() * w, y = r() * w; k.fillRect(x, y, 6 + r() * 16, 1.6); } }, { repeat: [1, 1] });

function yol() {
  const t = canvas(512, 1024, (c, w, h) => {
    c.fillStyle = '#4a4e54'; c.fillRect(0, 0, w, h); const r = rng(4);
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.07})`; c.fillRect(r() * w, r() * h, 2, 2); }
    c.fillStyle = 'rgba(20,22,26,.16)'; for (const x of [0.17, 0.36, 0.64, 0.83]) c.fillRect((x - 0.035) * w, 0, 0.07 * w, h);
    c.fillStyle = '#f0f1ee'; c.fillRect(w / 2 - 5, 0, 10, h * 0.5); c.fillRect(16, 0, 8, h); c.fillRect(w - 24, 0, 8, h);
  }, { repeat: [1, 1060 / 12], aniso: 16 }); // 12 m'de bir şerit çizgisi
  const g = new T.PlaneGeometry(YOL * 2, 1060); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2); g.translate(330, 0.02, 0);
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: t })); m.receiveShadow = true; return m;
}
function kaldirim() {
  const t = canvas(256, 256, (c, w, h) => { // fotoğraflardaki parke ve kırmızı kılavuz şerit
    c.fillStyle = '#b9b4aa'; c.fillRect(0, 0, w, h); const r = rng(8);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const v = 172 + r() * 26; c.fillStyle = `rgb(${v},${v - 4},${v - 13})`; c.fillRect(x * 64 + (y % 2) * 32 + 2 - 32, y * 32 + 2, 60, 28); }
    c.fillStyle = '#b5625c'; c.fillRect(0, 150, w, 34); c.fillStyle = 'rgba(80,20,20,.25)'; for (let x = 0; x < 8; x++) c.fillRect(x * 32, 150, 2, 34);
  }, { repeat: [1060 / 2.6, 1] });
  const o = new T.Group(), mat = new T.MeshLambertMaterial({ map: t }), taş = new T.MeshLambertMaterial({ color: '#cfccc4' });
  for (const s of [1, -1]) for (const [a, b] of [[-200, 214], [632, 860]]) {
    const L = b - a, g = new T.PlaneGeometry(L, 3); g.rotateX(-Math.PI / 2); g.attributes.uv.array.forEach((_, i, u) => { if (i % 2 === 0) u[i] *= L / 1060; });
    if (s < 0) for (let i = 1; i < g.attributes.uv.array.length; i += 2) g.attributes.uv.array[i] = 1 - g.attributes.uv.array[i];
    const m = new T.Mesh(g, mat); m.position.set((a + b) / 2, 0.16, s * (YOL + 1.75)); m.receiveShadow = true; o.add(m);
    const k = new T.Mesh(box(L, 0.17, 0.26), taş); k.position.set((a + b) / 2, 0.085, s * (YOL + 0.13)); k.receiveShadow = true; o.add(k);
  }
  return o;
}

/* ---------- çamlar ---------- */
let camG;
function camGeo() {
  if (camG) return camG; const b = new Batch(), r = rng(3); b.add(cyl(0.13, 0.2, 1.3, 6, true), '#5b4331', M(0, 0.6, 0));
  for (let i = 0; i < 7; i++) { const u = i / 6, g = new T.ConeGeometry(lerp(1.75, 0.35, u), lerp(2.0, 1.4, u), 10, 1, true), p = g.attributes.position, q = [], dy = [];
    for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const h = k % 11 % 10; q[h] ??= 1 + (r() - 0.5) * 0.34; dy[h] ??= r() * 0.25; p.setX(k, p.getX(k) * q[h]); p.setZ(k, p.getZ(k) * q[h]); p.setY(k, p.getY(k) - dy[h]); }
    g.computeVertexNormals(); b.add(g, '#1c3f33', M(0, 1.7 + i * 0.95, 0, 0, i * 0.7), '#4d7f5a'); }
  return (camG = b.build());
}
const camMat = lam({ side: T.DoubleSide });
function camlar(kok, tohum, siralar) { // [baş, son, adım, z, oynama]; yalnız güneş tarafındakiler yola gölge düşürür
  const r = rng(tohum); for (const guneste of [false, true]) { const yer = []; for (const [a, b, adim, z, oy] of siralar) if (z > 0 === guneste) for (let x = a; x < b; x += adim * (0.8 + r() * 0.4)) yer.push([x, z + (r() - 0.5) * oy, 0.8 + r() * 0.55]);
    if (!yer.length) continue; const m = new T.InstancedMesh(camGeo(), camMat, yer.length); m.castShadow = guneste;
    yer.forEach(([x, z, s], i) => { m.setMatrixAt(i, M(x, yukseklik(x, z), z, 0, r() * 6.3, 0, s, s * (0.95 + r() * 0.3), s)); m.setColorAt(i, new T.Color().setHSL(0.33, 0, 0.82 + r() * 0.18)); }); m.computeBoundingSphere(); kok.add(m); }
}

/* ---------- insanlar: hepsi tek çizim; yer, yön ve adım gölgelendiricide ---------- */
const AZAMI = 16;
export function insanlar(liste) { // [{ x, z, yon, boy, ust, alt, sac, canta, bas }]
  const parca = [], b0 = new T.BufferGeometry(); let nv = 0, ni = 0;
  liste.forEach(({ ust = '#33507a', alt = '#2a2e35', sac = '#2a1d16', canta, bas }, kim) => {
    const ekle = (uzuv, f) => { const b = new Batch(); f(b); const g = b.build(); parca.push([g, kim, uzuv]); nv += g.attributes.position.count; ni += g.index.count; };
    ekle(0, b => { b.add(rbox(0.24, 0.64, 0.42, 0.1, 2), ust, M(0, 1.1, 0)).add(new T.SphereGeometry(0.14, 12, 8), '#dba98a', M(0.02, 1.6, 0, 0, 0, 0, 1, 1.12, 1)).add(new T.SphereGeometry(0.15, 12, 6, 0, 7, 0, 1.45), sac, M(-0.015, 1.63, 0)); if (canta) b.add(rbox(0.18, 0.42, 0.32, 0.08, 1), canta, M(-0.2, 1.12, 0)); if (bas) b.add(cyl(0.15, 0.165, 0.09, 12), bas, M(0, 1.73, 0)); });
    for (const s of [1, -1]) { ekle(s, b => b.add(rbox(0.15, 0.78, 0.14, 0.05, 1), alt, M(0, 0.4, s * 0.09)).add(rbox(0.25, 0.09, 0.12, 0.04, 1), '#17181a', M(0.04, 0.045, s * 0.09))); ekle(2 * s, b => b.add(rbox(0.12, 0.6, 0.12, 0.05, 1), ust, M(0, 1.08, s * 0.27, s * 0.1)).add(rbox(0.09, 0.12, 0.09, 0.04, 1), '#dba98a', M(0, 0.76, s * 0.3))); }
  });
  const dizi = { position: new Float32Array(nv * 3), normal: new Float32Array(nv * 3), color: new Float32Array(nv * 3), uz: new Float32Array(nv * 2) }, I = new Uint16Array(ni); let vo = 0, io = 0;
  for (const [g, kim, uzuv] of parca) { const n = g.attributes.position.count; for (const a of ['position', 'normal', 'color']) dizi[a].set(g.attributes[a].array, vo * 3); for (let i = 0; i < n; i++) dizi.uz.set([kim, uzuv], (vo + i) * 2); for (let i = 0; i < g.index.count; i++) I[io + i] = g.index.array[i] + vo; vo += n; io += g.index.count; }
  for (const a in dizi) b0.setAttribute(a, new T.BufferAttribute(dizi[a], a === 'uz' ? 2 : 3)); b0.setIndex(new T.BufferAttribute(I, 1));
  const poz = [...Array(AZAMI)].map(() => new T.Vector4()), hal = [...Array(AZAMI)].map(() => new T.Vector4()), mat = lam();
  mat.onBeforeCompile = s => { s.uniforms.poz = { value: poz }; s.uniforms.hal = { value: hal };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 uz; uniform vec4 poz[${AZAMI}]; uniform vec4 hal[${AZAMI}];`).replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      int kim = int(uz.x + .5); vec4 PZ = poz[kim], HL = hal[kim]; float uzv = abs(uz.y), piv = uzv > 1.5 ? 1.36 : .78, acı_ = uzv < .5 ? 0. : sign(uz.y) * (uzv > 1.5 ? -.8 : 1.) * sin(HL.x) * HL.y + (uz.y > 1.5 ? HL.w : 0.);
      float ka = cos(acı_), sa = sin(acı_), ky = cos(PZ.z), sy = sin(PZ.z);
      objectNormal.xy = vec2(ka * objectNormal.x - sa * objectNormal.y, sa * objectNormal.x + ka * objectNormal.y); objectNormal.xz = vec2(ky * objectNormal.x + sy * objectNormal.z, -sy * objectNormal.x + ky * objectNormal.z);`.replaceAll('acı_', 'aci')).replace('#include <begin_vertex>', `vec3 transformed = position; transformed.y -= piv;
      transformed.xy = vec2(ka * transformed.x - sa * transformed.y, sa * transformed.x + ka * transformed.y); transformed.y += piv + abs(sin(HL.x)) * HL.y * .05;
      transformed.xz = vec2(ky * transformed.x + sy * transformed.z, -sy * transformed.x + ky * transformed.z); transformed = transformed * PZ.w + vec3(PZ.x, HL.z, PZ.y);`); };
  mat.customProgramCacheKey = () => 'insan';
  const mesh = new T.Mesh(b0, mat), kok = new T.Group(); mesh.frustumCulled = false; mesh.receiveShadow = true; kok.add(mesh);
  const golge = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: golgeDoku(), transparent: true, depthWrite: false, opacity: 0.5 }), liste.length); golge.frustumCulled = false; golge.renderOrder = 1; kok.add(golge);
  const yaz = () => { liste.forEach((_, i) => { const p = poz[i], y = hal[i].z; golge.setMatrixAt(i, M(p.x, y + 0.02, p.y, 0, 0, 0, 0.95 * p.w, 1, 0.8 * p.w)); }); golge.instanceMatrix.needsUpdate = true; };
  liste.forEach((k, i) => { poz[i].set(k.x, k.z, k.yon, k.boy ?? 1); hal[i].set(1.57, i % 2 ? 0.16 : -0.1, k.y ?? 0.17, 0); }); yaz();
  return { kok, poz, hal, yaz, n: liste.length, ilk: liste.map(k => [k.x, k.z, k.yon]) };
}

/* ---------- yapılar ---------- */
function pencere(b, x, y, z, w, h, cam = '#9db7c6', cer = '#f2f0ea') { b.add(box(w + 0.16, h + 0.16, 0.08), cer, M(x, y, z)).add(box(w, h, 0.1), cam, M(x, y, z + 0.01)).add(box(0.05, h, 0.13), cer, M(x, y, z)); }
function konak(b, isik, x, z, w, d, renk, katlar = 2, seed = 1) { // Odunpazarı evi: taş zemin, cumba, geniş saçak, kiremit
  const r = rng(seed), h0 = 2.7, H = h0 + katlar * 2.7, on = z + d / 2;
  b.add(box(w, h0, d), '#cfc6b6', M(x, h0 / 2, z)).add(box(w, H - h0, d), renk, M(x, h0 + (H - h0) / 2, z));
  const cw = w * 0.46, cx = x + (r() > 0.5 ? 1 : -1) * w * 0.2; // cumba
  b.add(box(cw, H - h0 - 0.1, 1.0), renk, M(cx, h0 + (H - h0) / 2, on + 0.5)); for (const s of [-1, 0, 1]) b.add(box(0.14, 0.9, 0.14), '#5b3b26', M(cx + s * cw * 0.42, h0 - 0.32, on + 0.4, 0.75));
  const ah = '#5b3b26'; for (const y of [h0, h0 + 2.7, H]) b.add(box(w + 0.14, 0.17, d + 0.14), ah, M(x, y, z)).add(box(cw + 0.12, 0.17, 1.12), ah, M(cx, y, on + 0.5));
  for (const s of [-1, 1]) b.add(box(0.16, H - h0, 0.16), ah, M(x + s * w / 2, h0 + (H - h0) / 2, on)).add(box(0.14, H - h0, 0.14), ah, M(cx + s * cw / 2, h0 + (H - h0) / 2, on + 1));
  const pn = (X, Y, Z, w2, h2) => { b.add(box(w2 + 0.2, h2 + 0.2, 0.08), '#fbf8f0', M(X, Y, Z)); isik.add(box(w2, h2, 0.1), '#8fb0c2', M(X, Y, Z + 0.01)); b.add(box(0.05, h2, 0.14), '#fbf8f0', M(X, Y, Z)).add(box(w2, 0.05, 0.14), '#fbf8f0', M(X, Y + h2 * 0.18, Z)); };
  for (let k = 0; k < katlar; k++) { const y = h0 + 1.4 + k * 2.7; for (const s of [-0.5, 0.5]) pn(cx + s * cw * 0.48, y, on + 1.01, 0.72, 1.45); const ox = cx > x ? x - w * 0.3 : x + w * 0.3; pn(ox, y, on + 0.02, 0.72, 1.45); }
  b.add(box(1.25, 2.1, 0.12), '#6b4427', M(cx > x ? x - w * 0.27 : x + w * 0.27, 1.05, on)).add(box(1.0, 1.0, 0.1), '#7b8d95', M(cx, 1.35, on + 0.02));
  const cat = new T.CylinderGeometry(0.42, 1, 1, 4, 1); cat.rotateY(Math.PI / 4); const s2 = Math.SQRT2 / 2;
  b.add(box(w + 1.7, 0.14, d + 2.1), '#6b4427', M(x, H + 0.12, z + 0.2)).add(cat.toNonIndexed(), '#b4512f', M(x, H + 1.05, z + 0.2, 0, 0, 0, (w + 1.7) * s2, 1.75, (d + 2.1) * s2), '#cc6a41').add(box(0.6, 1.3, 0.6), '#c9bfae', M(x - w * 0.22, H + 2.0, z - 0.6));
}
function fabrika(b, isik, x, z, n, w, renk) { // testere dişli çatı
  const d = 26, h = 8; b.add(box(n * w, h, d), renk, M(x, h / 2, z)).add(box(n * w + 0.1, 1.1, d + 0.1), '#7f878d', M(x, 0.55, z));
  for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * w, s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(w / 2, 3.2)]), g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); b.add(g, '#a4abb0', M(X, h, z - d / 2)); isik.add(box(0.1, 2.4, d - 2), '#bcd2dd', M(X + w / 2, h + 1.5, z)); isik.add(box(w * 0.62, 1.7, 0.1), '#9fb8c5', M(X, 5.1, z + d / 2 + 0.03)); if (i % 2) b.add(box(w * 0.55, 3.6, 0.14), '#59626a', M(X, 1.8, z + d / 2 + 0.03)); }
}
const baca = (b, x, z, h) => { b.add(cyl(1.0, 1.55, h, 18), '#c9b7a4', M(x, h / 2, z)); for (const k of [0.8, 0.89]) b.add(cyl(1.07 + 0.55 * (0.975 - k), 1.07 + 0.55 * (1.025 - k), h * 0.05, 18), KIRMIZI, M(x, h * k, z)); };


let golgeT; const golgeDoku = () => (golgeT ??= golgeTex());

export function dunyaKur() {
  const kok = new T.Group(), don = [], D = { kok, don, gruplar: [], geceCam: [], huzme: [], farlar: new Set(), stoplar: new Set() };
  const boya = lam(), isikMat = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ffb45e', emissiveIntensity: 0 }), huzmeMat = new T.MeshBasicMaterial({ map: parilti('255,190,120'), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false }); D.geceCam.push(isikMat); D.huzme.push(huzmeMat);
  const koy = (g, batch, { golge = false, mat = boya, alir = true } = {}) => { const m = new T.Mesh(batch.build(), mat); m.castShadow = golge; m.receiveShadow = alir; g.add(m); return m; };
  const grup = (ad, a, b, kur) => { const g = new T.Group(); g.visible = false; kok.add(g); D.gruplar.push({ ad, a, b, kok: g, hazir: false, kur: () => kur(g) }); };
  const blob = (g, yerler) => { const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: golgeDoku(), transparent: true, depthWrite: false, opacity: 0.62 }), yerler.length); yerler.forEach(([x, z, y, a, b], i) => m.setMatrixAt(i, M(x, 0.07, z, 0, y, 0, a, 1, b))); m.computeBoundingSphere(); m.renderOrder = 1; g.add(m); };
  const filo = (g, mini, oto) => { for (const [tur, yer] of [['minibus', mini], ['otobus', oto]]) if (yer?.length) { const f = filoYap(tur, yer); D.farlar.add(f.far); D.stoplar.add(f.stop); g.add(f.kok); } blob(g, [...mini.map(([x, z, y]) => [x, z, y, 7.6, 3.4]), ...(oto || []).map(([x, z, y]) => [x, z, y, 11, 4])]); };
  let lg; const lambalar = (g, a, b) => { // yol lambaları ve yere düşen ışıkları
    if (!lg) { const l = new Batch(); l.add(cyl(0.06, 0.1, 7.4, 6, true), '#8d949a', M(0, 3.7, 0)).add(boruKol(), '#8d949a').add(box(0.85, 0.09, 0.26), '#6d747a', M(0, 7.72, 1.9)); lg = l.build(); }
    const lx = []; for (let x = -131; x < 860; x += 24) if (x >= a && x < b) lx.push(x); const m = new T.InstancedMesh(lg, boya, lx.length), h = new T.InstancedMesh(new T.PlaneGeometry(13, 11).rotateX(-Math.PI / 2), huzmeMat, lx.length);
    lx.forEach((x, i) => { m.setMatrixAt(i, M(x, 0, -YOL - 3)); h.setMatrixAt(i, M(x, 0.2, -YOL - 0.8)); }); m.computeBoundingSphere(); h.computeBoundingSphere(); h.renderOrder = 1; g.add(m, h); };

  /* hep görünen: arazi, yol, kaldırım */
  D.taban = function* () { const mat = lam({ map: zeminDoku() }); for (const [a, b] of [[-200, 20], [20, 240], [240, 430], [430, 640], [640, 860]]) { kok.add(zemin(a, b, mat)); yield; } kok.add(yol()); yield; kok.add(kaldirim()); };

  /* 0: çamlı sokak ve arkadan gelen sıra */
  grup('sokak', -1, 1.9, function* (g) { camlar(g, 21, [[-110, 34, 5.4, -11, 2], [-110, 36, 6.5, -17, 4], [-110, 40, 9, -26, 9], [-110, -16, 8, 12.5, 2], [30, 60, 8, 13, 2], [60, 130, 14, -78, 20]]); yield; lambalar(g, -120, 214); });
  grup('konvoy', -1, 0.97, function* (g) { filo(g, [0, 1, 2, 3].map(i => [-9.5 - i * 8.2, 2.3, 0])); });

  /* 1: fabrikalar ve durak */
  grup('durak', 0.62, 2.1, function* (g) {
    const s = new Batch(), isik = new Batch(), dk = new Batch(); fabrika(s, isik, 84, -44, 5, 9, '#dfe3e4'); fabrika(s, isik, 142, -58, 4, 10, '#c9cfd2'); baca(s, 57, -46, 30); baca(s, 64, -54, 23); fabrika(s, isik, 22, -74, 4, 9, '#cfccc4'); yield;
    for (let i = 0; i < 3; i++) s.add(cyl(3.2, 3.2, 9, 18), '#e6e8e6', M(108.5, 4.5, -34 - i * 7.4)).add(new T.SphereGeometry(3.2, 18, 6, 0, 7, 0, 1.57), '#d3d7d6', M(108.5, 9, -34 - i * 7.4, 0, 0, 0, 1, 0.35, 1));
    koy(g, s); koy(g, isik, { mat: isikMat, alir: false }); yield;
    const x = 94.4, z = YOL + 2.6; for (const q of [-1, 1]) dk.add(cyl(0.05, 0.05, 2.5, 8), '#2f353b', M(x + q * 1.8, 1.4, z + 0.55)).add(cyl(0.05, 0.05, 2.5, 8), '#2f353b', M(x + q * 1.8, 1.4, z - 0.5));
    dk.add(rbox(4.2, 0.1, 1.6, 0.04), KIRMIZI, M(x, 2.7, z)).add(rbox(2.6, 0.07, 0.4, 0.03), '#8a5b3c', M(x, 0.62, z + 0.4)).add(box(0.06, 0.45, 0.3), '#2f353b', M(x - 1, 0.38, z + 0.4)).add(box(0.06, 0.45, 0.3), '#2f353b', M(x + 1, 0.38, z + 0.4)); koy(g, dk, { golge: true });
    const is = ['#2f5d8c', '#e0872b', '#3e4a57', '#2f5d8c', '#7a2f36', '#46604f']; D.isciler = insanlar([[x - 3.3, z - 1.2, 2.9], [x - 2.6, z - 0.8, 3.0], [x - 1.2, z - 1.1, 1.3], [x - 0.4, z - 0.7, 1.6], [x + 0.9, z - 1.15, 1.4], [x + 2.3, z - 0.9, 1.9]].map(([x, z, yon], i) => ({ x, z, yon, ust: is[i], bas: i % 3 === 1 ? '#f2c230' : null, sac: i % 2 ? '#1f1712' : '#4a3222' }))); g.add(D.isciler.kok);
    camlar(g, 5, [[120, 142, 6, -15, 3]]);
  });

  /* 2: Odunpazarı ve okul */
  grup('okul', 1.5, 2.96, function* (g) {
    const r = rng(77), sabit = new Batch(), isik = new Batch(), pastel = ['#e9d8a6', '#c8dbe0', '#e7b9a4', '#f0ead9', '#b9cfae', '#d9b3bb', '#e6c987', '#cfd6e6'];
    let hx = 143; for (let i = 0; i < 8; i++) { const w = 6 + r() * 2.2; if (hx + w > 199) break; konak(sabit, isik, hx + w / 2, -13.6 - r() * 0.8, w, 7, pastel[i], i % 3 === 1 ? 1 : 2, i + 5); hx += w + 0.7; if (i % 3 === 2) yield; }
    hx = 146; for (let i = 0; i < 6; i++) { const w = 7 + r() * 2; konak(sabit, isik, hx + w / 2, -27 - r() * 3, w, 7, pastel[(i * 3 + 2) % 8], 2, i + 40); hx += w + 2; } yield;
    sabit.add(box(30, 10, 11), '#efe3c4', M(217, 5, -20)).add(box(30.4, 0.5, 11.4), '#b04a36', M(217, 10.2, -20)).add(box(7, 11.6, 1), '#b04a36', M(217, 5.8, -14.2)).add(box(3, 2.8, 0.3), '#4e3626', M(217, 1.4, -13.6));
    for (let k = 0; k < 3; k++) for (let i = 0; i < 10; i++) if (Math.abs(i - 4.5) > 1.2) { sabit.add(box(1.9, 1.8, 0.1), '#fbf8f0', M(203.5 + i * 3, 2 + k * 3.1, -14.45)); isik.add(box(1.65, 1.55, 0.12), '#8fb0c2', M(203.5 + i * 3, 2 + k * 3.1, -14.44)); }
    sabit.add(cyl(0.06, 0.08, 9, 8), '#d9dcdd', M(207, 4.5, -11)); const bayrak = new T.Mesh(new T.PlaneGeometry(2.7, 1.8, 14, 6), new T.MeshLambertMaterial({ side: T.DoubleSide, map: canvas(270, 180, (c) => { c.fillStyle = '#E30A17'; c.fillRect(0, 0, 270, 180); c.fillStyle = '#fff'; c.beginPath(); c.arc(90, 90, 45, 0, 7); c.fill(); c.fillStyle = '#E30A17'; c.beginPath(); c.arc(101.25, 90, 36, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 5; i++) { const a = Math.PI + (i * 4 * Math.PI) / 5; c.lineTo(150 + 22.5 * Math.cos(a), 90 + 22.5 * Math.sin(a)); } c.fill(); }) }));
    bayrak.position.set(208.4, 7.9, -11); g.add(bayrak); don.push(t => { if (!g.visible) return; const p = bayrak.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 2.4 - t * 4) * 0.12 * (p.getX(i) / 2.7 + 0.5)); p.needsUpdate = true; });
    koy(g, sabit, { golge: true }); yield; koy(g, isik, { mat: isikMat, alir: false });
    const cz = YOL + 1.5; D.ogrenciler = insanlar([[180.3, cz + 0.2, 0.2, '#c9372c', '#2b6cb0'], [179.6, cz + 0.95, 0.5, '#2b6cb0', '#e0a52b'], [178.8, cz + 0.05, 2.9, '#3a7d5b', '#c9372c'], [178.0, cz + 0.95, 0.3, '#e0a52b', '#5b3f8c'], [176.7, cz - 0.5, -0.5, '#e8e14a', null]].map(([x, z, yon, ust, canta], i) => ({ x, z, yon, ust, canta, boy: i < 4 ? 0.7 + (i % 2) * 0.06 : 1, alt: i < 4 ? '#37404c' : '#2b3440', sac: '#3a2418' }))); g.add(D.ogrenciler.kok); // sonuncusu rehber personel
    camlar(g, 8, [[205, 240, 11, -24, 14]]);
  });

  /* 3: bozkır */
  grup('ruzgar', 1.62, 7.1, function* (g) {
    const sabit = new Batch(), pervane = [], r = rng(9); for (const [x, z, s] of [[418, -128, 1.15], [392, -150, 1.3], [446, -158, 1.2], [364, -122, 1.0]]) {
      const y = yukseklik(x, z); sabit.add(cyl(0.45 * s, 0.95 * s, 34 * s, 10, true), '#f1f3f3', M(x, y + 17 * s, z)).add(rbox(3.6 * s, 1.3 * s, 1.3 * s, 0.4, 1), '#f1f3f3', M(x - 0.6, y + 34.4 * s, z));
      const p = new Batch(); for (let i = 0; i < 3; i++) { const k = new T.ConeGeometry(0.75, 17, 4); k.translate(0, 8.5, 0); p.add(k, '#f6f7f7', M(0, 0, 0, 0, 0, 0, 1).multiply(M(0, 0, 0, (i * 2 * Math.PI) / 3)).multiply(M(0, 0, 0, 0, 0, 0, 0.25, 1, 1))); }
      const m = new T.Mesh(p.build(), boya); m.position.set(x - 2.7 * s, y + 34.4 * s, z); m.scale.setScalar(s); m.rotation.x = r() * 6; g.add(m); pervane.push(m); }
    koy(g, sabit); don.push((t, dt) => pervane.forEach((m, i) => (m.rotation.x += dt * (0.7 + i * 0.08))));
  });
  grup('bozkir', 1.75, 5.2, function* (g) {
    const sabit = new Batch();
    const tabela = canvas(1024, 440, (c, w, h) => { c.fillStyle = '#0d56a6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 12; c.strokeRect(18, 18, w - 36, h - 36); c.fillStyle = '#fff'; c.font = '700 118px Archivo, Arial, sans-serif'; c.textBaseline = 'middle'; for (const [t, y] of [['Bozüyük', 150], ['Bursa', 300]]) { c.fillText(t, 200, y); c.save(); c.translate(120, y); c.lineWidth = 20; c.beginPath(); c.moveTo(0, 42); c.lineTo(0, -34); c.moveTo(-30, -6); c.lineTo(0, -38); c.lineTo(30, -6); c.stroke(); c.restore(); } });
    const tb = new T.Mesh(new T.PlaneGeometry(6.4, 2.75), new T.MeshLambertMaterial({ map: tabela })); tb.position.set(338, 5.3, YOL + 4.6); tb.rotation.y = -Math.PI / 2; g.add(tb); for (const s of [-2.2, 2.2]) sabit.add(cyl(0.09, 0.09, 7, 8), '#9aa1a6', M(338.12, 3.4, YOL + 4.6 + s)); sabit.add(box(0.06, 2.8, 6.5), '#8a9197', M(338.06, 5.3, YOL + 4.6));
    for (let x = 214; x < 424; x += 4) for (const s of [1, -1]) if (x % 8 === 6) sabit.add(box(0.12, 0.85, 0.12), '#f3f3ef', M(x, 0.42, s * (YOL + 1))).add(box(0.13, 0.14, 0.13), KIRMIZI, M(x, 0.72, s * (YOL + 1)));

    koy(g, sabit); yield; camlar(g, 6, [[392, 428, 7, -30, 9]]); yield; D.yoldas = [new T.Group(), new T.Group()]; g.add(...D.yoldas); filo(D.yoldas[0], [[329, 2.3, 0]]); filo(D.yoldas[1], [], [[346, -2.3, Math.PI]]);
  });

  /* 4: atölye (önü açık kesit) */
  grup('atolye', 2.7, 5.97, function* (g) {
  const A = DURAK[4], aw = 30, az0 = -11, az1 = 7.5, ah = 9.2;
  const zt = canvas(1024, 640, (c, w, h) => { c.fillStyle = '#8f989e'; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h * 0.55, 30, w / 2, h * 0.55, 460); g.addColorStop(0, 'rgba(235,240,243,.8)'); g.addColorStop(1, 'rgba(235,240,243,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); dama(c, 0, h - 26, w, 26); c.strokeStyle = '#f0c419'; c.lineWidth = 7; const y = h * (11 / 18.5); c.strokeRect(w / 2 - 140, y - 70, 280, 140); });
  const zm = new T.Mesh(new T.PlaneGeometry(aw, az1 - az0).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: zt, roughness: 0.28, metalness: 0 })); zm.position.set(A, 0.05, (az0 + az1) / 2); zm.receiveShadow = true; g.add(zm);
  const at = new Batch();
  at.add(box(aw, ah, 0.4), '#b9c0c4', M(A, ah / 2, az0 - 0.2), '#d3d7d8').add(box(aw, 2.6, 0.06), '#8f1c2a', M(A, 1.3, az0 + 0.04));
  const ct = new Batch(); ct.add(box(aw + 0.8, 0.5, az1 - az0 + 0.6), '#5a6168', M(0, ah + 0.25, (az0 + az1) / 2)).add(box(9, 1.5, 0.3), KIRMIZI, M(-aw / 2 + 5, ah + 1.2, az1));
  for (const s of [-1, 1]) at.add(box(0.4, ah, 5.6), '#a9b1b6', M(A + s * aw / 2, ah / 2, az0 + 2.6), '#c6cccf').add(box(0.4, ah - 5, az1 + 5.6), '#b4bbbf', M(A + s * aw / 2, 5 + (ah - 5) / 2, (az1 - 5.6) / 2)).add(box(0.5, ah, 0.5), '#5a6168', M(A + s * aw / 2, ah / 2, az1)).add(rbox(0.7, 0.7, 12.4, 0.2, 1), '#7c848a', M(A + s * aw / 2, 5.15, 0.6));
  for (let i = -2; i <= 2; i++) ct.add(box(0.22, 0.5, az1 - az0), '#6b7279', M(i * 6, ah - 0.3, (az0 + az1) / 2)); const cati = new T.Mesh(ct.build(), lam()); cati.position.x = A; g.add(cati);
  for (const s of [-1, 1]) { at.add(rbox(3.4, 0.95, 0.75, 0.05, 1), '#23272c', M(A + s * 7.4, 0.5, az0 + 0.75)).add(rbox(3.6, 0.09, 0.85, 0.03, 1), '#8a5b3c', M(A + s * 7.4, 1.02, az0 + 0.75)).add(box(3.4, 1.9, 0.07), '#b9bfc2', M(A + s * 7.4, 2.3, az0 + 0.1)); // tezgâh ve takım panosu
    for (let i = 0; i < 9; i++) at.add(box(0.07, 0.35 + (i % 4) * 0.14, 0.05), i % 3 ? '#4a5157' : KIRMIZI, M(A + s * 7.4 - 1.4 + i * 0.35, 2.9 - (0.35 + (i % 4) * 0.14) / 2, az0 + 0.17)); for (let i = 0; i < 6; i++) at.add(new T.TorusGeometry(0.1 + i * 0.012, 0.025, 4, 10), '#4a5157', M(A + s * 7.4 - 1.3 + i * 0.5, 1.75, az0 + 0.17)); }
  for (const [dx, dz2] of [[-5.4, -5.6], [5.6, -5.2]]) at.add(rbox(0.95, 0.95, 0.55, 0.05, 1), KIRMIZI, M(A + dx, 0.62, dz2)).add(rbox(0.97, 0.05, 0.57, 0.02, 1), '#1e2125', M(A + dx, 1.12, dz2)).add(box(0.8, 0.02, 0.02), '#e8eaea', M(A + dx, 0.85, dz2 + 0.285)).add(box(0.8, 0.02, 0.02), '#e8eaea', M(A + dx, 0.6, dz2 + 0.285)).add(box(0.8, 0.02, 0.02), '#e8eaea', M(A + dx, 0.36, dz2 + 0.285));
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3 - (i % 2); k++) at.add(new T.TorusGeometry(0.36, 0.15, 6, 12), '#191a1c', M(A + 11.4 + i * 0.95 - 1.2, 0.2 + k * 0.3, az0 + 1.1, Math.PI / 2));
  
  yield;
  // çekici: ikinci bölmede
  const tx = A - 10.2, tz = -5.4; at.add(rbox(2.3, 2.75, 2.45, 0.22, 1), '#f1f2f0', M(tx, 2.15, tz)).add(box(0.05, 1.05, 2.05), '#1a2227', M(tx + 1.14, 2.75, tz)).add(rbox(0.12, 1.0, 2.0, 0.04, 1), '#24282d', M(tx + 1.13, 1.3, tz)).add(rbox(0.35, 0.5, 2.45, 0.1, 1), '#2c3136', M(tx + 1.1, 0.62, tz)).add(rbox(4.2, 0.3, 0.95, 0.05, 1), '#2c3136', M(tx - 2.6, 0.95, tz)).add(cyl(0.55, 0.55, 0.12, 20), '#14171a', M(tx - 2.9, 1.2, tz)).add(rbox(1.2, 0.8, 2.3, 0.2, 1), '#f1f2f0', M(tx - 0.3, 3.8, tz)); for (const s of [1, -1]) { for (const x of [0.4, -2.6, -3.85]) at.add(cyl(0.5, 0.5, 0.34, 16), '#1a1b1d', M(tx + x, 0.52, tz + s * 1.05, Math.PI / 2)).add(cyl(0.28, 0.28, 0.36, 12), '#b9bfc2', M(tx + x, 0.52, tz + s * 1.05, Math.PI / 2)); at.add(rbox(0.12, 0.7, 0.3, 0.05, 1), '#16181b', M(tx + 1.1, 2.7, tz + s * 1.45)).add(box(0.03, 0.2, 0.42), '#f6f3df', M(tx + 1.29, 0.72, tz + s * 0.85)); }
  // iki kolonlu lift
  const kl = new Batch(); for (const s of [-1, 1]) { kl.add(rbox(0.55, 0.08, 0.75, 0.02, 1), '#8f1c2a', M(0, 0.09, s * 1.95)).add(rbox(0.36, 4.3, 0.3, 0.03, 1), KIRMIZI, M(0, 2.2, s * 2.02)).add(box(0.16, 4.1, 0.05), '#6f1520', M(0, 2.2, s * 1.86)); }
  const kolon = new T.Mesh(kl.build(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })); kolon.position.x = A; kolon.castShadow = true; g.add(kolon);
  const am = new T.Mesh(at.build(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })); am.castShadow = false; am.receiveShadow = true; g.add(am);
  const kol = new Batch(); for (const s of [-1, 1]) { kol.add(rbox(0.44, 0.5, 0.36, 0.04, 1), '#2a2e33', M(0, 0.1, s * 1.98)); for (const q of [-1, 1]) kol.add(rbox(1.35, 0.1, 0.13, 0.03, 1), '#f0c419', M(q * 0.68, 0, s * 1.5, 0, q * s * 0.62)).add(cyl(0.09, 0.09, 0.12, 14), '#17191b', M(q * 1.22, 0.09, s * 1.12)); }
  const lift = new T.Mesh(kol.build(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })); lift.castShadow = true; lift.position.set(A, 0.2, 0); g.add(lift);
  const tup = new T.InstancedMesh(rbox(3.4, 0.07, 0.24, 0.03, 1), new T.MeshBasicMaterial({ color: '#ffffff', fog: false }), 10); let ti = 0; for (const z of [-6.5, -1.5]) for (let i = -2; i <= 2; i++) tup.setMatrixAt(ti++, M(i * 5.4, ah - 0.75, z)); cati.add(tup);
  const levha = new T.MeshLambertMaterial({ transparent: true, map: canvas(8, 8, () => {}) }); // binanın iki dış duvarında logo
  for (const q of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(q > 0 ? 5 : 5, 0.946), levha); m.position.set(A + q * (aw / 2 + 0.24), q > 0 ? 6.9 : 7.1, q > 0 ? -7.8 : 0.8); m.rotation.y = (q * Math.PI) / 2; m.scale.setScalar(q > 0 ? 1.1 : 1.9); g.add(m); }
  new T.TextureLoader().load(new URL('../../logo.svg', import.meta.url).href, t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; levha.map = t; });

    D.ustalar = insanlar([[A - 7.0, az0 + 1.75, 1.57], [A + 6.6, -3.6, 2.4]].map(([x, z, yon]) => ({ x, z, yon, y: 0.05, ust: '#22406e', alt: '#22406e', sac: '#1f1712' }))); g.add(D.ustalar.kok);
    Object.assign(D, { cati, lift, kolon });
  });

  /* 5: filo alanı; öndeki ana araçla birlikte sıralar */
  grup('filo', 4.72, 6.02, function* (g) {
  const F = DURAK[5]; const ft = new T.Mesh(new T.PlaneGeometry(112, 44).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#7b8087' })); ft.position.set(F - 14, 0.035, 0); ft.receiveShadow = true; g.add(ft);
  const cizgi = new Batch(); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) cizgi.add(box(7.4, 0.01, 0.12), '#e9ebe8', M(F - 9.6 - i * 6.4, 0.05, s * (9.6), 0, -s * 0.62)); const cm = new T.Mesh(cizgi.build(), lam()); g.add(cm);
    yield; const mb = [], ob = []; for (let i = 0; i < 6; i++) { mb.push([F - 6 - i * 6.4, 8.8, 0.62]); ob.push([F - 7.5 - i * 7.4, -10, -0.62]); } for (let i = 0; i < 3; i++) mb.push([F - 12 - i * 11, 0, 0]); filo(g, mb, ob);
    const pr = new T.InstancedMesh(new T.PlaneGeometry(1.7, 1.7).rotateY(Math.PI / 2), new T.MeshBasicMaterial({ map: parilti('255,238,205'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }), (mb.length + ob.length) * 2); let n = 0;
    for (const [l, px, py, pz] of [[mb, 3.1, 0.98, 0.7], [ob, 5.35, 0.98, 0.95]]) for (const [x, z, y] of l) for (const s of [1, -1]) pr.setMatrixAt(n++, M(x, 0, z, 0, y).multiply(M(px, py, s * pz))); pr.computeBoundingSphere(); dalgaKat(pr.material, 'gl_FragColor.rgb *= smoothstep(0., 2., dk) * (.55 + 1.6 * exp(-max(dk, 0.) * .16));', '#include <opaque_fragment>'); g.add(pr); D.pirilti = pr.material;
  });

  /* 6: yine çamlı sokak */
  grup('son', 5.3, 7.1, function* (g) { camlar(g, 22, [[634, 760, 5.4, -11, 2], [634, 760, 6.5, -17, 4], [634, 770, 9, -27, 9], [706, 770, 8, 12.5, 2]]); yield; lambalar(g, 608, 800); yield; filo(g, [[677, -2.3, Math.PI]]); });
  return D;
}
function boruKol() { return new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, 7.3, 0), new T.Vector3(0, 7.75, 0.6), new T.Vector3(0, 7.8, 1.8)]), 6, 0.05, 5); }
export function parilti(rgb) { return canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.35, `rgba(${rgb},.38)`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }); }
export function golgeTex() { return canvas(128, 64, (c) => { for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(0,0,0,.15)'; const e = i * 1.5; c.beginPath(); c.roundRect(4 + e, 4 + e, 120 - 2 * e, 56 - 2 * e, 14); c.fill(); } }); }
