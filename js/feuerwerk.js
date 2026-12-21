// 🎆 Unser eigenes Feuerwerk – live im Browser gezeichnet, ohne Video und ohne fremde Dienste.
// Farben: Gold, Weiß und die zehn Album-Farben aus dem Song-Contest-Logo.
const FARBEN = ['#f3dc8c', '#ffe7a8', '#ffffff', '#E83436', '#E99AAE', '#F3B52F', '#079FAA', '#BD278E', '#6554C5', '#486B9C', '#A8AA49', '#C9CED2'];
const zufall = (a, b) => a + Math.random() * (b - a);
const wahl = a => a[Math.floor(Math.random() * a.length)];

export function feuerwerk(canvas, { rate = 1, ruhig = false } = {}) {
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1, laeuft = true, letzte = performance.now(), takt = 0, tempo = rate;
  const raketen = [], funken = [];
  const MAX_FUNKEN = ruhig ? 600 : 2200;

  function groesse() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', groesse); groesse();

  function rakete(x = zufall(W * .12, W * .88), zielY = zufall(H * .12, H * .45), art) {
    raketen.push({ x, y: H + 10, vx: zufall(-.6, .6), vy: -Math.sqrt(2 * .09 * (H - zielY + 10)), farbe: wahl(FARBEN), art: art || wahl(['kugel', 'kugel', 'ring', 'weide', 'herz', 'doppel']), spur: [] });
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
      r.x += r.vx * dt; r.y += r.vy * dt; r.vy += .09 * dt;
      ctx.fillStyle = '#ffe7a8'; ctx.beginPath(); ctx.arc(r.x, r.y, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,120,.35)'; ctx.beginPath(); ctx.arc(r.x + zufall(-1, 1), r.y + 6, 1.4, 0, Math.PI * 2); ctx.fill();
      if (r.vy >= -.4) { explodieren(r); raketen.splice(i, 1); }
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
    else if (!laeuft) { laeuft = true; letzte = performance.now(); requestAnimationFrame(schritt); }
  });

  return {
    rakete,
    /** Rakete an eine Stelle schießen (Klick/Tipp) */
    abschiessen(x, y) { rakete(x, Math.max(H * .08, y)); },
    tempo(t) { tempo = t; },
    /** Das große Mitternachts-Finale */
    finale(sekunden = 25) {
      tempo = 4;
      for (let i = 0; i < 14; i++) setTimeout(() => rakete(zufall(W * .08, W * .92), zufall(H * .08, H * .4), i % 4 === 0 ? 'herz' : undefined), i * 140);
      setTimeout(() => { tempo = rate * 1.6; }, sekunden * 1000);
    },
  };
}
