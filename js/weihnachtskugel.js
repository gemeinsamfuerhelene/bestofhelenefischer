// Zeichnet eine Weihnachtskugel auf ein Canvas – für Designer, Teilen-Bild und den 3D-Baum.
// Alles wird gezeichnet (keine Bilder), damit es überall gleich aussieht und schnell lädt.

export const FARBEN = [
  ['#c8141f', 'Helene-Rot'], ['#7a0b17', 'Bordeaux'], ['#ffffff', 'Schneeweiß'], ['#d4af37', 'Gold'],
  ['#c0c6cf', 'Silber'], ['#1f6b45', 'Tannengrün'], ['#1e3a8a', 'Nachtblau'], ['#5b2a86', 'Violett'],
  ['#e8899a', 'Rosé'], ['#1a1a1a', 'Schwarz'],
];
export const MUSTER = [
  ['schlicht', 'Schlicht'], ['streifen', 'Streifen'], ['punkte', 'Punkte'], ['sterne', 'Sterne'],
  ['schneeflocken', 'Schneeflocken'], ['herzen', 'Herzen'], ['zickzack', 'Zickzack'], ['noten', 'Noten'],
];
export const VERZIERUNGEN = [
  ['keine', 'Keine'], ['glitzer', 'Glitzer'], ['goldrand', 'Goldband'], ['schleife', 'Schleife'], ['perlen', 'Perlenkette'],
];
export const KAPPEN = [['gold', 'Gold'], ['silber', 'Silber'], ['rot', 'Rot']];
// Schmuck zum frei Aufsetzen (Reihenfolge = Auswahl im Designer)
export const AUFKLEBER = [
  ['stern', 'Stern'], ['herz', 'Herz'], ['flocke', 'Schneeflocke'], ['note', 'Note'], ['noten', 'Doppelnote'], ['funkel', 'Funkeln'],
  ['glocke', 'Glocke'], ['tanne', 'Tannenbaum'], ['mond', 'Mond'], ['mikro', 'Mikrofon'], ['geschenk', 'Geschenk'], ['kristall', 'Kristall'],
];
export const AUFKLEBER_FARBEN = ['#ffffff', '#d4af37', '#c8141f', '#7a0b17', '#c0c6cf', '#1f6b45', '#1e3a8a', '#e8899a', '#1a1a1a'];
export const AUFKLEBER_MAX = 40;
export const STANDARD = { farbe: '#c8141f', farbe2: '#ffffff', muster: 'sterne', verzierung: 'glitzer', kappe: 'gold', aufkleber: [] };

const KAPPE = { gold: ['#f6e3a0', '#b8892a'], silber: ['#f2f4f7', '#8b939e'], rot: ['#ff8a8a', '#8e0f1b'] };

// kleiner, wiederholbarer Zufall (gleiche Kugel = gleiches Muster)
function zufall(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function hash(t) { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

function stern(ctx, x, y, r, zacken = 5, innen = .45) {
  ctx.beginPath();
  for (let i = 0; i < zacken * 2; i++) {
    const a = -Math.PI / 2 + i * Math.PI / zacken, rr = i % 2 ? r * innen : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}
function herz(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * .35);
  ctx.bezierCurveTo(x - s * 1.1, y - s * .35, x - s * .45, y - s * 1.05, x, y - s * .45);
  ctx.bezierCurveTo(x + s * .45, y - s * 1.05, x + s * 1.1, y - s * .35, x, y + s * .35);
  ctx.fill();
}
function flocke(ctx, x, y, r) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = Math.max(1, r * .16); ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * .55); ctx.lineTo(-r * .28, -r * .78); ctx.moveTo(0, -r * .55); ctx.lineTo(r * .28, -r * .78);
    ctx.stroke();
  }
  ctx.restore();
}
function note(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-.25);
  ctx.beginPath(); ctx.ellipse(0, 0, s * .42, s * .3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(s * .3, -s * 1.35, s * .12, s * 1.35);
  ctx.beginPath(); ctx.moveTo(s * .42, -s * 1.35); ctx.quadraticCurveTo(s * 1.05, -s * 1, s * .8, -s * .45);
  ctx.quadraticCurveTo(s * .85, -s * .95, s * .42, -s * 1.05); ctx.fill();
  ctx.restore();
}

