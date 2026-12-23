// Sahne: kaydırma konumunu (c = bölüm + kesir) yola, kameraya ve günün ışığına çevirir.
import * as T from '../vendor/three.min.js';
import { lerp, clamp, smooth, ayar } from './geo.js';
import { minibusYap } from './arac.js';
import { dunyaKur, DURAK, parilti } from './dunya.js';
import { hareketKur, yanas, DUR1, DUR2, DUR6 } from './hareket.js';

/* ---------- günün ışığı ---------- */
// t, gökyüzü: üst/orta/ufuk, güneş rengi-şiddeti-yönü, ortam şiddeti, gece payı, pozlama
const GUN = [
  [0, '#060b1e', '#0f1a3c', '#22325f', '#9db7ff', 0.55, [-0.4, 0.75, 0.5], 0.5, 1, 1.0],
  [4.8, '#0a1230', '#1d2a5c', '#4a4a7c', '#9db7ff', 0.55, [-0.4, 0.75, 0.5], 0.55, 1, 1.0],
  [5.8, '#16265e', '#6a5a98', '#f39b7d', '#ffbda0', 1.1, [0.75, 0.34, 0.55], 1.05, 0.85, 1.0],
  [6.8, '#7fa6dc', '#f3bfa9', '#ffdcb0', '#ffc58e', 2.5, [0.62, 0.36, 0.62], 1.2, 0.18, 1.0],
  [8.1, '#79b4ee', '#bfe0f6', '#f7ecd6', '#ffe6c2', 3.0, [0.3, 0.55, 0.72], 1.45, 0, 1.0],
  [11.5, '#5fabee', '#a5d5f7', '#e2f1fb', '#fff6e4', 3.3, [-0.2, 0.85, 0.55], 1.5, 0, 1.0],
  [15, '#64adec', '#b0d9f6', '#eef3f2', '#fff0d6', 3.1, [-0.35, 0.7, 0.6], 1.45, 0, 1.0],
  [17.4, '#5b8fd6', '#d9c3cf', '#ffd9a0', '#ffc27d', 2.7, [0.55, 0.3, 0.66], 1.2, 0.05, 1.0],
  [18.9, '#2f3479', '#9a4f88', '#fb9468', '#ffab7a', 2.0, [0.68, 0.3, 0.62], 1.5, 0.7, 1.0],
  [20.2, '#121a45', '#3b3872', '#8a4f78', '#a9b4ff', 0.6, [-0.4, 0.75, 0.5], 0.6, 1, 1.0],
  [22, '#080e26', '#131f49', '#2a3a69', '#9db7ff', 0.55, [-0.4, 0.75, 0.5], 0.5, 1, 1.0],
].map(k => ({ t: k[0], ust: new T.Color(k[1]), orta: new T.Color(k[2]), ufuk: new T.Color(k[3]), gunes: new T.Color(k[4]), gs: k[5], yon: new T.Vector3(...k[6]).normalize(), ort: k[7], gece: k[8] }));
GUN.push({ ...GUN[0], t: 24 });
function isikAl(t, o) {
  t = ((t % 24) + 24) % 24; let i = 0; while (GUN[i + 1].t < t) i++; const a = GUN[i], b = GUN[i + 1], f = smooth(0, 1, (t - a.t) / (b.t - a.t));
  o.ust.lerpColors(a.ust, b.ust, f); o.orta.lerpColors(a.orta, b.orta, f); o.ufuk.lerpColors(a.ufuk, b.ufuk, f); o.gunes.lerpColors(a.gunes, b.gunes, f); o.yon.lerpVectors(a.yon, b.yon, f).normalize(); o.gs = lerp(a.gs, b.gs, f); o.ort = lerp(a.ort, b.ort, f); o.gece = lerp(a.gece, b.gece, f); return o;
}

