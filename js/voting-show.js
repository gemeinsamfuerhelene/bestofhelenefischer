// 🎤 Die Ergebnis-Show – wie beim ESC-Finale:
// Plätze 20–11 im Schnelldurchlauf, 10–4 einzeln, die Top 3 mit Trommelwirbel,
// das Finale zwischen den letzten beiden – und der Sieger im Goldregen.
import { esc } from './app.js';

let ton = true, audio = null;
const A = () => { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch {} return audio; };

function trommelwirbel(dauer = 2.2) {
  const a = ton && A(); if (!a) return;
  const t0 = a.currentTime, n = Math.round(dauer * 26);
  for (let i = 0; i < n; i++) {
    const t = t0 + i * (dauer / n), lauter = .05 + .2 * (i / n);
    const buf = a.createBuffer(1, a.sampleRate * .05, a.sampleRate), d = buf.getChannelData(0);
    for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.exp(-j / (d.length * .25));
    const q = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    q.buffer = buf; f.type = 'bandpass'; f.frequency.value = 900; g.gain.value = lauter;
    q.connect(f).connect(g).connect(a.destination); q.start(t);
  }
  // Becken zum Schluss
  const buf = a.createBuffer(1, a.sampleRate * 1.2, a.sampleRate), d = buf.getChannelData(0);
  for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.exp(-j / (a.sampleRate * .35));
  const q = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  q.buffer = buf; f.type = 'highpass'; f.frequency.value = 5000; g.gain.value = .25;
  q.connect(f).connect(g).connect(a.destination); q.start(t0 + dauer);
}
function fanfare() {
  const a = ton && A(); if (!a) return;
  [[523.25, 0, .18], [659.25, .18, .18], [783.99, .36, .18], [1046.5, .56, .9]].forEach(([fr, t, d]) => {
    [1, 2.01].forEach((m, k) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = k ? 'sine' : 'triangle'; o.frequency.value = fr * m;
      g.gain.setValueAtTime(0, a.currentTime + t); g.gain.linearRampToValueAtTime(k ? .04 : .16, a.currentTime + t + .02);
      g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + t + d);
      o.connect(g).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + d + .05);
    });
  });
  // Applaus
  const len = 3.2, buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate), dd = buf.getChannelData(0);
  for (let j = 0; j < dd.length; j++) { const t = j / a.sampleRate; dd[j] = (Math.random() * 2 - 1) * (Math.random() < .08 ? 1 : .25) * Math.min(1, t * 3) * Math.max(0, 1 - (t - 1.6) / 1.6); }
  const q = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  q.buffer = buf; f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = .5; g.gain.value = .18;
  q.connect(f).connect(g).connect(a.destination); q.start(a.currentTime + .7);
}
function pling(hoch = 1) {
  const a = ton && A(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  o.type = 'sine'; o.frequency.value = 880 * hoch;
  g.gain.setValueAtTime(.12, a.currentTime); g.gain.exponentialRampToValueAtTime(.0001, a.currentTime + .4);
  o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + .45);
}

// Goldregen
function goldregen(el) {
  const c = el.querySelector('.vs-funken'); if (!c) return;
  const dpr = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  const farben = ['#f6e7bd', '#d4af37', '#ffffff', '#e2c98e', '#c8141f'];
  const t = Array.from({ length: 220 }, () => ({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .8, vy: 2 + Math.random() * 3.5,
    vx: (Math.random() - .5) * 1.5, r: 3 + Math.random() * 5, w: Math.random() * 6, dw: (Math.random() - .5) * .2, f: farben[Math.random() * 5 | 0] }));
  let n = 0;
  const schritt = () => {
    if (!el.isConnected) return;
    x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of t) {
      p.y += p.vy; p.x += p.vx + Math.sin((n + p.w * 40) / 30) * .6; p.w += p.dw;
      x.save(); x.translate(p.x, p.y); x.rotate(p.w); x.fillStyle = p.f; x.fillRect(-p.r / 2, -p.r, p.r, p.r * 2); x.restore();
    }
    if (++n < 420) requestAnimationFrame(schritt); else x.clearRect(0, 0, innerWidth, innerHeight);
  };
  requestAnimationFrame(schritt);
}

/**
 * @param erg   Ergebnis-Zeilen (platz, song, punkte, erste, zweite, dritte)
 * @param info  { titel, anzahl }
 */
