import { supabase, initLayout, configured, getUser, getProfile, esc, fmtDate, nl2p, msgHtml } from '../app.js';

// Zeitpunkt des letzten Besuchs merken, bevor der Gästebuch-Hinweis ihn auf „jetzt“ setzt
let zuletzt = null;
try { zuletzt = localStorage.getItem('fanwelt-gb-gelesen'); } catch {}

await initLayout({ requireLogin: true });

const formWrap = document.getElementById('form-wrap');
const liste = document.getElementById('liste');
const [user, profile] = await Promise.all([getUser(), getProfile()]);

async function laden() {
  if (!configured) return;
  const { data, error } = await supabase.from('gaestebuch')
    .select('id,nachricht,created_at,user_id,profiles(username)')
    .eq('sichtbar', true).order('created_at', { ascending: false }).limit(100);
  if (error) { liste.innerHTML = msgHtml(error.message, 'error'); return; }
  const istNeu = g => zuletzt && user && g.user_id !== user.id && g.created_at > zuletzt;
  liste.innerHTML = data.length ? data.map(g => `<article class="card pad${istNeu(g) ? ' gb-neu' : ''}">
      <p class="meta">${istNeu(g) ? '<span class="gb-neu-label">Neu</span> ' : ''}<strong>${esc(g.profiles?.username || 'Fan')}</strong> · ${fmtDate(g.created_at, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
      ${nl2p(g.nachricht)}
      ${user && (g.user_id === user.id || profile?.is_admin) ? `<button class="btn btn-small btn-danger" data-del="${g.id}">Löschen</button>` : ''}
    </article>`).join('')
    : '<p class="meta">Noch keine Einträge – schreib den ersten!</p>';
}

liste.addEventListener('click', async e => {
  const id = e.target.closest('[data-del]')?.dataset.del;
  if (!id || !confirm('Eintrag wirklich löschen?')) return;
  const { error } = await supabase.from('gaestebuch').delete().eq('id', id);
  if (error) alert(error.message);
  laden();
});

if (!user) {
  formWrap.innerHTML = `<div class="card cta"><p style="margin:0"><a href="login.html?next=gaestebuch.html">Melde dich an</a>, um ins Gästebuch zu schreiben.</p></div>`;
} else {
  formWrap.innerHTML = `<form class="card form" id="gb-form">
    <div class="field"><label for="gb_text">Deine Nachricht</label>
      <textarea id="gb_text" name="nachricht" rows="4" required minlength="2" maxlength="2000" placeholder="Liebe Grüße an alle Fans …"></textarea></div>
    <div class="actions"><button class="btn" type="submit">Eintragen</button></div>
    <div class="msg"></div>
  </form>`;
  const form = document.getElementById('gb-form');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const { error } = await supabase.from('gaestebuch').insert({ nachricht: form.elements['nachricht'].value.trim() });
    form.querySelector('.msg').innerHTML = error ? msgHtml(error.message, 'error') : msgHtml('Danke für deinen Eintrag!', 'ok');
    if (!error) { form.reset(); laden(); window.dispatchEvent(new Event('fanwelt:aktion')); }
  });
}

// Neuer Eintrag, während man im Gästebuch ist → Liste aktualisieren
window.addEventListener('fanwelt:gaestebuch-neu', () => laden());

const stil = document.createElement('style');
stil.textContent = `.gb-neu{box-shadow:0 0 0 2px #b8892c inset}
.gb-neu-label{display:inline-block;background:#b8892c;color:#fff;font-size:.72em;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:.15em .55em;border-radius:999px;vertical-align:.1em}`;
document.head.append(stil);

laden();