/** Ein Motiv mit Mittelpunkt (0,0) und Größe s zeichnen – Farbe kommt von fillStyle/strokeStyle. */
export function motivZeichnen(ctx, t, s) {
  switch (t) {
    case 'stern': stern(ctx, 0, 0, s); break;
    case 'herz': herz(ctx, 0, s * .3, s * .95); break;
    case 'flocke': flocke(ctx, 0, 0, s); break;
    case 'note': note(ctx, -s * .25, s * .55, s * .85); break;
    case 'noten': {
      ctx.save(); ctx.rotate(-.12);
      for (const x of [-s * .55, s * .45]) { ctx.beginPath(); ctx.ellipse(x, s * .6, s * .32, s * .23, -.3, 0, 7); ctx.fill(); ctx.fillRect(x + s * .22, -s * .65, s * .1, s * 1.25); }
      ctx.beginPath(); ctx.moveTo(-s * .33, -s * .65); ctx.lineTo(s * .77, -s * .85); ctx.lineTo(s * .77, -s * .6); ctx.lineTo(-s * .33, -s * .4); ctx.fill();
      ctx.restore(); break;
    }
    case 'funkel': ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * .18 : s; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.fill(); break;
    case 'glocke': ctx.beginPath(); ctx.moveTo(-s * .8, s * .55);
      ctx.quadraticCurveTo(-s * .55, s * .4, -s * .55, -s * .1); ctx.quadraticCurveTo(-s * .5, -s * .8, 0, -s * .8);
      ctx.quadraticCurveTo(s * .5, -s * .8, s * .55, -s * .1); ctx.quadraticCurveTo(s * .55, s * .4, s * .8, s * .55); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, s * .68, s * .17, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -s * .9, s * .12, 0, 7); ctx.fill(); break;
    case 'tanne': ctx.beginPath();
      [[0, -1], [.45, -.35], [.25, -.35], [.65, .25], [.4, .25], [.85, .75], [-.85, .75], [-.4, .25], [-.65, .25], [-.25, -.35], [-.45, -.35]]
        .forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x * s, y * s));
      ctx.closePath(); ctx.fill(); ctx.fillRect(-s * .13, s * .75, s * .26, s * .25); break;
    case 'mond': {   // Sichel: Kreis minus versetzter Kreis (ohne die Kugel darunter anzutasten)
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, s * .85, 0, 7); ctx.clip();
      ctx.beginPath(); ctx.arc(0, 0, s * .85, 0, 7); ctx.arc(s * .42, -s * .18, s * .72, 0, 7); ctx.fill('evenodd');
      ctx.restore(); break;
    }
    case 'mikro':
      ctx.save(); ctx.rotate(.35);
      ctx.beginPath(); ctx.arc(0, -s * .45, s * .42, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-s * .22, -s * .1); ctx.lineTo(s * .22, -s * .1); ctx.lineTo(s * .1, s * .95); ctx.lineTo(-s * .1, s * .95); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.shadowColor = 'transparent'; ctx.lineWidth = s * .06;
      for (const y of [-.62, -.45, -.28]) { ctx.beginPath(); ctx.moveTo(-s * .38, y * s); ctx.lineTo(s * .38, y * s); ctx.stroke(); }
      ctx.restore(); break;
    case 'geschenk':
      ctx.fillRect(-s * .75, -s * .3, s * 1.5, s * 1.1);
      ctx.fillRect(-s * .85, -s * .55, s * 1.7, s * .3);
      ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.shadowColor = 'transparent'; ctx.fillRect(-s * .08, -s * .55, s * .16, s * 1.35); ctx.fillRect(-s * .75, s * .1, s * 1.5, s * .14); ctx.restore();
      ctx.lineWidth = s * .14; ctx.beginPath(); ctx.ellipse(-s * .28, -s * .75, s * .28, s * .17, -.4, 0, 7); ctx.ellipse(s * .28, -s * .75, s * .28, s * .17, .4, 0, 7); ctx.stroke(); break;
    case 'kristall': ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s * .62, -s * .25); ctx.lineTo(0, s); ctx.lineTo(-s * .62, -s * .25); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.globalAlpha *= .35; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(-s * .62, -s * .25); ctx.lineTo(0, -s * .1); ctx.closePath(); ctx.fill(); ctx.restore(); break;
  }
}

