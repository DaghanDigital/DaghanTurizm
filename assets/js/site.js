// Sayfa davranışı: kaydırma -> sahne, saat, parçalar, teklif cümlesi.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], kokEl = document.documentElement;
const az = matchMedia('(prefers-reduced-motion: reduce)'), qs = new URLSearchParams(location.search);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* ---------- Eskişehir'de şu an ---------- */
const GUN = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'];
function eskisehir() { const d = new Date(Date.now() + 3 * 36e5); return { s: d.getUTCHours() + d.getUTCMinutes() / 60, gun: d.getUTCDay(), d }; } // Türkiye saati: UTC+3, yıl boyu
const yaz = s => { const m = Math.floor((((s % 24) + 24) % 24) * 60 + 1e-6); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const ACILIS = 8.5, KAPANIS = 19;
function durum({ s, gun } = eskisehir()) {
  if (gun !== 0 && s >= ACILIS && s < KAPANIS) return { acik: true, kisa: 'Şu an açık', uzun: `Atölye açık, 19:00'a kadar uğrayabilirsiniz.` };
  const bugun = gun !== 0 && s < ACILIS, sonra = bugun ? 'bugün' : gun === 6 || gun === 0 ? 'pazartesi' : 'yarın';
  return { acik: false, kisa: 'Şu an kapalı', uzun: `Atölye ${sonra} 08:30'da açılıyor.` };
}
function gokSaati({ s, d } = eskisehir()) { // gerçek gün doğumu ve batımını sahnenin 06:30 / 19:10 ışığına eşler
  const n = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, B = (2 * Math.PI * (n - 81)) / 364;
  const esit = (9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B)) / 60, dek = 0.4093 * Math.sin((2 * Math.PI * (n - 81)) / 365), en = 39.734 * Math.PI / 180;
  const ogle = 12 + (45 - 30.622) / 15 - esit, yarim = (Math.acos(clamp(-Math.tan(en) * Math.tan(dek), -1, 1)) * 12) / Math.PI, dog = ogle - yarim, bat = ogle + yarim;
  const L = (x, a, b, c, e) => c + ((x - a) / (b - a)) * (e - c);
  return s < dog ? L(s, 0, dog, 0, 6.3) : s < ogle ? L(s, dog, ogle, 6.3, 12.5) : s < bat ? L(s, ogle, bat, 12.5, 18.9) : L(s, bat, 24, 18.9, 24);
}
function saatiYaz() {
  const e = eskisehir(), d = durum(e);
  $('#simdi').textContent = `Eskişehir'de saat ${yaz(e.s)}.`; $('#durum').textContent = `${d.uzun} Servis taşımacılığı 7 gün 24 saat.`;
  $('#acik').textContent = d.kisa;
}
saatiYaz(); setInterval(saatiYaz, 20000);

