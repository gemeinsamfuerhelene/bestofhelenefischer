import { supabase, initLayout, configured, esc, fmtDate, safeUrl, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

const $ = id => document.getElementById(id);
let daten = [];

// Jahr je nach Auswahl: Veröffentlichung des Albums oder Verleihung der Auszeichnung
const jahrVon = (a, basis = $('basis').value) => {
  const d = basis === 'auszeichnung' ? a.datum : a.releases?.erscheinungsdatum;
  return d ? Number(String(d).slice(0, 4)) : null;
};
const RANG = { Diamant: 3, Platin: 2, Gold: 1 };

// Sortierung per Klick auf die Spaltenköpfe (Pfeil zeigt die Richtung)
let sortSpalte = 'erschienen', absteigend = true;
const SPALTEN = {
  titel:      { l: 'Veröffentlichung', wert: a => a.releases?.titel || '', text: true },
  erschienen: { l: 'Erschienen', wert: a => a.releases?.erscheinungsdatum || '' },
  typ:        { l: 'Typ', wert: a => a.releases?.typ || '', text: true },
  land:       { l: 'Land', wert: a => a.land || '', text: true },
  verband:    { l: 'Verband', wert: a => a.verband || '', text: true },
  stufe:      { l: 'Auszeichnung', wert: a => RANG[a.stufe] * 1000 + a.anzahl },
  verliehen:  { l: 'Verliehen am', wert: a => a.datum || '' },
};
const STANDARD_AB = { titel: false, typ: false, land: false, verband: false, erschienen: true, stufe: true, verliehen: true };
function kopf(k) {
  const aktiv = sortSpalte === k;
  const pfeil = aktiv ? (absteigend ? '↓' : '↑') : '↕';
  return `<th aria-sort="${aktiv ? (absteigend ? 'descending' : 'ascending') : 'none'}">
    <button type="button" class="sort-btn${aktiv ? ' aktiv' : ''}" data-sort="${k}"
      title="Nach ${SPALTEN[k].l} sortieren">${SPALTEN[k].l}<span class="pfeil" aria-hidden="true">${pfeil}</span></button></th>`;
}

function jahreFuellen() {
  const alt = $('jahr').value;
  const jahre = [...new Set(daten.map(a => jahrVon(a)).filter(Boolean))].sort((x, y) => y - x);
  const ohne = daten.some(a => !jahrVon(a));
  $('jahr').innerHTML = '<option value="">Alle Jahre</option>' + jahre.map(j => `<option>${j}</option>`).join('')
    + (ohne ? '<option value="ohne">Ohne Jahresangabe</option>' : '');
  $('jahr').value = [...$('jahr').options].some(o => o.value === alt) ? alt : '';
}

function anzeigen() {
  const land = $('land').value, stufe = $('stufe').value, typ = $('typ').value, jahr = $('jahr').value;
  const rows = daten.filter(a => (!land || a.land === land) && (!stufe || a.stufe === stufe) && (!typ || a.releases?.typ === typ)
    && (!jahr || (jahr === 'ohne' ? !jahrVon(a) : jahrVon(a) === Number(jahr))));
  const sp = SPALTEN[sortSpalte], titel = a => a.releases?.titel || '';
  rows.sort((x, y) => {
    const wx = sp.wert(x), wy = sp.wert(y);
    if ((wx === '') !== (wy === '')) return wx === '' ? 1 : -1;   // leere Werte immer ans Ende
    let c = sp.text ? String(wx).localeCompare(String(wy), 'de') : (wx < wy ? -1 : wx > wy ? 1 : 0);
    if (absteigend) c = -c;
    return c || titel(x).localeCompare(titel(y), 'de');
  });
  const ohneDatum = $('basis').value === 'auszeichnung' ? daten.filter(a => !a.datum).length : 0;
  $('filter-info').textContent = ohneDatum
    ? `Hinweis: Bei ${ohneDatum} von ${daten.length} Auszeichnungen ist noch kein Verleihungsdatum eingetragen – sie stehen unter „Ohne Jahresangabe“.`
    : '';
  const summe = s => rows.filter(a => a.stufe === s).reduce((n, a) => n + a.anzahl, 0);

  $('stats').innerHTML = [
    [summe('Gold'), 'Gold', 'gold'], [summe('Platin'), 'Platin', 'platin'], [summe('Diamant'), 'Diamant', 'diamant'],
    [new Set(rows.map(a => a.release_id)).size, 'ausgezeichnete Veröffentlichungen', ''],
  ].map(([z, l, c]) => c
    ? `<div class="stat stat-platte"><img src="img/platte-${c}.png" alt="" width="64" height="64"><div><div class="zahl">${z}</div><div class="label">× ${l}</div></div></div>`
    : `<div class="stat"><div class="zahl">${z}</div><div class="label">${l}</div></div>`).join('');

  const mitEinheiten = rows.some(a => a.einheiten);   // Spalte nur zeigen, wenn es Werte gibt
  $('tabelle').innerHTML = rows.length ? `<div class="table-wrap"><table>
    <thead><tr>${['titel', 'erschienen', 'typ', 'land', 'verband', 'stufe', 'verliehen'].map(kopf).join('')}${mitEinheiten ? '<th>Einheiten</th>' : ''}<th>Quelle</th></tr></thead>
    <tbody>${rows.map(a => {
      const q = safeUrl(a.quelle_url);
      return `<tr>
        <td class="wrap"><strong>${esc(a.releases?.titel || '–')}</strong></td>
        <td>${jahrVon(a, 'release') || '–'}</td>
        <td>${esc(a.releases?.typ || '')}</td><td>${esc(a.land)}</td><td>${esc(a.verband || '')}</td>
        <td><span class="award-platte"><img src="img/platte-${a.stufe.toLowerCase()}.png" alt="" width="30" height="30"><span class="award ${a.stufe.toLowerCase()}">${a.anzahl > 1 ? a.anzahl + '× ' : ''}${esc(a.stufe)}</span></span></td>
        <td>${a.datum ? fmtDate(a.datum, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '–'}</td>
        ${mitEinheiten ? `<td>${a.einheiten ? a.einheiten.toLocaleString('de-DE') : '–'}</td>` : ''}
        <td>${q ? `<a href="${esc(q)}" target="_blank" rel="noopener">Link</a>` : '–'}</td></tr>`;
    }).join('')}</tbody></table></div>`
    : '<p class="meta">Keine Auszeichnungen gefunden.</p>';
}

if (configured) {
  const { data, error } = await supabase.from('auszeichnungen').select('*, releases(titel,typ,erscheinungsdatum)')
    .order('datum', { ascending: false, nullsFirst: false });
  if (error) $('tabelle').innerHTML = msgHtml(error.message, 'error');
  daten = data || [];
  const opts = (werte, alle) => `<option value="">${alle}</option>` + [...new Set(werte)].filter(Boolean).sort().map(v => `<option>${esc(v)}</option>`).join('');
  $('land').innerHTML = opts(daten.map(a => a.land), 'Alle Länder');
  $('typ').innerHTML = opts(daten.map(a => a.releases?.typ), 'Alle Typen');
  jahreFuellen();
  $('tabelle').addEventListener('click', e => {
    const k = e.target.closest('[data-sort]')?.dataset.sort;
    if (!k) return;
    if (sortSpalte === k) absteigend = !absteigend;
    else { sortSpalte = k; absteigend = STANDARD_AB[k]; }
    anzeigen();
    $('tabelle').querySelector(`[data-sort="${k}"]`)?.focus();
  });
  ['land', 'stufe', 'typ', 'jahr'].forEach(id => $(id).addEventListener('input', anzeigen));
  $('basis').addEventListener('input', () => { jahreFuellen(); anzeigen(); });
  anzeigen();
}
