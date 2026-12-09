// Erfolge → Gold, Platin & Diamant
// Tabelle: Titel · Jahr · Format · Auszeichnung · Firma · Label · Quelle
// Je Veröffentlichung (und Format) wird nur die aktuellste Auszeichnung gezeigt –
// die ganze Historie verlinken wir bewusst beim Bundesverband Musikindustrie.
import { supabase, initLayout, configured, esc, safeUrl, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

const $ = id => document.getElementById(id);
const RANG = { Diamant: 3, Platin: 2, Gold: 1 };
const FORMAT_AUS_TYP = { 'Single/Maxi-CD': 'Single', 'DVD & Blu-ray': 'Musik-Video (DVD/Blu-ray)' };
let daten = [];

const titelVon = a => a.titel || a.releases?.titel || '–';
const formatVon = a => a.format || FORMAT_AUS_TYP[a.releases?.typ] || (a.releases ? 'Album' : '');
const jahrVon = a => a.jahr || (a.datum ? Number(String(a.datum).slice(0, 4)) : null);
const wert = a => String(jahrVon(a) || 0) + (a.datum || '') + String(RANG[a.stufe] * 1000 + (a.anzahl || 1)).padStart(5, '0');

// Nur die aktuellste Auszeichnung je Produkt (gleicher Titel + Format + Land)
function aktuellste(liste) {
  const m = new Map();
  for (const a of liste) {
    const k = [a.release_id || titelVon(a).toLowerCase(), formatVon(a), a.land || 'DE'].join('|');
    if (!m.has(k) || wert(a) > wert(m.get(k))) m.set(k, a);
  }
  return [...m.values()];
}

const platte = (a, gross = false) => `<span class="award-platte"><img src="img/platte-${a.stufe.toLowerCase()}.png" alt="" width="${gross ? 34 : 30}" height="${gross ? 34 : 30}"><span class="award ${a.stufe.toLowerCase()}">${a.anzahl > 1 ? a.anzahl + '× ' : ''}${esc(a.stufe)}</span></span>`;

function anzeigen() {
  const suche = $('suche').value.trim().toLowerCase(), format = $('format').value, stufe = $('stufe').value, jahr = $('jahr').value;
  const rows = daten.filter(a => (!suche || titelVon(a).toLowerCase().includes(suche)) && (!format || formatVon(a) === format)
    && (!stufe || a.stufe === stufe) && (!jahr || String(jahrVon(a)) === jahr))
    .sort((x, y) => (RANG[y.stufe] * 1000 + y.anzahl) - (RANG[x.stufe] * 1000 + x.anzahl) || titelVon(x).localeCompare(titelVon(y), 'de'));

  const zahl = s => daten.filter(a => a.stufe === s).length;
  $('stats').innerHTML = [['Diamant', 'diamant'], ['Platin', 'platin'], ['Gold', 'gold']].map(([l, c]) =>
    `<div class="stat stat-platte"><img src="img/platte-${c}.png" alt="" width="64" height="64"><div><div class="zahl">${zahl(l)}</div><div class="label">${l}-Produkte</div></div></div>`).join('')
    + `<div class="stat"><div class="zahl">${daten.length}</div><div class="label">ausgezeichnete Veröffentlichungen</div></div>`;

  $('tabelle').innerHTML = rows.length ? `<div class="table-wrap"><table class="gp-tabelle">
    <thead><tr><th>Titel</th><th>Jahr</th><th>Format</th><th>Auszeichnung</th><th>Firma</th><th>Label</th><th>Quelle</th></tr></thead>
    <tbody>${rows.map(a => {
      const q = safeUrl(a.quelle_url);
      return `<tr>
        <td class="wrap"><strong>${esc(titelVon(a))}</strong>${a.land && a.land !== 'DE' ? ` <span class="meta">(${esc(a.land)})</span>` : ''}</td>
        <td>${jahrVon(a) || '–'}</td>
        <td>${esc(formatVon(a) || '–')}</td>
        <td>${platte(a)}</td>
        <td>${esc(a.firma || '–')}</td>
        <td>${esc(a.label || '–')}</td>
        <td>${q ? `<a href="${esc(q)}" target="_blank" rel="noopener" aria-label="Quelle zu ${esc(titelVon(a))} (öffnet in neuem Tab)">BVMI ↗</a>` : '–'}</td></tr>`;
    }).join('')}</tbody></table></div>`
    : '<p class="meta">Keine Auszeichnungen gefunden.</p>';
}

if (configured) {
  const { data, error } = await supabase.from('auszeichnungen').select('*, releases(titel,typ,erscheinungsdatum)');
  if (error) $('tabelle').innerHTML = msgHtml(error.message, 'error');
  daten = aktuellste(data || []);
  const opts = (werte, alle) => `<option value="">${alle}</option>` + [...new Set(werte)].filter(Boolean).sort().map(v => `<option>${esc(v)}</option>`).join('');
  $('format').innerHTML = opts(daten.map(formatVon), 'Alle Formate');
  $('jahr').innerHTML = `<option value="">Alle Jahre</option>` + [...new Set(daten.map(jahrVon).filter(Boolean))].sort((a, b) => b - a).map(j => `<option>${j}</option>`).join('');
  ['suche', 'format', 'stufe', 'jahr'].forEach(id => $(id).addEventListener('input', anzeigen));
  anzeigen();
}
