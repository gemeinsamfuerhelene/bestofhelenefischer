/**
 * ✒️ Autorenbereich „Hinter den Zeilen“ (update-90)
 * Autorinnen und Autoren füllen hier ihren Fragebogen aus, laden ein Foto hoch,
 * sehen die Vorschau und veröffentlichen ihren Beitrag selbst.
 */
import { supabase, initLayout, esc, msgHtml, uploadImage, CONTACT_EMAIL } from '../app.js';
import { ABSCHNITTE, ALLE_FRAGEN, EINVERSTAENDNIS, TEXT_MAX, HINWEIS_VERTRAULICH } from '../fragen.js';
import { beitragHtml, interviewText } from '../hdz-beitrag.js';

const root = document.getElementById('autoren');
const { user, profile } = await initLayout({ requireLogin: true });
const mail = CONTACT_EMAIL || 'helene-fanwelt@web.de';
const PDF = 'docs/Fragebogen-Hinter-den-Zeilen.pdf';
const notiz = (html, typ = 'info') => `<div class="notice ${typ}">${html}</div>`;   // wie msgHtml, aber mit Link

const { data: d, error } = await supabase.rpc('mein_autorenbereich');
if (error || !d || (!profile?.ist_autor && !d.beitrag)) {
  root.innerHTML = `<section class="au-kopf"><p class="eyebrow">✒️ Hinter den Zeilen</p><h1>Autorenbereich</h1></section>
    ${notiz(error && /mein_autorenbereich|schema cache/i.test(error.message || '')
      ? 'Der Autorenbereich ist noch nicht eingerichtet (update-90).'
      : `Dieser Bereich ist für Autorinnen und Autoren der Rubrik „Hinter den Zeilen“. Du hast an einem Helene-Song mitgeschrieben? Schreib uns an <a href="mailto:${esc(mail)}">${esc(mail)}</a> – wir schicken dir deinen persönlichen Zugang.`, 'info')}
    ${profile?.is_admin ? '<p class="meta">Als Admin lädst du Autorinnen und Autoren unter Admin → „✒️ Autoren-Zugänge“ ein.</p>' : ''}`;
  throw new Error('kein Autor');
}

const ENTWURF = 'fanwelt-autor-' + user.id;
let b = d.beitrag || {};
let a = { ...(d.antworten || {}) };
try { a = { ...a, ...JSON.parse(localStorage.getItem(ENTWURF) || '{}').antworten }; } catch {}
if (!a.name) a.name = b.name || profile?.username || '';
let bild = b.bild_url || '';

// Im Autorenbereich wird das Foto direkt hochgeladen – Einverständnis entsprechend formuliert
const CHECKS = EINVERSTAENDNIS.map(c => c.id === 'ok_foto'
  ? { ...c, text: 'Ich habe die Rechte an meinem Foto, und es darf mit dem Bildnachweis veröffentlicht werden.' } : c);

function feld(f, wert) {
  const id = 'au-' + f.id, max = f.max || TEXT_MAX;
  const attr = `id="${id}" name="${f.id}" maxlength="${max}"${f.hinweis ? ` aria-describedby="${id}-h"` : ''}`;
  return `<div class="fb-feld">
    <label for="${id}">${esc(f.frage)}${f.pflicht ? ' <span class="fb-pflicht" aria-hidden="true">*</span>' : ''}</label>
    ${f.hinweis ? `<span class="fb-hilfe" id="${id}-h">${esc(f.hinweis)}</span>` : ''}
    ${f.art === 'zeile' ? `<input type="text" ${attr} value="${esc(wert || '')}">`
      : `<textarea ${attr} rows="${f.klein ? 3 : 5}">${esc(wert || '')}</textarea>`}
  </div>`;
}

const status = () => b.veroeffentlicht
  ? '<span class="au-status au-live">● Veröffentlicht</span>'
  : '<span class="au-status">○ Entwurf – noch nicht sichtbar</span>';

