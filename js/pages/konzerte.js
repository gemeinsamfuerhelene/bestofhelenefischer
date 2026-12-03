import { supabase, initLayout, configured, esc, safeUrl, heuteISO, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

const $ = id => document.getElementById(id);
const heute = heuteISO();
const datum = d => {
  const x = new Date(d + 'T12:00:00');
  return `<span class="wt">${x.toLocaleDateString('de-DE', { weekday: 'short' })}</span> ${x.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}`;
};
const link = (u, text, cls = 'btn btn-small') => safeUrl(u) ? `<a class="${cls}" href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${text}</a>` : '';

// ---------- Reiter ----------
const tabs = { live: $('tab-live'), tv: $('tab-tv') };
function zeige(art) {
  for (const [k, t] of Object.entries(tabs)) {
    const aktiv = k === art;
    t.setAttribute('aria-selected', aktiv);
    t.tabIndex = aktiv ? 0 : -1;
    $('panel-' + k).hidden = !aktiv;
  }
  history.replaceState(null, '', art === 'tv' ? '#tv' : location.pathname);
}
tabs.live.onclick = () => zeige('live');
tabs.tv.onclick = () => zeige('tv');
document.querySelector('.termin-tabs').addEventListener('keydown', e => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const neu = tabs.live.getAttribute('aria-selected') === 'true' ? 'tv' : 'live';
    zeige(neu); tabs[neu].focus();
  }
});
zeige(location.hash === '#tv' ? 'tv' : 'live');

// ---------- Tabellen ----------
function liveTabelle(rows, vergangen) {
  if (!rows.length) return `<p class="meta">${vergangen ? 'Noch keine vergangenen Live-Termine.' : 'Aktuell sind keine Live-Termine eingetragen.'}</p>`;
  return `<div class="table-wrap"><table class="termin-tabelle live">
    <thead><tr><th>Datum</th><th>Uhrzeit</th><th>Stadt</th><th>Location</th><th>Land</th><th>Tour / Anlass</th><th><span class="sr">Aktionen</span></th></tr></thead>
    <tbody>${rows.map(k => `<tr${k.datum === heute ? ' class="heute"' : ''}>
      <td>${datum(k.datum)}${k.datum === heute ? ' <span class="art-badge live">HEUTE</span>' : ''}</td>
      <td>${esc(k.uhrzeit || '–')}</td>
      <td><strong>${esc(k.stadt)}</strong></td>
      <td class="wrap">${esc(k.location || '–')}</td>
      <td>${esc(k.land || '')}</td>
      <td class="wrap">${esc(k.tour || '')}${k.hinweis ? `<br><span class="meta">${esc(k.hinweis)}</span>` : ''}</td>
      <td class="aktionen">${!vergangen ? link(k.ticket_url, 'Tickets') : ''}
        <a class="btn btn-small btn-ghost" href="erlebnisse.html?konzert=${k.id}">Fan-Erlebnisse</a></td>
    </tr>`).join('')}</tbody></table></div>`;
}

function tvTabelle(rows, vergangen) {
  if (!rows.length) return `<p class="meta">${vergangen ? 'Noch keine vergangenen TV-Termine.' : 'Aktuell sind keine TV-Termine eingetragen.'}</p>`;
  return `<div class="table-wrap"><table class="termin-tabelle tv">
    <thead><tr><th>Datum</th><th>Uhrzeit</th><th>Sender</th><th>Show / Sendung</th><th>Art</th><th>Hinweis</th><th><span class="sr">Mediathek</span></th></tr></thead>
    <tbody>${rows.map(t => `<tr${t.datum === heute ? ' class="heute"' : ''}>
      <td>${datum(t.datum)}${t.datum === heute ? ' <span class="art-badge tv">HEUTE</span>' : ''}</td>
      <td>${esc(t.uhrzeit ? t.uhrzeit + ' Uhr' : '–')}</td>
      <td><span class="sender">${esc(t.sender)}</span></td>
      <td class="wrap"><strong>${esc(t.sendung)}</strong></td>
      <td>${t.art ? `<span class="art-pill">${esc(t.art)}</span>` : ''}</td>
      <td class="wrap">${esc(t.hinweis || '')}</td>
      <td class="aktionen">${link(t.mediathek_url, 'Mediathek', 'btn btn-small btn-ghost')}</td>
    </tr>`).join('')}</tbody></table></div>`;
}

if (configured) {
  const [live, tv] = await Promise.all([
    supabase.from('konzerte').select('*').order('datum').order('uhrzeit'),
    supabase.from('tv_termine').select('*').order('datum').order('uhrzeit'),
  ]);
  if (live.error) $('live-kommend').innerHTML = msgHtml(live.error.message, 'error');
  if (tv.error) $('tv-kommend').innerHTML = msgHtml(tv.error.message, 'error');

  const teile = (rows = []) => [rows.filter(r => r.datum >= heute), rows.filter(r => r.datum < heute).reverse()];
  const [lk, lv] = teile(live.data || []);
  const [tk, tvv] = teile(tv.data || []);

  $('live-kommend').innerHTML = liveTabelle(lk, false);
  $('live-vergangen').innerHTML = liveTabelle(lv, true);
  $('tv-kommend').innerHTML = tvTabelle(tk, false);
  $('tv-vergangen').innerHTML = tvTabelle(tvv, true);
  $('anzahl-live').textContent = lk.length;
  $('anzahl-tv').textContent = tk.length;
  $('live-vergangen-titel').textContent = `Vergangene Live-Termine (${lv.length})`;
  $('tv-vergangen-titel').textContent = `Vergangene TV-Termine (${tvv.length})`;
}
