// Erfolge → Musikpreise & Ehrungen: alle Preise aus der Tabelle „musikpreise“,
// wahlweise nach Preis gruppiert (Standard) oder als Zeitleiste nach Jahren.
import { supabase, initLayout, configured, esc, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

const $ = id => document.getElementById(id);
let daten = [];

// Reihenfolge der großen Preise; alle anderen folgen nach Anzahl
const WICHTIG = ['Echo', 'Goldene Henne', 'Bambi', 'Goldene Kamera', 'Die Eins der Besten', 'Krone der Volksmusik'];

const zeile = p => {
  const teile = [p.kategorie, p.werk ? `„${p.werk}“` : '', p.hinweis].filter(Boolean).map(esc);
  return `<li><span class="mp-jahr">${p.jahr}</span><span class="mp-was">${teile.join(' · ') || '<span class="meta">Auszeichnung</span>'}</span></li>`;
};

function nachPreis() {
  const gruppen = new Map();
  for (const p of daten) (gruppen.get(p.preis) || gruppen.set(p.preis, []).get(p.preis)).push(p);
  const rang = n => { const i = WICHTIG.indexOf(n); return i < 0 ? 99 : i; };
  return [...gruppen].sort(([a, x], [b, y]) => rang(a) - rang(b) || y.length - x.length || a.localeCompare(b, 'de'))
    .map(([name, liste]) => `<section class="card mp-karte">
      <header><span class="mp-pokal" aria-hidden="true">🏆</span><h3>${esc(name)}</h3><span class="mp-anzahl">${liste.length}×</span></header>
      <ul class="mp-liste">${liste.sort((a, b) => b.jahr - a.jahr).map(zeile).join('')}</ul>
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
}

if (configured) {
  const { data, error } = await supabase.from('musikpreise').select('*').order('jahr', { ascending: false });
  if (error) $('preise').innerHTML = msgHtml(error.message, 'error');
  daten = data || [];
  $('ansicht').addEventListener('input', anzeigen);
  anzeigen();
}
