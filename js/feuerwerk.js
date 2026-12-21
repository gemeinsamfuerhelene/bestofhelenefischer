// 🎆 Unser eigenes Feuerwerk – live im Browser gezeichnet, ohne Video und ohne fremde Dienste.
// Farben: Gold, Weiß und die zehn Album-Farben aus dem Song-Contest-Logo.
const FARBEN = ['#f3dc8c', '#ffe7a8', '#ffffff', '#E83436', '#E99AAE', '#F3B52F', '#079FAA', '#BD278E', '#6554C5', '#486B9C', '#A8AA49', '#C9CED2'];
const zufall = (a, b) => a + Math.random() * (b - a);
const wahl = a => a[Math.floor(Math.random() * a.length)];

// 🔈 Dezenter Knall – im Browser erzeugt (kein Audio-Download). Startet erst nach einem Klick auf „Ton an“.
let audio = null, tonAn = false;
try { tonAn = localStorage.getItem('fanwelt-feuerwerk-ton') === 'an'; } catch { /* egal */ }
function audioHolen() {
  if (!audio) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; audio = new AC(); }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}
function rauschen(ac, sek) {
  const b = ac.createBuffer(1, Math.floor(ac.sampleRate * sek), ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  return b;
}
function knall(pan = 0, staerke = 1, knistern = false) {
  if (!tonAn || !audio || audio.state !== 'running') return;
  const ac = audio, t = ac.currentTime + Math.random() * .05;
  const ausgang = ac.createGain(); ausgang.gain.value = .16 * staerke;            // leise
  const p = ac.createStereoPanner ? ac.createStereoPanner() : null;
  if (p) { p.pan.value = Math.max(-.8, Math.min(.8, pan)); ausgang.connect(p); p.connect(ac.destination); } else ausgang.connect(ac.destination);
  // dumpfer „Wumm“
  const n = ac.createBufferSource(); n.buffer = rauschen(ac, 1.2);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(120, t + .9);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + 1.1);
  n.connect(lp); lp.connect(g); g.connect(ausgang); n.start(t); n.stop(t + 1.2);
  // tiefer Schlag
  const o = ac.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + .35);
  const og = ac.createGain(); og.gain.setValueAtTime(.7, t); og.gain.exponentialRampToValueAtTime(.001, t + .4);
  o.connect(og); og.connect(ausgang); o.start(t); o.stop(t + .45);
  // leises Knistern bei goldenen Weiden
  if (knistern) for (let i = 0; i < 14; i++) {
    const k = ac.createBufferSource(); k.buffer = rauschen(ac, .03);
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500;
    const kg = ac.createGain(); kg.gain.value = .25;
    const tk = t + .5 + Math.random() * 1.2;
    k.connect(hp); hp.connect(kg); kg.connect(ausgang); k.start(tk);
  }
}
/** Ton an/aus (muss durch einen Klick ausgelöst werden – so wollen es die Browser) */
export function feuerwerkTon(an) {
  if (an === undefined) return tonAn;
  tonAn = !!an;
  try { localStorage.setItem('fanwelt-feuerwerk-ton', tonAn ? 'an' : 'aus'); } catch { /* egal */ }
  if (tonAn) { audioHolen(); knall(0, .7); }
  return tonAn;
}
/** Kleiner Knopf „🔈 Ton“ zum Einbauen */
export function tonKnopf(klasse = '') {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'fw-ton ' + klasse;
  const zeigen = () => { b.textContent = tonAn ? '🔊 Ton an' : '🔇 Ton aus'; b.setAttribute('aria-pressed', String(tonAn)); };
  b.addEventListener('click', e => { e.stopPropagation(); feuerwerkTon(!tonAn); zeigen(); });
  zeigen();
  if (!document.getElementById('fw-ton-stil')) document.head.insertAdjacentHTML('beforeend', `<style id="fw-ton-stil">
    .fw-ton{position:fixed;right:1rem;bottom:1rem;z-index:120;border:1px solid rgba(243,220,140,.5);background:rgba(20,2,8,.75);color:#fff;border-radius:999px;padding:.5rem .9rem;font:inherit;font-size:.85rem;cursor:pointer;backdrop-filter:blur(4px)}
    .fw-ton[aria-pressed="true"]{border-color:#f3dc8c;color:#f3dc8c}</style>`);
  return b;
}