/* ---------- yolculuk çizelgesi ---------- */
const ara = (ks, c, i = 1) => { // [c, değer...] anahtarları arasında yumuşak geçiş
  if (c <= ks[0][0]) return ks[0][i]; const n = ks.length; if (c >= ks[n - 1][0]) return ks[n - 1][i];
  let k = 0; while (ks[k + 1][0] < c) k++; return lerp(ks[k][i], ks[k + 1][i], smooth(0, 1, (c - ks[k][0]) / (ks[k + 1][0] - ks[k][0])));
};
// yol: bölüm içinde ağır ağır ilerle, bölümler arasında hızlan
const KONUM = [[0, DURAK[0]], [0.7, DURAK[0] + 5], [1.0, DUR1], [1.77, DUR1], [2.0, DUR2], [2.77, DUR2], [3.01, DURAK[3] - 6], [3.78, DURAK[3] - 1], [3.99, DURAK[4]], [4.9, DURAK[4]], [5.01, DURAK[5] - 4], [5.74, DURAK[5] + 3], [5.98, DUR6], [7, DUR6]];
const SERIT = [[3.78, 2.3], [3.96, 0]];
const SAAT = [[0, 5.75], [0.7, 5.95], [1.01, 6.65], [1.72, 6.85], [2.01, 8.05], [2.72, 8.25], [3.01, 11.3], [3.72, 11.8], [4.0, 13.5], [4.88, 16.6], [5.04, 18.75], [5.74, 19.0]];
const LIFT = [[4.01, 0], [4.12, 1.15], [4.8, 1.15], [4.89, 0]], PATLA = [[4.1, 0], [4.28, 1], [4.73, 1], [4.84, 0]];
// kamera: az (0 ön, 90 sağ yan, 180 arka), yükseklik açısı, uzaklık, hedef x/y/z, görüş açısı, kadraj kayması x/y
const KAM_Y = [ // yatay ekran
  [0, 27, 5, 11.5, 0.6, 1.5, 0, 34, 0.2, -0.13], [0.7, 31, 4, 11, 0.6, 1.5, 0, 34, 0.2, -0.13],
  [1.01, 52, 4, 16.5, 2.6, 1.6, 1.2, 34, 0.16, -0.27], [1.72, 60, 4.5, 16.5, 2.6, 1.6, 1.2, 34, 0.16, -0.27],
  [2.01, 140, 4, 14, 0.6, 1.7, 0, 38, -0.2, -0.22], [2.72, 148, 4, 13.5, 0.6, 1.7, 0, 38, -0.2, -0.22],
  [3.01, 166, 9, 27, 6, 0.6, -1, 36, 0.14, -0.22], [3.72, 160, 11, 28, 6, 0.6, -1, 36, 0.14, -0.22],
  [4.0, 60, 9, 15, 0, 2.4, 0, 38, 0.18, -0.04], [4.28, 66, 8, 17, 0, 3.5, 0, 38, 0.19, 0], [4.73, 78, 8, 17, 0, 3.5, 0, 38, 0.19, 0], [4.88, 60, 9, 16, 0, 2.2, 0, 38, 0.18, -0.04],
  [5.03, 26, 9, 30, -8, 1.4, 0, 34, 0.17, -0.25], [5.74, 18, 12, 33, -9, 1.4, 0, 34, 0.17, -0.25],
  [5.99, 34, 5, 11.5, 0.3, 1.5, 0, 34, 0.2, -0.14], [7, 38, 5, 11.5, 0.3, 1.5, 0, 34, 0.2, -0.14]];
const KAM_D = [ // dikey ekran (telefon)
  [0, 24, 5, 16.8, 0.2, 1.4, 0, 36, 0, -0.205], [0.7, 29, 4, 16.4, 0.2, 1.4, 0, 36, 0, -0.205],
  [1.01, 40, 5, 21.5, 1.7, 1.5, 1.2, 36, 0, -0.23], [1.72, 47, 5.5, 21.5, 1.7, 1.5, 1.2, 36, 0, -0.23],
  [2.01, 147, 4.5, 22.5, 1.0, 1.6, 0.6, 38, 0, -0.26], [2.72, 152, 4.5, 21.5, 1.0, 1.6, 0.6, 38, 0, -0.26],
  [3.01, 173, 7.5, 25, 4, 0.8, -0.6, 38, 0, -0.24], [3.72, 169, 9, 26, 4, 0.8, -0.6, 38, 0, -0.24],
  [4.0, 42, 10, 19, 0, 2.0, 0, 40, 0, -0.14], [4.28, 47, 8, 27, 0, 3.4, 0, 40, 0, -0.055], [4.73, 58, 8, 27, 0, 3.4, 0, 40, 0, -0.055], [4.88, 42, 10, 20, 0, 1.8, 0, 40, 0, -0.14],
  [5.03, 13, 8, 35, -7, 1.5, 0, 38, 0, -0.235], [5.74, 7, 10, 38, -8, 1.5, 0, 38, 0, -0.235],
  [5.99, 28, 5, 17, 0.2, 1.4, 0, 36, 0, -0.205], [7, 33, 5, 17, 0.2, 1.4, 0, 36, 0, -0.205]];

