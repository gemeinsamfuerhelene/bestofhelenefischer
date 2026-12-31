// Steckbrief eines Mitglieds: mitglied.html?nr=0001 (oder ?id=…)
// Zeigt nur, was das Mitglied selbst freigegeben hat – das entscheidet der Server.
import { supabase, initLayout, esc, fmtDate, msgHtml, sammelEreignis, klappbar, getProfile } from '../app.js';
import { rahmenAttr, titelHtml } from '../pass-rahmen.js';
import { avatarAttr, avatarInnen } from '../avatar.js';
import { karteHtml } from '../sammelkarte.js';

const root = document.getElementById('mitglied');
await initLayout({ requireLogin: true });

const q = new URLSearchParams(location.search);
const nrParam = Number(String(q.get('nr') || '').replace(/^#/, '')) || null;
const { data: m, error } = await supabase.rpc('mitglied_steckbrief', { p_id: q.get('id') || null, p_nr: nrParam });
if (error || !m) {
  root.innerHTML = `<p><a href="mitglieder.html">← Alle Mitglieder</a></p><h1>Steckbrief</h1>
    ${msgHtml(error ? 'Der Steckbrief konnte nicht geladen werden – bitte versuche es gleich noch einmal.' : 'Dieses Mitglied gibt es nicht (mehr) in der Mitgliederliste.', 'warn')}`;
  throw error || new Error('nicht gefunden');
}
document.title = `${m.username || 'Fan'} · Steckbrief · Helene Fischer Fanwelt`;
if (!m.eigenes && m.nummer) sammelEreignis('steckbrief', m.nummer);   // Sammelalbum: Fans kennenlernen

const nr = n => '#' + String(n).padStart(4, '0');
const ig = m.instagram ? m.instagram.slice(1) : '';
const block = (titel, inhalt) => inhalt ? `<section class="card sb-zeige"><h2>${titel}</h2>${inhalt}</section>` : '';
const zeile = (l, w) => w ? `<div class="sb-zeile"><span>${l}</span><strong>${esc(w)}</strong></div>` : '';

const songs = m.lieblingssongs?.length ? `<ul class="sb-songliste">${m.lieblingssongs.map(s => `<li><span>${esc(s.album)}</span><strong>${esc(s.song)}</strong></li>`).join('')}</ul>` : '';
const fan = m.fan ? zeile('Fan seit', m.fan.seit) + zeile('Lieblingsalbum', m.fan.album) + zeile('Lieblings-Ära', m.fan.aera) : '';
const konzerte = m.konzerte ? zeile('Erstes Konzert', m.konzerte.erstes) + zeile('Lieblingskonzert', m.konzerte.liebstes)
  + (m.konzerte.moment ? `<blockquote class="sb-moment"><span class="eyebrow">Mein schönster Helene-Moment</span>${esc(m.konzerte.moment).replace(/\n/g, '<br>')}</blockquote>` : '') : '';
const sa = m.sammelalbum;
const sammel = sa ? `<div class="sb-sa-zahlen"><div><strong>${Number(sa.punkte).toLocaleString('de-DE')}</strong><span>Punkte</span></div>
    <div><strong>${sa.karten}<small> / ${sa.gesamt}</small></strong><span>Karten</span></div></div>
    ${sa.vitrine?.length ? `<p class="eyebrow">Die schönsten Karten</p><div class="sb-vitrine">${sa.vitrine.map(k => karteHtml(k)).join('')}</div>` : ''}` : '';
m.rankings = (m.rankings || []).filter(r => r.album !== 'Alle Studioalben');
const listen = m.rankings?.length ? `<div class="sb-listen">${m.rankings.map(r => `<div class="sb-liste"><h3>${esc(r.album)}</h3><ol>
    ${(r.plaetze || []).slice(0, 5).map(s => s ? `<li>${esc(s)}</li>` : '').join('')}</ol></div>`).join('')}</div>` : '';
const erlebnisse = m.erlebnisse?.length ? `<ul class="mg-erlebnisse">${m.erlebnisse.map(b => `<li><a href="erlebnisse.html#bericht-${b.id}">${esc(b.titel)}</a> <span class="meta">${[b.stadt, b.datum && fmtDate(b.datum)].filter(Boolean).map(esc).join(' · ')}</span></li>`).join('')}</ul>` : '';
const allgemein = (m.lieblingssong ? zeile('Lieblingssong', m.lieblingssong) : '') + (m.bio ? `<p class="sb-bio">${esc(m.bio).replace(/\n/g, '<br>')}</p>` : '');
const nichts = !allgemein && !songs && !fan && !konzerte && !sammel && !listen && !erlebnisse;

root.innerHTML = `
  <p class="sb-zurueck"><a href="mitglieder.html">← Alle Mitglieder</a></p>
  <header class="sb-pass">
    <span class="sb-avatar" aria-hidden="true"${avatarAttr(m)}>${avatarInnen(m.username, m?.avatar_symbol)}</span>
    <div class="sb-pass-text">
      <p class="eyebrow">Fanpass ${m.nummer ? nr(m.nummer) : ''}</p>
      <h1>${esc(m.username || 'Fan')}${m.team ? ' <span class="chat-team">Team</span>' : ''}${m.autor ? ' ' : ''}${m.autor ? '<span class="chat-team chat-autor">✒️ Autor/in</span>' : ''}</h1>
      ${titelHtml(m.pass_titel)}
      ${m.seit ? `<p class="meta">Mitglied seit ${fmtDate(m.seit)}</p>` : ''}
      ${ig ? `<a class="mg-insta" href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener noreferrer nofollow">${esc(m.instagram)}</a>` : ''}
    </div>
  </header>
  ${!m.eigenes && m.id ? '<div class="sb-kontakt" id="sb-kontakt"></div>' : ''}
  ${m.eigenes ? `<p class="mg-hinweis">So sehen andere Mitglieder deinen Steckbrief. <a href="profil.html#steckbrief">Steckbrief bearbeiten →</a></p>` : ''}
  <div class="sb-raster">
    ${block('Über mich', allgemein)}
    ${block('🎵 Lieblingssongs je Album', songs)}
    ${block('💖 Als Fan', fan)}
    ${block('🎤 Konzerte & Momente', konzerte)}
    ${block('✨ Sammelalbum', sammel)}
    ${block('🏆 Top-Listen', listen)}
    ${block('📸 Fan-Erlebnisse', erlebnisse)}
  </div>
  ${nichts ? `<p class="meta mg-leer">${m.eigenes ? 'Du hast noch nichts freigegeben. Im <a href="profil.html#steckbrief">Profil</a> kannst du deinen Steckbrief ausfüllen und selbst entscheiden, was andere sehen.' : `${esc(m.username || 'Dieses Mitglied')} hat noch nichts im Steckbrief freigegeben.`}</p>` : ''}`;
klappbar(root.querySelectorAll('.sb-zeige'), 'h2', { offen: 1 });   // Handy: erster Abschnitt offen, Rest antippen

// ✉️ Freundschaft & Postfach (update-159)
const kBox = document.getElementById('sb-kontakt');
async function kontaktZeigen() {
  if (!kBox) return;
  const [{ data: st, error }, ich] = await Promise.all([supabase.rpc('kontakt_status', { p_partner: m.id }), getProfile()]);
  if (error) { kBox.remove(); return; }   // Postfach noch nicht eingerichtet
  const schreiben = `<a class="btn btn-small" href="postfach.html?mit=${encodeURIComponent(m.id)}">✉️ Nachricht schreiben</a>`;
  const team = ich?.is_admin || m.team;
  const name = esc(m.username || 'diesem Fan');
  kBox.innerHTML = st === 'freund' ? `${schreiben}<span class="meta">🤝 Ihr seid befreundet</span>`
    : st === 'gesendet' ? `${team ? schreiben : ''}<span class="meta">⏳ Freundschaftsanfrage gesendet – ${name} muss sie noch annehmen</span>`
    : st === 'erhalten' ? `<button class="btn btn-small" data-k="annehmen">🤝 Freundschaftsanfrage annehmen</button>${team ? schreiben : ''}`
    : st === 'blockiert' ? `<span class="meta">🚫 Du hast ${name} blockiert. Aufheben kannst du das im <a href="postfach.html?mit=${encodeURIComponent(m.id)}">Postfach</a>.</span>`
    : `${team ? schreiben : ''}<button class="btn btn-small${team ? ' btn-ghost' : ''}" data-k="anfragen">🤝 Freundschaftsanfrage</button>
       ${team ? '' : `<span class="meta">Seid ihr befreundet, könnt ihr euch im Postfach privat schreiben.</span>`}`;
}
kBox?.addEventListener('click', async e => {
  const b = e.target.closest('[data-k]'); if (!b) return;
  b.disabled = true;
  const { error } = b.dataset.k === 'annehmen'
    ? await supabase.rpc('kontakt_antworten', { p_von: m.id, p_annehmen: true })
    : await supabase.rpc('kontakt_anfragen', { p_an: m.id });
  if (error) { alert((error.message || 'Das hat nicht geklappt.').replace(/^.*?ERROR:\s*/, '')); b.disabled = false; return; }
  window.dispatchEvent(new Event('fanwelt:postfach'));
  kontaktZeigen();
});
kontaktZeigen();