/** Ein frei gesetztes Motiv auf die gewölbte Kugel zeichnen (am Rand flacher = Kugelwirkung). */
function aufkleberAufKugel(ctx, cx, cy, r, a) {
  const x = Math.max(-1.2, Math.min(1.2, +a.x || 0)), y = Math.max(-1.2, Math.min(1.2, +a.y || 0));
  const rho = Math.min(.98, Math.hypot(x, y)), winkel = Math.atan2(y, x);
  const flach = Math.max(.3, Math.sqrt(1 - rho * rho));
  ctx.save();
  ctx.translate(cx + x * r, cy + y * r);
  ctx.rotate(winkel); ctx.scale(flach, 1); ctx.rotate(-winkel);
  ctx.rotate((+a.w || 0) * Math.PI / 180);
  ctx.fillStyle = ctx.strokeStyle = /^#[0-9a-f]{6}$/i.test(a.f) ? a.f : '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = r * .02; ctx.shadowOffsetY = r * .008;
  motivZeichnen(ctx, a.t, Math.max(.03, Math.min(.6, +a.g || .15)) * r);
  ctx.restore();
}

/**
 * Zeichnet die Kugel mit Mittelpunkt (cx, cy) und Radius r.
 * design: { farbe, farbe2, muster, verzierung, kappe }
 */
export function kugelZeichnen(ctx, cx, cy, r, design, { aufhaenger = true, schatten = true } = {}) {
  const d = { ...STANDARD, ...design };
  const rnd = zufall(hash(JSON.stringify([d.farbe, d.farbe2, d.muster, d.verzierung])));
  ctx.save();

  if (schatten) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = r * .25; ctx.shadowOffsetY = r * .08;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = d.farbe; ctx.fill(); ctx.restore(); }

  // Grundfarbe
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = d.farbe; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Muster (leicht gewölbt: zur Mitte größer)
  ctx.fillStyle = d.farbe2; ctx.strokeStyle = d.farbe2;
  const wo = (fn, anzahl, groesse) => {          // gleichmäßig verteilt, ohne Überlappen
    const punkte = [], abstand = groesse * 2.1;
    for (let versuch = 0; versuch < anzahl * 40 && punkte.length < anzahl; versuch++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * r * .97;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      const w = 1 - (rr / r) ** 2 * .55;          // am Rand kleiner = Kugelwirkung
      if (punkte.some(p => Math.hypot(p[0] - x, p[1] - y) < abstand * (w + p[2]) / 2)) continue;
      punkte.push([x, y, w]);
      fn(x, y, groesse * w * (.85 + rnd() * .3));
    }
  };
  switch (d.muster) {
    case 'streifen':
      for (let i = -3; i <= 3; i++) {
        const y = cy + i * r * .32;
        ctx.beginPath(); ctx.ellipse(cx, y, r * 1.2, r * .09 * (1 - Math.abs(i) * .12), 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'punkte': wo((x, y, s) => { ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill(); }, 26, r * .085); break;
    case 'sterne': wo((x, y, s) => stern(ctx, x, y, s), 16, r * .15); break;
    case 'schneeflocken': wo((x, y, s) => flocke(ctx, x, y, s), 11, r * .17); break;
    case 'herzen': wo((x, y, s) => herz(ctx, x, y, s), 14, r * .15); break;
    case 'zickzack':
      ctx.lineWidth = r * .07; ctx.lineJoin = 'round';
      for (let z = -2; z <= 2; z++) {
        const y0 = cy + z * r * .38; ctx.beginPath();
        for (let i = 0; i <= 12; i++) ctx.lineTo(cx - r + i * r / 6, y0 + (i % 2 ? -1 : 1) * r * .1);
        ctx.stroke();
      }
      break;
    case 'noten': wo((x, y, s) => note(ctx, x, y, s), 11, r * .16); break;
  }

  // Verzierungen auf der Kugel
  if (d.verzierung === 'goldrand') {
    const g = ctx.createLinearGradient(cx, cy - r * .14, cx, cy + r * .14);
    g.addColorStop(0, '#8a6516'); g.addColorStop(.45, '#f8e7a8'); g.addColorStop(1, '#a87b1f');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy + r * .05, r * 1.1, r * .13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,190,.9)';
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.arc(cx + i * r * .22, cy + r * .05, r * .03, 0, Math.PI * 2); ctx.fill(); }
  }
  if (d.verzierung === 'perlen') {
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, x = cx - r * .95 + t * r * 1.9, y = cy - r * .05 + Math.sin(t * Math.PI) * r * .35;
      const pg = ctx.createRadialGradient(x - r * .015, y - r * .015, 0, x, y, r * .055);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#d9d2c4');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(x, y, r * .05, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (d.verzierung === 'glitzer') {
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * r;
      ctx.fillStyle = `rgba(255,255,255,${.35 + rnd() * .6})`;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, r * (.006 + rnd() * .014), 0, Math.PI * 2); ctx.fill();
    }
  }

  // frei gesetzter Schmuck
  (Array.isArray(d.aufkleber) ? d.aufkleber : []).forEach(a => aufkleberAufKugel(ctx, cx, cy, r, a));

  // Licht und Schatten = Kugel
  const licht = ctx.createRadialGradient(cx - r * .38, cy - r * .42, r * .02, cx - r * .1, cy - r * .1, r * 1.15);
  licht.addColorStop(0, 'rgba(255,255,255,.75)'); licht.addColorStop(.18, 'rgba(255,255,255,.22)');
  licht.addColorStop(.55, 'rgba(255,255,255,0)'); licht.addColorStop(1, 'rgba(0,0,0,.55)');
  ctx.fillStyle = licht; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  const rand = ctx.createRadialGradient(cx, cy, r * .75, cx, cy, r);
  rand.addColorStop(0, 'rgba(0,0,0,0)'); rand.addColorStop(1, 'rgba(0,0,0,.35)');
  ctx.fillStyle = rand; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = 'rgba(255,255,255,.85)';                                  // Glanzpunkt
  ctx.beginPath(); ctx.ellipse(cx - r * .42, cy - r * .48, r * .13, r * .07, -.7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Kappe + Öse
  if (aufhaenger) {
    const [hell, dunkel] = KAPPE[d.kappe] || KAPPE.gold;
    const kw = r * .36, kh = r * .2, ky = cy - r - kh * .55;
    ctx.strokeStyle = dunkel; ctx.lineWidth = r * .045;
    ctx.beginPath(); ctx.arc(cx, ky - r * .06, r * .09, Math.PI, 0); ctx.stroke();
    const kg = ctx.createLinearGradient(cx - kw / 2, 0, cx + kw / 2, 0);
    kg.addColorStop(0, dunkel); kg.addColorStop(.35, hell); kg.addColorStop(1, dunkel);
    ctx.fillStyle = kg; ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(cx - kw / 2, ky, kw, kh, r * .04) : ctx.rect(cx - kw / 2, ky, kw, kh);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    for (let i = 1; i < 5; i++) ctx.fillRect(cx - kw / 2 + i * kw / 5, ky + kh * .2, r * .012, kh * .6);
  }

  // Schleife oben
  if (d.verzierung === 'schleife') {
    const sy = cy - r * .98, s = r * .26;
    ctx.fillStyle = '#d61f2c'; ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = r * .01;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(cx, sy);
      ctx.bezierCurveTo(cx + dir * s * 1.8, sy - s * 1.2, cx + dir * s * 1.9, sy + s * .6, cx, sy);
      ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, sy); ctx.lineTo(cx + dir * s * .9, sy + s * 1.6); ctx.lineTo(cx + dir * s * .4, sy + s * 1.5); ctx.closePath(); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(cx, sy, s * .32, 0, Math.PI * 2); ctx.fillStyle = '#a3101b'; ctx.fill();
  }
  ctx.restore();
}

