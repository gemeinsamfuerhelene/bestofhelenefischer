// 🎵 Eigene Hintergrundmusik für die Ergebnis-Show – komplett im Browser erzeugt (Web Audio),
// also keine fremde Musik und keine Rechte-Fragen. Spannungsvoller Klangteppich in a-Moll,
// Trommelwirbel vor jeder Enthüllung und ein kleiner Tusch, wenn die Punkte fallen.
// Läuft nur, wenn der Ton eingeschaltet ist (Browser erlauben Ton erst nach einem Klick).

let ctx = null, haupt = null, filter = null, laeuft = false, schrittTimer = null, schritt = 0, naechsteZeit = 0;
const TEMPO = 96, ACHTEL = 60 / TEMPO / 2;
// a-Moll – F – C – G … und am Ende E (Spannung!)
const AKKORDE = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62], [57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]];
const BASS = [45, 41, 36, 43, 45, 41, 38, 40];
const hz = m => 440 * 2 ** ((m - 69) / 12);

function holen() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    haupt = ctx.createGain(); haupt.gain.value = 0;
    filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 1400; filter.Q.value = .7;
    filter.connect(haupt); haupt.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function ton(freq, start, dauer, { typ = 'sawtooth', laut = .05, angriff = .02, ziel = filter } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = typ; o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(laut, start + angriff);
  g.gain.exponentialRampToValueAtTime(.0001, start + dauer);
  o.connect(g); g.connect(ziel);
  o.start(start); o.stop(start + dauer + .05);
}

function rauschen(start, dauer, laut, hoch = 6000) {
  const n = Math.max(1, Math.floor(ctx.sampleRate * dauer)), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const q = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  q.buffer = buf; f.type = 'highpass'; f.frequency.value = hoch;
  g.gain.setValueAtTime(laut, start); g.gain.exponentialRampToValueAtTime(.0001, start + dauer);
  q.connect(f); f.connect(g); g.connect(haupt);
  q.start(start); q.stop(start + dauer + .02);
}

// ein Achtel nach dem anderen vorausplanen
function planen() {
  while (naechsteZeit < ctx.currentTime + .25) {
    const takt = Math.floor(schritt / 8) % AKKORDE.length, achtel = schritt % 8, t = naechsteZeit;
    if (achtel === 0) for (const m of AKKORDE[takt]) { ton(hz(m), t, ACHTEL * 8.2, { typ: 'triangle', laut: .045, angriff: .35 }); ton(hz(m) * 1.003, t, ACHTEL * 8.2, { typ: 'sawtooth', laut: .012, angriff: .4 }); }
    ton(hz(BASS[takt]), t, ACHTEL * .9, { typ: 'sawtooth', laut: achtel % 2 ? .035 : .06, angriff: .01 });          // pulsierender Bass
    if (achtel % 2 === 1) rauschen(t, .04, .025);                                                                      // leises Ticken
    if (achtel === 4) ton(hz(AKKORDE[takt][2] + 12), t, ACHTEL * 1.5, { typ: 'sine', laut: .03 });                      // kleines Glitzern
    schritt++; naechsteZeit += ACHTEL;
  }
}

export function musikStart() {
  holen();                       // weckt den Ton auch auf, falls der Browser ihn bis zum ersten Klick angehalten hat
  if (laeuft) return;
  laeuft = true;
  naechsteZeit = ctx.currentTime + .1;
  haupt.gain.cancelScheduledValues(ctx.currentTime);
  haupt.gain.setTargetAtTime(.9, ctx.currentTime, 1.2);       // sanft einblenden
  schrittTimer = setInterval(planen, 100); planen();
}

export function musikStopp() {
  if (!laeuft) return;
  laeuft = false;
  haupt.gain.setTargetAtTime(0, ctx.currentTime, .6);
  setTimeout(() => { if (!laeuft) clearInterval(schrittTimer); }, 2500);
}

/** Trommelwirbel – wird immer dichter und lauter; Musik dabei leiser und dumpfer */
export function trommelwirbel(sekunden) {
  if (!laeuft) return;
  const t0 = ctx.currentTime;
  filter.frequency.setTargetAtTime(500, t0, .4);
  for (let t = 0; t < sekunden; ) {
    const p = t / sekunden;
    rauschen(t0 + t, .06, .05 + .12 * p, 1800);
    t += .11 - .07 * p;
  }
}

/** Tusch bei der Enthüllung – bei der 12 extra groß */
export function tusch(gross = false) {
  if (!laeuft) return;
  const t = ctx.currentTime;
  filter.frequency.cancelScheduledValues(t);
  filter.frequency.setValueAtTime(4000, t);
  filter.frequency.setTargetAtTime(1400, t + .4, .8);
  for (const m of gross ? [57, 64, 69, 73, 76] : [57, 64, 69, 72]) ton(hz(m), t, gross ? 2.4 : 1.4, { typ: 'sawtooth', laut: gross ? .05 : .035, angriff: .01, ziel: haupt });
  rauschen(t, gross ? 1.4 : .6, gross ? .2 : .1, 4000);                                                             // Becken
}

/** Schluss: großer Akkord, dann ausklingen */
export function musikFinale() {
  if (!laeuft) return;
  tusch(true);
  setTimeout(musikStopp, 6000);
}
