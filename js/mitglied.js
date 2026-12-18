// Profil eines Mitglieds als Fenster (z. B. per Klick auf den Namen im Fan-Chat).
// Zeigt nur, was das Mitglied selbst freigegeben hat – das entscheidet der Server.
import { supabase, esc, fmtDate } from './app.js';

let dlg;
function fenster() {
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.className = 'mg-dialog';
  dlg.setAttribute('aria-label', 'Mitgliederprofil');
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.closest('[data-zu]')) dlg.close();
    const tab = e.target.closest('[data-liste]');
    if (tab) {
      dlg.querySelectorAll('[data-liste]').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
      dlg.querySelectorAll('.mg-liste').forEach((l, i) => { l.hidden = String(i) !== tab.dataset.liste; });
    }
  });
  document.body.append(dlg);
  return dlg;
}

const STERN = n => n ? `<span class="mg-sterne" aria-label="${n} von 5 Sternen">${'★'.repeat(n)}<span>${'★'.repeat(5 - n)}</span></span>` : '';

function listeHtml(r, i) {
  const plaetze = (r.plaetze || []).map((s, k) => [k + 1, s]).filter(([, s]) => s);
  return `<div class="mg-liste"${i ? ' hidden' : ''}>
    ${STERN(Number(r.sterne) || 0)}
    ${plaetze.length ? `<ol class="mg-top">${plaetze.map(([n, s]) => `<li class="${n <= 3 ? 'mg-podest' : ''}"><span>${n}</span>${esc(s)}</li>`).join('')}</ol>`
                     : '<p class="meta">Diese Liste ist noch leer.</p>'}
    ${r.text ? `<blockquote class="mg-zitat">„${esc(r.text)}“</blockquote>` : ''}
  </div>`;
}

export async function zeigeMitglied(id) {
  const d = fenster();
  d.innerHTML = '<div class="mg-inhalt"><p class="meta">Lädt …</p></div>';
  if (!d.open) d.showModal();
  const { data: m, error } = await supabase.rpc('mitglied_profil', { p_id: id });
  if (error || !m) {
    d.innerHTML = `<div class="mg-inhalt"><button class="mg-zu" type="button" data-zu aria-label="Schließen">×</button>
      <p>${error && /mitglied_profil/.test(error.message || '') ? 'Profile sind gleich verfügbar – das Team richtet sie gerade ein.' : 'Dieses Profil konnte nicht geladen werden.'}</p></div>`;
    return;
  }
  m.username = m.username || 'Fan';
  const listen = (m.rankings || []).filter(r => r.album !== 'Alle Studioalben');
  const nichts = !m.lieblingssong && !m.bio && !m.instagram && !m.seit && !m.erlebnisse && !listen.length;
  const ig = m.instagram ? m.instagram.slice(1) : '';
  d.innerHTML = `<div class="mg-inhalt">
    <button class="mg-zu" type="button" data-zu aria-label="Schließen">×</button>
    <header class="mg-kopf">
      <span class="mg-avatar" aria-hidden="true">${esc((m.username || '?').slice(0, 1).toUpperCase())}</span>
      <div>
        <h2>${esc(m.username)}${m.team ? ' <span class="chat-team">Team</span>' : ''}${m.geburtstag ? ' <span class="chat-team geb-badge" title="Hat heute Geburtstag!">🎂 Geburtstag</span>' : ''}</h2>
        ${m.geburtstag ? '<p class="geb-hinweis">🎂 Heute ist ein besonderer Tag – <a href="chat.html">gratuliere im Fan-Chat!</a></p>' : ''}
        ${m.seit ? `<p class="meta">Mitglied seit ${fmtDate(m.seit)}</p>` : ''}
        ${ig ? `<a class="mg-insta" href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener noreferrer nofollow">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor"/></svg>
          ${esc(m.instagram)}</a>` : ''}
      </div>
    </header>
    <p class="mg-ganz"><a href="mitglied.html?id=${encodeURIComponent(m.id)}">Ganzen Steckbrief ansehen →</a></p>
    ${m.eigenes ? '<p class="mg-hinweis">So sehen andere Mitglieder dein Profil. Ändern kannst du das unter <a href="profil.html">Profil &amp; Einstellungen</a>.</p>' : ''}
    ${m.lieblingssong ? `<p class="mg-song"><span class="eyebrow">Lieblingssong</span>${esc(m.lieblingssong)}</p>` : ''}
    ${m.bio ? `<p class="mg-bio">${esc(m.bio).replace(/\n/g, '<br>')}</p>` : ''}
    ${listen.length ? `<section class="mg-block"><h3>Top-Listen</h3>
      ${listen.length > 1 ? `<div class="mg-tabs" role="tablist">${listen.map((r, i) => `<button type="button" role="tab" data-liste="${i}" aria-selected="${!i}">${esc(r.album)}</button>`).join('')}</div>`
                          : `<p class="mg-album">${esc(listen[0].album)}</p>`}
      ${listen.map(listeHtml).join('')}
    </section>` : ''}
    ${m.erlebnisse?.length ? `<section class="mg-block"><h3>Fan-Erlebnisse</h3><ul class="mg-erlebnisse">
      ${m.erlebnisse.map(b => `<li><a href="erlebnisse.html#bericht-${b.id}">${esc(b.titel)}</a> <span class="meta">${[b.stadt, b.datum && fmtDate(b.datum)].filter(Boolean).map(esc).join(' · ')}</span></li>`).join('')}
    </ul></section>` : ''}
    ${nichts ? `<p class="meta mg-leer">${m.eigenes ? 'Du hast noch nichts freigegeben.' : `${esc(m.username)} hat noch nichts auf dem Profil freigegeben.`}</p>` : ''}
  </div>`;
}
