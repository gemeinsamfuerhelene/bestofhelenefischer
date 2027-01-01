// 🗳️ Für Helene abstimmen – externe Votings (update-163), bewusst ohne Belohnung
import { supabase, initLayout, esc, msgHtml, safeUrl } from '../app.js';

const el = document.getElementById('fh-liste');
await initLayout({ requireLogin: true });

const RH = { einmal: 'Einmal abstimmen', taeglich: 'Jeden Tag abstimmen', woechentlich: 'Einmal pro Woche abstimmen' };
const datum = d => new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' });
const rest = d => { const t = Math.ceil((new Date(d) - Date.now()) / 864e5); return t <= 0 ? 'endet heute' : t === 1 ? 'noch 1 Tag' : `noch ${t} Tage`; };

function zeigen(liste) {
  if (!liste.length) { el.innerHTML = msgHtml('Gerade läuft keine externe Abstimmung für Helene. Schau bald wieder vorbei – oder schick uns einen Tipp über das Postfach! 💌', 'info'); return; }
  el.innerHTML = liste.map(v => {
    const url = safeUrl(v.url);
    const erledigt = v.rhythmus === 'taeglich' ? v.ich_heute : v.rhythmus === 'woechentlich' ? v.ich_woche : v.ich_jemals;
    const zaehler = v.rhythmus === 'taeglich' ? `${v.fans_heute} ${v.fans_heute === 1 ? 'Fan hat' : 'Fans haben'} heute mitgemacht` : `${v.fans_gesamt} ${v.fans_gesamt === 1 ? 'Fan hat' : 'Fans haben'} mitgemacht`;
    return `<article class="fh-karte card${v.aktiv ? '' : ' fh-aus'}">
      <div class="fh-kopf"><span class="fh-icon" aria-hidden="true">🗳️</span><div>
        <h2>${esc(v.titel)}</h2>${v.veranstalter ? `<p class="meta">${esc(v.veranstalter)}</p>` : ''}</div></div>
      ${v.beschreibung ? `<p>${esc(v.beschreibung)}</p>` : ''}
      <p class="fh-fakten"><span>🔁 ${RH[v.rhythmus] || ''}</span>${v.ende_am ? `<span>⏳ bis ${datum(v.ende_am)} · ${rest(v.ende_am)}</span>` : ''}<span>💛 ${zaehler}</span></p>
      <div class="fh-knoepfe">
        ${url ? `<a class="btn" href="${esc(url)}" target="_blank" rel="noopener">Zur Abstimmung ↗</a>` : ''}
        ${erledigt ? `<span class="fh-ok">✓ ${v.rhythmus === 'taeglich' ? 'Heute' : ''} abgestimmt – danke!</span>` : `<button class="btn btn-ghost" type="button" data-mit="${v.id}">Ich habe abgestimmt</button>`}
      </div>
      ${v.aktiv ? '' : '<p class="meta">👀 Nur für das Team sichtbar (ausgeschaltet)</p>'}
    </article>`;
  }).join('');
}

async function laden() {
  const { data, error } = await supabase.rpc('externe_votings_liste');
  if (error) { el.innerHTML = msgHtml(/externe_votings_liste/.test(error.message || '') ? 'Diese Seite wird gerade eingerichtet – schau gleich noch einmal vorbei.' : 'Das hat nicht geklappt – bitte lade die Seite neu.', 'warn'); return; }
  zeigen(data || []);
}

el.addEventListener('click', async e => {
  const b = e.target.closest('[data-mit]'); if (!b) return;
  b.disabled = true;
  const { data, error } = await supabase.rpc('externe_voting_mitgemacht', { p_id: Number(b.dataset.mit) });
  if (error) { alert((error.message || '').replace(/^.*?ERROR:\s*/, '') || 'Das hat nicht geklappt.'); b.disabled = false; return; }
  zeigen(data || []);
});

await laden();
