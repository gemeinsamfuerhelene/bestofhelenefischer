// Mitgliederliste – nur für angemeldete Mitglieder. Name auf dem Fanpass + Nummer,
// alles andere zeigt jedes Mitglied selbst im Steckbrief frei.
import { supabase, initLayout, esc, msgHtml } from '../app.js';
import { rahmenAttr, titelHtml } from '../pass-rahmen.js';
import { avatarAttr, avatarInnen } from '../avatar.js';

const root = document.getElementById('mitglieder');
await initLayout({ requireLogin: true });

const nr = n => '#' + String(n).padStart(4, '0');
const { data, error } = await supabase.rpc('mitglieder_liste');
if (error || !Array.isArray(data)) {
  root.innerHTML = `<h1>Mitglieder</h1>${msgHtml('Die Mitgliederliste ist gleich für dich da – bitte versuche es in einem Moment noch einmal.', 'warn')}`;
  throw error || new Error('keine Daten');
}
const ich = data.find(m => m.eigenes);

root.innerHTML = `
  <header class="ml-kopf">
    <p class="eyebrow">Fans</p>
    <h1>Mitglieder</h1>
    <p class="ml-lead"><strong>${data.length}</strong> Fans gehören schon zur Fanwelt. Tippe auf ein Mitglied, um seinen Steckbrief zu sehen.</p>
    ${ich ? `<p class="meta">Du bist <a href="mitglied.html?nr=${ich.nummer}">${esc(ich.username || 'Fan')} ${nr(ich.nummer)}</a> · <a href="profil.html#steckbrief">Steckbrief bearbeiten</a></p>` : ''}
  </header>
  <div class="ml-filter">
    <input id="ml-suche" type="search" placeholder="Name oder Nummer suchen …" aria-label="Mitglied suchen" autocomplete="off">
    <label>Sortieren <select id="ml-sort"><option value="nr">Nach Nummer</option><option value="name">Nach Name</option></select></label>
  </div>
  <ul class="ml-raster" id="ml-raster"></ul>
  <p class="meta ml-leer" hidden>Niemand gefunden.</p>
  <p class="meta ml-fuss">Du möchtest nicht in der Liste stehen? Das kannst du in deinem <a href="profil.html#steckbrief">Profil</a> ausschalten. Gäste sehen diese Seite nie.</p>`;

const raster = document.getElementById('ml-raster');
function zeigen() {
  const q = document.getElementById('ml-suche').value.trim().toLowerCase().replace(/^#/, '');
  const sort = document.getElementById('ml-sort').value;
  const liste = data.filter(m => !q || (m.username || '').toLowerCase().includes(q) || String(m.nummer).padStart(4, '0').includes(q))
    .sort((a, b) => sort === 'name' ? (a.username || '').localeCompare(b.username || '', 'de') : a.nummer - b.nummer);
  raster.innerHTML = liste.map(m => `<li><a class="ml-karte${m.eigenes ? ' ml-ich' : ''}" href="mitglied.html?nr=${m.nummer}">
      <span class="ml-avatar" aria-hidden="true"${avatarAttr(m)}>${avatarInnen(m.username, m?.avatar_symbol)}</span>
      <span class="ml-name">${esc(m.username || 'Fan')}${m.team ? ' <span class="chat-team">Team</span>' : ''}${m.autor ? ' ' : ''}${m.autor ? '<span class="chat-team chat-autor">✒️ Autor/in</span>' : ''}${m.geburtstag ? ' <span class="chat-team geb-badge" title="Hat heute Geburtstag!">🎂 Geburtstag</span>' : ''}${m.eigenes ? ' <span class="ml-du">Du</span>' : ''}</span>${titelHtml(m.pass_titel)}
      <span class="ml-nr">${nr(m.nummer)}</span>
      ${m.karten != null ? `<span class="ml-karten">✦ ${m.karten} Karten</span>` : ''}
    </a></li>`).join('');
  root.querySelector('.ml-leer').hidden = liste.length > 0;
}
document.getElementById('ml-suche').addEventListener('input', zeigen);
document.getElementById('ml-sort').addEventListener('change', zeigen);
zeigen();