/* ---------- teklif cümlesi ---------- */
const HIZMET = { okul: ['Okul servisi', 't'], personel: ['Personel servisi', 't'], vip: ['VIP transfer ve gezi', 't'], tir: ['Tır ve ağır vasıta', 'a', 'tırım'], minibus: ['Minibüs bakımı', 'a', 'minibüsüm'], binek: ['Otomobil bakımı', 'a', 'otomobilim'], diger: ['Başka bir şey', 'd'], arac: ['Araç bakımı', 'a', 'aracım'] }; // arac: düğmesi yok, atölyeden gelen ziyaretçi türünü sonra seçebilir
const alan = (id, ornek, etiket, tip = 'text') => `<input id="a-${id}" name="${id}" type="${tip}" ${tip === 'number' ? 'inputmode="numeric" min="1"' : ''} placeholder="${ornek}" aria-label="${etiket}" autocomplete="${id === 'ad' ? 'name' : 'off'}" size="${ornek.length}">`;
const deger = {};
let hizmet = 'okul';
$('#secim').insertAdjacentHTML('beforeend', Object.entries(HIZMET).filter(([k]) => k !== 'arac').map(([k, v]) => `<label><input type="radio" name="hizmet" value="${k}" ${k === hizmet ? 'checked' : ''}>${v[0]}</label>`).join(''));
function cumleKur() {
  const [ad, tur, arac] = HIZMET[hizmet], bas = `Merhaba, ben ${alan('ad', 'adınız', 'Adınız')}. `;
  $('#cumle').innerHTML = bas + (tur === 't' ? `${alan('kisi', 'kaç', 'Kişi sayısı', 'number')} kişi için ${alan('nereden', 'nereden', 'Nereden')} ile ${alan('nereye', 'nereye', 'Nereye')} arasında ${ad.toLocaleLowerCase('tr').replace('vıp', 'VIP')} teklifi istiyorum.`
    : tur === 'a' ? `${alan('model', 'marka ve model', 'Aracın marka ve modeli')} ${arac} için randevu istiyorum. Derdi şu: ${alan('dert', 'kısaca arıza ya da bakım', 'Arıza ya da bakım isteği')}.` : `${alan('konu', 'konu', 'Konu')} hakkında bilgi istiyorum.`);
  $$('#cumle input').forEach(i => { i.value = deger[i.name] ?? ''; boyla(i); }); mesaj();
}
const boyla = i => { if (!CSS.supports('field-sizing', 'content')) i.style.width = `${Math.max(i.value.length, i.placeholder.length, 5) * 0.68 + 0.8}em`; };
function mesaj() {
  const g = k => (deger[k] || '').trim(), [ad, tur, arac] = HIZMET[hizmet], h = ad.toLocaleLowerCase('tr').replace('vıp', 'VIP'); let m = g('ad') ? `Merhaba, ben ${g('ad')}. ` : 'Merhaba. ';
  if (tur === 't') { m += g('kisi') ? `${g('kisi')} kişi için ` : ''; m += g('nereden') && g('nereye') ? `${g('nereden')} ile ${g('nereye')} arasında ` : g('nereden') || g('nereye') ? `(güzergâh: ${g('nereden') || g('nereye')}) ` : ''; m += `${h} teklifi istiyorum.`; m = m.replace(/(\. )(\S)/, (_, a, b) => a + b.toLocaleUpperCase('tr')); }
  else if (tur === 'a') { m += `${g('model') ? g('model') + ' ' : ''}${arac} için randevu istiyorum.`; m = m.replace(/(\. )(\S)/, (_, a, b) => a + b.toLocaleUpperCase('tr')); if (g('dert')) m += ` Derdi şu: ${g('dert')}.`; }
  else m += g('konu') ? `${g('konu')[0].toLocaleUpperCase('tr')}${g('konu').slice(1)} hakkında bilgi istiyorum.` : 'Bilgi almak istiyorum.';
  $('#gonder').href = `https://wa.me/905418624880?text=${encodeURIComponent(m + '\n(daghanturizm.com üzerinden)')}`;
}
$('#secim').addEventListener('change', e => { hizmet = e.target.value; cumleKur(); const s = $('#cumle'); s.classList.remove('yeni'); void s.offsetWidth; s.classList.add('yeni'); });
$('#cumle').addEventListener('input', e => { deger[e.target.name] = e.target.value; boyla(e.target); mesaj(); });
$('#form').addEventListener('submit', e => { e.preventDefault(); $('#gonder').click(); });
let onDert = ''; const hizmetSec = (h, dert) => { hizmet = h; if (dert && (!deger.dert || deger.dert === onDert)) deger.dert = onDert = dert; $$('#secim input').forEach(i => (i.checked = i.value === h)); cumleKur(); };
for (const [olay, v] of [['focusin', true], ['focusout', false]]) $('#cumle').addEventListener(olay, () => kokEl.classList.toggle('yaziyor', v)); // klavye açıkken alt çubuk çekilir
cumleKur();

