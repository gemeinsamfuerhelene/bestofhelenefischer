// ✉️ Postfach – private Nachrichten (update-159)
// Team ↔ alle, Fans untereinander nach angenommener Freundschaftsanfrage. Alles über Server-Funktionen.
import { supabase, initLayout, esc, msgHtml } from '../app.js';
import { avatarAttr, avatarInnen } from '../avatar.js';

const listeEl = document.getElementById('pf-liste');
const gesEl = document.getElementById('pf-gespraech');
const pfEl = document.getElementById('pf');
await initLayout({ requireLogin: true });

let daten = null, offen = null, laeuft = false;
const q = new URLSearchParams(location.search);
const zeit = d => {
  const x = new Date(d), heute = new Date();
  const tag = v => v.toLocaleDateString('de-DE', { timeZone: 'Europe/Berlin' });
  return tag(x) === tag(heute) ? x.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })
    : x.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' });
};
const av = p => `<span class="pf-av" aria-hidden="true"${avatarAttr(p)}>${avatarInnen(p.username, p.avatar_symbol)}</span>`;
const fehler = e => (e?.message || 'Das hat nicht geklappt – bitte versuche es gleich noch einmal.').replace(/^.*?ERROR:\s*/, '');

async function laden() {
  const { data, error } = await supabase.rpc('postfach_uebersicht');
  if (error) { listeEl.innerHTML = msgHtml(/postfach_uebersicht/.test(error.message || '') ? 'Das Postfach wird gerade eingerichtet – schau gleich noch einmal vorbei.' : fehler(error), 'warn'); return; }
  daten = data; listeZeigen();
}

function listeZeigen() {
  const d = daten; if (!d) return;
  const team = d.team && !d.ich_team && !d.gespraeche.some(g => g.id === d.team.id);
  listeEl.innerHTML = `
    ${d.anfragen.length ? `<div class="pf-anfragen"><p class="pf-titel">🤝 Freundschaftsanfragen</p>${d.anfragen.map(a => `
      <div class="pf-anfrage">${av(a)}<span><strong>${esc(a.username)}</strong><small>möchte mit dir befreundet sein</small></span>
        <span class="pf-anfrage-knoepfe"><button class="btn btn-small" data-ja="${a.id}">Annehmen</button><button class="btn btn-small btn-ghost" data-nein="${a.id}">Ablehnen</button></span></div>`).join('')}</div>` : ''}
    ${team ? `<button class="pf-eintrag pf-team-neu" data-partner="${d.team.id}" type="button"><span class="pf-av pf-av-team" aria-hidden="true">✦</span>
        <span class="pf-eintrag-text"><strong>Team Fanwelt</strong><small>Schreib uns – wir antworten so schnell wie möglich</small></span></button>` : ''}
    <p class="pf-titel">💬 Gespräche</p>
    ${d.gespraeche.length ? d.gespraeche.map(g => `
      <button class="pf-eintrag${offen === g.id ? ' aktiv' : ''}${g.ungelesen ? ' neu' : ''}" data-partner="${g.id}" type="button">
        ${g.team ? '<span class="pf-av pf-av-team" aria-hidden="true">✦</span>' : av(g)}
        <span class="pf-eintrag-text"><strong>${esc(g.team && !d.ich_team ? 'Team Fanwelt' : g.username || 'Fan')}${g.team && !d.ich_team ? ' <span class="chat-team">Team</span>' : ''}</strong>
          <small>${g.letzte_text ? (g.letzte_von_mir ? 'Du: ' : '') + esc(g.letzte_text.slice(0, 60)) : (g.freund ? 'Ihr seid befreundet – schreib als Erstes!' : '')}</small></span>
        <span class="pf-eintrag-meta">${g.letzte_zeit ? `<time>${zeit(g.letzte_zeit)}</time>` : ''}${g.ungelesen ? `<b class="pf-zahl">${g.ungelesen}</b>` : ''}</span>
      </button>`).join('') : `<p class="meta pf-hinweis">Noch keine Gespräche. Schick Fans über ihren <a href="mitglieder.html">Steckbrief</a> eine Freundschaftsanfrage.</p>`}
    ${d.gesendet.length ? `<p class="meta pf-hinweis">Wartet auf Antwort: ${d.gesendet.map(g => esc(g.username)).join(', ')}</p>` : ''}`;
}

listeEl.addEventListener('click', async e => {
  const ja = e.target.closest('[data-ja]'), nein = e.target.closest('[data-nein]'), p = e.target.closest('[data-partner]');
  if (ja || nein) {
    const id = (ja || nein).dataset.ja || (ja || nein).dataset.nein;
    const { error } = await supabase.rpc('kontakt_antworten', { p_von: id, p_annehmen: !!ja });
    if (error) alert(fehler(error));
    await laden(); if (ja) oeffnen(id); return;
  }
  if (p) oeffnen(p.dataset.partner);
});

