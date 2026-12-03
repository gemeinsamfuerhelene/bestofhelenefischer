import { supabase, initLayout, configured, esc, fmtDate, safeUrl, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

const $ = id => document.getElementById(id);
let daten = [];

function anzeigen() {
  const land = $('land').value, stufe = $('stufe').value, typ = $('typ').value;
  const rows = daten.filter(a => (!land || a.land === land) && (!stufe || a.stufe === stufe) && (!typ || a.releases?.typ === typ));
  const summe = s => rows.filter(a => a.stufe === s).reduce((n, a) => n + a.anzahl, 0);

  $('stats').innerHTML = [
    [summe('Gold'), 'Gold', 'gold'], [summe('Platin'), 'Platin', 'platin'], [summe('Diamant'), 'Diamant', 'diamant'],
    [new Set(rows.map(a => a.release_id)).size, 'ausgezeichnete Veröffentlichungen', ''],
  ].map(([z, l, c]) => `<div class="stat"><div class="zahl">${z}</div><div class="label">${c ? `<span class="award ${c}">${l}</span>` : l}</div></div>`).join('');

  $('tabelle').innerHTML = rows.length ? `<div class="table-wrap"><table>
    <thead><tr><th>Veröffentlichung</th><th>Typ</th><th>Land</th><th>Verband</th><th>Auszeichnung</th><th>Datum</th><th>Einheiten</th><th>Quelle</th></tr></thead>
    <tbody>${rows.map(a => {
      const q = safeUrl(a.quelle_url);
      return `<tr>
        <td class="wrap"><strong>${esc(a.releases?.titel || '–')}</strong></td>
        <td>${esc(a.releases?.typ || '')}</td><td>${esc(a.land)}</td><td>${esc(a.verband || '')}</td>
        <td><span class="award ${a.stufe.toLowerCase()}">${a.anzahl > 1 ? a.anzahl + '× ' : ''}${esc(a.stufe)}</span></td>
        <td>${a.datum ? fmtDate(a.datum, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '–'}</td>
        <td>${a.einheiten ? a.einheiten.toLocaleString('de-DE') : '–'}</td>
        <td>${q ? `<a href="${esc(q)}" target="_blank" rel="noopener">Link</a>` : '–'}</td></tr>`;
    }).join('')}</tbody></table></div>`
    : '<p class="meta">Keine Auszeichnungen gefunden.</p>';
}

if (configured) {
  const { data, error } = await supabase.from('auszeichnungen').select('*, releases(titel,typ)')
    .order('datum', { ascending: false, nullsFirst: false });
  if (error) $('tabelle').innerHTML = msgHtml(error.message, 'error');
  daten = data || [];
  const opts = (werte, alle) => `<option value="">${alle}</option>` + [...new Set(werte)].filter(Boolean).sort().map(v => `<option>${esc(v)}</option>`).join('');
  $('land').innerHTML = opts(daten.map(a => a.land), 'Alle Länder');
  $('typ').innerHTML = opts(daten.map(a => a.releases?.typ), 'Alle Typen');
  ['land', 'stufe', 'typ'].forEach(id => $(id).addEventListener('input', anzeigen));
  anzeigen();
}
