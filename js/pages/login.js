import { captcha } from '../captcha.js';
import { gastVorteileHtml } from '../gast-vorteile.js';
import { supabase, initLayout, getUser, msgHtml, deFehler, trustHtml, esc } from '../app.js';

await initLayout();
// Unter den Formularen: wofür lohnt sich die Anmeldung?
document.getElementById('auth')?.insertAdjacentHTML('afterend', gastVorteileHtml({ knopf: false, titel: 'Was du als Mitglied bekommst' }));
import('../gruendung.js').then(m => m.gruendungZeigen(document.getElementById('auth'))).catch(() => {});
document.getElementById('trust').innerHTML = trustHtml();

// Nur interne Seiten als Weiterleitungsziel erlauben
const nextParam = new URLSearchParams(location.search).get('next') || '';
const next = /^[a-z]+\.html(\?[\w=&%-]*)?$/.test(nextParam) ? nextParam : 'index.html';
const pageUrl = p => new URL(p, location.href).href;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

if (await getUser()) {
  // Schon angemeldet (z. B. alter Lesezeichen-Link): direkt weiter, ohne Umweg über die Anmeldeseite
  if (!location.hash) location.replace(next);
  document.getElementById('auth').innerHTML = `<div class="card pad"><p>Du bist bereits angemeldet.</p><a class="btn" href="${next}">Weiter zur Fanwelt</a></div>`;
} else {
  const login = document.getElementById('login-form');
  const reg = document.getElementById('registrieren');
  const capLogin = captcha(document.getElementById('captcha-login'));
  const capReg = captcha(document.getElementById('captcha-reg'));
  const ROBOTER = 'Bitte warte kurz, bis die Sicherheitsprüfung („Bist du ein Mensch?“) abgeschlossen ist, und versuch es dann nochmal.';
  if (location.hash === '#registrieren') reg.elements['username'].focus();
  else if (nextParam) login.querySelector('.msg').innerHTML = msgHtml('Dieser Bereich ist nur für Mitglieder. Bitte melde dich an oder registriere dich kostenlos.', 'info');

  // ---------- Anmelden ----------
  login.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = login.querySelector('.msg'), btn = login.querySelector('button[type=submit]');
    const email = login.elements['email'].value.trim(), pw = login.elements['passwort'].value;
    if (!EMAIL_RE.test(email) || !pw) { msg.innerHTML = msgHtml('Bitte gib deine E-Mail-Adresse und dein Passwort ein.', 'error'); return; }
    if (capLogin.aktiv && !capLogin.token()) { msg.innerHTML = msgHtml(ROBOTER, 'warn'); return; }
    btn.disabled = true;
    const { error } = await supabase.auth.signInWithPassword({ email, password: pw, options: { captchaToken: capLogin.token() } });
    capLogin.reset();
    btn.disabled = false;
    if (error) msg.innerHTML = msgHtml(deFehler(error), 'error');
    else location.href = next;
  });

  document.getElementById('reset-pw').addEventListener('click', async () => {
    const msg = login.querySelector('.msg');
    const email = login.elements['email'].value.trim();
    if (!EMAIL_RE.test(email)) { msg.innerHTML = msgHtml('Bitte trage oben zuerst deine E-Mail-Adresse ein.', 'warn'); return; }
    if (capLogin.aktiv && !capLogin.token()) { msg.innerHTML = msgHtml(ROBOTER, 'warn'); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: pageUrl('profil.html#passwort'), captchaToken: capLogin.token() });
    capLogin.reset();
    msg.innerHTML = error ? msgHtml(deFehler(error), 'error')
      : msgHtml('Falls ein Konto mit dieser Adresse existiert, haben wir dir eine E-Mail mit einem Link zum Zurücksetzen geschickt. Schau bitte auch im Spam-Ordner nach.', 'ok');
  });

  // ---------- Passwortstärke ----------
  const pw = reg.elements['passwort'], balken = reg.querySelector('.pw-staerke span'), pwText = document.getElementById('pw-text');
  pw.addEventListener('input', () => {
    const v = pw.value;
    let p = 0;
    if (v.length >= 10) p++;
    if (v.length >= 14) p++;
    if (/[a-zäöüß]/.test(v) && /[A-ZÄÖÜ]/.test(v)) p++;
    if (/\d/.test(v)) p++;
    if (/[^A-Za-zÄÖÜäöüß0-9]/.test(v)) p++;
    const stufen = [['10%', '#ff6b6b', 'Zu kurz – mindestens 10 Zeichen'], ['30%', '#ff6b6b', 'Schwach'], ['55%', '#f4a261', 'Mittel'], ['75%', '#e9c46a', 'Gut'], ['90%', '#4ade80', 'Stark'], ['100%', '#4ade80', 'Sehr stark']];
    const [w, c, t] = v.length < 10 ? stufen[0] : stufen[p];
    balken.style.width = v ? w : '0';
    balken.style.background = c;
    pwText.textContent = v ? `Passwortstärke: ${t}` : 'Tipp: Ein langer Satz aus mehreren Wörtern ist sicher und leicht zu merken.';
  });

  // ---------- ✒️ Autoren-Link: Begrüßung für Autorinnen und Autoren (update-90) ----------
  let autorCode = null; try { autorCode = localStorage.getItem('fanwelt-autor'); } catch {}
  if (autorCode) supabase.rpc('autor_link_info', { p_token: autorCode }).then(({ data }) => {
    const box = document.getElementById('auth') || reg;
    box?.insertAdjacentHTML('beforebegin', `<div class="ei-banner au-banner">✒️ <span><strong>Willkommen${data ? ', ' + esc(data) : ''}!</strong>
      Mit diesem Link bekommst du deinen persönlichen Autoren-Zugang für „Hinter den Zeilen“.
      <strong>Neu hier?</strong> Registriere dich unten kostenlos. <strong>Schon ein Konto?</strong> Dann melde dich einfach an – dein Konto wird automatisch zum Autoren-Konto.</span></div>`);
  }, () => {});

  // ---------- Einladung: Code aus dem Link (oder gemerkt) ins Formular und Hinweis zeigen ----------
  const codeFeld = reg.elements['einladung'];
  const einladung = () => (codeFeld?.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  let gemerkt = '';
  try { gemerkt = new URLSearchParams(location.search).get('einladung') || localStorage.getItem('fanwelt-einladung') || ''; } catch {}
  gemerkt = gemerkt.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (codeFeld && gemerkt) {
    codeFeld.value = gemerkt;
    supabase.rpc('einladung_von', { p_code: gemerkt }).then(({ data }) => {
      if (!data) return;
      reg.querySelector('h2')?.insertAdjacentHTML('afterend', `<div class="ei-banner">💌 <span><strong>${esc(data)}</strong> hat dich in die Fanwelt eingeladen! Registriere dich jetzt – sobald du angekommen bist, bekommt ihr beide eine Sammelkarte.</span></div>`);
    }, () => {});
  }

  // ---------- Registrieren ----------
  reg.addEventListener('submit', async e => {
    e.preventDefault();
    const f = reg.elements, msg = reg.querySelector('.msg'), btn = reg.querySelector('button[type=submit]');
    const username = f['username'].value.trim(), email = f['email'].value.trim(), land = f['land'].value;
    const fehler = [];
    if (username.length < 2 || username.length > 30) fehler.push('Der Benutzername muss 2 bis 30 Zeichen lang sein.');
    if (!EMAIL_RE.test(email)) fehler.push('Bitte gib eine gültige E-Mail-Adresse ein.');
    if (!['DE', 'AT', 'CH', 'NL', 'XX'].includes(land)) fehler.push('Bitte wähle dein Land aus.');
    if (f['passwort'].value.length < 10) fehler.push('Das Passwort muss mindestens 10 Zeichen lang sein.');
    if (f['passwort'].value !== f['passwort2'].value) fehler.push('Die beiden Passwörter stimmen nicht überein.');
    if (!f['datenschutz'].checked) fehler.push('Bitte bestätige, dass du die Datenschutzerklärung gelesen hast.');
    if (!f['alter'].checked) fehler.push('Bitte bestätige die Altersangabe.');
    if (fehler.length) { msg.innerHTML = `<div class="notice error">${fehler.map(t => `<div>${t}</div>`).join('')}</div>`; return; }

    if (capReg.aktiv && !capReg.token()) { msg.innerHTML = msgHtml(ROBOTER, 'warn'); return; }
    btn.disabled = true;
    msg.innerHTML = '<p class="meta">Konto wird erstellt …</p>';
    const { data, error } = await supabase.auth.signUp({
      email, password: f['passwort'].value,
      options: { data: { username, land, mitgliederinfo: !!f['mitgliederinfo'].checked, ...(einladung() ? { einladung: einladung() } : {}), ...(autorCode ? { autor: autorCode } : {}) }, emailRedirectTo: pageUrl('index.html'), captchaToken: capReg.token() },
    });
    capReg.reset();
    btn.disabled = false;
    if (error) { msg.innerHTML = msgHtml(deFehler(error), 'error'); return; }
    if (data.session) { location.href = next; return; }
    reg.reset();
    balken.style.width = '0';
    msg.innerHTML = msgHtml(`Fast geschafft! Wir haben dir eine E-Mail an ${email} geschickt. Bitte klicke auf den Bestätigungslink darin – danach kannst du dich anmelden. Keine E-Mail bekommen? Schau bitte auch im Spam-Ordner nach.`, 'ok');
  });
}