root.innerHTML = `
  <section class="au-kopf">
    <p class="eyebrow">✒️ Autorenbereich · Hinter den Zeilen</p>
    <h1>Hallo ${esc((a.name || profile?.username || '').split(' ')[0] || 'du')}!</h1>
    <p class="au-lead">Schön, dass du dabei bist! Hier erzählst du den Fans, was hinter deinen Zeilen steckt. Du füllst alles in Ruhe aus, siehst unten die Vorschau – und entscheidest selbst, wann dein Beitrag online geht. Du kannst ihn jederzeit ändern.</p>
    <p class="au-status-zeile">${status()}${b.aktualisiert_am ? ` <span class="meta">· zuletzt gespeichert am ${new Date(b.aktualisiert_am).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}</span>` : ''}</p>
    <div class="au-pdf card"><span aria-hidden="true">📄</span><div><strong>Lieber auf Papier?</strong>
      <p class="meta">Lade den Fragebogen als PDF herunter, füll ihn aus und schick ihn an <a href="mailto:${esc(mail)}">${esc(mail)}</a> – wir übernehmen ihn für dich.</p></div>
      <a class="btn btn-ghost btn-small" href="${PDF}" download>PDF herunterladen</a></div>
  </section>

  <form class="form au-form" novalidate>
    ${ABSCHNITTE.map((ab, i) => `<fieldset class="card fb-abschnitt">
      <legend><span class="fb-nr">${String(i + 1).padStart(2, '0')}</span> ${esc(ab.titel)}</legend>
      ${i === 0 ? `<p class="meta">Nur Name und Song sind Pflicht – beantworte, worauf du Lust hast. ${esc(HINWEIS_VERTRAULICH)}</p>` : ''}
      ${ab.fragen.map(f => feld(f, a[f.id])).join('')}
    </fieldset>`).join('')}

    <fieldset class="card fb-abschnitt">
      <legend><span class="fb-nr">${String(ABSCHNITTE.length + 1).padStart(2, '0')}</span> Foto &amp; ein paar Worte vorab</legend>
      <div class="au-foto">
        <div class="au-foto-vorschau">${bild ? `<img src="${esc(bild)}" alt="Dein Foto">` : '<span>Noch kein Foto</span>'}</div>
        <div>
          <label class="btn btn-ghost btn-small au-foto-knopf">📷 Foto auswählen<input type="file" accept="image/jpeg,image/png,image/webp" hidden></label>
          ${bild ? '<button type="button" class="btn btn-ghost btn-small au-foto-weg">Foto entfernen</button>' : ''}
          <p class="meta">JPG, PNG oder WebP bis 5 MB – am schönsten im Hochformat.</p>
        </div>
      </div>
      <div class="fb-feld"><label for="au-bildnachweis">Bildnachweis</label><span class="fb-hilfe">z. B. „Foto: © Max Mustermann“ – Pflicht, wenn du ein Foto hochlädst.</span>
        <input type="text" id="au-bildnachweis" name="bildnachweis" maxlength="160" value="${esc(b.bildnachweis || a.bildnachweis || '')}"></div>
      <div class="fb-feld"><label for="au-einleitung">Ein paar Worte vorab <span class="meta">(optional)</span></label>
        <span class="fb-hilfe">Steht oben neben deinem Foto – z. B. wer du bist oder was dich mit Helene verbindet.</span>
        <textarea id="au-einleitung" name="einleitung" maxlength="1500" rows="4">${esc(b.einleitung || '')}</textarea></div>
    </fieldset>

    <fieldset class="card fb-abschnitt">
      <legend><span class="fb-nr">${String(ABSCHNITTE.length + 2).padStart(2, '0')}</span> Einverständnis &amp; Sichtbarkeit</legend>
      ${CHECKS.map(c => `<label class="fb-check"><input type="checkbox" name="${c.id}"${a[c.id] ? ' checked' : ''}>
        <span>${esc(c.text)}${c.pflicht ? ' <span class="fb-pflicht" aria-hidden="true">*</span>' : ''}</span></label>`).join('')}
      <hr class="au-trenner">
      <p class="meta">Du entscheidest selbst, wie sichtbar du in der Fanwelt bist:</p>
      <label class="fb-check"><input type="checkbox" name="in_mitgliederliste"${d.in_mitgliederliste !== false ? ' checked' : ''}>
        <span>Ich möchte in der <strong>Mitgliederliste</strong> erscheinen – mit dem Abzeichen „✒️ Autor/in“.</span></label>
      <label class="fb-check"><input type="checkbox" name="konto_zeigen"${b.konto_zeigen ? ' checked' : ''}>
        <span>In meinem Beitrag darf ein Link zu meinem <strong>Fanwelt-Profil</strong> stehen.</span></label>
    </fieldset>

    <section class="au-vorschau-box">
      <h2>👀 So sieht dein Beitrag aus</h2>
      <p class="meta">Die Vorschau aktualisiert sich, während du schreibst.</p>
      <div class="au-vorschau card"></div>
    </section>

    <div class="msg" aria-live="polite"></div>
    <div class="actions au-knoepfe">
      <button class="btn btn-ghost" type="button" data-aktion="speichern">💾 Entwurf speichern</button>
      <button class="btn" type="button" data-aktion="veroeffentlichen">${b.veroeffentlicht ? '✨ Änderungen veröffentlichen' : '✨ Jetzt veröffentlichen'}</button>
      ${b.veroeffentlicht ? '<button class="btn btn-ghost" type="button" data-aktion="offline">Offline nehmen</button>' : ''}
    </div>
    <p class="meta"><span class="fb-pflicht">*</span> Pflicht für die Veröffentlichung. Fragen? Schreib uns: <a href="mailto:${esc(mail)}">${esc(mail)}</a></p>
  </form>`;

