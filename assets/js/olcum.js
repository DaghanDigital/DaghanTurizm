// Gizli ölçüm ekranı (#olcum): sayfayı kendi kaydırır, her sahnenin akıcılığını ölçer. Hiçbir şey göndermez, yalnız ekrana yazar.
const AD = ['Şafak', 'Personel servisi', 'Okul', 'Şehir dışı', 'Atölye', 'Filo', 'Son sahne'];
let lcp = 0; try { new PerformanceObserver(l => l.getEntries().forEach(e => (lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true }); } catch { /* bu tarayıcı ölçmüyor */ }
export function olcumAc({ sahne, konum }) {
  document.getElementById('olcum')?.remove(); const k = document.createElement('div'); k.id = 'olcum'; k.setAttribute('role', 'dialog'); k.setAttribute('aria-label', 'Telefon ölçümü');
  k.style.cssText = 'position:fixed;inset:auto 12px calc(72px + env(safe-area-inset-bottom));z-index:60;max-width:460px;margin:auto;padding:18px;border-radius:14px;background:#10131a;color:#fff;font:500 16px/1.45 Archivo,system-ui,sans-serif;box-shadow:0 10px 40px #0008';
  const dg = (t, f, kir) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = 'dugme ' + (kir ? 'kirmizi' : 'cam'); b.style.minHeight = '46px'; b.onclick = f; return b; };
  const goster = (html, ...b) => { k.innerHTML = html; const s = document.createElement('div'); s.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:14px'; s.append(...b); k.append(s); }, kapat = () => { k.remove(); if (location.hash === '#olcum') try { history.replaceState(null, '', location.pathname + location.search); } catch { /* önemsiz */ } };
  goster('<b style="font-size:19px">Telefon ölçümü</b><br>Yaklaşık 20 saniye sürer. Sayfa kendi kendine kayar, o sırada ekrana dokunmayın.', dg('Başlat', basla, true), dg('Kapat', kapat)); document.body.append(k);
  function basla() {
    k.hidden = true; k.style.display = 'none'; const H = innerHeight, son = document.getElementById('yolculuk').offsetHeight - H, hz = son / 19, say = AD.map(() => []); let t0 = 0, once = 0;
    scrollTo({ top: 0, behavior: 'instant' });
    setTimeout(() => requestAnimationFrame(function adim(t) { t0 ||= t; if (once) say[Math.min(6, Math.floor(konum()))].push(t - once); once = t; const y = ((t - t0) / 1000) * hz; scrollTo({ top: y, behavior: 'instant' }); if (y < son + H * 0.1) requestAnimationFrame(adim); else bitir(say); }), 900);
  }
  function bitir(say) {
    k.style.display = ''; k.hidden = false; const S = sahne(), d = S?.durumu?.() ?? null, ort = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), kn = a => (a.length ? Math.round(1000 / ort(a)) : 0), yuz = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length * q)] || 0; };
    const hepsi = say.flat(), isr = performance.getEntriesByName('3b-hazir')[0]?.startTime, ag = performance.getEntriesByType('resource').reduce((a, r) => a + (r.transferSize || 0), 0) + (performance.getEntriesByType('navigation')[0]?.transferSize || 0);
    const sat = [['Akıcılık', `${kn(hepsi)} kare/sn`], ...AD.map((a, i) => [a, `${kn(say[i])}, en ağır anlar ${Math.round(yuz(say[i], 0.95))} ms`]), ['Takılma (50 ms üstü)', `${hepsi.filter(x => x > 50).length} kez, en uzunu ${Math.round(Math.max(0, ...hepsi))} ms`], ['İlk resim', lcp ? `${(lcp / 1000).toFixed(1)} sn` : 'ölçülemedi'], ['Canlı sahne', isr ? `${(isr / 1000).toFixed(1)} sn` : 'durağan kareler'], ['İnen veri', ag ? `${Math.round(ag / 1024)} KB` : 'önbellekten'], ['Görüntü', d ? `${d.kademe}, netlik ${d.netlik}, gölge ${d.golge}` : 'durağan'], ['Ekran', `${innerWidth}×${H_()} , ${devicePixelRatio}x`], ['Ekran kartı', d?.kart || 'bilinmiyor']];
    const metin = 'daghanturizm.com telefon ölçümü\n' + sat.map(([a, b]) => `${a}: ${b}`).join('\n');
    goster('<b style="font-size:19px">Sonuç</b><div style="max-height:46svh;overflow:auto;margin-top:8px">' + sat.map(([a, b], i) => `<div style="display:flex;justify-content:space-between;gap:14px;padding:6px 0;border-top:1px solid #ffffff2e${i ? '' : ';font-size:20px;font-weight:700'}"><span>${a}</span><span style="text-align:right">${b}</span></div>`).join('') + '</div>',
      dg('Sonucu kopyala', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(metin); b.textContent = 'Kopyalandı'; } catch { b.textContent = 'Ekran görüntüsü alın'; } }, true), dg('Yeniden', basla), dg('Kapat', kapat));
  }
  const H_ = () => innerHeight;
}