export function showStarten(erg, { titel = 'Fan-Voting', anzahl = 0 } = {}) {
  if (document.querySelector('.vs')) return;
  const top = erg.filter(r => r.platz <= 20 && r.punkte > 0).slice(0, 20).sort((a, b) => b.platz - a.platz);   // 20 → 1
  if (top.length < 3) return;
  const sieger = top.at(-1), zweiter = top.at(-2);
  const hinten = top.filter(r => r.platz > 10), mitte = top.filter(r => r.platz <= 10 && r.platz >= 4), dritter = top.find(r => r.platz === 3);
  const meisteErste = [...top].sort((a, b) => b.erste - a.erste)[0];
  const zahl = n => Number(n).toLocaleString('de-DE');
  const detail = r => `${r.erste}× Platz 1 · ${r.zweite}× Platz 2 · ${r.dritte}× Platz 3`;
  const ohneBewegung = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const el = document.createElement('div');
  el.className = 'vs'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Ergebnis-Show');
  el.innerHTML = `
    <div class="vs-licht vs-licht-l" aria-hidden="true"></div><div class="vs-licht vs-licht-r" aria-hidden="true"></div>
    <canvas class="vs-funken" aria-hidden="true"></canvas>
    <div class="vs-oben">
      <button type="button" class="vs-ton" aria-pressed="true" title="Ton an/aus">🔊</button>
      <button type="button" class="vs-zu" aria-label="Show schließen">×</button>
    </div>
    <div class="vs-buehne" aria-live="polite"></div>
    <div class="vs-unten"><button type="button" class="vs-weiter">Show starten ▶</button><button type="button" class="vs-skip">Direkt zum Ergebnis</button></div>`;
  document.body.append(el);
  document.documentElement.classList.add('intro-offen');
  const buehne = el.querySelector('.vs-buehne'), weiter = el.querySelector('.vs-weiter');
  const zeigen = html => { buehne.innerHTML = html; buehne.firstElementChild?.classList.add('vs-rein'); };

  const schritte = [];
  // 0: Begrüßung
  zeigen(`<div class="vs-intro"><p class="vs-ey">🎤 Die große Ergebnis-Show</p>
    <h1>${esc(titel)}</h1>
    <p class="vs-gross">${anzahl ? `<strong>${zahl(anzahl)} Fans</strong> haben abgestimmt.` : 'Die Stimmen sind ausgezählt.'}</p>
    <p>Wie beim großen Finale verraten wir die Plätze von hinten nach vorne. Ton an – es wird spannend! 🥁</p></div>`);

  // 1: Plätze 20 bis 11
  if (hinten.length) schritte.push(() => {
    zeigen(`<div class="vs-block"><p class="vs-ey">Plätze ${hinten[0].platz} bis ${hinten.at(-1).platz}</p><ol class="vs-liste">${hinten.map(r =>
      `<li style="--i:${hinten[0].platz - r.platz}"><span class="vs-nr">${r.platz}</span><span class="vs-song">${esc(r.song)}</span><span class="vs-pkt">${r.punkte} P.</span></li>`).join('')}</ol></div>`);
    hinten.forEach((_, i) => setTimeout(() => pling(1 + i * .03), ohneBewegung ? 0 : 250 + i * 320));
    weiter.textContent = 'Weiter zu den Top 10 ▶';
  });
  // 2: Plätze 10 bis 4 – einzeln
  mitte.forEach((r, i) => schritte.push(() => {
    zeigen(`<div class="vs-karte"><p class="vs-platz">Platz <span>${r.platz}</span></p><h2>${esc(r.song)}</h2>
      <p class="vs-punkte"><strong>${r.punkte}</strong> Punkte</p><p class="vs-detail">${detail(r)}</p></div>`);
    pling(1.2);
    weiter.textContent = i < mitte.length - 1 ? `Platz ${mitte[i + 1].platz} ▶` : 'Und jetzt … die Top 3 ▶';
  }));
  // 3: Die Top 3 – Ankündigung
  schritte.push(() => {
    zeigen(`<div class="vs-intro"><p class="vs-ey">Die Top 3</p><h1>Drei Songs<br>sind noch im Rennen …</h1>
      <div class="vs-finalisten">${[sieger, zweiter, dritter].sort((a, b) => a.song.localeCompare(b.song)).map(r => `<span>${esc(r.song)}</span>`).join('')}</div>
      <p>Wer landet auf Platz 3?</p></div>`);
    weiter.textContent = '🥁 Platz 3 verraten';
  });
  // 4: Platz 3
  schritte.push(() => {
    trommelwirbel(1.8);
    zeigen(`<div class="vs-spannung"><p class="vs-wirbel">🥁</p></div>`);
    weiter.disabled = true;
    setTimeout(() => {
      zeigen(`<div class="vs-karte vs-bronze"><p class="vs-platz">🥉 Platz <span>3</span></p><h2>${esc(dritter.song)}</h2>
        <p class="vs-punkte"><strong>${dritter.punkte}</strong> Punkte</p><p class="vs-detail">${detail(dritter)}</p></div>`);
      weiter.disabled = false;
    }, ohneBewegung ? 0 : 2000);
    weiter.textContent = 'Das Finale ▶';
  });
  // 5: Finale – die letzten beiden
  schritte.push(() => {
    const abstand = sieger.punkte - zweiter.punkte;
    zeigen(`<div class="vs-intro"><p class="vs-ey">Das Finale</p><h1>Nur noch zwei!</h1>
      <div class="vs-duell"><span>${esc([sieger, zweiter].sort((a, b) => a.song.localeCompare(b.song))[0].song)}</span><em>oder</em><span>${esc([sieger, zweiter].sort((a, b) => a.song.localeCompare(b.song))[1].song)}</span></div>
      ${abstand <= 10 ? `<p class="vs-gross">Zwischen den beiden liegen nur <strong>${abstand} ${abstand === 1 ? 'Punkt' : 'Punkte'}</strong>! 😱</p>` : ''}
      <p>Wer ist die Nummer 1 der Fans?</p></div>`);
    weiter.textContent = '🥁 Den Sieger verraten';
  });
  // 6: Der Sieger
  schritte.push(() => {
    trommelwirbel(3);
    zeigen(`<div class="vs-spannung"><p class="vs-wirbel vs-wirbel-gross">🥁</p><p>Und die Nummer 1 ist …</p></div>`);
    weiter.disabled = true;
    setTimeout(() => {
      fanfare(); goldregen(el);
      zeigen(`<div class="vs-karte vs-gold"><p class="vs-krone" aria-hidden="true">👑</p><p class="vs-platz">🥇 Platz <span>1</span></p><h2>${esc(sieger.song)}</h2>
        <p class="vs-punkte"><strong>${sieger.punkte}</strong> Punkte</p><p class="vs-detail">${detail(sieger)}</p>
        <p class="vs-zweiter">🥈 Platz 2: <strong>${esc(zweiter.song)}</strong> mit ${zweiter.punkte} Punkten</p>
        ${meisteErste !== sieger ? `<p class="vs-fakt">💡 Übrigens: <strong>${esc(meisteErste.song)}</strong> bekam die meisten 1. Plätze (${meisteErste.erste}×) – am Ende entschieden die Gesamtpunkte!</p>` : ''}</div>`);
      weiter.disabled = false;
    }, ohneBewegung ? 0 : 3200);
    weiter.textContent = 'Die komplette Top 20 ▶';
  });
  // 7: Endtabelle
  const max = Math.max(...top.map(r => r.punkte));
  schritte.push(() => {
    zeigen(`<div class="vs-block"><p class="vs-ey">Das Endergebnis</p><ol class="vs-liste vs-ende">${[...top].reverse().map(r =>
      `<li class="${r.platz <= 3 ? 'vs-top' + r.platz : ''}"><span class="vs-nr">${r.platz}</span><span class="vs-song">${esc(r.song)}<i style="--w:${Math.round(r.punkte / max * 100)}%"></i></span><span class="vs-pkt">${r.punkte} P.</span></li>`).join('')}</ol></div>`);
    weiter.textContent = 'Show beenden';
    el.querySelector('.vs-skip').hidden = true;
  });

  let i = -1;
  weiter.addEventListener('click', () => {
    A();
    if (i >= schritte.length - 1) return zu();
    schritte[++i]();
  });
  el.querySelector('.vs-skip').addEventListener('click', () => { i = schritte.length - 1; schritte[i](); });
  el.querySelector('.vs-ton').addEventListener('click', e => { ton = !ton; e.currentTarget.textContent = ton ? '🔊' : '🔇'; e.currentTarget.setAttribute('aria-pressed', String(ton)); });
  const zu = () => { document.documentElement.classList.remove('intro-offen'); document.removeEventListener('keydown', taste); el.classList.add('vs-weg'); setTimeout(() => el.remove(), 400); };
  const taste = e => { if (e.key === 'Escape') zu(); };
  document.addEventListener('keydown', taste);
  el.querySelector('.vs-zu').addEventListener('click', zu);
  weiter.focus({ preventScroll: true });
}
