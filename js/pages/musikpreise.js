// Erfolge → Musikpreise & Ehrungen: alle Preise aus der Tabelle „musikpreise“,
// wahlweise nach Preis gruppiert (Standard) oder als Zeitleiste nach Jahren.
import { supabase, initLayout, configured, esc, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

const $ = id => document.getElementById(id);
let daten = [];

// Reihenfolge der großen Preise; alle anderen folgen nach Anzahl
// So viele Einträge pro Karte sind sofort sichtbar, der Rest per „Alle anzeigen“
const SICHTBAR = 6;
const WICHTIG = ['Echo', 'Goldene Henne', 'Bambi', 'Goldene Kamera', 'Die Eins der Besten', 'Krone der Volksmusik'];

const zeile = p => {
  const teile = [p.kategorie, p.werk ? `„${p.werk}“` : '', p.hinweis].filter(Boolean).map(esc);
  return `<li><span class="mp-jahr">${p.jahr}</span><span class="mp-was">${teile.join(' · ') || 'Preisträgerin'}</span></li>`;
};

function nachPreis() {
  const gruppen = new Map();
  for (const p of daten) (gruppen.get(p.preis) || gruppen.set(p.preis, []).get(p.preis)).push(p);
  const rang = n => { const i = WICHTIG.indexOf(n); return i < 0 ? 99 : i; };
  return [...gruppen].sort(([a, x], [b, y]) => rang(a) - rang(b) || y.length - x.length || a.localeCompare(b, 'de'))
    .map(([name, liste]) => `<section class="card mp-karte" data-gewicht="${(liste.length > SICHTBAR + 1 ? SICHTBAR + 1.5 : liste.length) + 2}">
      <header><span class="mp-pokal" aria-hidden="true">🏆</span><h3>${esc(name)}</h3><span class="mp-anzahl">${liste.length}×</span></header>
      <ul class="mp-liste">${liste.sort((a, b) => b.jahr - a.jahr).map((p, i) => i < SICHTBAR || liste.length <= SICHTBAR + 1 ? zeile(p) : zeile(p).replace('<li>', '<li class="mp-mehr" hidden>')).join('')}</ul>
      ${liste.length > SICHTBAR + 1 ? `<button class="mp-alle" type="button" aria-expanded="false">Alle ${liste.length} anzeigen</button>` : ''}
    </section>`).join('');
}

function nachJahr() {
  const jahre = [...new Set(daten.map(p => p.jahr))].sort((a, b) => b - a);
  return `<div class="mp-zeitleiste">${jahre.map(j => {
    const liste = daten.filter(p => p.jahr === j);
    return `<section class="mp-jahrblock"><h3>${j}</h3><ul class="mp-liste">${liste.map(p => {
      const teile = [p.kategorie, p.werk ? `„${p.werk}“` : '', p.hinweis].filter(Boolean).map(esc);
      return `<li><strong>${esc(p.preis)}</strong><span class="mp-was">${teile.join(' · ')}</span></li>`;
    }).join('')}</ul></section>`;
  }).join('')}</div>`;
}

function anzeigen() {
  const zaehl = n => daten.filter(p => p.preis === n).length;
  $('stats').innerHTML = [
    [daten.length, 'Preise & Ehrungen'], [zaehl('Echo'), 'Echos'], [zaehl('Goldene Henne'), 'Goldene Hennen'], [zaehl('Bambi'), 'Bambis'],
  ].map(([z, l]) => `<div class="stat"><div class="zahl">${z}</div><div class="label">${l}</div></div>`).join('');
  $('preise').innerHTML = !daten.length ? '<p class="meta">Noch keine Preise eingetragen.</p>'
    : $('ansicht').value === 'jahr' ? nachJahr() : `<div class="mp-raster">${nachPreis()}</div>`;
  verteilen();
}

// Karten ohne Lücken auf Spalten verteilen: die großen Preise bleiben oben,
// jede weitere Karte kommt in die gerade kürzeste Spalte
let karten = [];
function verteilen() {
  const raster = document.querySelector('.mp-raster');
  if (!raster) return;
  if (!raster.dataset.fertig) { karten = [...raster.querySelectorAll('.mp-karte')]; raster.dataset.fertig = '1'; }
  const breite = raster.clientWidth;
  const n = breite >= 960 ? 3 : breite >= 620 ? 2 : 1;
  const spalten = Array.from({ length: n }, () => Object.assign(document.createElement('div'), { className: 'mp-spalte' }));
  const hoehe = new Array(n).fill(0);
  for (const k of karten) {
    const i = hoehe.indexOf(Math.min(...hoehe));
    spalten[i].append(k); hoehe[i] += Number(k.dataset.gewicht) + 1.5;
  }
  raster.replaceChildren(...spalten);
  raster.style.setProperty('--spalten', n);
}
// „Alle anzeigen“ / „Weniger anzeigen“
document.getElementById('preise').addEventListener('click', e => {
  const k = e.target.closest('.mp-alle'); if (!k) return;
  const auf = k.getAttribute('aria-expanded') !== 'true';
  k.closest('.mp-karte').querySelectorAll('.mp-mehr').forEach(li => { li.hidden = !auf; });
  k.setAttribute('aria-expanded', String(auf));
  k.textContent = auf ? 'Weniger anzeigen' : `Alle ${k.closest('.mp-karte').querySelectorAll('.mp-liste li').length} anzeigen`;
});
let rTimer;
addEventListener('resize', () => { clearTimeout(rTimer); rTimer = setTimeout(verteilen, 150); });

if (configured) {
  const { data, error } = await supabase.from('musikpreise').select('*').order('jahr', { ascending: false });
  if (error) $('preise').innerHTML = msgHtml(error.message, 'error');
  daten = data || [];
  $('ansicht').addEventListener('input', anzeigen);
  anzeigen();
}
