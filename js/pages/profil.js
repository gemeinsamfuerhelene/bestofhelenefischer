import { zeigeMitglied } from '../mitglied.js';
import { supabase, initLayout, esc, fmtDate, msgHtml, deFehler, deleteBerichtBilder, CONTACT_EMAIL } from '../app.js';

const { user, profile: p } = await initLayout({ requireLogin: true });
const profile = p || {};
const LAENDER = { DE: 'Deutschland', AT: 'Österreich', CH: 'Schweiz', NL: 'Niederlande', XX: 'Anderes Land' };

document.getElementById('profil').innerHTML = `
  <form class="card form" id="profil-form">
    <h2>Meine Angaben</h2>
    <div class="field"><label for="p_name">Benutzername</label><input id="p_name" name="username" minlength="2" maxlength="30" required value="${esc(profile.username)}"></div>
    <div class="field"><label for="p_land">Land</label><select id="p_land" name="land">
      <option value="">– bitte wählen –</option>
      ${Object.entries(LAENDER).map(([k, v]) => `<option value="${k}"${profile.land === k ? ' selected' : ''}>${v}</option>`).join('')}
    </select></div>
    <div class="field"><label for="p_song">Lieblingssong <small>(freiwillig)</small></label><input id="p_song" name="lieblingssong" maxlength="100" value="${esc(profile.lieblingssong)}"></div>
    <div class="field"><label for="p_bio">Über mich <small>(freiwillig)</small></label><textarea id="p_bio" name="bio" rows="4" maxlength="1000">${esc(profile.bio)}</textarea></div>
    <div class="field"><label for="p_insta">Instagram <small>(freiwillig, z. B. @deinname)</small></label><input id="p_insta" name="instagram" maxlength="31" placeholder="@deinname" autocomplete="off" value="${esc(profile.instagram)}"></div>
    <label class="check mi-check"><input type="checkbox" name="mitgliederinfo"${profile.mitgliederinfo ? ' checked' : ''}> <span><strong>Exklusive Mitgliederinfo per E-Mail</strong> – Neuigkeiten, Votings und Aktionen, höchstens etwa einmal im Monat. Freiwillig und jederzeit abbestellbar.</span></label>
    <fieldset class="sicht">
      <legend>Was dürfen andere Mitglieder auf deinem Profil sehen?</legend>
      <p class="meta">Gäste sehen dein Profil nie. Mitglieder sehen immer nur deinen Benutzernamen – alles andere entscheidest du hier.</p>
      ${[['zeige_song', 'Lieblingssong'], ['zeige_bio', 'Über mich'], ['zeige_instagram', 'Instagram'], ['zeige_seit', 'Mitglied seit'], ['zeige_erlebnisse', 'Meine Fan-Erlebnisse']]
        .map(([k, l]) => `<label class="check"><input type="checkbox" name="${k}"${profile[k] ? ' checked' : ''}> ${l}</label>`).join('')}
      <p class="meta">Deine Top-Listen gibst du einzeln unter <a href="ranking.html">Meine Top-Listen</a> frei. <button class="link-knopf" type="button" id="vorschau-profil">So sehen dich andere →</button></p>
    </fieldset>
    <p class="meta">Angemeldet als ${esc(user.email)} · Mitglied seit ${fmtDate(profile.created_at || user.created_at)}</p>
    <div class="actions"><button class="btn" type="submit">Speichern</button></div>
    <div class="msg" aria-live="polite"></div>
  </form>
  <div class="stack">
    <form class="card form" id="passwort">
      <h2>Passwort ändern</h2>
      <div class="field"><label for="p_pw">Neues Passwort <small>(mind. 10 Zeichen)</small></label><input id="p_pw" name="pw" type="password" minlength="10" autocomplete="new-password" required></div>
      <div class="field"><label for="p_pw2">Neues Passwort wiederholen</label><input id="p_pw2" name="pw2" type="password" autocomplete="new-password" required></div>
      <div class="actions"><button class="btn" type="submit">Passwort speichern</button></div>
      <div class="msg" aria-live="polite"></div>
    </form>
    <div class="card form" id="daten">
      <h2>Meine Daten</h2>
      <p class="meta" style="margin:0">Du hast jederzeit volle Kontrolle über deine Daten.</p>
      <div class="actions">
        <button class="btn btn-ghost" type="button" id="export">Meine Daten herunterladen</button>
        <button class="btn btn-danger" type="button" id="loeschen">Konto löschen</button>
      </div>
      <div class="msg" aria-live="polite"></div>
    </div>
  </div>`;