// atölyede dokunulan parçalar: katman, yerel konum
export const PARCA = { motor: ['guc', 2.28, 0.95, 0.2], fren: ['tekerAks', 2.02, 0.45, 0.85], makas: ['aks', -1.78, 0.62, 0.7], beyin: ['kabin', 1.75, 1.45, 0.1], bakim: ['kabuk', -1.2, 1.7, 1.0] };
const one = { motor: [1.25, 0.1, 0.2], fren: [0, 0, 0.85], makas: [-0.35, 0.1, 0.7], beyin: [0.9, 0.15, 0.3], bakim: [0, 0.35, 0.35] }; // dokunulan parça öne çıkar
const KAT = { kabuk: 3.3, kabin: 1.75, taban: 1.05, guc: 0.32, aks: -0.35 };

/* ---------- parça parça kurulum: iş 7 ms'yi geçince sıra sayfaya verilir ---------- */
const nefes = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise(r => setTimeout(r)));
const bosVakit = () => new Promise(r => (globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 300 }) : setTimeout(r, 40)));
async function yurut(gen) { let t = performance.now(); for (;;) { const { done, value } = gen.next(); if (done) return value; if (performance.now() - t > 7) { await nefes(); t = performance.now(); } } }

// orta kademe: gölge kenarı 17 yerine 4 okumayla yumuşatılır
function hafifGolge() {
  const c = T.ShaderChunk, a = '#if defined( SHADOWMAP_TYPE_PCF )', b = '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', s = c.shadowmap_pars_fragment, i = s.indexOf(a), j = s.indexOf(b); if (i < 0 || j < 0) return;
  c.shadowmap_pars_fragment = s.slice(0, i) + a + `
    vec2 tx = 1. / shadowMapSize, gf = fract( shadowCoord.xy * shadowMapSize + .5 ), gu = shadowCoord.xy - gf * tx;
    shadow = mix( mix( texture2DCompare( shadowMap, gu, shadowCoord.z ), texture2DCompare( shadowMap, gu + vec2( tx.x, 0. ), shadowCoord.z ), gf.x ), mix( texture2DCompare( shadowMap, gu + vec2( 0., tx.y ), shadowCoord.z ), texture2DCompare( shadowMap, gu + tx, shadowCoord.z ), gf.x ), gf.y );
  ` + s.slice(j);
}

const KADEME = { guclu: { ad: 'tam', oranD: 2, oranY: 1.75, golge: 2048, tur: T.PCFSoftShadowMap }, orta: { ad: 'orta', oranD: 1.5, oranY: 1.5, golge: 1024, tur: T.PCFShadowMap } };