$('#kopyala').addEventListener('click', async e => {
  const b = e.currentTarget, t = 'Dağhan Tur, 75. Yıl Mah. Tornacılar Sitesi, Uşak Sokak, K Blok No: 13, Odunpazarı / Eskişehir';
  try { await navigator.clipboard.writeText(t); b.textContent = 'Adres kopyalandı'; tik(); } catch { b.textContent = 'Kopyalanamadı'; } setTimeout(() => (b.textContent = 'Adresi kopyala'), 2500);
});

/* ---------- korna ---------- */
const tik = () => { if (!az.matches) try { navigator.vibrate?.(8); } catch { /* titreşim yoksa sessiz */ } };
let ses; function dut() { tik(); try { ses ??= new (window.AudioContext || window.webkitAudioContext)(); ses.resume(); const t = ses.currentTime, g = ses.createGain(), f = ses.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1900; g.connect(f).connect(ses.destination); g.gain.setValueAtTime(0, t);
  for (const [a, b] of [[0, 0.13], [0.2, 0.5]]) { g.gain.linearRampToValueAtTime(0.16, t + a + 0.015); g.gain.setValueAtTime(0.16, t + b - 0.03); g.gain.linearRampToValueAtTime(0, t + b); }
  for (const h of [349, 440]) { const o = ses.createOscillator(); o.type = 'sawtooth'; o.frequency.value = h; o.connect(g); o.start(t); o.stop(t + 0.6); } } catch { /* ses yoksa yalnız farlar yanar */ } }

/* ---------- yolculuk ---------- */
const yolEl = $('#yolculuk'), bolum = $$('.bolum'), metin = bolum.map(b => b.querySelector('.metin'));
let kutu = []; const olcul = () => { const y0 = scrollY; kutu = bolum.map(b => { const r = b.getBoundingClientRect(); return [r.top + y0, r.height]; }); };
const konum = () => konumDan(scrollY); function konumDan(y) { if (y <= kutu[0][0]) return 0; for (let i = kutu.length - 1; i >= 0; i--) if (y >= kutu[i][0]) return i + Math.min(0.999, (y - kutu[i][0]) / kutu[i][1]); return 0; }
function cubuk() { const y = scrollY, son = yolEl.offsetTop + yolEl.offsetHeight; kokEl.classList.toggle('asagi', y > son - 80); kokEl.style.setProperty('--yol', clamp(y / (son - innerHeight)).toFixed(4)); }
addEventListener('scroll', () => { cubuk(); if (!S) gorunurluk(konum()); }, { passive: true });

