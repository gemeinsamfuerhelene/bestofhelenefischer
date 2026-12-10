// Gemeinsame Darstellung einer Sammelkarte (Sammelalbum + Freischalt-Pop-up).
// Solange keine eigene Grafik hinterlegt ist, zeichnet die Karte einen
// austauschbaren Platzhalter im Fanwelt-Stil.
import { esc, safeUrl } from './app.js';

export const SELTENHEIT = {
  'Gewöhnlich': { klasse: 'sk-gewoehnlich', sterne: 1 },
  'Selten':     { klasse: 'sk-selten',      sterne: 2 },
  'Episch':     { klasse: 'sk-episch',      sterne: 3 },
  'Legendär':   { klasse: 'sk-legendaer',   sterne: 4 },
};

export function karteHtml(k, { gesperrt = false, gross = false } = {}) {
  const s = SELTENHEIT[k.seltenheit] || SELTENHEIT['Gewöhnlich'];
  const bild = k.bild_url ? safeUrl(k.bild_url) : '';
  const motiv = bild
    ? `<img class="sk-bild" src="${esc(bild)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`
    : `<span class="sk-emblem" aria-hidden="true"><span>${esc(k.icon || '✦')}</span></span>`;
  // Lange Titel (z. B. „Und morgen früh küss' ich dich wach“) etwas kleiner setzen, damit alles auf die Karte passt
  const lang = String(k.titel || '').length > 22 || String(k.titel || '').split(/\s+/).some(w => w.length > 13);
  const farbe = /^#[0-9a-f]{6}$/i.test(k.farbe || '') ? ` style="--kf:${k.farbe}"` : '';
  const gold = (k.stil === 'gold' || k.bedingung === 'edition_komplett' ? ' sk-gold' : '') + (String(k.edition || '').length > 6 ? ' sk-ed-lang' : '');
  return `<div${farbe} class="sk ${s.klasse}${gold}${lang ? ' sk-lang' : ''}${gesperrt ? ' sk-gesperrt' : ''}${gross ? ' sk-gross' : ''}${bild ? ' sk-mit-bild' : ''}">
    <div class="sk-rahmen">
      <div class="sk-kopf"><span class="sk-sterne" aria-label="${esc(k.seltenheit)}">${'★'.repeat(s.sterne)}</span><span class="sk-wir">${esc(k.edition || 'WIR')}</span></div>
      <div class="sk-motiv">${motiv}${gesperrt ? '<span class="sk-schloss" aria-hidden="true">🔒</span>' : ''}</div>
      <div class="sk-text">
        <strong class="sk-titel">${esc(k.titel)}</strong>
        ${k.untertitel ? `<span class="sk-untertitel">${esc(k.untertitel)}</span>` : ''}
      </div>
      <div class="sk-fuss"><span>${esc(k.seltenheit)}</span><span class="sk-punkte">+${Number(k.punkte) || 0}</span></div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------
//  Rückseite + Umdrehen
// ---------------------------------------------------------------------
// Eigenes Bild für die Kartenrückseite (z. B. das Instagram-Profilbild der Fanwelt):
// Datei in img/ hochladen und hier eintragen, z. B. 'img/kartenrueckseite.jpg'.
// Leer = Rückseite im Fanwelt-Stil.
export const RUECKSEITE_BILD = 'img/kartenrueckseite.jpg';

export function rueckseiteHtml(k, { gross = false, info = '' } = {}) {
  const s = SELTENHEIT[k.seltenheit] || SELTENHEIT['Gewöhnlich'];
  const bild = RUECKSEITE_BILD ? safeUrl(RUECKSEITE_BILD) : '';
  // Mit Bild: das Fanwelt-Logo füllt die ganze Rückseite.
  // Im Album (info) bleibt die gemusterte Rückseite, damit der Text gut lesbar ist.
  const hinter = bild && !info ? `<img class="sk-rueck-bild" src="${esc(bild)}" alt="" decoding="sync">` : '';
  const mitte = info
    ? `<div class="sk-rueck-info">${info}</div>`
    : bild ? ''
      : `<div class="sk-rueck-mitte"><span class="sk-rueck-stern" aria-hidden="true">✦</span><span class="sk-rueck-titel">WIR<br>SAMMELN</span></div>`;
  const fuss = hinter ? '' : '<div class="sk-rueck-fuss">HELENE-FANWELT.DE</div>';
  return `<div class="sk sk-rueck ${s.klasse}${gross ? ' sk-gross' : ''}${hinter ? ' sk-rueck-mit-bild' : ''}">
    <div class="sk-rahmen">${hinter}${mitte}${fuss}</div>
  </div>`;
}

// Karte mit Vorder- und Rückseite. verdeckt = Rückseite zeigt nach vorne.
export function drehkarteHtml(k, { gross = false, verdeckt = false, info = '', drehbar = false } = {}) {
  const extra = drehbar ? ' tabindex="0" role="button" aria-label="Karte umdrehen"' : '';
  return `<div class="sk-dreh${verdeckt ? ' ist-verdeckt' : ''}${gross ? ' sk-dreh-gross' : ''}${drehbar ? ' ist-drehbar' : ''}"${extra}>
    <div class="sk-dreh-innen">
      <div class="sk-seite sk-vorne">${karteHtml(k, { gross })}</div>
      <div class="sk-seite sk-hinten">${rueckseiteHtml(k, { gross, info })}</div>
    </div>
  </div>`;
}

// Sternenstaub: weiße Funken, die aus einem Element heraussprühen und verglühen
export function sternenstaub(el, anzahl = 34) {
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || !el.animate) return;
  const r = el.getBoundingClientRect();
  const lage = document.createElement('div');
  lage.className = 'sk-staub';
  document.body.append(lage);
  for (let i = 0; i < anzahl; i++) {
    const t = document.createElement('i');
    const stern = i % 4 === 0;
    t.textContent = stern ? '✦' : '';
    t.className = stern ? 'sk-staub-stern' : 'sk-staub-punkt';
    const x = r.left + r.width / 2 + (Math.random() - .5) * r.width * .6;
    const y = r.top + r.height / 2 + (Math.random() - .5) * r.height * .6;
    t.style.left = x + 'px'; t.style.top = y + 'px';
    lage.append(t);
    const w = Math.random() * Math.PI * 2, weit = 90 + Math.random() * 170;
    const dx = Math.cos(w) * weit, dy = Math.sin(w) * weit - 30;
    const g = .6 + Math.random() * 1.1;
    t.animate([
      { transform: 'translate(-50%,-50%) scale(0)', opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * .35}px), calc(-50% + ${dy * .35}px)) scale(${g})`, opacity: 1, offset: .25 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 40}px)) scale(${g * .3})`, opacity: 0 },
    ], { duration: 900 + Math.random() * 700, delay: Math.random() * 180, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
  }
  setTimeout(() => lage.remove(), 2000);
}

// ---------------------------------------------------------------------
//  Kleiner Glitzer-Jingle beim Aufdecken (wird im Browser erzeugt, keine Datei)
// ---------------------------------------------------------------------
const TON_KEY = 'sammelalbum-ton';
export function tonAn() { try { return localStorage.getItem(TON_KEY) !== 'aus'; } catch { return true; } }
export function tonSetzen(an) { try { localStorage.setItem(TON_KEY, an ? 'an' : 'aus'); } catch { /* egal */ } }

let audio;
export function jingle(laut = 1) {
  if (!tonAn()) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const jetzt = audio.currentTime + .02;
    const gesamt = audio.createGain();
    gesamt.gain.value = .22 * laut;
    gesamt.connect(audio.destination);
    // Glockenton: Grundton + leiser, „gläserner“ Oberton, weich ausklingend
    const glocke = (freq, start, dauer = 1.1, staerke = 1) => {
      for (const [faktor, anteil] of [[1, 1], [2.76, .28], [5.4, .08]]) {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'sine'; o.frequency.value = freq * faktor;
        g.gain.setValueAtTime(0, start);
        g.gain.linearRampToValueAtTime(.5 * anteil * staerke, start + .012);
        g.gain.exponentialRampToValueAtTime(.0001, start + dauer / faktor ** .3);
        o.connect(g); g.connect(gesamt);
        o.start(start); o.stop(start + dauer + .05);
      }
    };
    // Aufsteigender Dur-Lauf (C – E – G – C) und zwei funkelnde Glitzertöne obendrauf
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => glocke(f, jetzt + i * .075, 1.0, .9));
    glocke(1567.98, jetzt + .34, 1.3, .55);
    glocke(2093.0, jetzt + .42, 1.4, .45);
  } catch { /* ohne Ton geht es auch */ }
}
