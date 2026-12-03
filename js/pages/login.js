import { supabase, initLayout, getUser, msgHtml } from '../app.js';

await initLayout();

// Nur interne Seiten als Weiterleitungsziel erlauben
const nextParam = new URLSearchParams(location.search).get('next') || '';
const next = /^[a-z]+\.html(\?[\w=&-]*)?$/.test(nextParam) ? nextParam : 'profil.html';
const pageUrl = p => new URL(p, location.href).href;

if (await getUser()) {
  document.getElementById('auth').innerHTML = `<div class="card pad"><p>Du bist bereits angemeldet.</p><a class="btn" href="${next}">Weiter</a></div>`;
} else {
  const login = document.getElementById('login-form');
  const reg = document.getElementById('register-form');

  login.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = login.querySelector('.msg');
    const { error } = await supabase.auth.signInWithPassword({
      email: login.elements['email'].value.trim(), password: login.elements['passwort'].value,
    });
    if (error) msg.innerHTML = msgHtml(error.message === 'Invalid login credentials' ? 'E-Mail oder Passwort falsch.' : error.message, 'error');
    else location.href = next;
  });

  document.getElementById('reset-pw').addEventListener('click', async () => {
    const msg = login.querySelector('.msg');
    const email = login.elements['email'].value.trim();
    if (!email) { msg.innerHTML = msgHtml('Bitte zuerst deine E-Mail-Adresse eintragen.', 'warn'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: pageUrl('profil.html#passwort') });
    msg.innerHTML = error ? msgHtml(error.message, 'error')
      : msgHtml('Falls ein Konto existiert, haben wir dir einen Link zum Zurücksetzen geschickt.', 'ok');
  });

  reg.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = reg.querySelector('.msg');
    const { data, error } = await supabase.auth.signUp({
      email: reg.elements['email'].value.trim(),
      password: reg.elements['passwort'].value,
      options: { data: { username: reg.elements['username'].value.trim() }, emailRedirectTo: pageUrl('profil.html') },
    });
    if (error) msg.innerHTML = msgHtml(error.message, 'error');
    else if (data.session) location.href = next;
    else msg.innerHTML = msgHtml('Fast geschafft! Bitte bestätige deine E-Mail-Adresse über den Link, den wir dir geschickt haben.', 'ok');
  });
}
