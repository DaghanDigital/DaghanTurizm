# Dağhan Turizm

[daghanturizm.com](https://daghanturizm.com) sayfası. Derleme adımı yok: `main` dalı GitHub Pages ile olduğu gibi yayınlanır.

| Yer | Ne var |
| --- | --- |
| `index.html` | Bütün metinler, arama motoru bilgileri |
| `assets/css/site.css` | Görünüm |
| `assets/js/site.js` | Kaydırma, saat, atölye durumu, WhatsApp cümlesi |
| `assets/js/sahne.js` | Kamera, ışık ve günün akışı |
| `assets/js/arac.js`, `dunya.js` | Kodla çizilen minibüs, otobüs, Eskişehir ve atölye |
| `assets/js/yedek.js`, `assets/img/kare/` | WebGL olmayan cihazlarda gösterilen durağan kareler |
| `assets/vendor/three.min.js` | three.js r180, yalnız kullanılan parçalar (MIT) |
| `assets/fonts/` | Hepta Slab ve Archivo (OFL) |

Çalışma saatleri `site.js` içinde `ACILIS` ve `KAPANIS`, ayrıca `index.html` metninde ve JSON-LD'dedir.

Yerelde denemek için klasörde `python3 -m http.server` çalıştırıp `http://localhost:8000` adresini açın. `?durgun` durağan sürümü, `?p=4.5` atölye sahnesini, `?saat=21` son sahnenin gecesini gösterir.
