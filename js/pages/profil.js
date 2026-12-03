import { supabase, initLayout, getUser, getProfile, esc, fmtDate, msgHtml, deleteBerichtBilder } from '../app.js';

await initLayout();

const user = await getUser();
if (!user) location.replace('login.html?next=profil.html');
else {
  const profile = (await getProfile()) || {};
  document.getElementById('profil').innerHTML = `
    <form class="card form" id="profil-form">
      <h2>Meine Angaben</h2>
      <div class="field"><label for="p_name">Benutzername</label><input id="p_name" name="username" minlength="2" maxlength="30" required value="${esc(profile.username)}"></div>
      <div class="field"><label for="p_song">Lieblingssong</label><input id="p_song" name="lieblingssong" maxlength="100" value="${esc(profile.lieblingssong)}"></div>
      <div class="field"><label for="p_bio">Über mich</label><textarea id="p_bio" name="bio" rows="4" maxlength="1000">${esc(profile.bio)}</textarea></div>
      <p class="meta">Angemeldet als ${esc(user.email)}</p>
      <div class="actions"><button class="btn" type="submit">Speichern</button></div>
      <div class="msg"></div>
    </form>
    <form class="card form" id="passwort">
      <h2>Passwort ändern</h2>
      <div class="field"><label for="p_pw">Neues Passwort <small>(mind. 8 Zeichen)</small></label><input id="p_pw" name="pw" type="password" minlength="8" autocomplete="new-password" required></div>
      <div class="actions"><button class="btn" type="submit">Passwort setzen</button></div>
      <div class="msg"></div>
    </form>`;

  const pf = document.getElementById('profil-form');
  pf.addEventListener('submit', async e => {
    e.preventDefault();
    const el = pf.elements;
    const { error } = await supabase.from('profiles').update({
      username: el['username'].value.trim(),
      lieblingssong: el['lieblingssong'].value.trim() || null,
      bio: el['bio'].value.trim() || null,
    }).eq('id', user.id);
    pf.querySelector('.msg').innerHTML = error
      ? msgHtml(error.code === '23505' ? 'Dieser Benutzername ist leider schon vergeben.' : error.message, 'error')
      : msgHtml('Gespeichert!', 'ok');
  });

  const pw = document.getElementById('passwort');
  pw.addEventListener('submit', async e => {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: pw.elements['pw'].value });
    pw.querySelector('.msg').innerHTML = error ? msgHtml(error.message, 'error') : msgHtml('Passwort geändert.', 'ok');
    if (!error) pw.reset();
  });

  const meine = document.getElementById('meine');
  async function laden() {
    const { data } = await supabase.from('konzert_berichte').select('id,titel,created_at,freigegeben')
      .eq('user_id', user.id).order('created_at', { ascending: false });
    meine.innerHTML = data?.length ? data.map(b => `<div class="admin-row">
        <div class="admin-row-main"><strong>${esc(b.titel)}</strong> <span class="meta">${fmtDate(b.created_at)}${b.freigegeben ? '' : ' · <span class="badge-off">ausgeblendet</span>'}</span></div>
        <button class="btn btn-small btn-danger" data-del="${b.id}">Löschen</button></div>`).join('')
      : '<p class="meta">Du hast noch keine Erlebnisse geteilt. <a href="erlebnisse.html">Jetzt teilen →</a></p>';
  }
  meine.addEventListener('click', async e => {
    const id = e.target.closest('[data-del]')?.dataset.del;
    if (!id || !confirm('Erlebnis samt Fotos wirklich löschen?')) return;
    await deleteBerichtBilder(id);
    const { error } = await supabase.from('konzert_berichte').delete().eq('id', id);
    if (error) alert(error.message);
    laden();
  });
  laden();
}
