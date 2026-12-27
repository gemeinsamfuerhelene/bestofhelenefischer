// 🎆 Silvester-Countdown 2027: Countdown immer vorne, dahinter Feuerwerk,
// darunter wechseln automatisch Jahresrückblick 2026, eure Wünsche und der Ausblick auf 2027.
import { supabase, initLayout, configured, esc, msgHtml, deFehler } from '../app.js';
import { feuerwerk, tonKnopf } from '../feuerwerk.js';

const { user } = await initLayout();
const root = document.getElementById('neujahr');

// Zielzeit: 1.1.2027, 0:00 Uhr in Deutschland. Zum Ausprobieren: neujahr.html?probe=15 (Mitternacht in 15 Sekunden)
const probe = Number(new URLSearchParams(location.search).get('probe'));
const ZIEL = probe > 0 ? Date.now() + probe * 1000 : new Date('2027-01-01T00:00:00+01:00').getTime();
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;

let zahlen = {};
if (configured) { const { data } = await supabase.rpc('neujahr_zahlen'); if (data) zahlen = data; }
const z = n => Number(n || 0).toLocaleString('de-DE');

// ---------- Folien: Rückblick · Wünsche · Ausblick ----------
const RUECKBLICK = [
  ['4. Dezember', '✦', 'Die Fanwelt öffnet ihre Türen', `Aus einer Idee wurde ein Zuhause für Helene-Fans – heute sind wir schon <b>${z(zahlen.mitglieder)} Mitglieder</b>. Danke, dass ihr dabei seid!`],
  ['Dezember', '💿', '„WIR“ ist da!', 'Helenes neues Album stürmt die Charts: <b>Platz 1</b> der Midweek-Charts in Deutschland, <b>Platz 1</b> in der Schweiz und <b>Platz 2</b> in Österreich.'],
  ['Fan-Voting', '🗳️', 'Euer Lieblingssong: „Berühr mich“', 'Beim großen „WIR“-Voting habt ihr entschieden – und gleich fünf Songs sind schon für den Song Contest 2027 qualifiziert.'],
  ['Advent', '🎄', 'Unser erster Fanwelt-Baum', `<b>${z(zahlen.kugeln)} Weihnachtskugeln</b> habt ihr gestaltet – an Heiligabend haben sie alle zusammen geleuchtet.`],
  ['Sammelalbum', '📖', 'Karten, Fanpass & ein echtes Buch', `<b>${z(zahlen.karten)} Sammelkarten</b> wurden schon verteilt – und euer Album trägt euren Fanpass auf dem Einband.`],
  ['25. Dezember', '📺', 'Die Helene Fischer-Show', 'Am 1. Weihnachtstag haben wir gemeinsam im Fan-Chat mitgefiebert – Gänsehaut inklusive.'],
];
const AUSBLICK = [
  ['4. Januar', '🎤', 'Der Song Contest startet', 'Woche für Woche ein Album, 12 Punkte für euren Liebling – mit Jurys aus jedem Bundesland.'],
  ['Samstag, 20. März', '🏆', 'Das große Finale', 'Nach Auslosung (13.3.) und zwei Halbfinals (16. & 18.3.): 26 Songs, ein Sieger!'],
  ['Sonntag, 4. April', '📖', 'Sammelalbum-Endspurt', 'Die erste Album-Edition endet – schafft ihr euer Album komplett?'],
  ['13. & 15. August', '🎟️', 'Helene in Paderborn', 'Zwei Stadtkonzerte zum 1250. Jubiläum auf dem Maspernplatz.'],
  ['21. September', '🚢', 'Fleetopia in Málaga', 'Helene als Headlinerin beim großen Flottentreffen von Mein Schiff.'],
  ['2027', '📅', 'Ein neues Sammelalbum', 'Mit dem Fanwelt-Kalender 2027 und neuen Karten – Fortsetzung folgt!'],
];
const folien = [
  ...RUECKBLICK.map(f => ({ kap: 0, html: folieHtml('Rückblick 2026', ...f) })),
  { kap: 1, wuensche: true, html: '' },
  ...AUSBLICK.map(f => ({ kap: 2, html: folieHtml('Ausblick 2027', ...f) })),
];
const KAPITEL = ['✨ Rückblick 2026', '💫 Eure Wünsche', '🚀 Ausblick 2027'];
function folieHtml(art, wann, icon, titel, text) {
  return `<p class="nj-art">${art} · ${esc(wann)}</p><div class="nj-icon" aria-hidden="true">${icon}</div><h2>${esc(titel)}</h2><p class="nj-text">${text}</p>`;
}

