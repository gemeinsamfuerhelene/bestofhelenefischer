// Erfolge → Gold, Platin & Diamant
// Tabelle: Titel · Jahr · Format · Auszeichnung · Firma · Label · Quelle
// Je Veröffentlichung (und Format) wird nur die aktuellste Auszeichnung gezeigt –
// die ganze Historie verlinken wir bewusst beim Bundesverband Musikindustrie.
import { supabase, initLayout, configured, esc, safeUrl, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

const $ = id => document.getElementById(id);
const RANG = { Diamant: 3, Platin: 2, Gold: 1 };
const FORMAT_AUS_TYP = { 'Single/Maxi-CD': 'Single', 'DVD & Blu-ray': 'Musik-Video (DVD/Blu-ray)' };
let alle = [], daten = [];

// Länder-Reiter: je Land eigener Verband und eigene offizielle Datenbank
const LAENDER = {
  DE: { name: 'Deutschland', flagge: '<svg viewBox="0 0 5 3" width="22" height="14" aria-hidden="true"><rect width="5" height="1" fill="#000"/><rect y="1" width="5" height="1" fill="#D00"/><rect y="2" width="5" height="1" fill="#FFCE00"/></svg>', kurz: 'BVMI', link: 'https://www.musikindustrie.de',
        text: 'Gold-/Platin-Datenbank des Bundesverbands Musikindustrie', seite: 'musikindustrie.de' },
  AT: { name: 'Österreich', flagge: '<svg viewBox="0 0 3 2" width="21" height="14" aria-hidden="true"><rect width="3" height="2" fill="#ED2939"/><rect y=".667" width="3" height=".667" fill="#fff"/></svg>', kurz: 'IFPI', link: 'https://www.ifpi.at',
        text: 'Gold- & Platin-Übersicht der IFPI Austria', seite: 'ifpi.at' },
  CH: { name: 'Schweiz', flagge: '<svg viewBox="0 0 32 32" width="15" height="15" aria-hidden="true"><rect width="32" height="32" fill="#D52B1E"/><rect x="13" y="6" width="6" height="20" fill="#fff"/><rect x="6" y="13" width="20" height="6" fill="#fff"/></svg>', kurz: 'Hitparade', link: 'https://hitparade.ch/artist/Helene_Fischer',
        text: 'Edelmetall-Übersicht der offiziellen Schweizer Hitparade', seite: 'hitparade.ch',
        wo: 'in der offiziellen Schweizer Hitparade (dort veröffentlicht IFPI Schweiz die Auszeichnungen)' },
};
let land = (location.hash.slice(1).toUpperCase() in LAENDER) ? location.hash.slice(1).toUpperCase() : 'DE';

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

function laenderZeigen() {
  $('laender').innerHTML = Object.entries(LAENDER).map(([k, l]) => {
    const n = alle.filter(a => (a.land || 'DE') === k).length;
    return `<button type="button" data-land="${k}"${k === land ? ' aria-current="true"' : ''}><span class="gp-flagge">${l.flagge}</span> ${l.name}<span class="gp-zahl">${n}</span></button>`;
  }).join('');
  const l = LAENDER[land];
  $('quelle-hinweis').innerHTML = `<a href="${l.link}" target="_blank" rel="noopener">${l.text}</a> auf ${l.seite}`;
}

function filterFuellen() {
  const opts = (werte, alleText) => `<option value="">${alleText}</option>` + [...new Set(werte)].filter(Boolean).sort().map(v => `<option>${esc(v)}</option>`).join('');
  $('format').innerHTML = opts(daten.map(formatVon), 'Alle Formate');
  $('jahr').innerHTML = `<option value="">Alle Jahre</option>` + [...new Set(daten.map(jahrVon).filter(Boolean))].sort((a, b) => b - a).map(j => `<option>${j}</option>`).join('');
}

function landWaehlen(k) {
  land = k;
  history.replaceState(null, '', k === 'DE' ? location.pathname : '#' + k.toLowerCase());
  daten = alle.filter(a => (a.land || 'DE') === land);
  laenderZeigen(); filterFuellen(); anzeigen();
}

const hoehe = a => RANG[a.stufe] * 1000 + (a.anzahl || 1);
const nachTitel = (x, y) => titelVon(x).localeCompare(titelVon(y), 'de');
const SORTIERUNG = {
  stufe: (x, y) => hoehe(y) - hoehe(x) || nachTitel(x, y),
  neu:   (x, y) => (jahrVon(y) || 0) - (jahrVon(x) || 0) || hoehe(y) - hoehe(x) || nachTitel(x, y),
  alt:   (x, y) => (jahrVon(x) || 9999) - (jahrVon(y) || 9999) || hoehe(y) - hoehe(x) || nachTitel(x, y),
  titel: nachTitel,
};

function anzeigen() {
  const suche = $('suche').value.trim().toLowerCase(), format = $('format').value, stufe = $('stufe').value, jahr = $('jahr').value;
  const rows = daten.filter(a => (!suche || titelVon(a).toLowerCase().includes(suche)) && (!format || formatVon(a) === format)
    && (!stufe || a.stufe === stufe) && (!jahr || String(jahrVon(a)) === jahr))
    .sort(SORTIERUNG[$('sortierung').value] || SORTIERUNG.stufe);

  const zahl = s => daten.filter(a => a.stufe === s).length;
  $('stats').innerHTML = [['Diamant', 'diamant'], ['Platin', 'platin'], ['Gold', 'gold']].map(([l, c]) =>
    `<div class="stat stat-platte"><img src="img/platte-${c}.png" alt="" width="64" height="64"><div><div class="zahl">${zahl(l)}<sup>*</sup></div><div class="label">${l}-Produkte</div></div></div>`).join('')
    + `<div class="stat"><div class="zahl">${daten.length}<sup>*</sup></div><div class="label">ausgezeichnete Veröffentlichungen</div></div>`;
  const l = LAENDER[land];
  $('stats-hinweis').innerHTML = `* Die Zahlen beziehen sich nur auf die hier gelisteten Veröffentlichungen und zeigen je Produkt die aktuellste Stufe – nicht alle Verleihungen. Sie sind daher nur ein Anhaltspunkt. Die genaue Anzahl aller Auszeichnungen erfährst du ${l.wo || 'beim zuständigen Verband'}: <a href="${l.link}" target="_blank" rel="noopener">${l.seite}</a>.`;

  $('tabelle').innerHTML = rows.length ? `<div class="table-wrap"><table class="gp-tabelle">
    <thead><tr><th>Titel</th><th>Jahr</th><th>Format</th><th>Auszeichnung</th><th>Firma</th><th>Label</th><th>Quelle</th></tr></thead>
    <tbody>${rows.map(a => {
      const q = safeUrl(a.quelle_url);
      return `<tr>
        <td class="wrap"><strong>${esc(titelVon(a))}</strong></td>
        <td>${jahrVon(a) || '–'}</td>
        <td>${esc(formatVon(a) || '–')}</td>
        <td>${platte(a)}</td>
        <td>${esc(a.firma || '–')}</td>
        <td>${esc(a.label || '–')}</td>
        <td>${q ? `<a href="${esc(q)}" target="_blank" rel="noopener" aria-label="Quelle zu ${esc(titelVon(a))} (öffnet in neuem Tab)">${LAENDER[land].kurz} ↗</a>` : '–'}</td></tr>`;
    }).join('')}</tbody></table></div>`
    : `<p class="meta">${daten.length ? 'Keine Auszeichnungen gefunden.' : `Für ${LAENDER[land].name} sind noch keine Auszeichnungen eingetragen.`}</p>`;
}

if (configured) {
  const { data, error } = await supabase.from('auszeichnungen').select('*, releases(titel,typ,erscheinungsdatum)');
  if (error) $('tabelle').innerHTML = msgHtml(error.message, 'error');
  alle = aktuellste(data || []);
  ['suche', 'format', 'stufe', 'jahr', 'sortierung'].forEach(id => $(id).addEventListener('input', anzeigen));
  $('laender').addEventListener('click', e => { const b = e.target.closest('[data-land]'); if (b) landWaehlen(b.dataset.land); });
  landWaehlen(land);
}
