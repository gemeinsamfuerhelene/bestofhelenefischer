import { supabase, initLayout, configured, getUser, getProfile, esc, fmtDate, nl2p, msgHtml } from '../app.js';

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
  liste.innerHTML = data.length ? data.map(g => `<article class="card pad">
      <p class="meta"><strong>${esc(g.profiles?.username || 'Fan')}</strong> · ${fmtDate(g.created_at, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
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

laden();