root.innerHTML = `
  <section class="nj-kopf" aria-live="polite">
    <p class="nj-eyebrow">✦ Silvester in der Fanwelt ✦</p>
    <div id="nj-uhr"></div>
    ${user ? '<div class="nj-geheim" id="nj-geheim" hidden></div>' : ''}
  </section>
  <section class="nj-buehne" aria-roledescription="Karussell" aria-label="Rückblick, Wünsche und Ausblick">
    <div class="nj-kapitel" role="tablist">${KAPITEL.map((k, i) => `<button type="button" role="tab" data-kap="${i}">${k}</button>`).join('')}</div>
    <div class="nj-folie" id="nj-folie"></div>
    <div class="nj-leiste"><button type="button" class="nj-pfeil" data-schritt="-1" aria-label="Zurück">‹</button>
      <div class="nj-fortschritt"><span></span></div>
      <button type="button" class="nj-pause" aria-label="Automatischen Wechsel anhalten">❚❚</button>
      <button type="button" class="nj-pfeil" data-schritt="1" aria-label="Weiter">›</button></div>
  </section>
  <p class="nj-tipp">Tipp: Tippe in den Himmel und schieß deine eigene Rakete ab! 🎆 Für Knall-Geräusche unten rechts auf „🔇 Ton aus“ klicken – ganz leise. 🔊</p>
  <div class="nj-zehn" id="nj-zehn" aria-hidden="true"></div>`;

// ---------- Feuerwerk ----------
const himmel = document.getElementById('nj-himmel');
const fw = feuerwerk(himmel, { rate: ruhig ? .35 : .8, ruhig });
document.body.append(tonKnopf());
// Tippen/Klicken irgendwo außerhalb von Knöpfen, Links und der Folien-Box schießt eine Rakete dorthin
document.addEventListener('pointerdown', e => {
  if (e.button > 0 || e.target.closest('button, a, input, textarea, label, .nj-buehne, .site-header, header, footer, .fw-ton')) return;
  fw.abschiessen(e.clientX, e.clientY);
});