const form = root.querySelector('form');
const msg = form.querySelector('.msg');

function antworten() {
  const r = {};
  ALLE_FRAGEN.forEach(f => { const v = form.elements[f.id].value.trim(); if (v) r[f.id] = v; });
  CHECKS.forEach(c => { r[c.id] = form.elements[c.id].checked; });
  const bn = form.elements.bildnachweis.value.trim(); if (bn) r.bildnachweis = bn;
  return r;
}
function beitrag(r = antworten()) {
  return {
    interview: interviewText(r), einleitung: form.elements.einleitung.value.trim(),
    bild_url: bild || null, bildnachweis: bild ? form.elements.bildnachweis.value.trim() : '',
    konto_zeigen: form.elements.konto_zeigen.checked, in_mitgliederliste: form.elements.in_mitgliederliste.checked,
  };
}
function vorschau() {
  const r = antworten(), x = beitrag(r);
  root.querySelector('.au-vorschau').innerHTML = beitragHtml({
    name: r.name || 'Dein Name', rolle: r.rolle, songs: r.songs, links: r.ok_links ? r.links : '',
    einleitung: x.einleitung, interview: x.interview || '## Deine Antworten erscheinen hier\nFüll oben den Fragebogen aus.',
    bild_url: bild, bildnachweis: bild ? x.bildnachweis : '', konto_zeigen: x.konto_zeigen, user_id: user.id,
  }, { hinweis: b.veroeffentlicht ? '' : ' · <span class="badge-off">Vorschau</span>' });
}
vorschau();
let t;
form.addEventListener('input', () => {
  clearTimeout(t);
  t = setTimeout(() => { vorschau(); try { localStorage.setItem(ENTWURF, JSON.stringify({ antworten: antworten() })); } catch {} }, 300);
});
form.addEventListener('change', vorschau);

