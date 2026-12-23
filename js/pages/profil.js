import { zeigeMitglied } from '../mitglied.js';
import { supabase, initLayout, esc, fmtDate, msgHtml, deFehler, deleteBerichtBilder, CONTACT_EMAIL, klappbar } from '../app.js';
import { studioalben } from '../album-songs.js';

const { user, profile: p } = await initLayout({ requireLogin: true });
const profile = p || {};
const MONATE = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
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
    <form class="card form" id="geburtstag">
      <h2>🎂 Mein Geburtstag</h2>
      <p class="meta" style="margin-top:0">Freiwillig – nur Tag und Monat, kein Jahr. Dann feiert die Fanwelt an deinem Geburtstag mit dir!</p>
      <div class="geb-felder">
        <div class="field"><label for="g_tag">Tag</label><select id="g_tag" name="tag"><option value="">–</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}">${i + 1}.</option>`).join('')}</select></div>
        <div class="field"><label for="g_monat">Monat</label><select id="g_monat" name="monat"><option value="">–</option>${MONATE.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select></div>
      </div>
      <p class="meta geb-fest" hidden>🔒 Dein Geburtstag ist festgelegt. Ist er falsch? Schreib uns an <a href="mailto:helene-fanwelt@web.de">helene-fanwelt@web.de</a>.</p>
      <label class="check"><input type="checkbox" name="fanwelt" checked> <span><strong>In der Fanwelt gratulieren</strong> – im Fan-Chat, auf der Startseite und mit 🎂 an deinem Steckbrief (nur für Mitglieder sichtbar).</span></label>
      <label class="check"><input type="checkbox" name="instagram"> <span><strong>Auf Instagram gratulieren</strong> – die Fanwelt darf dir mit deinem Fanwelt-Namen auf Instagram gratulieren (und dich markieren, wenn du oben deinen Instagram-Namen angegeben hast).</span></label>
      <label class="check"><input type="checkbox" name="whatsapp"> <span><strong>Im WhatsApp-Kanal gratulieren</strong> – die Fanwelt darf dir mit deinem Fanwelt-Namen in ihrem öffentlichen WhatsApp-Kanal gratulieren.</span></label>
      <p class="meta">🎁 Kleines Extra: Wer seinen Geburtstag mindestens 7 Tage vorher einträgt, bekommt an seinem Geburtstag die Sammelkarte „Happy Birthday“.</p>
      <div class="actions"><button class="btn" type="submit">Speichern</button><button class="btn btn-ghost" type="button" id="geb-weg" hidden>Geburtstag entfernen</button></div>
      <div class="msg" aria-live="polite"></div>
    </form>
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

// ---------- 🎂 Geburtstag ----------
const gf = document.getElementById('geburtstag');
const gebWeg = document.getElementById('geb-weg');
const gebStil = document.createElement('style');
gebStil.textContent = '#geburtstag .geb-felder{display:grid;grid-template-columns:1fr 2fr;gap:.8rem} #geburtstag .check{align-items:flex-start}';
document.head.append(gebStil);
function gebZeigen(g) {
  gf.elements['tag'].value = g?.tag ?? '';
  gf.elements['monat'].value = g?.monat ?? '';
  gf.elements['fanwelt'].checked = g ? !!g.fanwelt : true;
  gf.elements['instagram'].checked = !!g?.instagram;
  gf.elements['whatsapp'].checked = !!g?.whatsapp;
  gebWeg.hidden = !g;
  // Datum ist nach dem Speichern festgelegt – nur noch die Häkchen änderbar
  gf.elements['tag'].disabled = gf.elements['monat'].disabled = !!g;
  gf.querySelector('.geb-fest').hidden = !g;
}
supabase.rpc('mein_geburtstag').then(({ data, error }) => {
  if (error) { gf.hidden = true; return; }   // update-100 fehlt noch
  gebZeigen(data);
}, () => { gf.hidden = true; });
gf.addEventListener('submit', async e => {
  e.preventDefault();
  const tag = Number(gf.elements['tag'].value), monat = Number(gf.elements['monat'].value);
  const msg = gf.querySelector('.msg');
  if (!tag || !monat) { msg.innerHTML = msgHtml('Bitte wähle Tag und Monat aus.', 'error'); return; }
  const { data, error } = await supabase.rpc('geburtstag_speichern', { p_tag: tag, p_monat: monat,
    p_fanwelt: gf.elements['fanwelt'].checked, p_instagram: gf.elements['instagram'].checked, p_whatsapp: gf.elements['whatsapp'].checked });
  msg.innerHTML = error ? msgHtml(deFehler(error), 'error') : msgHtml(`Gespeichert! Wir merken uns den ${tag}. ${MONATE[monat - 1]} 🎂`, 'ok');
  if (!error) gebZeigen(data);
});
gebWeg.addEventListener('click', async () => {
  if (!confirm('Deinen Geburtstag wirklich entfernen? Neu eintragen geht danach erst in einem Jahr wieder.')) return;
  const { error } = await supabase.rpc('geburtstag_speichern', { p_tag: null, p_monat: null, p_fanwelt: null, p_instagram: null });
  gf.querySelector('.msg').innerHTML = error ? msgHtml(deFehler(error), 'error') : msgHtml('Dein Geburtstag wurde entfernt.', 'ok');
  if (!error) gebZeigen(null);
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
    profil: prof.data, lieblingssongs: (await supabase.from('profil_lieblingssongs').select('album,song,updated_at')).data || [],
    geburtstag: (await supabase.rpc('mein_geburtstag').then(r => r.data, () => null)) || null,
    sammelkarten: (await supabase.from('sammel_freischaltungen').select('karte_id,punkte,freigeschaltet_am,rueckwirkend')).data || [],
    top_listen: (await supabase.from('rankings').select('album,songs,oeffentlich,updated_at')).data || [], konzerterlebnisse: berichte.data || [], gaestebuch: gb.data || [], chat_nachrichten: chat.data || [],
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


// =====================================================================
//  MEIN STECKBRIEF (update-56) – für die Mitgliederliste und das Sammelalbum
// =====================================================================
if ('in_mitgliederliste' in profile) steckbriefZeigen();

async function steckbriefZeigen() {
  const [alben, { data: songs }] = await Promise.all([
    studioalben(),
    supabase.from('profil_lieblingssongs').select('album,song'),
  ]);
  const meine = Object.fromEntries((songs || []).map(r => [r.album, r.song]));
  const jahre = [];
  for (let j = new Date().getFullYear(); j >= 2005; j--) jahre.push(j);
  const sicht = (name, text) => `<label class="check sb-sicht"><input type="checkbox" name="${name}"${profile[name] ? ' checked' : ''}> 👁 ${text}</label>`;

  const box = document.createElement('section');
  box.id = 'steckbrief';
  box.className = 'sb';
  box.innerHTML = `
    <h2>Mein Steckbrief</h2>
    <div class="sb-hinweis">
      <strong>🏆 Wichtig für dein Sammelalbum:</strong> Viele Trophäen gibt es nur, wenn dein Steckbrief ausgefüllt ist –
      zum Beispiel die Album-Karten für deinen <strong>Lieblingssong je Album</strong>. Was andere Mitglieder davon sehen,
      entscheidest du bei jedem Abschnitt selbst (👁). Für die Trophäen zählt es immer – auch wenn du es nicht zeigst.
    </div>
    <form class="card form" id="sb-form">
      <fieldset class="sb-block">
        <legend>🎵 Meine Lieblingssongs je Album</legend>
        ${alben.length ? `<div class="sb-songs">${alben.map((a, i) => `<div class="field">
            <label for="sb_song_${i}">${esc(a.titel)}${a.jahr ? ` <small>(${a.jahr})</small>` : ''}${meine[a.titel] ? ' <span class="sb-ok" title="Zählt fürs Sammelalbum">✓</span>' : ''}</label>
            <select id="sb_song_${i}" data-album="${esc(a.titel)}"><option value="">– noch nicht gewählt –</option>
              ${a.songs.map(s => `<option${(meine[a.titel] || '').toLowerCase() === s.toLowerCase() ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
          </div>`).join('')}</div>` : '<p class="meta">Die Titellisten der Alben werden gerade eingerichtet.</p>'}
        ${sicht('zeige_lieblingssongs', 'Meine Lieblingssongs anderen Mitgliedern zeigen')}
      </fieldset>
      <fieldset class="sb-block">
        <legend>💖 Ich als Fan</legend>
        <div class="sb-reihe">
          <div class="field"><label for="sb_seit">Fan seit</label><select id="sb_seit" name="fan_seit"><option value="">–</option>
            ${jahre.map(j => `<option${Number(profile.fan_seit) === j ? ' selected' : ''}>${j}</option>`).join('')}</select></div>
          <div class="field"><label for="sb_album">Lieblingsalbum</label><select id="sb_album" name="lieblingsalbum"><option value="">–</option>
            ${alben.map(a => `<option${profile.lieblingsalbum === a.titel ? ' selected' : ''}>${esc(a.titel)}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label for="sb_aera">Lieblings-Ära <small>(z. B. die Farbenspiel-Zeit)</small></label><input id="sb_aera" name="lieblings_aera" maxlength="100" value="${esc(profile.lieblings_aera)}"></div>
        ${sicht('zeige_fan', 'Diesen Abschnitt anderen Mitgliedern zeigen')}
      </fieldset>
      <fieldset class="sb-block">
        <legend>🎤 Konzerte &amp; Momente</legend>
        <div class="sb-reihe">
          <div class="field"><label for="sb_erstes">Mein erstes Konzert</label><input id="sb_erstes" name="erstes_konzert" maxlength="150" placeholder="z. B. Farbenspiel-Tour 2014, Köln" value="${esc(profile.erstes_konzert)}"></div>
          <div class="field"><label for="sb_liebstes">Mein Lieblingskonzert</label><input id="sb_liebstes" name="lieblingskonzert" maxlength="150" value="${esc(profile.lieblingskonzert)}"></div>
        </div>
        <div class="field"><label for="sb_moment">Mein schönster Helene-Moment</label><textarea id="sb_moment" name="helene_moment" rows="3" maxlength="800">${esc(profile.helene_moment)}</textarea></div>
        ${sicht('zeige_konzerte', 'Diesen Abschnitt anderen Mitgliedern zeigen')}
      </fieldset>
      <fieldset class="sb-block">
        <legend>✨ Sammelalbum, Hall of Fame &amp; Mitgliederliste</legend>
        ${sicht('zeige_sammelalbum', 'Meine Punkte und schönsten Sammelkarten im Steckbrief zeigen')}
        ${'in_hall_of_fame' in profile ? `<label class="check sb-sicht"><input type="checkbox" name="in_hall_of_fame"${profile.in_hall_of_fame !== false ? ' checked' : ''}> 🏆 In der Hall of Fame erscheinen (Benutzername &amp; Punkte)</label>` : ''}
        <label class="check sb-sicht"><input type="checkbox" name="in_mitgliederliste"${profile.in_mitgliederliste !== false ? ' checked' : ''}> 📇 In der Mitgliederliste erscheinen (Name auf dem Fanpass &amp; Mitgliedsnummer)</label>
      </fieldset>
      <div class="actions">
        <button class="btn" type="submit">Steckbrief speichern</button>
        ${profile.mitgliedsnummer ? `<a class="btn btn-ghost" href="mitglied.html?nr=${profile.mitgliedsnummer}">So sehen mich andere →</a>` : ''}
      </div>
      <div class="msg" aria-live="polite"></div>
    </form>`;
  document.getElementById('profil').after(box);
  klappbar(box.querySelectorAll('.sb-block'), 'legend');   // Handy: Abschnitte antippen statt scrollen

  const f = box.querySelector('#sb-form');
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const el = f.elements, msg = f.querySelector('.msg');
    const felder = {
      fan_seit: el['fan_seit'].value ? Number(el['fan_seit'].value) : null,
      lieblingsalbum: el['lieblingsalbum'].value || null,
      lieblings_aera: el['lieblings_aera'].value.trim() || null,
      erstes_konzert: el['erstes_konzert'].value.trim() || null,
      lieblingskonzert: el['lieblingskonzert'].value.trim() || null,
      helene_moment: el['helene_moment'].value.trim() || null,
    };
    for (const k of ['zeige_lieblingssongs', 'zeige_fan', 'zeige_konzerte', 'zeige_sammelalbum', 'in_mitgliederliste', 'in_hall_of_fame']) if (el[k]) felder[k] = el[k].checked;
    const { error } = await supabase.from('profiles').update(felder).eq('id', user.id);
    if (error) { msg.innerHTML = msgHtml(deFehler(error), 'error'); return; }
    // Lieblingssongs: neue speichern, abgewählte löschen
    const neu = [], weg = [];
    f.querySelectorAll('select[data-album]').forEach(s => {
      const album = s.dataset.album;
      if (s.value && s.value !== meine[album]) neu.push({ album, song: s.value });
      if (!s.value && meine[album]) weg.push(album);
    });
    const fehler = [];
    if (neu.length) { const r = await supabase.from('profil_lieblingssongs').upsert(neu, { onConflict: 'user_id,album' }); if (r.error) fehler.push(r.error); }
    if (weg.length) { const r = await supabase.from('profil_lieblingssongs').delete().in('album', weg); if (r.error) fehler.push(r.error); }
    if (fehler.length) { msg.innerHTML = msgHtml(deFehler(fehler[0]), 'error'); return; }
    neu.forEach(n => { meine[n.album] = n.song; }); weg.forEach(a => delete meine[a]);
    Object.assign(profile, felder);
    f.querySelectorAll('select[data-album]').forEach(s => {
      const lab = f.querySelector(`label[for="${s.id}"]`);
      lab.querySelector('.sb-ok')?.remove();
      if (s.value) lab.insertAdjacentHTML('beforeend', ' <span class="sb-ok" title="Zählt fürs Sammelalbum">✓</span>');
    });
    msg.innerHTML = msgHtml('Dein Steckbrief wurde gespeichert.', 'ok');
    window.dispatchEvent(new Event('fanwelt:aktion'));   // Sammelalbum: neue Karten?
  });
  if (location.hash === '#steckbrief') box.scrollIntoView({ behavior: 'smooth' });
}