// ---------- Countdown ----------
const uhr = document.getElementById('nj-uhr'), zehn = document.getElementById('nj-zehn');
let gefeiert = false;
function countdownZeichnen() {
  const rest = ZIEL - Date.now();
  if (rest <= 0) { if (!gefeiert) mitternacht(); return; }
  let r = rest; const teile = [864e5, 36e5, 6e4, 1e3].map(e => { const v = Math.floor(r / e); r -= v * e; return v; });
  if (!uhr.firstElementChild || !uhr.querySelector('.nj-zahlen')) {
    uhr.innerHTML = `<h1 class="nj-titel">Noch bis <span>2027</span></h1>
      <div class="nj-zahlen" role="timer">${['Tage', 'Stunden', 'Minuten', 'Sekunden'].map(t => `<div><b>–</b><small>${t}</small></div>`).join('')}</div>`;
  }
  uhr.querySelectorAll('.nj-zahlen b').forEach((b, i) => { const v = String(teile[i]).padStart(i ? 2 : 1, '0'); if (b.textContent !== v) b.textContent = v; });
  const sek = Math.ceil(rest / 1000);
  if (sek <= 10) { zehn.textContent = sek; zehn.classList.remove('an'); void zehn.offsetWidth; zehn.classList.add('an'); fw.tempo(2.5); }
  else if (sek <= 60) fw.tempo(1.6);
}
function mitternacht() {
  gefeiert = true; zehn.classList.remove('an'); zehn.textContent = '';
  uhr.innerHTML = `<h1 class="nj-titel nj-jahr">2027</h1>
    <p class="nj-gruss">Frohes neues Jahr, liebe Fanwelt! 🥂</p>
    <p class="nj-text">Danke für ein unvergessliches erstes Jahr – auf alles, was 2027 kommt!</p>
    ${user ? '<a class="btn" href="chat.html">🥂 Im Fan-Chat anstoßen</a>' : '<a class="btn" href="login.html#registrieren">✨ Mitglied werden &amp; mitfeiern</a>'}`;
  document.body.classList.add('nj-neujahr');
  fw.finale(30);
}
// ---------- Teaser: Countdown-Party & geheime Karte „Punkt Mitternacht“ (nur Mitglieder) ----------
const geheim = document.getElementById('nj-geheim');
const PARTY = ZIEL - 36e5, KARTE_BIS = ZIEL + 18e5;   // Party ab 23 Uhr, Karte bis 0:30
let geheimPhase = '';
function geheimZeichnen() {
  if (!geheim) return;
  const jetzt = Date.now();
  const phase = jetzt < PARTY ? 'vorher' : jetzt < ZIEL ? 'party' : jetzt < KARTE_BIS ? 'jetzt' : 'vorbei';
  if (phase === 'vorbei') { geheim.hidden = true; return; }
  if (phase !== geheimPhase) {
    geheimPhase = phase; geheim.hidden = false;
    const karte = '<div class="nj-gk" aria-hidden="true"><span>?</span></div>';
    geheim.className = 'nj-geheim nj-geheim-' + phase;
    geheim.innerHTML = phase === 'vorher'
      ? `${karte}<div><p class="nj-g-titel">🥂 Countdown-Party im Fan-Chat</p>
         <p class="nj-g-text">Silvester ab 23 Uhr zählen wir gemeinsam ins neue Jahr.</p>
         <p class="nj-g-munkel">🤫 Man munkelt: Wer um Mitternacht im Fan-Chat aufs neue Jahr anstößt, erlebt eine Überraschung …</p></div>`
      : phase === 'party'
      ? `${karte}<div><p class="nj-g-titel">🥂 Die Countdown-Party läuft!</p>
         <p class="nj-g-text">Komm in den Fan-Chat und zähl mit uns die letzten Minuten von 2026 runter.</p>
         <a class="btn" href="chat.html">💬 Zur Party im Fan-Chat</a></div>`
      : `${karte}<div><p class="nj-g-titel">✨ Jetzt anstoßen!</p>
         <p class="nj-g-text">Schreib der Fanwelt deinen Neujahrsgruß in den Fan-Chat – die Überraschung wartet nur noch <b id="nj-g-rest">30:00</b> Minuten …</p></div>`;
  }
  if (phase === 'jetzt') {
    const r = Math.max(0, Math.ceil((KARTE_BIS - jetzt) / 1000)), el = document.getElementById('nj-g-rest');
    if (el) el.textContent = `${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`;
  }
}
function alleUhren() { countdownZeichnen(); geheimZeichnen(); }
alleUhren();
setInterval(alleUhren, 250);

// ---------- Wünsche ----------
let wuensche = [], wunschNr = 0;
async function wuenscheLaden() {
  if (!configured || !user) return;
  const { data } = await supabase.rpc('neujahr_wuensche_liste');
  wuensche = Array.isArray(data) ? data : [];
}
await wuenscheLaden();
function wuenscheHtml() {
  const mein = wuensche.find(w => w.mein);
  const anzahl = user ? wuensche.length : Number(zahlen.wuensche || 0);
  const zeige = wuensche.filter(w => !w.mein).slice(wunschNr, wunschNr + 3);
  return `<p class="nj-art">Eure Wünsche für 2027 · ${z(anzahl)} ${anzahl === 1 ? 'Wunsch' : 'Wünsche'}</p>
    <div class="nj-icon" aria-hidden="true">💫</div>
    <h2>Was wünschst du dir für 2027?</h2>
    ${user ? `<form class="nj-wunsch" id="nj-wunsch">
        <label class="sr-only" for="nj-wunsch-text">Dein Wunsch</label>
        <input id="nj-wunsch-text" maxlength="120" placeholder="z. B. Helene einmal live erleben …" value="${esc(mein?.text || '')}" required>
        <button class="btn" type="submit">${mein ? 'Ändern' : 'Steigen lassen 🎆'}</button>
      </form><div class="msg" id="nj-wunsch-msg"></div>`
      : `<p class="nj-text">Als Mitglied kannst du deinen Wunsch als Rakete in den Himmel schicken – und die Wünsche der anderen lesen.</p>
         <a class="btn" href="login.html#registrieren">Kostenlos Mitglied werden</a>`}
    ${zeige.length ? `<ul class="nj-wunschliste">${zeige.map(w => `<li><q>${esc(w.text)}</q><span>– ${esc(w.name)}</span></li>`).join('')}</ul>` : ''}`;
}

