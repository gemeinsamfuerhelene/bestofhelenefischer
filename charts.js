import { supabase, initLayout, configured, esc, fmtDate, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

const $ = id => document.getElementById(id);
let daten = [];

function anzeigen() {
  const suche = $('suche').value.trim().toLowerCase();
  const land = $('land').value, typ = $('typ').value;
  const rows = daten.filter(r =>
    (!land || r.land === land) && (!typ || r.typ === typ) && (!suche || r.titel.toLowerCase().includes(suche)));

  $('stats').innerHTML = [
    [rows.length, 'Chart-Einträge'],
    [rows.filter(r => r.position === 1).length, 'Platz 1'],
    [rows.filter(r => r.position <= 10).length, 'Top 10'],
  ].map(([z, l]) => `<div class="stat"><div class="zahl">${z}</div><div class="label">${l}</div></div>`).join('');

  $('tabelle').innerHTML = rows.length ? `<div class="table-wrap"><table>
    <thead><tr><th>Platz</th><th>Titel</th><th>Typ</th><th>Land</th><th>Chart</th><th>Chartwoche</th><th>Wochen</th></tr></thead>
    <tbody>${rows.map(r => `<tr>
      <td><span class="pos ${r.position === 1 ? 'p1' : r.position <= 10 ? 'top10' : ''}">${r.position}</span></td>
      <td class="wrap"><strong>${esc(r.titel)}</strong>${r.hinweis ? `<br><span class="meta">${esc(r.hinweis)}</span>` : ''}</td>
      <td>${esc(r.typ)}</td><td>${esc(r.land)}</td><td>${esc(r.chart || '')}</td>
      <td>${fmtDate(r.datum, { day: '2-digit', month: '2-digit', year: 'numeric' })}</td>
      <td>${r.wochen ?? '–'}</td></tr>`).join('')}</tbody></table></div>`
    : '<p class="meta">Keine Chartplatzierungen gefunden.</p>';
}

if (configured) {
  const { data, error } = await supabase.from('chartplatzierungen').select('*').order('datum', { ascending: false });
  if (error) $('tabelle').innerHTML = msgHtml(error.message, 'error');
  daten = data || [];
  const laender = [...new Set(daten.map(r => r.land))].sort();
  $('land').innerHTML = `<option value="">Alle Länder</option>` + laender.map(l => `<option>${esc(l)}</option>`).join('');
  ['suche', 'land', 'typ'].forEach(id => $(id).addEventListener('input', anzeigen));
  anzeigen();
}