export async function sahneKur(tuval, { azHareket = false, kademe = 'guclu', baslangic = 0, telefon = false, olay = () => {} } = {}) {
  await Promise.all([document.fonts.load('900 40px "Hepta Slab"', 'DAĞHAN TUR'), document.fonts.load('700 40px Archivo', 'OKUL TAŞITI')]).catch(() => {});
  const KD = KADEME[kademe] ?? KADEME.orta; ayar.doku = kademe === 'orta' ? 0.6 : telefon ? 0.85 : 1; if (kademe === 'orta') hafifGolge();
  const R = new T.WebGLRenderer({ canvas: tuval, antialias: true, powerPreference: 'high-performance' });
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = KD.tur; R.shadowMap.autoUpdate = false; await nefes();
  const S = new T.Scene(), K = new T.PerspectiveCamera(36, 1, 0.4, 900); S.fog = new T.FogExp2('#fff', 0.0062);

  const gok = new T.Mesh(new T.SphereGeometry(800, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { ust: { value: new T.Color() }, orta: { value: new T.Color() }, ufuk: { value: new T.Color() }, gunes: { value: new T.Color() }, yon: { value: new T.Vector3() }, gece: { value: 0 }, guc: { value: 1 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 ust,orta,ufuk,gunes,yon; uniform float gece,guc;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
        vec3 c=mix(ufuk,orta,smoothstep(0.,.16,y)); c=mix(c,ust,smoothstep(.1,.5,y));
        vec2 q=v.xz/(y+.12); float b=n(q*vec2(.9,2.6))*.6+n(q*vec2(2.1,6.))*.4; c=mix(c,mix(c,mix(vec3(1.),ufuk,.55),.55),smoothstep(.52,.86,b)*smoothstep(.015,.12,y)*(1.-gece*.75)*.75);
        float g=max(dot(v,yon),0.); c+=gunes*(pow(g,350.)*1.2+pow(g,14.)*.16)*guc;
        vec2 s=floor(v.xz/(v.y+.35)*170.); float z=h(s); c+=vec3(.9,.95,1.)*step(.9965,z)*smoothstep(.08,.35,y)*smoothstep(.75,1.,gece)*(.35+.65*h(s+7.));
        gl_FragColor=vec4(c,1.); #include <colorspace_fragment>
      }`.replace('#include', '\n#include').replace('fragment>', 'fragment>\n') }));
  gok.frustumCulled = false; gok.renderOrder = 1; /* en son: yalnız açıkta kalan yer boyanır */ S.add(gok);

  // yansıma ortamı: açık gök, parlak ufuk, koyu zemin
  const ortamKur = () => { const e = new T.Scene(), g = new T.Mesh(new T.SphereGeometry(10, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);} ', fragmentShader: 'varying vec3 d; void main(){ vec3 v=normalize(d); vec3 c=mix(vec3(1.35),vec3(.62,.74,.95),smoothstep(0.,.75,v.y)); c=mix(vec3(.3,.31,.33),c,smoothstep(-.06,.05,v.y)); c+=vec3(3.)*smoothstep(.9,.97,dot(v,normalize(vec3(.3,.8,.6)))); gl_FragColor=vec4(c,1.);} ' }));
    e.add(g); const pm = new T.PMREMGenerator(R); S.environment = pm.fromScene(e, 0.02).texture; pm.dispose(); };
  ortamKur(); await nefes();

  const gunes = new T.DirectionalLight('#fff', 3); gunes.castShadow = true; gunes.shadow.mapSize.set(KD.golge, KD.golge); gunes.shadow.bias = -0.0004; gunes.shadow.normalBias = 0.035; gunes.shadow.radius = 3; S.add(gunes, gunes.target);
  const yari = new T.HemisphereLight('#fff', '#777', 1); S.add(yari);
  const nokta = new T.PointLight('#fff', 0, 40, 1.4); S.add(nokta);

  const D = dunyaKur(); S.add(D.kok); await yurut(D.taban());
  const A = await yurut(minibusYap()); S.add(A.kok); await nefes();
  // far huzmesi: yola düşen ışık ve havadaki koni
  const isTex = parilti('255,238,205'), yer = new T.Mesh(new T.PlaneGeometry(13, 6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: isTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); yer.position.set(8.2, 0.12, 0); yer.renderOrder = 1; A.kok.add(yer);
  const esikIsik = new T.Mesh(new T.PlaneGeometry(3.4, 3.2).rotateX(-Math.PI / 2), yer.material.clone()); esikIsik.position.set(-0.11, 0.2, 2.1); esikIsik.renderOrder = 1; A.kok.add(esikIsik); // açık kapıdan kaldırıma düşen ışık
  const halo = [1, -1].map(s => { const o = new T.Sprite(new T.SpriteMaterial({ map: isTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false })); o.position.set(3.02, 0.98, s * 0.68); o.scale.setScalar(1.5); A.kok.add(o); return o; });
  const stopIsik = [1, -1].map(s => { const o = new T.Sprite(new T.SpriteMaterial({ map: parilti('255,40,40'), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false })); o.position.set(-3.42, 1.25, s * 0.92); o.scale.setScalar(1.1); A.kok.add(o); return o; });

  const sinyal = [[1.8, 1.55, 1.4], [-3.42, 1.0, 0.95]].map(p => { const o = new T.Sprite(new T.SpriteMaterial({ map: parilti('255,150,30'), transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); o.position.set(...p); o.scale.setScalar(1.2); o.visible = false; A.kok.add(o); return o; });
  const H = hareketKur(D, azHareket);

  const st = { ust: new T.Color(), orta: new T.Color(), ufuk: new T.Color(), gunes: new T.Color(), yon: new T.Vector3(), gs: 1, ort: 1, gece: 0 };
  let w = 1, h = 1, dikey = false, oran = 1, simdi = 12, hedefC = 0, c = -1, hiz = 0, pitch = 0, pv = 0, donus = 0, korna = 0, sonOx = 0, secili = null, vurgu = 0, golge = KD.golge, kare = 0, golgeC = -9;
  const v = new T.Vector3(), beyaz = new T.Color('#fff'), gri = new T.Color('#8f959b');

  function boyut() {
    w = tuval.clientWidth || innerWidth; h = tuval.clientHeight || innerHeight; dikey = w / h < 0.85; oran = Math.min(devicePixelRatio || 1, dikey ? KD.oranD : KD.oranY);
    R.setPixelRatio(oran * kalite); R.setSize(w, h, false); K.aspect = w / h;
  }
  let kalite = 1;

  function saatAl(c) { if (c <= 5.74) return ara(SAAT, c); const s = simdi < 19 ? simdi + 24 : simdi; return lerp(19, s, smooth(5.74, 5.99, c)) % 24; }

  function yerlestir(dt, t) {
    H.once(c, dt); if (H.ox !== sonOx) { sonOx = H.ox; golgeC = -9; }
    const x = ara(KONUM, c) + H.ox, serit = x => (c < 3.78 ? 2.3 : c < 5.5 ? ara(SERIT, c) : 2.3 * smooth(600, 640, x)) + yanas(x), z = serit(x), eskiX = A.kok.position.x;
    const saat = saatAl(c); isikAl(saat, st);
    const icerde = smooth(3.9, 3.99, c) * (1 - smooth(4.92, 5.0, c)), gece = st.gece * (1 - icerde);
    // araç dinamiği: gazda burun kalkar, frende dalar
    const vx = dt > 0 ? (x - eskiX) / dt : 0, iv = clamp((vx - hiz) / Math.max(dt, 0.008), -60, 60); hiz = lerp(hiz, vx, 1 - Math.exp(-dt * 9));
    if (!azHareket) { pv += (-pitch * 70 - pv * 9 + clamp(iv * 0.02, -0.55, 0.55)) * Math.min(dt, 0.033); pitch = clamp(pitch + pv * Math.min(dt, 0.033), -0.03, 0.03); }
    A.kok.position.set(x, 0.03 + ara(LIFT, c), z); A.kok.rotation.y = c > 3.7 && c < 5.5 ? 0 : -Math.atan(serit(x + 0.5) - serit(x - 0.5)); A.kapiAc(H.kapi); A.levhaTak(smooth(1.8, 1.86, c) * (1 - smooth(2.8, 2.92, c))); sinyal.forEach(o => (o.visible = H.sinyal > 0));
    const p = ara(PATLA, c), lf = ara(LIFT, c), rolanti = azHareket || lf > 0.01 ? 0 : Math.sin(t * 31) * 0.0016;
    for (const k in A.kat) { const g = A.kat[k]; g.position.y = KAT[k] * p; if (k !== 'aks') { g.rotation.z = pitch; g.position.y += rolanti + (lf > 0.02 && p < 0.01 ? 0.05 : 0); } }
    A.kat.aks.position.y = KAT.aks * p; for (const k in A.kat) A.kat[k].position.x = A.kat[k].position.z = 0;
    if (Math.abs(x - eskiX) < 60) donus -= (x - eskiX) / 0.36;
    for (const o of A.tekerler) { o.rotation.z = donus; o.position.x = o.userData.x; o.position.y = 0.36 - p * 0.55 - smooth(0, 0.5, lf) * 0.07; o.position.z = o.userData.z + o.userData.s * p * 0.72; }
    A.kat.guc.visible = p > 0.001; A.kat.taban.visible = p > 0.001 || H.kapi > 0.001; A.kaptan.visible = lf < 0.01; A.kat.aks.visible = p > 0.001 || lf > 0.01; // kapalıyken görünmeyen içi çizme
    for (const g of D.gruplar) g.kok.visible = g.hazir && c >= g.a && c <= g.b;
    if (vurgu > 0.001 && secili) { const q = one[secili]; if (secili === 'fren') { A.tekerler[0].position.z += 1.5 * vurgu; A.tekerler[0].position.x += 0.35 * vurgu;  } else { const g = A.kat[PARCA[secili][0]]; g.position.x = q[0] * vurgu; g.position.y += q[1] * vurgu; g.position.z = q[2] * vurgu; } }
    H.sonra(c, dt, x, z, api.acik ? secili : null);
    if (D.lift) { D.lift.position.y = 0.2 + lf + smooth(0, 0.2, lf) * 0.1 - p * 3; D.lift.visible = D.kolon.visible = c > 3.4 && c < 5.6 && p < 0.97; D.kolon.position.y = -4.6 * p; { const q = smooth(3.8, 3.99, c) * (1 - smooth(4.93, 5.03, c)); D.cati.position.y = q * 34; D.cati.visible = q < 0.999; } }

    // ışık
    const u = gok.material.uniforms; u.ust.value.copy(st.ust); u.orta.value.copy(st.orta); u.ufuk.value.copy(st.ufuk); u.gunes.value.copy(st.gunes); u.yon.value.copy(st.yon); u.gece.value = st.gece; u.guc.value = 1 - st.gece * 0.6;
    S.fog.color.copy(st.ufuk).lerp(st.orta, 0.12); S.fog.density = lerp(lerp(0.0054, 0.0042, smooth(2.8, 3.0, c) * (1 - smooth(3.74, 3.95, c))), 0.0058, icerde);
    const genis = smooth(4.92, 5.03, c) * (1 - smooth(5.76, 5.95, c)), ox = genis * -16 + smooth(2.86, 3.0, c) * (1 - smooth(3.74, 3.86, c)) * 9;
    const gy = st.yon; v.set(lerp(gy.x, 0.25, icerde), lerp(gy.y, 0.9, icerde), lerp(gy.z, 0.5, icerde)).normalize();
    gunes.target.position.set(x + ox, 0, z); gunes.position.copy(gunes.target.position).addScaledVector(v, 70); gunes.color.copy(st.gunes).lerp(beyaz, icerde); gunes.intensity = lerp(st.gs, 1.5, icerde);
    const e = genis > 0.02 ? 42 : c > 2.9 && c < 3.8 ? 26 : 15, sc = gunes.shadow.camera; if (sc.right !== e) { sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 5; sc.far = 160; sc.updateProjectionMatrix(); }
    yari.color.copy(st.orta).lerp(beyaz, 0.6 + icerde * 0.35); yari.groundColor.copy(st.ufuk).multiplyScalar(0.42).lerp(gri, 0.45 + icerde * 0.4); yari.intensity = lerp(st.ort, 1.15, icerde); S.environmentIntensity = lerp(0.62 * (1 - st.gece * 0.55), 0.6, icerde);
    nokta.position.set(x + 2.5, 3.2, z + 5.5); nokta.color.copy(st.gunes).lerp(beyaz, 0.5); nokta.intensity = gece * 26;
    if (vurgu > 0.001 && secili) { const q = PARCA[secili], kk = KAT[q[0]] ?? KAT.aks, o = one[secili]; nokta.position.set(x + q[1] + o[0] + 1.2, A.kok.position.y + q[2] + kk + o[1] + 0.9, z + q[3] + o[2] + 2.2); nokta.color.copy(beyaz); nokta.intensity = 0; gunes.intensity *= 1 - 0.3 * vurgu; yari.intensity *= 1 - 0.3 * vurgu; }
    const f = Math.max(gece, korna > 0.05 ? 1 : 0); A.far.emissiveIntensity = f * 2.4 + 0.02; yer.material.opacity = gece * 0.5; esikIsik.material.opacity = H.kapi * gece * 0.55; esikIsik.visible = H.kapi * gece > 0.01; halo.forEach(o => (o.material.opacity = f * 0.75)); A.ic.emissiveIntensity = Math.max(gece * 0.55, H.kapi * lerp(0.03, 0.36, gece));
    const fren = clamp(-iv * 0.02, 0, 1); A.stop.emissiveIntensity = Math.max(gece * 0.8, fren * 2.2); stopIsik.forEach(o => (o.material.opacity = Math.max(gece * 0.25, fren * 0.7) * (1 - icerde)));
    for (const m of D.farlar) m.emissiveIntensity = gece * 2; if (D.pirilti) D.pirilti.opacity = gece; for (const m of D.stoplar) m.emissiveIntensity = gece * 0.9; D.huzme[0].opacity = st.gece * 0.55; D.geceCam[0].emissiveIntensity = st.gece * 0.95;
    if (Math.abs(c - golgeC) > 1e-4 || kare < 3) { golgeC = c; R.shadowMap.needsUpdate = true; } // duran sahnede gölge yeniden hesaplanmaz

    // kamera
    const KS = dikey ? KAM_D : KAM_Y, a = i => ara(KS, c, i); let az = a(1), el = a(2), uz = a(3), hx = a(4), hy = a(5), hz = a(6), fov = a(7), sx = a(8), sy = a(9);
    if (dikey) { const o = w / h; uz *= clamp(Math.pow(0.46 / o, 0.72), 0.78, 1.1); sy += (hy < 1.45 && uz < 20 ? 1 : 0) * clamp((o - 0.5) * -0.3, -0.03, 0); } else if (w / h < 1.4) { uz *= lerp(1.28, 1, clamp((w / h - 0.85) / 0.55)); sx *= clamp((w / h - 0.85) / 0.55); }
    if (vurgu > 0.001 && secili) { const q = PARCA[secili]; const kk = KAT[q[0]] ?? KAT.aks; hx = lerp(hx, q[1] * 0.55, vurgu); hy = lerp(hy, q[2] + kk + 1.1, vurgu * 0.45); hz = lerp(hz, 0, vurgu); uz *= lerp(1, dikey ? 0.86 : 0.82, vurgu); if (dikey) sy += 0.1 * vurgu; az = lerp(az, secili === 'makas' ? 98 : secili === 'beyin' ? 32 : secili === 'bakim' ? 80 : 50, vurgu * 0.8); }
    if (!azHareket) { az += Math.sin(t * 0.21) * 0.8; el += Math.sin(t * 0.17 + 1) * 0.35; }
    const ra = (az * Math.PI) / 180, re = (el * Math.PI) / 180, hzl = azHareket ? 0 : clamp(hiz * 0.012, -1.2, 1.2);
    v.set(x + hx - hzl + H.kam, hy, z + hz); K.position.set(v.x + uz * Math.cos(re) * Math.cos(ra), Math.max(0.55, v.y + uz * Math.sin(re)), v.z + uz * Math.cos(re) * Math.sin(ra)); K.fov = fov; K.lookAt(v);
    K.setViewOffset(w, h, -sx * w, sy * h, w, h); K.updateProjectionMatrix();
    gok.position.copy(K.position);
    return saat;
  }

  // Kare hızı düşerse önce keskinlik ve gölge iner, hareket kalır. İşe yaramayan adım geri alınır (ekran zaten 30 karede sabitse).
  const ADIM = [{ k: 0.85 }, { k: 0.85, g: 1024 }, { k: 0.7, g: 1024 }, { k: 0.7, g: 512 }, { k: 0.55, g: 512 }]; let ort = 12, ilk = 0, adim = -1, onceki = 0, sabit = false;
  function uygula() { const a = adim < 0 ? { k: 1, g: KD.golge } : ADIM[adim], g = Math.min(KD.golge, a.g ?? KD.golge); kalite = a.k; if (g !== golge) { golge = g; gunes.shadow.mapSize.set(g, g); gunes.shadow.map?.dispose(); gunes.shadow.map = null; golgeC = -9; } boyut(); ilk = -15; }
  function olc(ms) {
    if (sabit || ++ilk < 1 || ms > 250) return; ort = lerp(ort, ms, ilk < 12 ? 0.2 : 0.05); if (ilk < 45) return;
    if (onceki) { if (ort > onceki * 0.93) { adim--; sabit = true; uygula(); if (onceki > 48) olay('yavas'); return; } onceki = 0; }
    if (ort > 20.5) { if (adim >= ADIM.length - 1) { sabit = true; if (ort > 48) olay('yavas'); return; } onceki = ort; adim++; uygula(); }
  }

  /* bölümler: önce bakılan, sonra en yakını; yerleşince görünür olur */
  const eksik = c => D.gruplar.filter(g => !g.hazir && c >= g.a - 0.15 && c <= g.b + 0.15); let suan = null;
  async function grupKur(g) { await yurut(g.kur()); await R.compileAsync(g.kok, K, S).catch(() => {}); const d = new Set(); g.kok.traverse(o => { const m = o.material; if (m) for (const k of ['map', 'emissiveMap']) if (m[k] && !m[k].__yuklu) d.add(m[k]); }); for (const t of d) { t.__yuklu = true; R.initTexture(t); await nefes(); } g.hazir = true; golgeC = -9; }
  async function kuyruk(once) { while (suan) await suan; const kalan = D.gruplar.filter(g => !g.hazir); if (!kalan.length) return false; const x = once ?? hedefC, uz = g => (x < g.a ? g.a - x : x > g.b ? x - g.b : 0); kalan.sort((a, b) => uz(a) - uz(b)); suan = grupKur(kalan[0]); await suan; suan = null; return true; }
  async function hazirla(x) { while (eksik(x).length) await kuyruk(x); }
  async function hepsi() { do await bosVakit(); while (await kuyruk()); olay('hepsi'); }
  tuval.addEventListener('webglcontextlost', e => { e.preventDefault(); olay('kayip'); }); tuval.addEventListener('webglcontextrestored', () => { ortamKur(); golgeC = -9; kare = 0; olay('geldi'); });

  const api = {
    boyut, get dikey() { return dikey; }, get c() { return c; },
    hedef(x) { hedefC = x; }, simdi(s) { simdi = s; }, sec(p) { secili = p ?? secili; api.acik = !!p; }, acik: false, korna() { korna = 1; },
    get canlanan() { return H.canli || (vurgu > 0.001 && vurgu < 0.99); },
    atla(x) { hedefC = c = x; A.kok.position.x = ara(KONUM, c) + H.ox; hiz = 0; },
    kare(dt, t, bekliyor) {
      if (c < 0) api.atla(hedefC);
      if (!bekliyor) olc(dt * 1000); dt = Math.min(dt, 0.1);
      c = azHareket ? hedefC : lerp(c, hedefC, 1 - Math.exp(-dt * 6.5)); if (Math.abs(c - hedefC) < 1e-5) c = hedefC;
      if (vurgu > 0.001 && vurgu < 0.999) golgeC = -9; vurgu = lerp(vurgu, api.acik && c > 4.16 && c < 4.8 ? 1 : 0, azHareket ? 1 : 1 - Math.exp(-dt * 5)); korna = Math.max(0, korna - dt * 1.6);
      const saat = yerlestir(dt, t); if (!azHareket) for (const f of D.don) f(t, dt);
      R.render(S, K); kare++; return saat;
    },
    noktalar() { // parça düğmelerinin ekrandaki yeri
      const p = ara(PATLA, c), o = {}; if (p < 0.6) return null;
      for (const k in PARCA) { const [kat, x0, y0, z0] = PARCA[k], e = k === secili ? vurgu : 0, x = x0 + one[k][0] * e, y = y0 + one[k][1] * e, z = z0 + one[k][2] * e, q = kat === 'tekerAks' ? KAT.aks : KAT[kat]; v.set(A.kok.position.x + x, A.kok.position.y + y + q * p, A.kok.position.z + z).project(K); o[k] = [(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h]; } return o;
    },
    aracta(px, py) { const s = new T.Raycaster(); s.setFromCamera(new T.Vector2((px / w) * 2 - 1, 1 - (py / h) * 2), K); return s.ray.intersectsBox(new T.Box3().setFromCenterAndSize(A.kok.position.clone().add(new T.Vector3(0, 1.4, 0)), new T.Vector3(6.6, 2.8, 2.2))); },
    get gok() { return '#' + st.orta.clone().lerp(st.ust, dikey ? 0.55 : 0.25).getHexString(); }, get murekkep() { return st.gece > 0.45; }, bilgi: () => R.info.render, hazirla, hepsi, D,
    durumu() { const g = R.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return { kademe: KD.ad + (adim < 0 ? '' : ` (${adim + 1} adım hafif)`), netlik: (oran * kalite).toFixed(2), golge, kart: x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '' }; },
  };
  boyut(); hedefC = baslangic; await hazirla(baslangic); await R.compileAsync(S, K).catch(() => {}); api.atla(baslangic); return api;
}