/** Eine Kugel als eigenes Canvas (z. B. als Textur für den 3D-Baum). */
export function kugelCanvas(design, groesse = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = groesse;
  const ctx = c.getContext('2d');
  const r = groesse * .36;
  kugelZeichnen(ctx, groesse / 2, groesse / 2 + groesse * .06, r, design, { schatten: false });
  return c;
}

/** Zeilen umbrechen (für Botschaft auf Bildern). */
export function zeilen(ctx, text, breite) {
  const woerter = String(text).split(/\s+/), out = [];
  let z = '';
  for (const w of woerter) {
    const t = z ? z + ' ' + w : w;
    if (ctx.measureText(t).width > breite && z) { out.push(z); z = w; } else z = t;
  }
  if (z) out.push(z);
  return out;
}

/**
 * Zeichnet das Muster einer Kugel „abgerollt“ (2:1) – als Oberfläche für echte 3D-Kugeln.
 * Ohne Licht und Schatten: das übernimmt die 3D-Szene.
 */
export function musterKachel(ctx, x0, y0, w, h, design) {
  const d = { ...STANDARD, ...design };
  const rnd = zufall(hash(JSON.stringify([d.farbe, d.farbe2, d.muster, d.verzierung])));
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
  ctx.fillStyle = d.farbe; ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = d.farbe2; ctx.strokeStyle = d.farbe2;
  const reihe = (fn, proReihe, reihen, groesse) => {       // Motive in Reihen, oben/unten schmaler (Pole)
    for (let r = 0; r < reihen; r++) {
      const v = (r + .5) / reihen, y = y0 + v * h, breite = Math.sin(v * Math.PI);
      const n = Math.max(2, Math.round(proReihe * breite));
      for (let i = 0; i < n; i++) {
        const x = x0 + ((i + (r % 2) * .5) / n) * w;
        fn(x, y, groesse * (.8 + rnd() * .3), breite);
        if (x - groesse < x0) fn(x + w, y, groesse, breite);
      }
    }
  };
  const S = h / 9;
  switch (d.muster) {
    case 'streifen': for (let i = 1; i < 7; i++) ctx.fillRect(x0, y0 + i * h / 7 - h * .035, w, h * .07); break;
    case 'punkte': reihe((x, y, s) => { ctx.beginPath(); ctx.arc(x, y, s * .45, 0, 7); ctx.fill(); }, 12, 6, S); break;
    case 'sterne': reihe((x, y, s) => stern(ctx, x, y, s * .75), 9, 5, S); break;
    case 'schneeflocken': reihe((x, y, s) => flocke(ctx, x, y, s * .8), 8, 4, S); break;
    case 'herzen': reihe((x, y, s) => herz(ctx, x, y, s * .75), 9, 5, S); break;
    case 'zickzack':
      ctx.lineWidth = h * .045; ctx.lineJoin = 'round';
      for (let z = 1; z < 5; z++) { ctx.beginPath(); for (let i = 0; i <= 16; i++) ctx.lineTo(x0 + i * w / 16, y0 + z * h / 5 + (i % 2 ? -1 : 1) * h * .05); ctx.stroke(); }
      break;
    case 'noten': reihe((x, y, s) => note(ctx, x, y + s * .3, s * .8), 8, 4, S); break;
  }
  if (d.verzierung === 'goldrand') {
    const g = ctx.createLinearGradient(0, y0 + h * .44, 0, y0 + h * .56);
    g.addColorStop(0, '#8a6516'); g.addColorStop(.5, '#f8e7a8'); g.addColorStop(1, '#a87b1f');
    ctx.fillStyle = g; ctx.fillRect(x0, y0 + h * .44, w, h * .12);
  }
  if (d.verzierung === 'perlen') {
    ctx.fillStyle = '#f4efe6';
    for (let i = 0; i < 20; i++) { const x = x0 + (i + .5) * w / 20, y = y0 + h * (.5 + Math.sin(i / 20 * Math.PI * 4) * .12); ctx.beginPath(); ctx.arc(x, y, h * .035, 0, 7); ctx.fill(); }
  }
  if (d.verzierung === 'schleife') { ctx.fillStyle = '#d61f2c'; ctx.fillRect(x0 + w * .48, y0, w * .04, h); ctx.fillRect(x0 - w * .02, y0, w * .04, h); }
  // frei gesetzter Schmuck: von der Vorderansicht auf die abgerollte Oberfläche übertragen (Vorderseite = Mitte der Kachel)
  for (const a of (Array.isArray(d.aufkleber) ? d.aufkleber : [])) {
    const x = Math.max(-.99, Math.min(.99, +a.x || 0)), y = Math.max(-.99, Math.min(.99, +a.y || 0));
    const breite = Math.asin(-y), cosB = Math.max(.25, Math.cos(breite));
    const laenge = Math.asin(Math.max(-1, Math.min(1, x / Math.cos(breite))));
    const u = x0 + (.5 + laenge / (Math.PI * 2)) * w, v = y0 + (.5 - breite / Math.PI) * h;
    ctx.save(); ctx.translate(u, v); ctx.scale(1 / cosB * (w / h) / 2, 1);
    ctx.rotate((+a.w || 0) * Math.PI / 180);
    ctx.fillStyle = ctx.strokeStyle = /^#[0-9a-f]{6}$/i.test(a.f) ? a.f : '#ffffff';
    motivZeichnen(ctx, a.t, Math.max(.03, Math.min(.6, +a.g || .15)) * h / Math.PI);
    ctx.restore();
  }
  if (d.verzierung === 'glitzer') {
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${.4 + rnd() * .6})`; ctx.beginPath(); ctx.arc(x0 + rnd() * w, y0 + rnd() * h, h * (.006 + rnd() * .012), 0, 7); ctx.fill(); }
  }
  ctx.restore();
}