let S = null;
const ipucu = $('.ipucu');
function gorunurluk(c) { // metinler yalnız kendi durağında görünür; biri çıkarken sıradaki gelir
  const p = clamp((0.09 - c) / 0.06); ipucu.style.opacity = p; ipucu.style.visibility = p ? '' : 'hidden';
  metin.forEach((m, i) => { const f = c - i, son = i === 0 ? 0.88 : i === 4 ? 0.94 : 0.92, o = (i === 0 ? 1 : clamp((f + 0.1) / 0.07)) * (i === 6 ? 1 : clamp((son - f) / 0.09)); m.style.opacity = o; if (!az.matches) m.style.transform = o > 0.999 ? '' : `translateY(${((1 - o) * (f < 0.5 ? 18 : -18)).toFixed(1)}px)`; m.style.visibility = o < 0.01 ? 'hidden' : ''; });
}
/* tek dokunuşla geçiş: uzaktaki durağa yolu sardırmadan, yumuşak bir geçişle varır */
async function git(el) {
  const y0 = scrollY, pay = parseFloat(getComputedStyle(el).scrollMarginTop) || 0, y = Math.max(0, el.getBoundingClientRect().top + y0 - $('#ust').offsetHeight + 1 - pay);
  const var_ = () => { scrollTo({ top: y, behavior: 'instant' }); olcul(); cubuk(); if (S) { const c = konum(); S.atla(c); gorunurluk(c); S.kare(0.001, performance.now() / 1000); } };
  if (Math.abs(y - y0) < innerHeight * 1.2) scrollTo({ top: y, behavior: az.matches ? 'instant' : 'smooth' }); else { const c = konumDan(y); if (S?.hazirla) await Promise.race([S.hazirla(c), sure(900)]); if (document.startViewTransition && !az.matches) document.startViewTransition(var_); else var_(); }
}
addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#"]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return; if (a.hash === '#olcum') { e.preventDefault(); olcumEkrani(); return; } const el = document.getElementById(a.hash.slice(1)); if (!el) return;
  if (a.dataset.hizmet) hizmetSec(a.dataset.hizmet, a.dataset.dert); e.preventDefault(); try { if (location.hash !== a.hash) history.pushState(null, '', a.hash); } catch { /* adres çubuğu değişmese de olur */ }
  git(el); if (a.classList.contains('atla')) { el.tabIndex = -1; el.focus({ preventScroll: true }); }
});
/* cihazın gücü: güçlüye tam görüntü, ortaya hafif gölge, çok zayıfa ya da veri tasarrufu açık olana durağan kareler */
function kademe() {
  if (qs.has('durgun') || navigator.connection?.saveData) return 'kare';
  let gl; try { gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); } catch { /* yok sayılır */ } if (!gl) return 'kare';
  const x = gl.getExtension?.('WEBGL_debug_renderer_info'), ad = String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || ''); gl.getExtension?.('WEBGL_lose_context')?.loseContext();
  if (/SwiftShader|llvmpipe|Software|Mali-4|Mali-T|Adreno \(TM\) ([34]\d\d|50\d)|PowerVR SGX/i.test(ad) || navigator.deviceMemory <= 1) return 'kare';
  if (!matchMedia('(pointer:coarse)').matches) return 'guclu';
  return /Apple|Adreno \(TM\) (6[5-9]\d|7[3-9]\d|8\d\d)|Mali-G(7[1-9]|6[15]\d|7[12]\d)|Immortalis|Xclipse/i.test(ad) && !(navigator.deviceMemory < 4) ? 'guclu' : 'orta';
}
const sure = ms => new Promise(r => setTimeout(r, ms));
let S3 = null, yed = null;
async function yedekAc() { yed ??= (await import('./yedek.js')).yedekKur($('#pencere')); yed.boyut(); yed.simdi(gokSaati()); yed.hedef(konum()); S = yed; kokEl.classList.add('durgun'); return yed; }
function olay(ad) { // sahne haber verir: ekran kartı bağlamı koptu, geri geldi ya da cihaz yetişemiyor
  if (ad === 'kayip') yedekAc(); else if (ad === 'geldi' && S3) { yed?.kapat(); S = S3; S.atla(konum()); kokEl.classList.remove('durgun'); } else if (ad === 'yavas') { S3 = null; yedekAc(); }
}
async function basla() {
  olcul(); if (qs.has('p')) { const p = +qs.get('p'), i = Math.floor(p); scrollTo({ top: kutu[i][0] + (p - i) * kutu[i][1], behavior: 'instant' }); }
  const k = qs.get('kademe') || kademe(), afis = getComputedStyle($('#pencere')).backgroundImage.match(/url\("?(.+?)"?\)/)?.[1]; if (afis) { const a = new Image(); a.src = afis; await Promise.race([a.decode?.().catch(() => {}), sure(1500)]); } // önce ilk resim, sonra sahne
  try { if (k === 'kare') throw 0; const { sahneKur } = await import('./sahne.js'); S = S3 = await sahneKur($('#sahne'), { azHareket: az.matches, kademe: k, baslangic: az.matches ? 0 : konum(), telefon: matchMedia('(pointer:coarse)').matches, olay }); }
  catch (e) { if (e) console.warn('3B sahne açılamadı, durağan karelere geçildi', e); await yedekAc(); }
  kokEl.classList.add('canli'); if (S3) { performance.mark?.('3b-hazir'); setTimeout(() => S3?.hepsi(), 500); }
  olcul(); S.simdi(qs.has('saat') ? +qs.get('saat') : gokSaati());
  const nk = $('#noktalar'), saatEl = $('#saat'), li = $$('#parcalar li'), btn = {};
  li.forEach(l => { l.insertAdjacentHTML('beforeend', `<a class="dugme kirmizi" href="#teklif" data-hizmet="arac" data-dert="${l.dataset.dert}">Randevu al</a>`); const b = document.createElement('button'); b.type = 'button'; b.textContent = l.dataset.ad; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => sec(secili === l.dataset.p ? null : l.dataset.p)); nk.append(b); btn[l.dataset.p] = b; });
  let secili = null; function sec(p) { secili = p; if (p) tik(); S.sec(p); kokEl.classList.toggle('secildi', !!p); li.forEach(l => l.classList.toggle('secili', l.dataset.p === p)); for (const k in btn) btn[k].setAttribute('aria-pressed', k === p); }
  $('#korna').addEventListener('click', () => { S.korna(); dut(); });
  $('#yolculuk').addEventListener('click', e => { if (!e.target.closest('a,button,li') && S.aracta(e.clientX, e.clientY)) { S.korna(); dut(); } });
  let once = 0, durakC = -1, durakT = 0, atla = false, sonC = -1, w0 = 0, bekle = false;
  const yenile = () => { if (innerWidth !== w0 || !matchMedia('(pointer:coarse)').matches) { w0 = innerWidth; S.boyut(); } olcul(); };
  addEventListener('resize', yenile); new ResizeObserver(olcul).observe(document.body); yenile();
  let icinde = true; new IntersectionObserver(([e]) => { icinde = e.isIntersecting; if (icinde && bekle) { bekle = false; once = 0; requestAnimationFrame(don); } }).observe(yolEl);
  function don(ms) {
    if (!icinde) { bekle = true; return; }
    let c = konum(); if (Math.abs(c - durakC) > 1e-5) { durakC = c; durakT = ms; }
    const duruyor = ms - durakT > 2500 && !S.canlanan; if (duruyor && (atla = !atla)) { requestAnimationFrame(don); return; } // beklerken yarı hız: pil dostu
    const dt = once ? (ms - once) / 1000 : 0.016; once = ms; if (az.matches) c = Math.floor(c) + (c >= 4 && c < 5 ? c % 1 < 0.1 ? 0 : 0.5 : 0.3);
    S.hedef(c); const s = S.kare(dt, ms / 1000, duruyor), g = S.c;
    gorunurluk(az.matches ? konum() : g); if (Math.abs(g - sonC) > 1e-4) { saatEl.textContent = g > 5.96 ? yaz(eskisehir().s) : yaz(Math.round(s * 12) / 12); sonC = g; }
    kokEl.classList.toggle('gece', S.murekkep); kokEl.classList.toggle('sonda', g > 5.9);
    const n = S.noktalar(); nk.classList.toggle('acik', !!n); kokEl.classList.toggle('patladi', !!n); if (!n && secili) sec(null);
    if (n && n.motor) { const W = innerWidth, dar = W < 760, alt = !dar ? 70 : secili ? li.find(l => l.dataset.p === secili).offsetHeight + 136 : 170; for (const k in n) { const b = btn[k], bw = b.offsetWidth; let [x, y] = n[k]; x = clamp(x - 17, 8, W - bw - 8); y = clamp(y - 22, 70, innerHeight - alt); b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } } else if (n) for (const k in btn) btn[k].style.transform = '';
    requestAnimationFrame(don);
  }
  requestAnimationFrame(don); setInterval(() => S.simdi(gokSaati()), 60000);
}
const olcumEkrani = () => import('./olcum.js').then(m => m.olcumAc({ sahne: () => S, konum })), olcumBak = () => { if (location.hash === '#olcum') olcumEkrani(); };
addEventListener('hashchange', olcumBak); olcumBak(); // yalnız adresin sonuna #olcum yazınca açılır
olcul(); cubuk(); gorunurluk(konum()); basla();
