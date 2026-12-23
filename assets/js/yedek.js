// WebGL olmayan cihazlar için: aynı yolculuk, önceden çizilmiş karelerle.
const KARE = [[0, '0', 5.75, true], [0.9, '1', 6.7, false], [1.9, '2', 8.1, false], [2.9, '3', 11.5, false], [3.9, '4', 13.5, false], [4.14, '4b', 14.5, false], [4.9, '5', 18.9, true], [5.9, '6', null, false]];
export function yedekKur(perde) {
  let c = 0, simdi = 12, son = '', dikey = false, dar = false;
  const im = [0, 1].map(() => { const i = document.createElement('img'); i.alt = ''; i.className = 'kare'; perde.append(i); return i; }); let ust = 0;
  const bul = () => KARE.findLast(k => c >= k[0]), gece = () => simdi < 6 || simdi > 18.6;
  const adres = k => new URL(`../img/kare/${dikey ? 'd' : 'y'}-${k[1]}${k[1] === '6' && gece() ? 'g' : ''}.webp`, import.meta.url).href;
  function goster() {
    const k = bul(), ad = adres(k); if (ad === son) return; son = ad;
    const i = im[(ust ^= 1)]; i.src = ad; i.style.objectPosition = dikey && k[1] === '4b' ? '50% 0' : dikey || !dar ? '' : k[1] === '2' ? '22% 50%' : '74% 50%';
    i.decode().catch(() => {}).then(() => { if (son !== ad) return; i.classList.add('ustte'); im[ust ^ 1].classList.remove('ustte'); const s = KARE[KARE.indexOf(k) + 1]; if (s) new Image().src = adres(s); });
  }
  const api = { kapat() { son = ''; im.forEach(i => i.classList.remove('ustte')); },  atla(x) { c = x; }, acik: false, get c() { return c; }, hedef(x) { c = x; }, simdi(s) { simdi = s; }, sec() {}, korna() {}, aracta: () => false, boyut() { const o = innerWidth / innerHeight; dikey = o < 0.62; dar = o < 1.3; },
    kare() { goster(); return bul()[2] ?? simdi; }, noktalar: () => (c > 4.16 && c < 4.82 ? {} : null), get murekkep() { const k = bul(); return k[1] === '6' ? gece() : k[3]; } };
  api.boyut(); return api;
}