// ---------- Profil speichern ----------
const pf = document.getElementById('profil-form');
var vorschauNachSpeichern;
pf.addEventListener('submit', async e => {
  e.preventDefault();
  const el = pf.elements;
  const basis = {
    username: el['username'].value.trim(),
    land: el['land'].value || null,
    lieblingssong: el['lieblingssong'].value.trim() || null,
    bio: el['bio'].value.trim() || null,
  };
  const insta = el['instagram'].value.trim().replace(/^@?/, '@').replace(/^@$/, '');
  if (insta && !/^@[A-Za-z0-9._]{1,30}$/.test(insta)) {
    pf.querySelector('.msg').innerHTML = msgHtml('Bitte gib deinen Instagram-Namen so ein: @deinname (nur Buchstaben, Zahlen, Punkt und Unterstrich).', 'error');
    return;
  }
  const neu = { ...basis, instagram: insta || null };
  for (const k of ['zeige_song', 'zeige_bio', 'zeige_instagram', 'zeige_seit', 'zeige_erlebnisse']) neu[k] = el[k].checked;
  if ('mitgliederinfo' in profile) { neu.mitgliederinfo = el['mitgliederinfo'].checked; neu.mitgliederinfo_gefragt = true; }
  let { error } = await supabase.from('profiles').update(neu).eq('id', user.id);
  if (error && /instagram|zeige_|mitgliederinfo/.test(error.message || '')) ({ error } = await supabase.from('profiles').update(basis).eq('id', user.id));  // update-25 fehlt noch
  pf.querySelector('.msg').innerHTML = error ? msgHtml(deFehler(error), 'error') : msgHtml('Deine Angaben wurden gespeichert.', 'ok');
  if (!error) window.dispatchEvent(new Event('fanwelt:aktion'));
  if (!error && vorschauNachSpeichern) zeigeMitglied(user.id);
  vorschauNachSpeichern = false;
});

// ---------- Passwort ----------
const pw = document.getElementById('passwort');
pw.addEventListener('submit', async e => {
  e.preventDefault();
  const msg = pw.querySelector('.msg');
  if (pw.elements['pw'].value.length < 10) { msg.innerHTML = msgHtml('Das Passwort muss mindestens 10 Zeichen lang sein.', 'error'); return; }
  if (pw.elements['pw'].value !== pw.elements['pw2'].value) { msg.innerHTML = msgHtml('Die beiden Passwörter stimmen nicht überein.', 'error'); return; }
  const { error } = await supabase.auth.updateUser({ password: pw.elements['pw'].value });
  msg.innerHTML = error ? msgHtml(deFehler(error), 'error') : msgHtml('Dein Passwort wurde geändert.', 'ok');
  if (!error) pw.reset();
});
if (location.hash === '#passwort') {
  pw.querySelector('.msg').innerHTML = msgHtml('Bitte lege jetzt ein neues Passwort fest.', 'info');
  pw.elements['pw'].focus();
}