// Foto hochladen
const fotoFeld = form.querySelector('.au-foto input[type=file]');
fotoFeld.addEventListener('change', async () => {
  const file = fotoFeld.files[0]; if (!file) return;
  const box = form.querySelector('.au-foto-vorschau');
  box.innerHTML = '<span>Lade hoch …</span>';
  try {
    const pfad = await uploadImage('medien', file, `autoren/${user.id}`);
    bild = supabase.storage.from('medien').getPublicUrl(pfad).data.publicUrl;
    box.innerHTML = `<img src="${esc(bild)}" alt="Dein Foto">`;
    msg.innerHTML = msgHtml('Foto hochgeladen! Denk an den Bildnachweis – und speichere danach deinen Entwurf.', 'success');
    vorschau();
  } catch (e) {
    box.innerHTML = bild ? `<img src="${esc(bild)}" alt="Dein Foto">` : '<span>Noch kein Foto</span>';
    msg.innerHTML = msgHtml(e.message || 'Das Foto konnte nicht hochgeladen werden.', 'error');
  }
});
form.querySelector('.au-foto-weg')?.addEventListener('click', e => {
  bild = ''; e.currentTarget.remove();
  form.querySelector('.au-foto-vorschau').innerHTML = '<span>Noch kein Foto</span>'; vorschau();
});

// Speichern / Veröffentlichen / Offline
form.querySelectorAll('[data-aktion]').forEach(k => k.addEventListener('click', async () => {
  const aktion = k.dataset.aktion, r = antworten();
  if (aktion === 'offline') {
    if (!confirm('Deinen Beitrag wirklich offline nehmen? Du kannst ihn jederzeit wieder veröffentlichen.')) return;
    const { error } = await supabase.rpc('autor_zurueckziehen');
    if (error) { msg.innerHTML = msgHtml(error.message, 'error'); return; }
    location.reload(); return;
  }
  if (aktion === 'veroeffentlichen') {
    const fehlt = [!r.name && 'deinen Namen', !r.songs && 'deinen Song', !r.ok_veroeffentlichen && 'das Einverständnis zur Veröffentlichung',
      bild && !r.bildnachweis && 'den Bildnachweis', bild && !r.ok_foto && 'das Einverständnis zum Foto'].filter(Boolean);
    if (fehlt.length) { msg.innerHTML = msgHtml('Bitte ergänze noch ' + fehlt.join(', ').replace(/, ([^,]*)$/, ' und $1') + '.', 'warn'); return; }
  }
  form.querySelectorAll('[data-aktion]').forEach(x => { x.disabled = true; });
  const { data, error } = await supabase.rpc('autor_speichern', { p_antworten: r, p_beitrag: beitrag(r), p_veroeffentlichen: aktion === 'veroeffentlichen' });
  form.querySelectorAll('[data-aktion]').forEach(x => { x.disabled = false; });
  if (error) { msg.innerHTML = msgHtml(error.message || 'Das hat leider nicht geklappt.', 'error'); return; }
  try { localStorage.removeItem(ENTWURF); } catch {}
  b = data || b;
  root.querySelector('.au-status-zeile').innerHTML = status() + ' <span class="meta">· gerade gespeichert</span>';
  form.querySelector('[data-aktion=veroeffentlichen]').textContent = b.veroeffentlicht ? '✨ Änderungen veröffentlichen' : '✨ Jetzt veröffentlichen';
  if (b.veroeffentlicht && !form.querySelector('[data-aktion=offline]')) setTimeout(() => location.reload(), 4000);   // „Offline nehmen“-Knopf einblenden
  vorschau();
  msg.innerHTML = notiz(aktion === 'veroeffentlichen'
    ? `✨ Dein Beitrag ist online! <a href="hinter-den-zeilen.html?id=${b.id}">Jetzt in der Rubrik ansehen</a>`
    : 'Dein Entwurf ist gespeichert. Du kannst jederzeit weitermachen.', 'success');
}));
