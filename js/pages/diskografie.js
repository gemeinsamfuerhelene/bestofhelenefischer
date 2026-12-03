import { supabase, initLayout, configured, esc, fmtDate, safeUrl, nl2p, msgHtml } from '../app.js';

await initLayout({ requireLogin: true });

let daten = [], aktiv = '';
const STUFEN = ['Diamant', 'Platin', 'Gold'];

function awards(liste = []) {
  // Zusammenfassen pro Land + Stufe, z. B. "DE: 3× Platin"
  const sum = {};
  for (const a of liste) { const k = `${a.land}|${a.stufe}`; sum[k] = (sum[k] || 0) + a.anzahl; }
  return Object.entries(sum)
    .sort((a, b) => STUFEN.indexOf(a[0].split('|')[1]) - STUFEN.indexOf(b[0].split('|')[1]))
    .map(([k, n]) => { const [land, stufe] = k.split('|'); return `<span class="award ${stufe.toLowerCase()}">${esc(land)}: ${n > 1 ? n + '× ' : ''}${stufe}</span>`; })
    .join('');
}

function card(r) {
  const cover = safeUrl(r.cover_url);
  const tracks = (r.trackliste || '').split('\n').map(t => t.trim()).filter(Boolean);
  return `<article class="card release">
    ${cover ? `<img class="cover" src="${esc(cover)}" alt="Cover: ${esc(r.titel)}" loading="lazy">` : '<div class="cover-placeholder">♪</div>'}
    <div class="card-body">
      <h3>${esc(r.titel)}</h3>
      <p class="meta">${[r.typ, r.erscheinungsdatum && fmtDate(r.erscheinungsdatum), r.label].filter(Boolean).map(esc).join(' · ')}</p>
      <div>${awards(r.auszeichnungen)}</div>
      ${r.beschreibung || tracks.length ? `<details><summary>Details${tracks.length ? ` &amp; Trackliste (${tracks.length})` : ''}</summary>
        ${r.beschreibung ? nl2p(r.beschreibung) : ''}
        ${tracks.length ? `<ol>${tracks.map(t => `<li>${esc(t)}</li>`).join('')}</ol>` : ''}
      </details>` : ''}
    </div></article>`;
}

function anzeigen() {
  const rows = daten.filter(r => !aktiv || r.typ === aktiv);
  document.getElementById('liste').innerHTML = rows.length ? rows.map(card).join('')
    : '<p class="meta">Noch keine Veröffentlichungen eingetragen.</p>';
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.typ === aktiv));
}

if (configured) {
  const { data, error } = await supabase.from('releases').select('*, auszeichnungen(land,stufe,anzahl)')
    .order('erscheinungsdatum', { ascending: false, nullsFirst: false });
  if (error) document.getElementById('liste').innerHTML = msgHtml(error.message, 'error');
  daten = data || [];
  const typen = [...new Set(daten.map(r => r.typ))];
  const chips = document.getElementById('chips');
  chips.innerHTML = `<button class="chip" data-typ="">Alle</button>` + typen.map(t => `<button class="chip" data-typ="${esc(t)}">${esc(t)}</button>`).join('');
  chips.addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) { aktiv = c.dataset.typ; anzeigen(); } });
  anzeigen();
}