// ---------- Daten herunterladen (Auskunft) ----------
const datenMsg = document.querySelector('#daten .msg');
document.getElementById('export').addEventListener('click', async () => {
  const [prof, berichte, gb, chat] = await Promise.all([
    supabase.rpc('mein_profil').then(r => r.error ? supabase.from('profiles').select('username,land,lieblingssong,bio,created_at').eq('id', user.id).maybeSingle() : r),
    supabase.from('konzert_berichte').select('titel,text,bewertung,konzert_datum,konzert_stadt,konzert_location,konzert_anlass,created_at,berichte_bilder(pfad)').eq('user_id', user.id),
    supabase.from('gaestebuch').select('nachricht,created_at').eq('user_id', user.id),
    supabase.from('chat_nachrichten').select('text,created_at').eq('user_id', user.id),
  ]);
  const daten = {
    exportiert_am: new Date().toISOString(),
    konto: { email: user.email, registriert_am: user.created_at, letzte_anmeldung: user.last_sign_in_at },
    profil: prof.data, top_listen: (await supabase.from('rankings').select('album,songs,oeffentlich,updated_at')).data || [], konzerterlebnisse: berichte.data || [], gaestebuch: gb.data || [], chat_nachrichten: chat.data || [],
  };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(daten, null, 2)], { type: 'application/json' }));
  a.download = 'meine-daten-fanwelt.json';
  a.click();
  URL.revokeObjectURL(a.href);
  datenMsg.innerHTML = msgHtml('Deine Daten wurden als Datei heruntergeladen.', 'ok');
});

// ---------- Konto löschen ----------
document.getElementById('loeschen').addEventListener('click', async () => {
  const eingabe = prompt('Möchtest du dein Konto wirklich endgültig löschen?\n\nDabei werden dein Profil, alle deine Konzerterlebnisse, Fotos, Gästebucheinträge und Chat-Nachrichten gelöscht. Das kann nicht rückgängig gemacht werden.\n\nZur Bestätigung bitte LÖSCHEN eintippen:');
  if (eingabe?.trim().toUpperCase() !== 'LÖSCHEN') return;
  datenMsg.innerHTML = '<p class="meta">Konto wird gelöscht …</p>';
  try {
    const { data: berichte } = await supabase.from('konzert_berichte').select('id').eq('user_id', user.id);
    for (const b of berichte || []) await deleteBerichtBilder(b.id);
    const { error } = await supabase.rpc('konto_loeschen');
    if (error) throw error;
    await supabase.auth.signOut();
    document.querySelector('main').innerHTML = `<div class="card pad"><h1>Dein Konto wurde gelöscht</h1>
      <p>Alle deine Daten wurden entfernt. Danke, dass du Teil der Fanwelt warst – du bist jederzeit wieder willkommen!</p>
      <a class="btn" href="index.html">Zur Startseite</a></div>`;
  } catch (err) {
    datenMsg.innerHTML = msgHtml(deFehler(err) + (CONTACT_EMAIL ? ` Du kannst die Löschung auch per E-Mail an ${CONTACT_EMAIL} beantragen.` : ''), 'error');
  }
});

// ---------- Eigene Erlebnisse ----------
const meine = document.getElementById('meine');
async function laden() {
  const { data } = await supabase.from('konzert_berichte').select('id,titel,created_at,freigegeben,konzert_stadt,konzert_datum')
    .eq('user_id', user.id).order('created_at', { ascending: false });
  meine.innerHTML = data?.length ? data.map(b => `<div class="admin-row">
      <div class="admin-row-main"><strong>${esc(b.titel)}</strong> <span class="meta">${b.konzert_stadt ? esc(b.konzert_stadt) + ', ' + fmtDate(b.konzert_datum) : fmtDate(b.created_at)}${b.freigegeben ? '' : ' · <span class="badge-off">ausgeblendet</span>'}</span></div>
      <button class="btn btn-small btn-danger" data-del="${b.id}">Löschen</button></div>`).join('')
    : '<p class="meta">Du hast noch keine Erlebnisse geteilt. <a href="erlebnisse.html">Jetzt teilen →</a></p>';
}
meine.addEventListener('click', async e => {
  const id = e.target.closest('[data-del]')?.dataset.del;
  if (!id || !confirm('Erlebnis samt Fotos wirklich löschen?')) return;
  await deleteBerichtBilder(id);
  const { error } = await supabase.from('konzert_berichte').delete().eq('id', id);
  if (error) alert(deFehler(error));
  laden();
});
laden();

// „So sehen dich andere“: erst speichern, dann Vorschau zeigen
vorschauNachSpeichern = false;
document.getElementById('vorschau-profil')?.addEventListener('click', () => { vorschauNachSpeichern = true; pf.requestSubmit(); });