// ---------- Folienwechsel ----------
const folieEl = document.getElementById('nj-folie'), balken = root.querySelector('.nj-fortschritt span');
let idx = 0, pausiert = false, start = performance.now(), tippt = false;
const dauer = () => folien[idx].wuensche ? 16000 : 8000;
function zeigen(i, richtung = 1) {
  idx = (i + folien.length) % folien.length;
  const f = folien[idx];
  folieEl.classList.remove('rein'); void folieEl.offsetWidth;
  folieEl.innerHTML = f.wuensche ? wuenscheHtml() : f.html;
  folieEl.classList.add('rein'); folieEl.style.setProperty('--r', richtung);
  root.querySelectorAll('[data-kap]').forEach(b => b.setAttribute('aria-selected', String(Number(b.dataset.kap) === f.kap)));
  start = performance.now();
  if (f.wuensche) wunschFormular();
  if (!ruhig) fw.rakete(undefined, undefined, f.kap === 1 ? 'herz' : undefined);
}
function wunschFormular() {
  const form = document.getElementById('nj-wunsch'); if (!form) return;
  const inp = form.querySelector('input');
  inp.addEventListener('focus', () => { tippt = true; }); inp.addEventListener('blur', () => { tippt = false; start = performance.now(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = document.getElementById('nj-wunsch-msg'), btn = form.querySelector('button');
    btn.disabled = true;
    const { error } = await supabase.rpc('neujahr_wunsch_speichern', { p_text: inp.value });
    btn.disabled = false;
    if (error) { msg.innerHTML = msgHtml(deFehler(error), 'warn'); return; }
    msg.innerHTML = msgHtml('Dein Wunsch fliegt in den Himmel! 🎆💫', 'ok');
    for (let i = 0; i < 5; i++) setTimeout(() => fw.rakete(undefined, undefined, i === 2 ? 'herz' : undefined), i * 220);
    await wuenscheLaden(); tippt = false;
    setTimeout(() => zeigen(idx), 2200);
  });
}
function tick(jetzt) {
  const anteil = Math.min(1, (jetzt - start) / dauer());
  balken.style.width = (anteil * 100) + '%';
  if (pausiert || tippt || buehne.dataset.hover) start = jetzt - anteil * dauer();
  else if (anteil >= 1) {
    if (folien[idx].wuensche && wuensche.length > 4 && wunschNr + 3 < wuensche.length - 1) { wunschNr += 3; zeigen(idx); }
    else { wunschNr = 0; zeigen(idx + 1); }
  }
  requestAnimationFrame(tick);
}
root.addEventListener('click', e => {
  const s = e.target.closest('[data-schritt]'); if (s) zeigen(idx + Number(s.dataset.schritt), Number(s.dataset.schritt));
  const k = e.target.closest('[data-kap]'); if (k) zeigen(folien.findIndex(f => f.kap === Number(k.dataset.kap)));
  const p = e.target.closest('.nj-pause');
  if (p) { pausiert = !pausiert; p.textContent = pausiert ? '▶' : '❚❚'; p.setAttribute('aria-label', pausiert ? 'Automatischen Wechsel fortsetzen' : 'Automatischen Wechsel anhalten'); }
});
const buehne = root.querySelector('.nj-buehne');
// beim Drüberfahren mit der Maus anhalten
buehne.addEventListener('mouseenter', () => { buehne.dataset.hover = '1'; });
buehne.addEventListener('mouseleave', () => { delete buehne.dataset.hover; });
zeigen(0);
requestAnimationFrame(tick);
