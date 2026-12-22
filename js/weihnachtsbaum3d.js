// Der Fanwelt-Weihnachtsbaum in 3D – ein gemütliches Wohnzimmer, alle Kugeln der Fans am Baum.
// three.js liegt im eigenen Ordner js/vendor (kein fremder Server, MIT-Lizenz).
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { EffectComposer } from './vendor/EffectComposer.js';
import { RenderPass } from './vendor/RenderPass.js';
import { UnrealBloomPass } from './vendor/UnrealBloomPass.js';
import { OutputPass } from './vendor/OutputPass.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { kugelZeichnen, musterKachel } from './weihnachtskugel.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WENIG_BEWEGUNG = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HANDY = matchMedia('(max-width: 760px)').matches;

// ---------- kleine Helfer für gezeichnete Texturen ----------
function leinwand(w, h, malen) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  malen(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const leuchtTextur = leinwand(64, 64, (ctx, w) => {
  const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
});
const mat = (farbe, extra = {}) => new THREE.MeshStandardMaterial({ color: farbe, roughness: .8, metalness: 0, ...extra });
// weiche, abgerundete Kästen statt harter Kanten
const box = (b, h, t, rund = .06) => new RoundedBoxGeometry(b, h, t, 3, Math.min(rund, b / 2.2, h / 2.2, t / 2.2));
// weicher Schatten auf dem Boden (statt teurer Echtzeit-Schatten)
const schattenTextur = leinwand(128, 128, (ctx, w) => {
  const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.55, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
});
function bodenSchatten(szene, x, z, b, t = b) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(b, t), new THREE.MeshBasicMaterial({ map: schattenTextur, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, .015, z); szene.add(m); return m;
}
// Gezeichneter Tannenzweig (mit vielen weichen Nadeln)
function zweigTextur() {
  return leinwand(256, 128, (ctx, w, h) => {
    const R = zufall(21);
    ctx.lineCap = 'round';
    const ast = (x0, y0, x1, y1, laenge, dichte) => {
      ctx.strokeStyle = '#3b2a17'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / dichte);
      for (let i = 0; i < n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, l = laenge * (1 - t * .45);
        for (const s of [-1, 1]) {
          const hell = 18 + R() * 18 + t * 10;
          ctx.strokeStyle = `hsla(${132 + R() * 18}, ${38 + R() * 18}%, ${hell}%, ${.85 + R() * .15})`;
          ctx.lineWidth = 1.6 + R() * 1.2;
          const a = Math.atan2(y1 - y0, x1 - x0) + s * (.7 + R() * .35);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l * (.8 + R() * .4), y + Math.sin(a) * l * (.8 + R() * .4)); ctx.stroke();
        }
      }
    };
    ast(4, h / 2, w - 8, h / 2 + 4, 30, 3.2);
    for (let i = 0; i < 5; i++) {            // Seitenzweige
      const x = 40 + i * 40, s = i % 2 ? 1 : -1;
      ast(x, h / 2, x + 46 - i * 4, h / 2 + s * (34 - i * 3), 18, 3.4);
    }
  });
}
function zufall(seed = 1) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// Leuchtpunkte (Lichterketten, Sternenstaub, Schnee) – ein Zeichenaufruf für viele Punkte
function leuchtPunkte(positionen, farben, groesse, { an = 1, funkeln = 1, kraft = 2.2 } = {}) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positionen, 3));
  geo.setAttribute('farbe', new THREE.Float32BufferAttribute(farben, 3));
  const n = positionen.length / 3;
  geo.setAttribute('an', new THREE.Float32BufferAttribute(new Float32Array(n).fill(an), 1));
  geo.setAttribute('phase', new THREE.Float32BufferAttribute(Float32Array.from({ length: n }, () => Math.random() * 6.28), 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { kraft: { value: kraft }, zeit: { value: 0 }, groesse: { value: groesse * Math.min(devicePixelRatio, 1.5) }, tex: { value: leuchtTextur }, funkeln: { value: funkeln } },
    vertexShader: `attribute vec3 farbe; attribute float an; attribute float phase; uniform float zeit; uniform float groesse; uniform float funkeln;
      varying vec3 vF; varying float vA;
      void main(){ vF = farbe; vA = an * (1.0 - funkeln * 0.35 + funkeln * 0.35 * sin(zeit * 2.2 + phase));
        vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = groesse * (34.0 / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D tex; uniform float kraft; varying vec3 vF; varying float vA;
      void main(){ vec4 t = texture2D(tex, gl_PointCoord); gl_FragColor = vec4(vF * t.rgb * kraft, t.a * vA); if (gl_FragColor.a < 0.01) discard; }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, m);
}

// ---------- Dinge im Zimmer, die man anklicken kann ----------
function entdecken(z, obj, info) { (z.ziele ??= []).push({ obj, ...info }); }

// ---------- Das Wohnzimmer ----------
function zimmerBauen(szene, z) {
  const R = zufall(7);
  // Holzboden
  const boden = leinwand(512, 512, (ctx, w) => {
    for (let i = 0; i < 8; i++) {
      const y = i * 64, f = 70 + R() * 25;
      ctx.fillStyle = `hsl(24, 42%, ${f / 4}%)`; ctx.fillRect(0, y, w, 64);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, y, w, 2);
      ctx.fillRect((i * 173) % w, y, 2, 64);
      ctx.strokeStyle = 'rgba(0,0,0,.08)';
      for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(0, y + 10 + k * 9); ctx.bezierCurveTo(w * .3, y + 6 + k * 9, w * .6, y + 16 + k * 9, w, y + 10 + k * 9); ctx.stroke(); }
    }
  });
  boden.wrapS = boden.wrapT = THREE.RepeatWrapping; boden.repeat.set(3, 3);
  const bodenM = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), mat('#ffffff', { map: boden, roughness: .55 }));
  bodenM.rotation.x = -Math.PI / 2; szene.add(bodenM);

  // Teppich
  const teppich = new THREE.Mesh(new THREE.CircleGeometry(3.3, 64), mat('#ffffff', {
    map: leinwand(512, 512, (ctx, w) => {
      ctx.fillStyle = '#7a0b17'; ctx.beginPath(); ctx.arc(256, 256, 256, 0, 7); ctx.fill();
      ctx.strokeStyle = '#e9d7b4'; ctx.lineWidth = 6;
      [236, 214, 120].forEach(r => { ctx.beginPath(); ctx.arc(256, 256, r, 0, 7); ctx.stroke(); });
      ctx.fillStyle = '#e9d7b4';
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; ctx.beginPath(); ctx.arc(256 + Math.cos(a) * 168, 256 + Math.sin(a) * 168, 9, 0, 7); ctx.fill(); }
    }), roughness: 1,
  }));
  teppich.rotation.x = -Math.PI / 2; teppich.position.set(0, .01, 0); szene.add(teppich);

  // Tapete
  const tapete = leinwand(256, 256, (ctx, w) => {
    ctx.fillStyle = '#4a0811'; ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = 'rgba(255,220,200,.06)';
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
      const cx = x * 64 + (y % 2) * 32 + 16, cy = y * 64 + 32;
      ctx.beginPath(); ctx.moveTo(cx, cy - 18); ctx.lineTo(cx + 10, cy); ctx.lineTo(cx, cy + 18); ctx.lineTo(cx - 10, cy); ctx.fill();
    }
  });
  tapete.wrapS = tapete.wrapT = THREE.RepeatWrapping; tapete.repeat.set(5, 2.2);
  const wandM = mat('#ffffff', { map: tapete, roughness: .95 });
  const hinten = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), wandM); hinten.position.set(0, 3.5, -5); szene.add(hinten);
  const links = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), wandM); links.rotation.y = Math.PI / 2; links.position.set(-8, 3.5, 2); szene.add(links);
  const rechts = links.clone(); rechts.rotation.y = -Math.PI / 2; rechts.position.x = 8; szene.add(rechts);
  // Holzverkleidung unten + Fußleiste
  const paneel = mat('#f2e8dc', { roughness: .6 });
  [[0, -4.97, 16, 0], [-7.97, 2, 14, Math.PI / 2], [7.97, 2, 14, -Math.PI / 2]].forEach(([x, zz, b, r]) => {
    const p = new THREE.Mesh(box(b, 1.25, .06), paneel); p.position.set(x, .62, zz); p.rotation.y = r; szene.add(p);
    const l = new THREE.Mesh(box(b, .08, .1), mat('#d8c7b0')); l.position.set(x, 1.27, zz); l.rotation.y = r; szene.add(l);
  });
  // Decke
  const decke = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), mat('#2a0509', { roughness: 1 })); decke.rotation.x = Math.PI / 2; decke.position.y = 7; szene.add(decke);

  // Fenster mit Schnee (links hinten)
  const fenster = new THREE.Group(); fenster.position.set(-4.6, 3.3, -4.94);
  const nacht = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.8), new THREE.MeshBasicMaterial({ map: leinwand(256, 300, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1230'); g.addColorStop(1, '#2a3a6e'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e9eefc'; ctx.beginPath(); ctx.arc(190, 60, 22, 0, 7); ctx.fill();
    for (let i = 0; i < 40; i++) { ctx.globalAlpha = R(); ctx.fillRect(R() * w, R() * h * .6, 1.5, 1.5); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#dfe7f5'; ctx.beginPath(); ctx.moveTo(0, h); ctx.quadraticCurveTo(w * .4, h * .72, w, h * .82); ctx.lineTo(w, h); ctx.fill();
    ctx.fillStyle = '#0e2a1c'; [[40, 230], [90, 215], [210, 235]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(x, y - 60); ctx.lineTo(x + 24, y); ctx.lineTo(x - 24, y); ctx.fill(); });
  }) }));
  fenster.add(nacht);
  const rahmenM = mat('#f5efe6', { roughness: .5 });
  [[0, 1.45, 2.6, .12], [0, -1.45, 2.6, .16], [-1.24, 0, .12, 3], [1.24, 0, .12, 3], [0, 0, .07, 2.8], [0, .2, 2.4, .07]].forEach(([x, y, b, h]) => {
    const r = new THREE.Mesh(box(b, h, .12), rahmenM); r.position.set(x, y, .04); fenster.add(r);
  });
  szene.add(fenster);
  entdecken(z, fenster, { icon: '❄️', titel: 'Draußen schneit es', text: 'Leise rieseln die Flocken – und drinnen ist es warm und gemütlich. Schön, dass du da bist!' });
  const flocken = []; for (let i = 0; i < 160; i++) flocken.push(-5.8 + R() * 2.4, 2 + R() * 2.8, -5.3 - R() * .4);
  const schnee = leuchtPunkte(flocken, new Array(160 * 3).fill(.85), 1.4, { funkeln: 0, kraft: .9 }); szene.add(schnee);
  z.schnee = schnee;

  // Kamin (rechts hinten) mit Feuer
  const kamin = new THREE.Group(); kamin.position.set(4.6, 0, -4.55);
  const stein = mat('#e8e0d6', { roughness: .75 });
  const korpus = new THREE.Mesh(box(2.8, 2.3, .8), stein); korpus.position.y = 1.15; kamin.add(korpus);
  const sims = new THREE.Mesh(box(3.2, .16, 1), mat('#cbb79c', { roughness: .5 })); sims.position.y = 2.38; kamin.add(sims);
  const loch = new THREE.Mesh(box(1.5, 1.2, .5), mat('#120404', { roughness: 1 })); loch.position.set(0, .7, .2); kamin.add(loch);
  const glut = new THREE.Mesh(new THREE.SphereGeometry(.38, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, .8, .25) }));
  glut.scale.set(1.3, .9, .6); glut.position.set(0, .2, .32); kamin.add(glut);
  for (let i = 0; i < 3; i++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .9, 8), mat('#4a2a14')); h.rotation.z = Math.PI / 2; h.rotation.y = (i - 1) * .4; h.position.set(0, .2 + i * .07, .3); kamin.add(h); }
  const feuer = new THREE.Sprite(new THREE.SpriteMaterial({ map: leuchtTextur, color: new THREE.Color(2.2, 1.2, .45), blending: THREE.AdditiveBlending, depthWrite: false }));
  feuer.scale.set(1.5, 1.3, 1); feuer.position.set(0, .55, .5); kamin.add(feuer);
  // Girlande + Strümpfe + Kerzen
  for (let i = 0; i < 26; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), mat(i % 2 ? '#1f5a35' : '#2a6b40', { flatShading: true }));
    b.position.set(-1.5 + i * .12, 2.42 - Math.sin(i / 25 * Math.PI) * .25, .45); kamin.add(b);
  }
  [-.8, .8].forEach((x, i) => {
    const s = new THREE.Group();
    const bein = new THREE.Mesh(box(.32, .62, .12), mat(i ? '#ffffff' : '#c8141f')); bein.position.y = -.31; s.add(bein);
    const fuss = new THREE.Mesh(box(.42, .2, .12), mat(i ? '#ffffff' : '#c8141f')); fuss.position.set(.08, -.62, 0); s.add(fuss);
    const rand = new THREE.Mesh(box(.38, .14, .14), mat(i ? '#c8141f' : '#ffffff')); s.add(rand);
    s.position.set(x, 2.2, .52); kamin.add(s);
  });
  [-1.1, 1.15].forEach(x => {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .4, 12), mat('#fff6e6')); k.position.set(x, 2.66, .1); kamin.add(k);
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: leuchtTextur, color: new THREE.Color(2, 1.5, .7), blending: THREE.AdditiveBlending, depthWrite: false }));
    f.scale.set(.28, .38, 1); f.position.set(x, 2.95, .1); kamin.add(f); z.flammen.push(f);
  });
  szene.add(kamin);
  entdecken(z, kamin, { icon: '🔥', titel: 'Am Kamin', text: 'Die Strümpfe hängen schon … Hinterlass doch einen Weihnachtsgruß im Gästebuch der Fanwelt!', link: 'gaestebuch.html', linkText: 'Zum Gästebuch' });
  const kaminLicht = new THREE.PointLight('#ff9a4a', 6, 9, 1.4); kaminLicht.position.set(4.6, .9, -3.6); szene.add(kaminLicht);
  z.kaminLicht = kaminLicht; z.feuer = feuer;

  // „Helene-Dinge“: Regal mit Schallplatten, Mikrofon, goldene Schallplatte, Konzertkarte, Fanpass
  const regal = new THREE.Group(); regal.position.set(-4.6, 0, -4.55);
  const holz = mat('#5a2d1a', { roughness: .6 });
  const tisch = new THREE.Mesh(box(2.4, .1, .8), holz); tisch.position.y = 1.1; regal.add(tisch);
  [[-1.1, .55], [1.1, .55]].forEach(([x]) => { const b = new THREE.Mesh(box(.1, 1.1, .7), holz); b.position.set(x, .55, 0); regal.add(b); });
  const fach = new THREE.Mesh(box(2.3, .06, .7), holz); fach.position.y = .45; regal.add(fach);
  for (let i = 0; i < 9; i++) {    // Schallplatten im Fach
    const p = new THREE.Mesh(box(.035, .62, .62), mat(['#141414', '#7a0b17', '#e9e2d6', '#141414', '#c8141f'][i % 5], { roughness: .4 }));
    p.position.set(-.95 + i * .06, .8, 0); p.rotation.z = .08; regal.add(p);
  }
  const platte = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .015, 48), mat('#0d0d0d', { roughness: .25, metalness: .3 }));
  const etikett = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .017, 32), mat('#c8141f'));
  const scheibe = new THREE.Group(); scheibe.add(platte, etikett); scheibe.rotation.x = Math.PI / 2 - .25; scheibe.position.set(.55, 1.55, -.18); regal.add(scheibe);
  // Mikrofon auf Ständer
  const mikro = new THREE.Group(); mikro.position.set(-.7, 1.15, 0);
  const fussM = mat('#2b2b2b', { metalness: .7, roughness: .35 });
  const mfuss = new THREE.Mesh(new THREE.CylinderGeometry(.2, .24, .05, 24), fussM); mikro.add(mfuss);
  const stange = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .8, 12), fussM); stange.position.y = .42; mikro.add(stange);
  const korb = new THREE.Mesh(new THREE.SphereGeometry(.12, 20, 14), mat('#c9ccd2', { metalness: .9, roughness: .3, wireframe: false }));
  korb.position.y = .9; korb.scale.y = 1.25; mikro.add(korb);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.12, .015, 8, 24), mat('#d4af37', { metalness: .9, roughness: .3 })); ring.rotation.x = Math.PI / 2; ring.position.y = .9; mikro.add(ring);
  regal.add(mikro);
  szene.add(regal);
  entdecken(z, mikro, { icon: '🎤', titel: 'Hinter den Zeilen', text: 'Songwriter erzählen, wie Helenes Songs entstanden sind – mit Geschichten, die man sonst nirgends liest.', link: 'hinter-den-zeilen.html', linkText: 'Beiträge lesen' });
  entdecken(z, scheibe, { icon: '💿', titel: 'Die Diskografie', text: 'Alle Alben und Singles von Helene auf einen Blick – mit Tracklisten zum Stöbern.', link: 'diskografie.html', linkText: 'Zur Diskografie' });
  entdecken(z, regal, { icon: '💿', titel: 'Die Plattensammlung', text: 'Alle Alben und Singles von Helene auf einen Blick – mit Tracklisten zum Stöbern.', link: 'diskografie.html', linkText: 'Zur Diskografie' });
  // Goldene Schallplatte und Konzertkarte an der Wand
  const bild = (x, y, zz, b, h, malen, rot = 0) => {
    const g = new THREE.Group(); g.position.set(x, y, zz); g.rotation.y = rot;
    const r = new THREE.Mesh(box(b + .14, h + .14, .06), mat('#1a1a1a', { roughness: .4 })); g.add(r);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(b, h), mat('#ffffff', { map: leinwand(256, Math.round(256 * h / b), malen), roughness: .5 })); f.position.z = .035; g.add(f);
    szene.add(g);
    return g;
  };
  const goldBild = bild(-2.75, 4.5, -4.95, .95, 1.17, (ctx, w, h) => {
    ctx.fillStyle = '#12090a'; ctx.fillRect(0, 0, w, h);
    const gg = ctx.createRadialGradient(w / 2 - 30, h * .4 - 30, 10, w / 2, h * .4, 100);
    gg.addColorStop(0, '#fff3c0'); gg.addColorStop(.4, '#d4af37'); gg.addColorStop(1, '#7a5a12');
    ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(w / 2, h * .4, 95, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; for (let r = 40; r < 95; r += 6) { ctx.beginPath(); ctx.arc(w / 2, h * .4, r, 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#c8141f'; ctx.beginPath(); ctx.arc(w / 2, h * .4, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#e9d9a6'; ctx.textAlign = 'center'; ctx.font = '600 20px serif'; ctx.fillText('GOLD', w / 2, h * .8);
    ctx.font = '13px sans-serif'; ctx.fillText('Fanwelt · WIR', w / 2, h * .88);
  });
  const kartenBild = bild(2.65, 4.75, -4.95, 1.1, .7, (ctx, w, h) => {
    ctx.fillStyle = '#f4ead8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c8141f'; ctx.fillRect(0, 0, 62, h);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#7a0b17'; ctx.beginPath(); ctx.moveTo(66, 0); ctx.lineTo(66, h); ctx.stroke();
    ctx.fillStyle = '#5c0811'; ctx.font = '600 17px sans-serif'; ctx.fillText('KONZERTKARTE', 80, 40);
    ctx.font = '13px sans-serif'; ctx.fillText('Ein Abend voller Musik', 80, 66); ctx.fillText('Reihe 1 · Platz 24', 80, 92);
    ctx.font = 'italic 15px serif'; ctx.fillText('„Danke für jede Erinnerung“', 80, 130);
  });

  // Sessel (rechts vorne)
  const sessel = new THREE.Group(); sessel.position.set(4.3, 0, .9); sessel.rotation.y = -.75;
  const samt = mat('#9e1422', { roughness: .9 });
  [[0, .45, 0, 1.4, .5, 1.2], [0, 1.05, -.52, 1.4, 1.1, .3], [-.62, .8, 0, .25, .5, 1.2], [.62, .8, 0, .25, .5, 1.2]].forEach(([x, y, zz, b, h, t]) => {
    const t2 = new THREE.Mesh(box(b, h, t), samt); t2.position.set(x, y, zz); sessel.add(t2);
  });
  const decke2 = new THREE.Mesh(box(1.0, .06, .9), mat('#f2e8dc', { roughness: 1 })); decke2.position.set(.05, .73, .05); decke2.rotation.z = .05; sessel.add(decke2);
  szene.add(sessel);
  entdecken(z, goldBild, { icon: '🥇', titel: 'Gold & Platin', text: 'Goldene Schallplatten, Platin und mehr – alle Auszeichnungen von Helene aus Deutschland, Österreich und der Schweiz.', link: 'auszeichnungen.html', linkText: 'Zu den Auszeichnungen' });
  entdecken(z, kartenBild, { icon: '🎟️', titel: 'Unvergessliche Konzertabende', text: 'Lies die Konzerterlebnisse anderer Fans, schenk ihnen ein Herz – und teile deinen eigenen Abend.', link: 'erlebnisse.html', linkText: 'Zu den Erlebnissen' });
  entdecken(z, sessel, { icon: '🛋️', titel: 'Mach es dir gemütlich', text: 'Kuschel dich in den Sessel und lies die neuesten Nachrichten rund um Helene.', link: 'news.html', linkText: 'Zu den News' });
  bodenSchatten(szene, 4.3, .9, 2.6, 2.4);
  bodenSchatten(szene, -4.6, -4.3, 3.2, 1.6);
  bodenSchatten(szene, 4.6, -4.2, 3.8, 1.8);

  // Lichterketten an der Wand
  const lpos = [], lfar = [];
  for (let i = 0; i < 70; i++) { const t = i / 69; lpos.push(-7.8 + t * 15.6, 6.2 - Math.abs(Math.sin(t * Math.PI * 4)) * .45, -4.9); lfar.push(1, .78, .45); }
  const kette = leuchtPunkte(lpos, lfar, 2.2); szene.add(kette); z.wandLichter = kette;
}

// ---------- Der Baum ----------
const BAUM = { unten: .45, oben: 5.6, radius: 2.15, x: 0, z: -1.2 };
const radiusBei = y => BAUM.radius * (BAUM.oben - y) / (BAUM.oben - BAUM.unten);

function baumBauen(szene, z) {
  const g = new THREE.Group(); g.position.set(BAUM.x, 0, BAUM.z);
  const R = zufall(3);
  // dunkler Kern, damit zwischen den Zweigen nichts durchscheint
  const kernGeo = new THREE.ConeGeometry(BAUM.radius * .82, BAUM.oben - BAUM.unten + .2, 40, 1, true);
  const kern = new THREE.Mesh(kernGeo, mat('#0d2618', { roughness: 1, side: THREE.DoubleSide }));
  kern.position.y = BAUM.unten + (BAUM.oben - BAUM.unten) / 2; g.add(kern);
  // Viele einzelne Zweige – kreuzweise, leicht hängend, in Etagen rund um den Stamm
  const zweigGeo = (() => {
    const a = new THREE.PlaneGeometry(1, .5); a.translate(.5, 0, 0);
    const b = a.clone(); b.rotateX(Math.PI / 2);
    const geo = new THREE.BufferGeometry();
    const pos = [...a.attributes.position.array, ...b.attributes.position.array];
    const uv = [...a.attributes.uv.array, ...b.attributes.uv.array];
    const nor = [...a.attributes.normal.array, ...b.attributes.normal.array.map(() => 0)];
    for (let k = a.attributes.normal.count; k < a.attributes.normal.count * 2; k++) nor[k * 3 + 1] = 1;
    const idx = [...a.index.array, ...b.index.array.map(v => v + a.attributes.position.count)];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setIndex(idx);
    return geo;
  })();
  const zweigMat = new THREE.MeshStandardMaterial({ map: zweigTextur(), alphaTest: .45, side: THREE.DoubleSide, roughness: .9 });
  const etagen = HANDY ? 28 : 36, proEtage = HANDY ? 18 : 26;
  const zweige = new THREE.InstancedMesh(zweigGeo, zweigMat, etagen * proEtage * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p3 = new THREE.Vector3(), farbe = new THREE.Color();
  let n = 0;
  for (let k = 0; k < etagen; k++) {
    const t = k / (etagen - 1), y = BAUM.unten + .15 + t * (BAUM.oben - BAUM.unten - .2);
    const r = radiusBei(y);
    const anzahl = Math.max(5, Math.round(proEtage * (.35 + .65 * (1 - t))));
    for (let j = 0; j < anzahl * 2 && n < zweige.count; j++) {
      const innen = j >= anzahl;                          // zweite, kürzere Lage für Fülle
      const a = (j / anzahl) * Math.PI * 2 + k * .9 + R() * .35;
      const laenge = (innen ? r * .7 : r * 1.12) + .18 + R() * .15;
      e.set(0, -a, -(.28 + R() * .22 + (1 - t) * .12)); q.setFromEuler(e);
      sc.set(laenge, laenge * .62, laenge * .62);
      p3.set(0, y + (innen ? .06 : 0) + (R() - .5) * .08, 0);
      m4.compose(p3, q, sc); zweige.setMatrixAt(n, m4);
      farbe.setHSL(.36 + R() * .04, .45, (innen ? .26 : .36) + R() * .1 + t * .06);
      zweige.setColorAt(n, farbe); n++;
    }
  }
  zweige.count = n; zweige.instanceMatrix.needsUpdate = true;
  g.add(zweige);
  const stamm = new THREE.Mesh(new THREE.CylinderGeometry(.22, .28, .7, 12), mat('#4a2a14')); stamm.position.y = .3; g.add(stamm);
  const topf = new THREE.Mesh(new THREE.CylinderGeometry(.55, .45, .5, 24), mat('#c8141f', { roughness: .5 })); topf.position.y = .25; g.add(topf);
  const topfRand = new THREE.Mesh(new THREE.TorusGeometry(.55, .04, 8, 32), mat('#d4af37', { metalness: .8, roughness: .3 })); topfRand.rotation.x = Math.PI / 2; topfRand.position.y = .5; g.add(topfRand);

  // Stern
  const form = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .16 : .38; form[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const stern = new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth: .08, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }),
    mat('#d4af37', { metalness: .85, roughness: .25, emissive: '#ffcc55', emissiveIntensity: 0 }));
  stern.position.set(0, BAUM.oben + .3, -.04); g.add(stern);
  const sternGlanz = new THREE.Sprite(new THREE.SpriteMaterial({ map: leuchtTextur, color: '#ffe08a', blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  sternGlanz.scale.set(1.3, 1.3, 1); sternGlanz.position.copy(stern.position); g.add(sternGlanz);
  z.stern = stern; z.sternGlanz = sternGlanz;

  // Lichterkette als Spirale um den Baum
  const pos = [], far = [];
  const anzahl = 150;
  for (let i = 0; i < anzahl; i++) {
    const t = i / anzahl, y = BAUM.unten + .25 + t * (BAUM.oben - BAUM.unten - .5), a = t * Math.PI * 2 * 7.5;
    const r = radiusBei(y) * 1.06 + .08;
    pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
    const warm = i % 7 === 3 ? [1, .55, .35] : [1, .82, .55];
    far.push(...warm);
  }
  const lichter = leuchtPunkte(pos, far, 3.6, { kraft: 1.9 }); g.add(lichter); z.baumLichter = lichter;

  // Geschenke
  const farben = [['#c8141f', '#ffffff'], ['#ffffff', '#c8141f'], ['#d4af37', '#7a0b17'], ['#1e3a8a', '#d4af37'], ['#1f6b45', '#ffffff'], ['#7a0b17', '#d4af37'], ['#e8899a', '#ffffff']];
  [[-1.4, .9, .7, .55], [1.3, .7, .6, .8], [.4, 1.5, .5, .45], [-.6, 1.6, .4, .35], [1.9, -.3, .45, .4], [-1.9, -.1, .55, .5], [.9, 1.8, .35, .3]].forEach(([x, zz, s, h], i) => {
    const [f1, f2] = farben[i % farben.length];
    const paket = new THREE.Group(); paket.position.set(x, h / 2, zz); paket.rotation.y = R() * 1.2;
    paket.add(new THREE.Mesh(box(s, h, s), mat(f1, { roughness: .55 })));
    const b1 = new THREE.Mesh(box(s + .01, h + .01, s * .16), mat(f2, { roughness: .4, metalness: f2 === '#d4af37' ? .7 : 0 })); paket.add(b1);
    const b2 = b1.clone(); b2.rotation.y = Math.PI / 2; paket.add(b2);
    const sch = new THREE.Mesh(new THREE.TorusGeometry(s * .14, s * .045, 8, 16), b1.material); sch.position.y = h / 2 + s * .08; sch.rotation.y = .6; paket.add(sch);
    const sch2 = sch.clone(); sch2.rotation.y = -.6; paket.add(sch2);
    g.add(paket); z.geschenke.push(paket);
  });
  szene.add(g);
  z.baum = g;
  bodenSchatten(szene, BAUM.x, BAUM.z + .2, 5.6, 5.2);
}

// ---------- Fanwelt-Dinge im Zimmer: Sammelalbum, Sammelkarten, Fanpass, Top-Liste, Pokal ----------
function bildLaden(url) {
  return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });
}
function kartenTextur(bildUrl, titel, farbe = '#c8141f') {
  const c = document.createElement('canvas'); c.width = 200; c.height = 280;
  const ctx = c.getContext('2d');
  const malen = img => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 200, 280);
    ctx.fillStyle = farbe; ctx.fillRect(8, 8, 184, 264);
    ctx.fillStyle = '#fff'; ctx.fillRect(16, 40, 168, 120);
    if (img) ctx.drawImage(img, 18, 42, 164, 116);
    ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('WIR SAMMELN', 100, 28);
    ctx.font = '600 16px Georgia, serif'; ctx.fillText(titel, 100, 196);
    ctx.font = '12px system-ui, sans-serif'; ctx.globalAlpha = .8; ctx.fillText('★ ★ ★', 100, 240); ctx.globalAlpha = 1;
  };
  malen(null);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  bildLaden(bildUrl).then(img => { if (img) { malen(img); t.needsUpdate = true; } });
  return t;
}
function fanweltDinge(szene, z) {
  const R = zufall(31);
  // Couchtisch links vorne (rund, Holz)
  const tisch = new THREE.Group(); tisch.position.set(-3.3, 0, 1.3);
  const holz = mat('#6b3a22', { roughness: .45 });
  const platte = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, .09, 48), holz); platte.position.y = .62; tisch.add(platte);
  const fuss = new THREE.Mesh(new THREE.CylinderGeometry(.12, .2, .58, 16), holz); fuss.position.y = .3; tisch.add(fuss);
  const teller = new THREE.Mesh(new THREE.CylinderGeometry(.45, .5, .04, 24), holz); teller.position.y = .02; tisch.add(teller);
  // Aufgeschlagenes Sammelalbum
  const album = new THREE.Group(); album.position.set(.05, .68, .05); album.rotation.y = .35;
  const deckel = new THREE.Mesh(box(1.25, .05, .82, .02), mat('#8e0f1b', { roughness: .6 })); album.add(deckel);
  const seiten = new THREE.Mesh(box(1.18, .03, .76, .01), mat('#ffffff', { map: leinwand(512, 330, (ctx, w, h) => {
    ctx.fillStyle = '#f7f1e8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(w / 2 - 2, 0, 4, h);
    const farben = ['#c8141f', '#7a34a6', '#2f4aa8', '#2f7f9a', '#b8336f', '#d4af37'];
    for (let s = 0; s < 2; s++) for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
      const x = 22 + s * 256 + k * 74, y = 30 + r * 148;
      ctx.fillStyle = (s + r + k) % 4 === 3 ? 'rgba(0,0,0,.08)' : farben[(s * 6 + r * 3 + k) % farben.length];
      ctx.fillRect(x, y, 62, 128);
      if ((s + r + k) % 4 !== 3) { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(x + 6, y + 16, 50, 40); }
    }
    ctx.fillStyle = '#7a0b17'; ctx.font = '600 14px system-ui, sans-serif'; ctx.fillText('MEIN SAMMELALBUM', 26, 20);
  }), roughness: .9 }));
  seiten.position.y = .04; album.add(seiten);
  tisch.add(album);
  entdecken(z, album, { icon: '✦', titel: 'Das Sammelalbum', text: '„WIR SAMMELN“ – über 100 Karten in 13 Album-Editionen. Wie viele hast du schon in deinem Album?', link: 'sammelalbum.html', linkText: 'Zum Sammelalbum' });
  // Aufgefächerte Sammelkarten
  const karten = [['img/karten/die-ersten-300.svg', 'Mit keinem Andern', '#b8336f'], ['img/karten/artikel-1.svg', 'Hinter den Zeilen', '#2f7f9a'],
    ['img/karten/hof-1.svg', 'Die Nummer 1', '#9a1a2a'], ['img/karten/weihnachtskugel-2026.svg', 'Ein Licht am Baum', '#b8336f']];
  karten.forEach(([url, titel, farbe], i) => {
    const k = new THREE.Mesh(new THREE.PlaneGeometry(.3, .42), new THREE.MeshStandardMaterial({ map: kartenTextur(url, titel, farbe), roughness: .5, side: THREE.DoubleSide }));
    k.rotation.x = -Math.PI / 2; k.rotation.z = -.5 + i * .28; k.position.set(-.55 + i * .1, .675 + i * .002, .5 - i * .03); tisch.add(k);
  });
  const rueck = new THREE.Mesh(new THREE.PlaneGeometry(.3, .42), new THREE.MeshStandardMaterial({ map: new THREE.TextureLoader().load('img/kartenrueckseite.jpg', t => { t.colorSpace = THREE.SRGBColorSpace; }), roughness: .5 }));
  rueck.rotation.x = -Math.PI / 2; rueck.rotation.z = .9; rueck.position.set(.62, .675, .52); tisch.add(rueck);
  // Fanpass
  const pass = new THREE.Mesh(box(.5, .012, .32, .004), mat('#ffffff', { map: leinwand(256, 160, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#c8141f'); g.addColorStop(1, '#5c0811'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff'; ctx.font = '600 22px sans-serif'; ctx.fillText('FANPASS', 18, 38);
    ctx.font = '14px sans-serif'; ctx.fillText('Helene Fischer Fanwelt', 18, 62); ctx.font = '300 34px sans-serif'; ctx.fillText('#0001', 18, 130);
    ctx.globalAlpha = .3; ctx.beginPath(); ctx.arc(210, 100, 30, 0, 7); ctx.fill();
  }), roughness: .35 }));
  pass.position.set(.55, .68, -.5); pass.rotation.y = -.4; tisch.add(pass);
  entdecken(z, pass, { icon: '🎫', titel: 'Der Fanpass', text: 'Dein persönlicher Fanpass mit Mitgliedsnummer – zum Speichern und Teilen.', link: 'fanpass.html', linkText: 'Zum Fanpass' });
  // Tasse Kakao
  const tasse = new THREE.Mesh(new THREE.CylinderGeometry(.09, .08, .17, 20), mat('#ffffff', { roughness: .3 })); tasse.position.set(-.6, .75, -.45); tisch.add(tasse);
  const kakao = new THREE.Mesh(new THREE.CircleGeometry(.08, 20), mat('#4a2716')); kakao.rotation.x = -Math.PI / 2; kakao.position.set(-.6, .83, -.45); tisch.add(kakao);
  const henkel = new THREE.Mesh(new THREE.TorusGeometry(.05, .014, 8, 16), tasse.material); henkel.position.set(-.5, .75, -.45); tisch.add(henkel);
  entdecken(z, tasse, { icon: '☕', titel: 'Eine Tasse Kakao', text: 'Bei einem warmen Kakao plaudert es sich am schönsten – im Fan-Chat warten die anderen schon.', link: 'chat.html', linkText: 'Zum Fan-Chat' });
  szene.add(tisch);
  bodenSchatten(szene, -3.3, 1.3, 2.6, 2.6);

  // Top-Liste als Bild an der Wand (rechts neben dem Fenster)
  const liste = new THREE.Group(); liste.position.set(-6.85, 3.9, -4.95);
  liste.add(new THREE.Mesh(box(1.04, 1.38, .05, .015), mat('#d4af37', { metalness: .7, roughness: .35 })));
  const blatt = new THREE.Mesh(new THREE.PlaneGeometry(.92, 1.26), mat('#ffffff', { map: leinwand(256, 350, (ctx, w, h) => {
    ctx.fillStyle = '#f7f1e8'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#7a0b17'; ctx.textAlign = 'center'; ctx.font = '600 22px Georgia, serif'; ctx.fillText('Meine Top-Liste', w / 2, 38);
    ctx.font = '13px system-ui, sans-serif'; ctx.fillText('WIR · Helene Fanwelt', w / 2, 58);
    ctx.textAlign = 'left';
    for (let i = 0; i < 10; i++) {
      const y = 92 + i * 25;
      ctx.fillStyle = i < 3 ? '#c8141f' : '#7a0b17'; ctx.font = `${i < 3 ? 700 : 500} 16px system-ui, sans-serif`; ctx.fillText(String(i + 1), 30, y);
      ctx.fillStyle = 'rgba(122,11,23,.35)'; ctx.fillRect(58, y - 9, 120 + R() * 60, 8);
    }
  }), roughness: .8 }));
  blatt.position.z = .03; liste.add(blatt);
  szene.add(liste);
  entdecken(z, liste, { icon: '🎵', titel: 'Meine Top-Liste', text: 'Welcher Song ist deine Nummer 1? Puzzle deine Top-Liste für jedes Album und teile sie.', link: 'ranking.html', linkText: 'Zu den Top-Listen' });

  // Hall-of-Fame-Pokal auf dem Kaminsims
  const pokal = new THREE.Group(); pokal.position.set(4.6 + .45, 2.46, -4.4);
  const gold = mat('#d4af37', { metalness: .9, roughness: .22 });
  const schale = new THREE.Mesh(new THREE.CylinderGeometry(.17, .07, .24, 24, 1, true), gold); schale.position.y = .36; pokal.add(schale);
  const stiel = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .16, 12), gold); stiel.position.y = .16; pokal.add(stiel);
  const sockel = new THREE.Mesh(box(.22, .08, .22, .02), mat('#2a1a12', { roughness: .4 })); sockel.position.y = .04; pokal.add(sockel);
  [-1, 1].forEach(sx => { const h = new THREE.Mesh(new THREE.TorusGeometry(.07, .012, 8, 16, Math.PI), gold); h.position.set(sx * .17, .38, 0); h.rotation.z = sx * -Math.PI / 2; pokal.add(h); });
  szene.add(pokal);
  entdecken(z, pokal, { icon: '🏆', titel: 'Die Hall of Fame', text: 'Wer sammelt die meisten Punkte? Jeden Monat startet die Rangliste neu.', link: 'hall-of-fame.html', linkText: 'Zur Hall of Fame' });
  z.pokal = pokal;
}

// ---------- Echte 3D-Kugeln: glänzend, mit Spiegelungen – alle in einem Rutsch gezeichnet ----------
function kugelnAufhaengen(z, kugeln) {
  const n = Math.max(kugeln.length, 1);
  const groesse = Math.min(.17, Math.max(.06, .17 * Math.sqrt(110 / n)));   // Radius
  const golden = Math.PI * (3 - Math.sqrt(5));
  // Plätze: gleichmäßig über die Mantelfläche, unten mehr Platz als oben
  const plaetze = kugeln.map((_, i) => {
    const t = (i + .5) / n, s = Math.sqrt(t);
    return { y: (BAUM.oben - .45) - s * (BAUM.oben - .45 - BAUM.unten - .25), a: i * golden };
  });
  const eigene = kugeln.findIndex(k => k.eigene);   // die eigene Kugel hängt vorne gut sichtbar
  if (eigene >= 0 && plaetze.length > 1) {
    let best = eigene, wert = -9;
    plaetze.forEach((p, j) => { const w = Math.sin(p.a) - Math.abs(p.y - 2.6) * .35; if (w > wert) { wert = w; best = j; } });
    [plaetze[eigene], plaetze[best]] = [plaetze[best], plaetze[eigene]];
  }
  // Muster-Atlas: jedes Design einmal als abgerollte Oberfläche
  const designs = new Map();
  const schluessel = k => JSON.stringify([k.farbe, k.farbe2, k.muster, k.verzierung, k.aufkleber || []]);
  const designListe = [];
  kugeln.forEach(k => { const key = schluessel(k); if (!designs.has(key)) { designs.set(key, designs.size); designListe.push(k); } });
  // Kachelgröße so wählen, dass der Schmuck scharf bleibt und die Textur nie größer als 4096 px wird
  const spalten = 16, zeilenN = Math.max(1, Math.ceil(designs.size / spalten));
  const kw = Math.max(64, Math.min(HANDY ? 160 : 256, Math.floor(8192 / zeilenN / 16) * 16)), kh = kw / 2;
  const atlas = document.createElement('canvas'); atlas.width = kw * spalten; atlas.height = kh * zeilenN;
  const actx = atlas.getContext('2d');
  designListe.forEach((k, i) => {
    musterKachel(actx, (i % spalten) * kw, Math.floor(i / spalten) * kh, kw, kh,
      { farbe: k.farbe, farbe2: k.farbe2, muster: k.muster, verzierung: k.verzierung, aufkleber: k.aufkleber || [] });
  });
  const atlasTex = new THREE.CanvasTexture(atlas); atlasTex.colorSpace = THREE.SRGBColorSpace; atlasTex.anisotropy = 4;
  const kachel = new Float32Array(kugeln.length * 2);
  kugeln.forEach((k, i) => {
    const d = designs.get(schluessel(k));
    kachel[i * 2] = (d % spalten) / spalten; kachel[i * 2 + 1] = 1 - (Math.floor(d / spalten) + 1) / zeilenN;
  });
  const geo = new THREE.SphereGeometry(1, HANDY ? 20 : 28, HANDY ? 14 : 20);
  geo.setAttribute('kachel', new THREE.InstancedBufferAttribute(kachel, 2));
  const material = new THREE.MeshPhysicalMaterial({ map: atlasTex, roughness: .28, metalness: .05, clearcoat: .7, clearcoatRoughness: .12, envMapIntensity: .55 });
  material.onBeforeCompile = sh => {
    sh.uniforms.kachelGroesse = { value: new THREE.Vector2(1 / spalten, 1 / zeilenN) };
    sh.vertexShader = 'attribute vec2 kachel;\nuniform vec2 kachelGroesse;\n' + sh.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2(fract(vMapUv.x), clamp(vMapUv.y, .02, .98)) * kachelGroesse + kachel;\n#endif');
  };
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, kugeln.length));
  mesh.count = kugeln.length;
  // Kappen (Gold/Silber/Rot)
  const kappeGeo = new THREE.CylinderGeometry(.28, .3, .32, 14);
  const kappen = new THREE.InstancedMesh(kappeGeo, new THREE.MeshStandardMaterial({ metalness: .9, roughness: .3, envMapIntensity: 1.2 }), Math.max(1, kugeln.length));
  kappen.count = kugeln.length;
  const KAPPE = { gold: '#d9b64e', silber: '#d4d8de', rot: '#b0101b' };
  z.kugelDaten = kugeln.map((k, i) => {
    const { y, a } = plaetze[i];
    const r = radiusBei(y) * 1.1 + groesse * .6;
    const pos = new THREE.Vector3(BAUM.x + Math.cos(a) * r, y - groesse * .3, BAUM.z + Math.sin(a) * r);
    kappen.setColorAt(i, new THREE.Color(KAPPE[k.kappe] || KAPPE.gold));
    return { k, i, pos, dreh: -a + (R2(i) - .5) * .5, skala: 1 };   // Vorderseite (mit dem Schmuck) zeigt nach außen
  });
  function R2(i) { return ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1; }
  z.kugelMesh = mesh; z.kappen = kappen; z.kugelGroesse = groesse;
  z.kugelnSetzen = () => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), achse = new THREE.Vector3(0, 1, 0);
    z.kugelDaten.forEach(d => {
      const g = groesse * d.skala;
      q.setFromAxisAngle(achse, d.dreh); sc.setScalar(g);
      m.compose(d.pos, q, sc); mesh.setMatrixAt(d.i, m);
      p.copy(d.pos); p.y += g * 1.02; sc.setScalar(g * (d.skala > 0 ? 1 : 0));
      m.compose(p, q, sc); kappen.setMatrixAt(d.i, m);
    });
    mesh.instanceMatrix.needsUpdate = true; kappen.instanceMatrix.needsUpdate = true;
  };
  z.kugelnSetzen();
  z.szene.add(mesh, kappen);
  const eig = z.kugelDaten.find(d => d.k.eigene);
  if (eig) {   // zarter Lichtschein um die eigene Kugel
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: leuchtTextur, color: '#ffd77a', blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55 }));
    halo.scale.setScalar(groesse * 6); halo.position.copy(eig.pos); z.szene.add(halo); z.halo = halo;
  }
}

// ---------- Vor der Enthüllung: für jede Kugel ein Licht am Baum ----------
function kugelLichterSetzen(z, n) {
  if (z.kugelLichter) { z.szene.remove(z.kugelLichter); z.kugelLichter.geometry.dispose(); z.kugelLichter.material.dispose(); z.kugelLichter = null; }
  if (!n) return;
  const golden = Math.PI * (3 - Math.sqrt(5)), pos = [], far = [];
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, y = (BAUM.oben - .45) - Math.sqrt(t) * (BAUM.oben - .45 - BAUM.unten - .25), a = i * golden;
    const r = radiusBei(y) * 1.08 + .08;
    pos.push(BAUM.x + Math.cos(a) * r, y, BAUM.z + Math.sin(a) * r);
    far.push(...(i % 9 === 4 ? [1, .6, .42] : i % 5 === 2 ? [1, .92, .75] : [1, .8, .5]));
  }
  const groesse = Math.max(2.2, Math.min(4.2, 4.2 * Math.sqrt(120 / Math.max(n, 1))));
  z.kugelLichter = leuchtPunkte(pos, far, groesse, { kraft: 1.8 });
  z.szene.add(z.kugelLichter);
}

// ---------- Musik: „O Tannenbaum“ als Spieluhr (traditionelle Melodie, gemeinfrei) ----------
const MELODIE = [   // [Ton (Halbtöne über C4), Dauer in Achteln]
  [7, 2], [12, 3], [12, 1], [12, 4], [14, 2], [16, 3], [16, 1], [16, 4], [16, 2], [14, 2], [16, 2], [17, 4], [11, 4], [14, 2], [12, 6],
  [7, 2], [12, 3], [12, 1], [12, 4], [14, 2], [16, 3], [16, 1], [16, 4], [16, 2], [14, 2], [16, 2], [17, 4], [11, 4], [14, 2], [12, 6],
  [19, 2], [19, 2], [16, 2], [21, 6], [19, 2], [19, 2], [17, 2], [17, 6], [17, 2], [17, 2], [14, 2], [19, 6], [17, 2], [17, 2], [16, 6],
  [7, 2], [12, 3], [12, 1], [12, 4], [14, 2], [16, 3], [16, 1], [16, 4], [16, 2], [14, 2], [16, 2], [17, 4], [11, 4], [14, 2], [12, 8],
];
function spieluhr() {
  let ctx = null, laeuft = false, timer = null;
  const ton = (zeit, halb, dauer) => {
    const f = 261.63 * 2 ** ((halb + 12) / 12);
    [1, 2.01, 3.98].forEach((m, j) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0, zeit); g.gain.linearRampToValueAtTime([.12, .035, .015][j], zeit + .008);
      g.gain.exponentialRampToValueAtTime(.0001, zeit + Math.max(.9, dauer * 2.2));
      o.connect(g).connect(ctx.destination); o.start(zeit); o.stop(zeit + dauer * 2.4 + .1);
    });
  };
  const runde = () => {
    if (!laeuft) return;
    let t = ctx.currentTime + .1; const achtel = .27;
    MELODIE.forEach(([h, d]) => { ton(t, h, d * achtel); t += d * achtel; });
    timer = setTimeout(runde, (t - ctx.currentTime + 1.6) * 1000);
  };
  return {
    an() { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); if (laeuft) return; laeuft = true; runde(); },
    aus() { laeuft = false; clearTimeout(timer); ctx?.suspend(); },
    get laeuft() { return laeuft; },
  };
}

// ---------- Start ----------

// ---------- Start ----------
export async function baumStarten(ziel, kugeln, { jahr, botschaft = [], enthuellung = false, vorschau = false, geheim = false, anzahl = 0, enthuellungText = '' } = {}) {
  const schonGesehen = (() => { try { return localStorage.getItem('fanwelt-baum-' + jahr) === '1'; } catch { return false; } })();
  const mitShow = enthuellung && !schonGesehen && !WENIG_BEWEGUNG;
  const anzahlText = n => `${n.toLocaleString('de-DE')} ${n === 1 ? 'Kugel' : 'Kugeln'}`;

  ziel.innerHTML = `<div class="wb-rahmen">
      <div class="wb-buehne">
        <canvas class="wb-canvas" aria-label="Der Fanwelt-Weihnachtsbaum ${jahr} mit ${anzahlText(kugeln.length)}. Tippe eine Kugel an, um ihre Weihnachtsbotschaft zu lesen."></canvas>
        <div class="wb-start" ${mitShow ? '' : 'hidden'}>
          <p class="wb-start-text">Alle Kugeln sind bereit. Bist du es auch?</p>
          <button type="button" class="btn wb-licht">✨ Lichter anschalten</button>
          <label class="wb-musik-wahl"><input type="checkbox" checked> mit Weihnachtsmusik</label>
        </div>
        ${geheim ? `<p class="wb-geheim-schild" aria-live="polite">✨ <span class="wb-gs-z">${anzahl.toLocaleString('de-DE')}</span> <span class="wb-gs-t">${anzahl === 1 ? 'Licht' : 'Lichter'}</span> = <span class="wb-gs-k">${anzahlText(anzahl)}</span></p>` : ''}
        <p class="wb-zaehler" hidden aria-live="polite"><span class="wb-zaehler-z">0</span> von ${kugeln.length.toLocaleString('de-DE')} Kugeln</p>
        <div class="wb-botschaft" hidden>${botschaft.map(z => `<p>${esc(z)}</p>`).join('')}</div>
        <button type="button" class="wb-ueberspringen" hidden>Überspringen ›</button>
      </div>
      <div class="wb-karte" hidden role="dialog" aria-modal="false" aria-label="Weihnachtsbotschaft"></div>
    </div>
    <div class="wb-leiste" ${mitShow ? 'hidden' : ''}>
      <p class="wb-info">${geheim
        ? `🔒 Live-Vorschau · Jedes Licht am Baum ist eine Kugel – die Kugeln selbst bleiben bis Heiligabend geheim. ${HANDY ? 'Wischen zum Umschauen' : 'Ziehen zum Umschauen'} · ✦ Was hinter den funkelnden Dingen steckt, verraten wir ${esc(enthuellungText || 'an Heiligabend')}.`
        : `🎄 ${anzahlText(kugeln.length)} · ${HANDY ? 'Wischen zum Drehen, mit zwei Fingern zoomen' : 'Ziehen zum Drehen, Mausrad zum Zoomen'} · ✦ Tipp auf die funkelnden Dinge im Zimmer!`}</p>
      <div class="wb-knoepfe">
        <button type="button" class="wb-knopf" data-akt="baum" hidden>🎄 Zurück zum Baum</button>
        <button type="button" class="wb-knopf" data-akt="meine" ${kugeln.some(k => k.eigene) && !geheim ? '' : 'hidden'}>🔍 Meine Kugel finden</button>
        <button type="button" class="wb-knopf" data-akt="alle" ${geheim || !kugeln.length ? 'hidden' : ''}>🎄 Alle Kugeln ansehen</button>
        <button type="button" class="wb-knopf" data-akt="musik" aria-pressed="false">🎵 Musik</button>
        <button type="button" class="wb-knopf" data-akt="nochmal" ${(enthuellung || vorschau) && !geheim ? '' : 'hidden'}>✨ Enthüllung nochmal</button>
        <button type="button" class="wb-knopf wb-knopf-foto" data-akt="foto" ${geheim ? 'hidden' : ''}>⬇ Unser Baum als Bild</button>
      </div>
    </div>
    ${geheim ? '' : `<div class="wb-unter">${botschaft.map(z => `<p>${esc(z)}</p>`).join('')}</div>`}`;
  if (geheim) ziel.classList.add('wb-ist-geheim');

  const buehne = ziel.querySelector('.wb-buehne'), canvas = ziel.querySelector('.wb-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !HANDY, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, HANDY ? 1.25 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;

  const szene = new THREE.Scene();
  szene.background = new THREE.Color('#14030a');
  szene.fog = new THREE.Fog('#1c0608', 12, 26);
  // Spiegelungen für die glänzenden Kugeln
  const pmrem = new THREE.PMREMGenerator(renderer);
  szene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  szene.environmentIntensity = .22;
  const kamera = new THREE.PerspectiveCamera(HANDY ? 52 : 42, 1, .1, 60);
  const start = HANDY ? new THREE.Vector3(0, 3.3, 8.3) : new THREE.Vector3(0, 3.2, 8.6);
  const startZiel = new THREE.Vector3(BAUM.x, HANDY ? 2.8 : 2.9, BAUM.z);
  kamera.position.copy(start);
  const steuerung = new OrbitControls(kamera, canvas);
  steuerung.target.copy(startZiel);
  steuerung.enableDamping = true; steuerung.enablePan = false;
  steuerung.minDistance = 1.4; steuerung.maxDistance = 13;
  steuerung.minPolarAngle = .45; steuerung.maxPolarAngle = 1.68;
  steuerung.minAzimuthAngle = -1.4; steuerung.maxAzimuthAngle = 1.4;
  steuerung.zoomSpeed = .8; steuerung.rotateSpeed = .7;
  steuerung.update();

  const z = { szene, flammen: [], geschenke: [], ziele: [], dunkel: mitShow };
  const hemi = new THREE.HemisphereLight('#ffe2c4', '#3a1208', mitShow ? .25 : 1.05); szene.add(hemi);
  const baumLicht = new THREE.PointLight('#ffcf8a', mitShow ? 0 : 13, 12, 1.3); baumLicht.position.set(BAUM.x + .2, 3, BAUM.z + 2.2); szene.add(baumLicht);
  const fensterLicht = new THREE.DirectionalLight('#b9c6ff', .25); fensterLicht.position.set(-4, 5, 2); szene.add(fensterLicht);
  zimmerBauen(szene, z);
  fanweltDinge(szene, z);
  baumBauen(szene, z);
  kugelnAufhaengen(z, kugeln);
  if (geheim) { z.baumLichter.visible = false; kugelLichterSetzen(z, anzahl); }
  z.geschenke.forEach(g => entdecken(z, g, { icon: '🎁', titel: 'Ein Geschenk für dich', text: 'Für jede Kugel am Baum gab es die limitierte Sammelkarte „Ein Licht am Baum“. Schau mal in dein Sammelalbum!', link: 'sammelalbum.html', linkText: 'Zum Sammelalbum' }));
  // Funkelnde Hinweise über allem, was man anklicken kann
  const funkelTextur = leinwand(64, 64, (ctx, w) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(.3, 'rgba(255,220,150,.5)'); g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = '#fff'; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 5 : 26; ctx.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    ctx.fill();
  });
  szene.updateMatrixWorld(true);   // echte Positionen im Raum (auch für Dinge auf dem Tisch)
  const box3 = new THREE.Box3(), mitte = new THREE.Vector3(), masse = new THREE.Vector3();
  z.ziele.forEach((zi, i) => {
    box3.setFromObject(zi.obj); box3.getCenter(mitte); box3.getSize(masse);
    zi.mitte = mitte.clone(); zi.groesse = Math.max(masse.x, masse.y, masse.z);
    zi.obj.userData.ziel = i;
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: funkelTextur, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8 }));
    f.position.set(mitte.x, box3.max.y + .14, mitte.z); f.scale.setScalar(.26); f.userData.ziel = i; f.userData.phase = i * 1.7;
    szene.add(f); zi.funkel = f;
  });
  z.funkeln = z.ziele.map(zi => zi.funkel);

  // Sternenstaub (golden, ruhig schwebend)
  const R = zufall(11), staubPos = [], staubFar = [];
  for (let i = 0; i < (HANDY ? 160 : 260); i++) {
    const y = .4 + R() * 6, a = R() * 6.283, r = .4 + R() * 3.6;
    staubPos.push(BAUM.x + Math.cos(a) * r, y, BAUM.z + Math.sin(a) * r);
    staubFar.push(1, .82, .4);
  }
  const staub = leuchtPunkte(staubPos, staubFar, 1.1, { an: mitShow ? 0 : .8, kraft: 1.6 }); szene.add(staub);

  // Weiches Leuchten (Bloom)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(szene, kamera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), HANDY ? .42 : .5, .55, 1.35));
  composer.addPass(new OutputPass());
  const groesse = () => {
    const b = buehne.clientWidth, h = buehne.clientHeight;
    renderer.setSize(b, h, false); composer.setSize(b, h); kamera.aspect = b / h; kamera.updateProjectionMatrix();
  };
  new ResizeObserver(groesse).observe(buehne); groesse();

  const lichterAn = wert => {
    const a = z.baumLichter.geometry.attributes.an; a.array.fill(wert); a.needsUpdate = true;
    const w = z.wandLichter.geometry.attributes.an; w.array.fill(Math.max(.25, wert)); w.needsUpdate = true;
  };
  const leiste = ziel.querySelector('.wb-leiste');
  const zaehler = ziel.querySelector('.wb-zaehler'), zaehlerZ = zaehler.querySelector('.wb-zaehler-z');
  const ueberspringen = ziel.querySelector('.wb-ueberspringen');

  // ---------- Enthüllung: langsam, Kugel für Kugel ----------
  // Reihenfolge: von unten nach oben – der Baum füllt sich sichtbar
  const reihenfolge = z.kugelDaten.slice().sort((a, b) => a.pos.y - b.pos.y);
  const T = { dunkel: 2.5, lichter: 7, fuellStart: 6.5 };
  T.fuell = Math.min(16, Math.max(6, kugeln.length * .045));
  T.stern = T.fuellStart + T.fuell + .8; T.fertig = T.stern + 7;
  let show = null;
  function vorbereiten() {
    lichterAn(0); z.stern.material.emissiveIntensity = 0; z.sternGlanz.material.opacity = 0;
    staub.geometry.attributes.an.array.fill(0); staub.geometry.attributes.an.needsUpdate = true;
    hemi.intensity = .2; baumLicht.intensity = 0;
    z.kugelDaten.forEach(d => { d.skala = 0; }); z.kugelnSetzen();
    if (z.halo) z.halo.visible = false;
  }
  function enthuellen() {
    try { localStorage.setItem('fanwelt-baum-' + jahr, '1'); } catch {}
    ziel.querySelector('.wb-start').hidden = true; leiste.hidden = true; karte.hidden = true;
    vorbereiten();
    kamera.position.set(0, 2.1, 5.6); steuerung.target.set(BAUM.x, 2.2, BAUM.z);
    zaehlerZ.textContent = '0'; zaehler.hidden = false; zaehler.classList.remove('wb-fertig');
    ueberspringen.hidden = false;
    show = { t0: performance.now(), gezeigt: 0 };
    ziel.querySelector('.wb-botschaft').hidden = true;
  }
  function showEnde() {
    show = null; ueberspringen.hidden = true;
    lichterAn(1); hemi.intensity = 1.05; baumLicht.intensity = 13;
    z.kugelDaten.forEach(d => { d.skala = 1; }); z.kugelnSetzen();
    z.stern.material.emissiveIntensity = 1.7; z.sternGlanz.material.opacity = .35; z.sternGlanz.scale.setScalar(1.3);
    staub.geometry.attributes.an.array.fill(.8); staub.geometry.attributes.an.needsUpdate = true;
    if (z.halo) z.halo.visible = true;
    zaehlerZ.textContent = kugeln.length.toLocaleString('de-DE'); zaehler.classList.add('wb-fertig');
    setTimeout(() => { zaehler.hidden = true; }, 6000);
    const b = ziel.querySelector('.wb-botschaft'); b.hidden = true;
    leiste.hidden = false;
    window.dispatchEvent(new Event('fanwelt:baum-bereit'));
  }
  const glatt = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  function showSchritt(jetzt) {
    const t = (jetzt - show.t0) / 1000;
    // Lichterkette geht ganz langsam von unten nach oben an
    const la = z.baumLichter.geometry.attributes.an, n = la.count;
    for (let i = 0; i < n; i++) la.array[i] = glatt((t - T.dunkel - (i / n) * T.lichter) / 1.2);
    la.needsUpdate = true;
    const w = z.wandLichter.geometry.attributes.an; w.array.fill(glatt((t - 1) / 3)); w.needsUpdate = true;
    const hell = glatt((t - T.dunkel) / (T.lichter + 2));
    hemi.intensity = .2 + hell * .85; baumLicht.intensity = hell * 13;
    // Kugeln erscheinen eine nach der anderen – mit Live-Zähler
    const anteil = Math.max(0, (t - T.fuellStart) / T.fuell);
    const soll = Math.min(reihenfolge.length, Math.floor(anteil * reihenfolge.length));
    let geaendert = false;
    reihenfolge.forEach((d, j) => {
      const tj = T.fuellStart + (j / reihenfolge.length) * T.fuell;
      const k = Math.min(1, Math.max(0, (t - tj) / .45));
      const s = k === 0 ? 0 : k < 1 ? Math.sin(k * Math.PI * .5) * (1 + Math.sin(k * Math.PI) * .25) : 1;
      if (s !== d.skala) { d.skala = s; geaendert = true; }
    });
    if (geaendert) z.kugelnSetzen();
    if (soll !== show.gezeigt) { show.gezeigt = soll; zaehlerZ.textContent = soll.toLocaleString('de-DE'); }
    // Der Stern leuchtet auf, Sternenstaub rieselt
    const s = glatt((t - T.stern) / 1.5);
    const puls = t > T.stern && t < T.stern + 2 ? Math.sin((t - T.stern) / 2 * Math.PI) : 0;
    z.stern.material.emissiveIntensity = s * 1.7;
    z.sternGlanz.material.opacity = s * .35 + puls * .4; z.sternGlanz.scale.setScalar(1.3 + puls * 2);
    const st = staub.geometry.attributes.an; st.array.fill(.8 * glatt((t - T.stern - .4) / 2.5)); st.needsUpdate = true;
    if (t > T.stern && !zaehler.classList.contains('wb-fertig')) { zaehlerZ.textContent = kugeln.length.toLocaleString('de-DE'); zaehler.classList.add('wb-fertig'); }
    // Kamera fährt langsam zurück
    const e = glatt(Math.min(1, t / (T.stern + 2)));
    kamera.position.lerpVectors(new THREE.Vector3(0, 2.1, 5.6), start, e);
    steuerung.target.lerpVectors(new THREE.Vector3(BAUM.x, 2.2, BAUM.z), startZiel, e);
    if (t > T.stern + 1.5 && ziel.querySelector('.wb-botschaft').hidden && !show.botschaft) {
      show.botschaft = true; zaehler.hidden = true;
      const b = ziel.querySelector('.wb-botschaft'); b.hidden = false; requestAnimationFrame(() => b.classList.add('wb-zeigen'));
    }
    if (t > T.fertig) { const b = ziel.querySelector('.wb-botschaft'); b.classList.remove('wb-zeigen'); setTimeout(showEnde, 1600); show = null; }
  }
  if (mitShow) vorbereiten();
  else if (!vorschau && !geheim) { window.dispatchEvent(new Event('fanwelt:baum-bereit')); }
  if (!mitShow && !geheim) { z.stern.material.emissiveIntensity = 1.7; z.sternGlanz.material.opacity = .35; }
  if (geheim) { baumLicht.intensity = 7; staub.visible = false; }   // Sternenstaub erst an Heiligabend – vorher zählen nur die Kugel-Lichter   // etwas gedämpfter – der Stern geht erst an Heiligabend an

  const musik = spieluhr();
  const musikKnopf = ziel.querySelector('[data-akt=musik]');
  const musikSetzen = an => { an ? musik.an() : musik.aus(); musikKnopf.setAttribute('aria-pressed', String(an)); musikKnopf.textContent = an ? '🔇 Musik aus' : '🎵 Musik'; };
  ziel.querySelector('.wb-licht').addEventListener('click', () => {
    if (ziel.querySelector('.wb-musik-wahl input').checked) musikSetzen(true);
    enthuellen();
  });
  ueberspringen.addEventListener('click', () => { if (show) { ziel.querySelector('.wb-botschaft').classList.remove('wb-zeigen'); showEnde(); kamera.position.copy(start); steuerung.target.copy(startZiel); } });

  // ---------- Kugel anklicken ----------
  const strahl = new THREE.Raycaster(), maus = new THREE.Vector2();
  const karte = ziel.querySelector('.wb-karte');
  let aktiv = null, puls = null;
  function karteZeigen(d) {
    aktiv = d; const k = d.k; karte.classList.remove('wb-karte-ding');
    karte.innerHTML = `<button type="button" class="wb-zu" aria-label="Schließen">×</button>
      <canvas width="240" height="240" aria-hidden="true"></canvas>
      <div class="wb-karte-text"><p class="wb-text">„${esc(k.botschaft)}“</p>
      <p class="wb-von">${k.name ? `– ${esc(k.name)}${k.nummer ? ` <span>#${String(k.nummer).padStart(4, '0')}</span>` : ''}` : '– ein Fan der Fanwelt'}${k.eigene ? ' <strong>· deine Kugel ❤️</strong>' : ''}</p>
      <div class="wb-blaettern"><button type="button" data-schritt="-1" aria-label="Vorherige Kugel">‹</button>
        <span>${d.i + 1} / ${z.kugelDaten.length}</span><button type="button" data-schritt="1" aria-label="Nächste Kugel">›</button></div></div>`;
    kugelZeichnen(karte.querySelector('canvas').getContext('2d'), 120, 132, 86, k);
    karte.hidden = false;
    if (HANDY) karte.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    puls = { d, t0: performance.now() };
  }
  karte.addEventListener('click', e => {
    if (e.target.closest('.wb-zu')) { karte.hidden = true; aktiv = null; return; }
    const s = e.target.closest('[data-schritt]');
    if (s && aktiv) kugelAnfliegen(z.kugelDaten[(aktiv.i + Number(s.dataset.schritt) + z.kugelDaten.length) % z.kugelDaten.length], 900);
  });
  karte.addEventListener('keydown', e => { if (e.key === 'Escape') { karte.hidden = true; aktiv = null; } });
  const treffer = e => {
    const r = canvas.getBoundingClientRect();
    maus.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    strahl.setFromCamera(maus, kamera);
    const t = strahl.intersectObject(z.kugelMesh, false)[0];
    if (t && t.instanceId != null) return z.kugelDaten[t.instanceId];
    // Daneben getippt? Dann die nächste Kugel in Fingernähe nehmen (Handy großzügiger)
    const radius = HANDY ? 30 : 18, v = new THREE.Vector3();
    let beste = null, besterAbstand = radius;
    for (const d of z.kugelDaten) {
      if (!(d.skala > 0)) continue;
      v.copy(d.pos).project(kamera);
      if (v.z > 1) continue;
      const px = Math.hypot((v.x + 1) / 2 * r.width - (e.clientX - r.left), (1 - v.y) / 2 * r.height - (e.clientY - r.top));
      if (px < besterAbstand) { besterAbstand = px; beste = d; }
    }
    return beste;
  };
  let runter = null;
  canvas.addEventListener('pointerdown', e => { runter = [e.clientX, e.clientY]; });
  const dingTreffer = e => {
    const t = strahl.intersectObjects([...z.ziele.map(zi => zi.obj), ...z.funkeln], true)[0];
    if (t) { let o = t.object; while (o && o.userData.ziel == null) o = o.parent; if (o) return z.ziele[o.userData.ziel]; }
    if (!e) return null;
    // auch hier: knapp daneben zählt
    const r = canvas.getBoundingClientRect(), v = new THREE.Vector3(), radius = HANDY ? 44 : 30;
    let beste = null, besterAbstand = radius;
    for (const zi of z.ziele) {
      v.copy(zi.mitte).project(kamera); if (v.z > 1) continue;
      const px = Math.hypot((v.x + 1) / 2 * r.width - (e.clientX - r.left), (1 - v.y) / 2 * r.height - (e.clientY - r.top));
      if (px < besterAbstand) { besterAbstand = px; beste = zi; }
    }
    return beste;
  };
  canvas.addEventListener('pointerup', e => {
    if (!runter || Math.hypot(e.clientX - runter[0], e.clientY - runter[1]) > 6 || show) return;   // war ein Wischen
    const d = treffer(e); if (d) { karteZeigen(d); return; }
    const zi = dingTreffer(e); if (zi) dingZeigen(zi);
  });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !show) canvas.style.cursor = treffer(e) || dingTreffer(e) ? 'pointer' : 'grab'; });

  // Ein Ding im Zimmer: hinfliegen und eine kleine Info zeigen
  function dingZeigen(zi) {
    const raum = new THREE.Vector3(0, zi.mitte.y + .5, 3);
    const richtung = raum.sub(zi.mitte).setY(0).normalize();
    const abstand = Math.max(HANDY ? 3 : 2.5, zi.groesse * (HANDY ? 2.8 : 2.3));
    const nach = zi.mitte.clone().add(richtung.multiplyScalar(abstand)).add(new THREE.Vector3(0, .45, 0));
    flug = { von: kamera.position.clone(), nach, tVon: steuerung.target.clone(), tNach: zi.mitte.clone(), t0: performance.now(), ding: zi };
    ziel.querySelector('[data-akt=baum]').hidden = false;
  }
  function dingKarte(zi) {
    aktiv = null;
    if (geheim) {
      karte.innerHTML = `<button type="button" class="wb-zu" aria-label="Schließen">×</button>
        <p class="wb-ding-icon" aria-hidden="true">🔒</p>
        <div class="wb-karte-text"><p class="wb-ding-titel">Noch ein Geheimnis …</p>
        <p class="wb-ding-text">Was sich hier versteckt, verraten wir ${esc(enthuellungText || 'an Heiligabend')}. Dann kannst du alles im Weihnachtszimmer anklicken und entdecken. ✨</p></div>`;
      karte.classList.add('wb-karte-ding'); karte.hidden = false;
      if (HANDY) karte.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      return;
    }
    karte.innerHTML = `<button type="button" class="wb-zu" aria-label="Schließen">×</button>
      <p class="wb-ding-icon" aria-hidden="true">${zi.icon}</p>
      <div class="wb-karte-text"><p class="wb-ding-titel">${esc(zi.titel)}</p><p class="wb-ding-text">${esc(zi.text)}</p>
      ${zi.link ? `<a class="btn btn-small wb-ding-link" href="${esc(zi.link)}">${esc(zi.linkText || 'Ansehen')} →</a>` : ''}</div>`;
    karte.classList.add('wb-karte-ding'); karte.hidden = false;
    if (HANDY) karte.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ---------- Leiste ----------
  let flug = null;
  /** Kamera fliegt vor eine Kugel, danach öffnet sich ihre Karte (mit ‹ › zur nächsten) */
  function kugelAnfliegen(d, dauer = 1600) {
    const richtung = new THREE.Vector3(d.pos.x - BAUM.x, 0, d.pos.z - BAUM.z).normalize();
    const ziel3 = d.pos.clone().add(richtung.multiplyScalar(HANDY ? 3.8 : 2.6)).add(new THREE.Vector3(0, .3, 0));
    flug = { von: kamera.position.clone(), nach: ziel3, tVon: steuerung.target.clone(), tNach: d.pos.clone(), t0: performance.now(), d, dauer };
    ziel.querySelector('[data-akt=baum]').hidden = false;
  }
  leiste.addEventListener('click', e => {
    const akt = e.target.closest('[data-akt]')?.dataset.akt;
    if (akt === 'musik') musikSetzen(!musik.laeuft);
    if (akt === 'nochmal') enthuellen();
    if (akt === 'foto') fotoSpeichern();
    if (akt === 'baum') {
      flug = { von: kamera.position.clone(), nach: start.clone(), tVon: steuerung.target.clone(), tNach: startZiel.clone(), t0: performance.now() };
      karte.hidden = true; e.target.closest('[data-akt]').hidden = true;
    }
    if (akt === 'meine') {
      const d = z.kugelDaten.find(x => x.k.eigene); if (!d) return;
      kugelAnfliegen(d);
      buehne.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (akt === 'alle' && z.kugelDaten.length) { kugelAnfliegen(z.kugelDaten[0]); buehne.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });

  // ---------- Erinnerungsbild: das ganze Kaminzimmer in groß ----------
  async function fotoSpeichern() {
    const knopf = ziel.querySelector('[data-akt=foto]'); knopf.disabled = true; knopf.textContent = '⏳ Bild wird gemalt …';
    const W = 2400, H = 1500;
    const alt = { pos: kamera.position.clone(), ziel: steuerung.target.clone(), aspect: kamera.aspect, fov: kamera.fov, pr: renderer.getPixelRatio() };
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); composer.setSize(W, H);
    kamera.aspect = W / H; kamera.fov = 40; kamera.position.set(0, 3.3, 9.4); kamera.lookAt(BAUM.x, 2.9, BAUM.z); kamera.updateProjectionMatrix();
    if (z.halo) z.halo.visible = false;
    z.funkeln.forEach(f => { f.visible = false; });
    composer.render();
    const c = document.createElement('canvas'); c.width = W; c.height = H + 360;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, '#2a0509'); g.addColorStop(1, '#14030a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(renderer.domElement, 0, 0, W, H);
    // weicher Übergang ins Textfeld
    const v = ctx.createLinearGradient(0, H - 220, 0, H); v.addColorStop(0, 'rgba(20,3,10,0)'); v.addColorStop(1, 'rgba(20,3,10,1)');
    ctx.fillStyle = v; ctx.fillRect(0, H - 220, W, 220);
    ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 3; ctx.strokeRect(40, 40, W - 80, c.height - 80);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = '500 30px system-ui, sans-serif'; ctx.globalAlpha = .85;
    ctx.fillText(`✦   F A N W E L T - W E I H N A C H T   ${jahr}   ✦`, W / 2, H - 10);
    ctx.globalAlpha = 1; ctx.font = '400 104px "Fanwelt Script", Sacramento, "Segoe Script", cursive';
    ctx.fillText('Unser Weihnachtsbaum', W / 2, H + 115);
    ctx.font = 'italic 40px Georgia, serif'; ctx.globalAlpha = .9;
    ctx.fillText(`${anzahlText(kugeln.length)} · ${botschaft[0] || ''}`, W / 2, H + 195);
    ctx.font = '500 28px system-ui, sans-serif'; ctx.globalAlpha = .6; ctx.fillText('helene-fanwelt.de', W / 2, H + 270);
    // zurück zur normalen Ansicht
    renderer.setPixelRatio(alt.pr); kamera.fov = alt.fov; kamera.position.copy(alt.pos); steuerung.target.copy(alt.ziel); groesse();
    if (z.halo) z.halo.visible = true;
    c.toBlob(b => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `Fanwelt-Weihnachtsbaum ${jahr}.jpg`;
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      knopf.disabled = false; knopf.textContent = '⬇ Unser Baum als Bild';
    }, 'image/jpeg', .92);
  }

  // ---------- Zeichnen ----------
  let sichtbar = true;
  new IntersectionObserver(e => { sichtbar = e[0].isIntersecting; }).observe(buehne);
  const uhr = new THREE.Clock();
  function bild(jetzt) {
    requestAnimationFrame(bild);
    if (!sichtbar || document.hidden) return;
    const t = uhr.getElapsedTime();
    [z.baumLichter, z.wandLichter, staub, z.schnee, z.kugelLichter].forEach(p => { if (p) p.material.uniforms.zeit.value = t; });
    const sp = z.schnee.geometry.attributes.position;
    for (let i = 0; i < sp.count; i++) { let y = sp.getY(i) - .006; if (y < 1.9) y = 4.7; sp.setY(i, y); sp.setX(i, sp.getX(i) + Math.sin(t + i) * .0008); }
    sp.needsUpdate = true;
    const st = staub.geometry.attributes.position;
    for (let i = 0; i < st.count; i++) { let y = st.getY(i) + .0025; if (y > 6.4) y = .4; st.setY(i, y); }
    st.needsUpdate = true;
    const fl = .85 + Math.sin(t * 7) * .08 + Math.sin(t * 13.3) * .06;
    z.kaminLicht.intensity = 6 * fl; z.feuer.scale.set(1.5 * fl, 1.3 * (2 - fl), 1);
    z.flammen.forEach((f, i) => f.scale.set(.28, .38 * (.9 + Math.sin(t * 9 + i) * .1), 1));
    z.funkeln.forEach(f => { f.visible = !show; f.material.opacity = .45 + Math.sin(t * 2.4 + f.userData.phase) * .35; f.scale.setScalar(.22 + Math.sin(t * 2.4 + f.userData.phase) * .05); });
    if (show) showSchritt(jetzt);
    if (flug) {
      const k = Math.min(1, (jetzt - flug.t0) / (flug.dauer || 1600)), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      kamera.position.lerpVectors(flug.von, flug.nach, e); steuerung.target.lerpVectors(flug.tVon, flug.tNach, e);
      if (k >= 1) { const f = flug; flug = null; if (f.d) karteZeigen(f.d); else if (f.ding) dingKarte(f.ding); }
    }
    if (puls) {
      const k = (jetzt - puls.t0) / 1000;
      puls.d.skala = 1 + Math.sin(Math.min(k, 2.4) * Math.PI * 2.5) * .25 * Math.max(0, 1 - k / 2.4); z.kugelnSetzen();
      if (z.halo && puls.d.k.eigene) z.halo.material.opacity = .55 + Math.max(0, 1 - k / 2.4) * .45;
      if (k > 2.4) { puls.d.skala = 1; z.kugelnSetzen(); puls = null; }
    }
    steuerung.update();
    composer.render();
  }
  requestAnimationFrame(bild);
  // Live: neue Kugeln = neue Lichter
  function anzahlSetzen(n) {
    if (!geheim || n === anzahl) return;
    anzahl = n; kugelLichterSetzen(z, n);
    const schild = ziel.querySelector('.wb-geheim-schild');
    if (schild) {
      schild.querySelector('.wb-gs-z').textContent = n.toLocaleString('de-DE');
      schild.querySelector('.wb-gs-t').textContent = n === 1 ? 'Licht' : 'Lichter';
      schild.querySelector('.wb-gs-k').textContent = anzahlText(n);
      schild.classList.remove('wb-gs-neu'); void schild.offsetWidth; schild.classList.add('wb-gs-neu');
    }
  }
  return { enthuellen, anzahlSetzen };
}