export function feuerwerk(canvas, { rate = 1, ruhig = false } = {}) {
  // war der Ton beim letzten Besuch an? Dann beim ersten Klick/Tipp auf der Seite wieder einschalten
  if (tonAn) document.addEventListener('pointerdown', () => audioHolen(), { once: true });
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, laeuft = true, beendet = false, letzte = performance.now(), takt = 0, tempo = rate;
  const raketen = [], funken = [];
  const MAX_FUNKEN = ruhig ? 600 : 2200;

  function groesse() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', groesse); groesse();

  function rakete(x = zufall(W * .12, W * .88), zielY = zufall(H * .12, H * .45), art, schnell = false) {
    const g = schnell ? .55 : .09;   // getippte Raketen fliegen viel schneller, damit es sofort knallt
    raketen.push({ x, y: H + 10, vx: schnell ? 0 : zufall(-.6, .6), vy: -Math.sqrt(2 * g * (H - zielY + 10)), g, farbe: wahl(FARBEN), art: art || wahl(['kugel', 'kugel', 'ring', 'weide', 'herz', 'doppel']), spur: [] });
  }
  function explodieren(r) {
    const n = ruhig ? 50 : r.art === 'weide' ? 110 : 90, f2 = wahl(FARBEN);
    const plus = (vx, vy, farbe, leben = zufall(55, 85), schwer = .035, flimmern = false) =>
      funken.length < MAX_FUNKEN && funken.push({ x: r.x, y: r.y, vx, vy, farbe, leben, max: leben, schwer, flimmern });
    if (r.art === 'ring') {
      const v = zufall(3.2, 4.2);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; plus(Math.cos(a) * v, Math.sin(a) * v * .75, r.farbe); }
    } else if (r.art === 'herz') {
      // ein Herz – wie unser Federherz
      for (let i = 0; i < n; i++) {
        const t = i / n * Math.PI * 2, s = .2;
        plus(16 * Math.sin(t) ** 3 * s, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * s, i % 3 ? '#E83436' : '#f3dc8c', 75, .02);
      }
    } else if (r.art === 'weide') {
      for (let i = 0; i < n; i++) { const a = zufall(0, Math.PI * 2), v = zufall(.5, 3.2); plus(Math.cos(a) * v, Math.sin(a) * v, '#f3dc8c', zufall(90, 130), .045, true); }
    } else {
      for (let i = 0; i < n; i++) { const a = zufall(0, Math.PI * 2), v = zufall(.8, 4.4); plus(Math.cos(a) * v, Math.sin(a) * v, r.art === 'doppel' && i % 2 ? f2 : r.farbe); }
    }
    knall((r.x / Math.max(1, W)) * 2 - 1, r.art === 'herz' ? 1.1 : .8 + Math.random() * .4, r.art === 'weide');
    // kurzer Lichtblitz
    funken.push({ x: r.x, y: r.y, vx: 0, vy: 0, farbe: '#fff', leben: 8, max: 8, schwer: 0, blitz: true });
  }

  function schritt(jetzt) {
    if (!laeuft) return;
    const dt = Math.min(3, (jetzt - letzte) / 16.67); letzte = jetzt;
    // Spuren langsam verblassen lassen
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0,0,0,${ruhig ? .3 : .22})`; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    takt += dt * tempo;
    if (takt > 55) { takt = 0; rakete(); if (tempo > 2 && Math.random() < .5) rakete(); }
    for (let i = raketen.length - 1; i >= 0; i--) {
      const r = raketen[i];
      r.x += r.vx * dt; r.y += r.vy * dt; r.vy += r.g * dt;
      ctx.fillStyle = '#ffe7a8'; ctx.beginPath(); ctx.arc(r.x, r.y, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,120,.35)'; ctx.beginPath(); ctx.arc(r.x + zufall(-1, 1), r.y + 6, 1.4, 0, Math.PI * 2); ctx.fill();
      if (r.vy >= -.4 * Math.max(1, r.g / .09)) { explodieren(r); raketen.splice(i, 1); }
    }
    for (let i = funken.length - 1; i >= 0; i--) {
      const f = funken[i];
      f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.schwer * dt; f.vx *= .985 ** dt; f.vy *= .985 ** dt; f.leben -= dt;
      if (f.leben <= 0) { funken.splice(i, 1); continue; }
      const a = Math.max(0, f.leben / f.max);
      if (f.blitz) { ctx.fillStyle = `rgba(255,240,210,${a * .35})`; ctx.beginPath(); ctx.arc(f.x, f.y, 60 * (1 - a) + 20, 0, Math.PI * 2); ctx.fill(); continue; }
      if (f.flimmern && Math.random() < .3) continue;
      ctx.globalAlpha = a; ctx.fillStyle = f.farbe;
      ctx.beginPath(); ctx.arc(f.x, f.y, 1.6 + a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(schritt);
  }
  requestAnimationFrame(schritt);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) laeuft = false;
    else if (!laeuft && !beendet) { laeuft = true; letzte = performance.now(); requestAnimationFrame(schritt); }
  });

  return {
    rakete,
    /** Rakete an eine Stelle schießen (Klick/Tipp) */
    abschiessen(x, y) { if (tonAn) audioHolen(); rakete(x, Math.max(H * .08, y), undefined, true); },
    tempo(t) { tempo = t; },
    /** Feuerwerk ganz anhalten (z. B. wenn ein Overlay geschlossen wird) */
    stopp() { beendet = true; laeuft = false; },
    /** Das große Mitternachts-Finale */
    finale(sekunden = 25) {
      tempo = 4;
      for (let i = 0; i < 14; i++) setTimeout(() => rakete(zufall(W * .08, W * .92), zufall(H * .08, H * .4), i % 4 === 0 ? 'herz' : undefined), i * 140);
      setTimeout(() => { tempo = rate * 1.6; }, sekunden * 1000);
    },
  };
}