async function oeffnen(partner, still = false) {
  offen = partner; pfEl.classList.add('pf-offen');
  history.replaceState(null, '', '?mit=' + partner);
  const { data, error } = await supabase.rpc('postfach_verlauf', { p_partner: partner, p_vor: null });
  if (error) { gesEl.innerHTML = msgHtml(fehler(error), 'warn'); return; }
  const p = data.partner || {}, d = daten || {};
  const name = p.team && !d.ich_team ? 'Team Fanwelt' : (p.username || 'Fan');
  const altEntwurf = gesEl.querySelector('textarea')?.value || '';
  const warUnten = !still || (() => { const l = gesEl.querySelector('.pf-verlauf'); return !l || l.scrollHeight - l.scrollTop - l.clientHeight < 80; })();
  gesEl.innerHTML = `
    <header class="pf-g-kopf">
      <button class="pf-zurueck" type="button" aria-label="Zurück zur Liste">←</button>
      ${p.team && !d.ich_team ? '<span class="pf-av pf-av-team" aria-hidden="true">✦</span>' : av(p)}
      <div><strong>${esc(name)}</strong>${p.nummer && !(p.team && !d.ich_team) ? `<small><a href="mitglied.html?nr=${Number(p.nummer)}">Steckbrief #${String(p.nummer).padStart(4, '0')}</a></small>` : ''}</div>
      ${!p.team ? `<details class="pf-mehr"><summary aria-label="Mehr">⋯</summary><div>
        ${data.blockiert ? '<button type="button" data-entblocken>Blockierung aufheben</button>' : '<button type="button" data-blocken>🚫 Blockieren</button>'}
        ${data.freund ? '<button type="button" data-entfreunden>Freundschaft beenden</button>' : ''}
        <button type="button" data-ausblenden>Gespräch für mich ausblenden</button></div></details>` : ''}
    </header>
    <div class="pf-verlauf">${data.nachrichten.length ? data.nachrichten.map(n => `
      <div class="pf-msg${n.von_mir ? ' ich' : ''}" data-id="${n.id}"><p>${esc(n.text).replace(/\n/g, '<br>')}</p>
        <span class="pf-msg-meta"><time>${zeit(n.created_at)}</time>${n.von_mir ? (n.gelesen ? ' · gelesen' : '') : ` · <button type="button" class="pf-melden" data-melden="${n.id}">melden</button>`}</span></div>`).join('')
      : `<p class="meta pf-start">${p.team && !d.ich_team ? 'Schreib dem Team – wir melden uns so schnell wie möglich. 💛' : 'Noch keine Nachrichten. Sag Hallo! 👋'}</p>`}</div>
    ${data.darf ? `<form class="pf-form"><label class="sr-only" for="pf-text">Nachricht</label>
        <textarea id="pf-text" rows="2" maxlength="2000" enterkeyhint="enter" placeholder="Deine Nachricht …"></textarea>
        <button class="btn" type="submit">Absenden</button></form><p class="msg pf-msg-fehler" aria-live="polite"></p>`
      : `<p class="meta pf-gesperrt">${esc(data.grund || 'Ihr könnt euch gerade nicht schreiben.')}</p>`}`;
  const ta = gesEl.querySelector('textarea'); if (ta && altEntwurf) ta.value = altEntwurf;
  const verlauf = gesEl.querySelector('.pf-verlauf'); if (warUnten) verlauf.scrollTop = verlauf.scrollHeight;
  listeEl.querySelectorAll('.pf-eintrag').forEach(b => b.classList.toggle('aktiv', b.dataset.partner === partner));
  if (!still) { await laden(); window.dispatchEvent(new Event('fanwelt:postfach')); }
}

gesEl.addEventListener('submit', async e => {
  e.preventDefault(); if (laeuft) return;
  const ta = gesEl.querySelector('textarea'), text = ta.value.trim(), m = gesEl.querySelector('.pf-msg-fehler');
  if (!text) return;
  laeuft = true; gesEl.querySelector('.pf-form button').disabled = true;
  const { error } = await supabase.rpc('postfach_senden', { p_an: offen, p_text: text });
  laeuft = false;
  if (error) { m.textContent = fehler(error); m.className = 'msg pf-msg-fehler warn'; gesEl.querySelector('.pf-form button').disabled = false; return; }
  ta.value = ''; await oeffnen(offen);
});

gesEl.addEventListener('click', async e => {
  if (e.target.closest('.pf-zurueck')) { pfEl.classList.remove('pf-offen'); offen = null; history.replaceState(null, '', location.pathname); listeZeigen(); return; }
  const mel = e.target.closest('[data-melden]');
  if (mel) {
    const grund = prompt('Warum meldest du diese Nachricht? (Nur das Team sieht deine Meldung und dieses Gespräch.)');
    if (grund === null) return;
    const { error } = await supabase.rpc('postfach_melden', { p_nachricht: Number(mel.dataset.melden), p_grund: grund });
    alert(error ? fehler(error) : 'Danke – das Team schaut sich das an. Du kannst die Person zusätzlich blockieren.');
    return;
  }
  let rpc = null, args = { p_partner: offen }, frage = '';
  if (e.target.closest('[data-blocken]')) { rpc = 'postfach_blockieren'; args.p_an = true; frage = 'Diese Person blockieren? Ihr könnt euch dann nicht mehr schreiben, die Freundschaft endet. Sie erfährt es nicht.'; }
  if (e.target.closest('[data-entblocken]')) { rpc = 'postfach_blockieren'; args.p_an = false; }
  if (e.target.closest('[data-entfreunden]')) { rpc = 'kontakt_entfernen'; frage = 'Freundschaft beenden? Danach könnt ihr euch nicht mehr schreiben.'; }
  if (e.target.closest('[data-ausblenden]')) { rpc = 'postfach_ausblenden'; frage = 'Gespräch für dich ausblenden? Die andere Person sieht es weiterhin.'; }
  if (!rpc || (frage && !confirm(frage))) return;
  const { error } = await supabase.rpc(rpc, args);
  if (error) { alert(fehler(error)); return; }
  if (rpc === 'postfach_ausblenden') { pfEl.classList.remove('pf-offen'); offen = null; gesEl.innerHTML = ''; await laden(); return; }
  await oeffnen(offen);
});

await laden();
const start = q.get('mit') || (q.get('team') !== null ? daten?.team?.id : null);
if (start) oeffnen(start);

// Neue Nachrichten: alle 15 Sekunden nachsehen, solange die Seite sichtbar ist
setInterval(async () => {
  if (document.hidden || laeuft) return;
  await laden();
  if (offen) oeffnen(offen, true);
}, 15000);
