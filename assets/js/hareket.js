// Canlandırma: her durakta tek bir küçük olay. Zaman, sahneye varınca işler; kaydırma yalnız yeri belirler.
import { lerp, clamp, smooth } from './geo.js';
import { DURAK } from './dunya.js';
import { DALGA } from './arac.js';

export const DUR1 = DURAK[1] + 1.5, DUR2 = DURAK[2], DUR6 = DURAK[6]; // servisin kaldırıma yanaştığı yerler
const YK = 0.17, KX = -0.11; // kaldırım yüksekliği, kapının araçtaki yeri
const kaldirimda = (x, d) => smooth(d - 17, d - 4, x) * (1 - smooth(d + 3, d + 16, x));
export const yanas = x => kaldirimda(x, DUR1) + kaldirimda(x, DUR2) + 0.9 * kaldirimda(x, DUR6); // yola göre sağa kayma, metre
const cik = u => 1 - Math.pow(1 - clamp(u), 3), donusFark = (a, b) => ((((b - a) % 6.2832) + 9.4248) % 6.2832) - 3.1416;

export function hareketKur(D, durgun) {
  // sahne saatleri: [ad, başlar, biter, sıfırlanır (önce, sonra), durgun görünüm anı]
  const saat = { is: [1.0, 1.78, 0.74, 2.12, 5.2], okul: [2.0, 2.78, 1.76, 2.97, 9.4], yol: [2.98, 3.8, 2.86, 3.97, 1.2], filo: [5.0, 5.8, 4.94, 5.97, 9], son: [5.98, 9, 5.8, 9, 6] };
  const T = {}; for (const k in saat) T[k] = durgun ? saat[k][4] : 0;
  const H = { ox: 0, kapi: 0, sinyal: 0, kam: 0, canli: false, T };
  const yuru = (n, hiz) => [...Array(n)].map(() => ({ q: 0, faz: Math.random() * 6, yon: null, hiz }));
  const isci = yuru(6, 1.75), ogr = yuru(5, 1.45), usta = { x: null, z: 0, faz: 0, yon: 0, kol: 0 };

  // çizgi üstünde yürüyen kişi: d metre sonra nerede, nereye bakıyor
  function yerlestir(I, i, k, nokta, dt, son, boy) {
    let d = k.q, a = 0, L = 0; while (a < nokta.length - 2) { L = Math.hypot(nokta[a + 1][0] - nokta[a][0], nokta[a + 1][1] - nokta[a][1], nokta[a + 1][2] - nokta[a][2]); if (d <= L) break; d -= L; a++; }
    const p = nokta[a], r = nokta[a + 1], dx = r[0] - p[0], dz = r[1] - p[1]; L = Math.hypot(dx, dz, r[2] - p[2]); let f = clamp(d / (L || 1)); if (f > 0.9999) f = 1; const bitti = a === nokta.length - 2 && f >= 1, basta = k.q <= 0;
    const hedef = basta || (bitti && son != null) ? son?.[basta ? 0 : 1] ?? 0 : Math.hypot(dx, dz) > 0.25 ? Math.atan2(-dz, dx) : k.yon ?? 0;
    k.yon = k.yon == null || dt > 0.5 ? hedef : k.yon + donusFark(k.yon, hedef) * (1 - Math.exp(-dt * 7)); const yurur = !basta && !bitti; k.gen = lerp(k.gen ?? 0, yurur ? 0.55 : 0, 1 - Math.exp(-dt * 9));
    I.poz[i].set(lerp(p[0], r[0], f), lerp(p[1], r[1], f), k.yon, boy); I.hal[i].set(k.gen > 0.02 ? k.faz : 1.57, k.gen > 0.02 ? k.gen : i % 2 ? 0.12 : -0.08, lerp(p[2], r[2], f), 0);
    return bitti;
  }
  const uzunluk = n => { let L = 0; for (let i = 1; i < n.length; i++) L += Math.hypot(n[i][0] - n[i - 1][0], n[i][1] - n[i - 1][1], n[i][2] - n[i - 1][2]); return L; };
  const koltuk = [[-0.95, 0.5], [-0.95, -0.22], [-1.55, 0.5], [-1.55, -0.22], [-2.2, 0.5], [-2.84, 0.5]];

  H.once = (c, dt) => { // araç yerleşmeden: saatler ve aracın kendi hareketi
    H.canli = false;
    for (const k in saat) { const [a, b, s0, s1] = saat[k]; if (durgun) continue; if (c < s0 || c > s1) T[k] = 0; else if (c >= a && c <= b) T[k] += dt; if (c >= a && c <= b && T[k] < { is: 13, okul: 13, yol: 24, filo: 6, son: 5 }[k]) H.canli = true; }
    const gelis = (t, g0, g1) => -7 * (1 - cik(t / 2)) * smooth(g0, g1, c), son = c > 5.8;
    const y1 = gelis(T.is, 0.74, 1.0) * (c < 1.8), y2 = gelis(T.okul, 1.76, 2.0) * (c > 1.76 && c < 2.8), y6 = son ? gelis(T.son, 5.8, 5.98) : 0;
    H.on = 46 * (1 - Math.exp(-T.yol / 6.5)); H.seyir = H.on * (1 - smooth(3.8, 3.96, c)); H.ox = y1 + y2 + y6 + (c > 2.86 && c < 3.97 ? H.seyir : 0); H.kam = -(y1 + y2 + y6) * 0.3;
    const ac = (t, a, b) => smooth(a, a + 0.8, t) * (1 - smooth(b, b + 0.8, t));
    H.kapi = c < 1.9 ? ac(T.is, 2.1, 11.6) * (1 - smooth(1.7, 1.77, c)) : c < 2.9 ? ac(T.okul, 2.1, 10.6) * (1 - smooth(2.7, 2.77, c)) : son ? ac(T.son, 2.2, 1e9) : 0;
    const ts = c < 1.8 ? T.is : c < 2.8 ? T.okul : son ? T.son : 0; H.sinyal = !durgun && ts > 0.05 && ts < 2.4 && ts % 0.7 < 0.38 ? 1 : 0;
    DALGA.value.set(0, 1e6); if (c > 4.94 && c < 5.97) DALGA.value.set(DURAK[5], T.filo * 19);
    return H;
  };

  H.sonra = (c, dt, x, z, sec) => { // araç yerleştikten sonra: insanlar ve yoldaşlar
    const xd = x + KX;
    if (D.isciler?.kok.parent.visible && (D.isciler.kok.visible = c < 1.96)) { const I = D.isciler;
      isci.forEach((k, i) => { const [a, b, yon] = I.ilk[i], s = koltuk[i], n = [[a, b, YK], [xd + 0.25, 5.25, YK], [xd, z + 0.72, 0.55], [xd, z + 0.15, 0.89], [x + s[0], z + s[1] * 0.5, 0.89], [x + s[0], z + s[1], 0.33]], L = uzunluk(n), git_ = T.is > 2.5 + i * 0.8 && c < 1.72;
        if (durgun) k.q = clamp((T.is - 2.5 - i * 0.8) * k.hiz, 0, L); else { const e = k.q; k.q = clamp(e + dt * k.hiz * (git_ || e > L - 3.4 ? 1 : c > 1.72 ? -1 : 0), 0, L); if (T.is === 0) k.q = 0; k.faz += Math.abs(k.q - e) * 4.9; } yerlestir(I, i, k, n, dt, [yon, 0], 1); }); I.yaz(); }
    if (D.ogrenciler?.kok.parent.visible && (D.ogrenciler.kok.visible = c >= 1.96)) { const I = D.ogrenciler;
      ogr.forEach((k, i) => { const rehber = i === 4, sira = rehber ? 0 : i + 1, [a, b, yon] = I.ilk[i], s = koltuk[sira], n = [[x + s[0], z + s[1], 0.33], [x + s[0], z + s[1] * 0.5, 0.89], [xd, z + 0.15, 0.89], [xd, z + 0.72, 0.55], [xd + (rehber ? 0.5 : 0.1), 5.2, YK], ...(rehber ? [] : [[xd + 2.4, 5.9 + (i % 2) * 0.5, YK]]), [a, b, YK]], L = uzunluk(n);
        if (durgun) k.q = clamp((T.okul - 2.4 - sira * 1.05) * k.hiz, 0, L); else { const e = k.q; k.q = clamp(e + dt * k.hiz * ((T.okul > 2.4 + sira * 1.05 && c < 2.7) || (e > 1.6 && e < L) ? 1 : 0), 0, L); if (T.okul === 0) k.q = 0; k.faz += Math.abs(k.q - e) * (rehber ? 4.9 : 6.6); }
        const bitti = yerlestir(I, i, k, n, dt, [0, yon], rehber ? 1 : 0.7 + (i % 2) * 0.06); if (rehber) I.hal[i].w = bitti ? 0.95 + (durgun ? 0 : Math.sin(T.okul * 2.2) * 0.12) : 0; else if (i === 2 && bitti) I.hal[i].w = 2.7 + (durgun ? 0 : Math.sin(T.okul * 7) * 0.25); }); I.yaz(); }
    if (D.yoldas) { const o = D.yoldas[0]; o.position.x = H.on + 130 * smooth(3.76, 3.95, c); o.visible = o.position.x < 100; D.yoldas[1].position.x = c < 3.8 ? 24 - Math.min(T.yol, 14) * 10 : -116; D.yoldas[1].visible = c < 3.8; }
    if (D.ustalar?.kok.parent.visible) { const I = D.ustalar, A = DURAK[4], u = usta, dik = c > 4.08 && c < 4.86, h = !dik ? [A + 6.6, -3.6, 2.4] : sec ? { motor: [A + 4.7, 1.5, 3.0], fren: [A + 4.3, 1.9, 2.8], makas: [A - 3.5, 2.2, 0.5], beyin: [A + 4.4, 2.0, 2.9], bakim: [A - 4.4, 1.6, 0.2] }[sec] : [A + 4.6, 1.9, 2.8];
      if (u.x == null || durgun) { u.x = h[0]; u.z = h[1]; u.yon = h[2]; } const karsi = (u.x - A) * (h[0] - A) < 0, g = karsi && u.z < 3 ? [u.x, 3.1] : karsi ? [h[0], 3.1] : h, dx = g[0] - u.x, dz = g[1] - u.z, m = Math.hypot(dx, dz), hz = Math.min(m, dt * 2.3), yurur = m > 0.05;
      if (yurur) { u.x += (dx / m) * hz; u.z += (dz / m) * hz; u.faz += hz * 4.9; H.canli = true; } u.yon += donusFark(u.yon, yurur ? Math.atan2(-dz, dx) : h[2]) * (1 - Math.exp(-dt * 8)); u.gen = lerp(u.gen ?? 0, yurur ? 0.55 : 0, 1 - Math.exp(-dt * 10)); u.kol = lerp(u.kol, dik && sec && !yurur ? 1.75 : 0, 1 - Math.exp(-dt * 6)); u.t = (u.t ?? 0) + (durgun ? 0 : dt);
      I.poz[1].set(u.x, u.z, u.yon, 1); I.hal[1].set(u.gen > 0.02 ? u.faz : 1.57, u.gen > 0.02 ? u.gen : 0.1, 0.05, u.kol + (u.kol > 1 ? Math.sin(u.t * 3.1) * 0.09 : 0)); I.hal[0].w = 1.15 + Math.sin(u.t * 5.2) * 0.16; I.yaz(); }
  };
  return H;
}
