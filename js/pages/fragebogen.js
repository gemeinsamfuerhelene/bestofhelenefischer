/**
 * „Hinter den Zeilen“ – geheimer Fragebogen für Autorinnen und Autoren.
 * Aufruf über einen persönlichen Link: fragebogen.html#<geheimer-code>
 * Der Code steht hinter dem „#“ – er wird dadurch nie an einen Server oder
 * an andere Webseiten weitergegeben. Ohne gültigen Code ist nichts zu sehen.
 */
import { supabase, initLayout, configured, esc, msgHtml, CONTACT_EMAIL } from '../app.js';
import { ABSCHNITTE, ALLE_FRAGEN, EINVERSTAENDNIS, BILDNACHWEIS, TEXT_MAX, HINWEIS_VERTRAULICH } from '../fragen.js';

await initLayout({ requireLogin: false });
const inhalt = document.getElementById('inhalt');
const token = (location.hash.slice(1).match(/^[0-9a-f-]{36}$/i) || [])[0];
const ENTWURF = token ? 'fanwelt-fragebogen-' + token : null;
const mail = CONTACT_EMAIL || 'helene-fanwelt@web.de';

function fehlerSeite(text) {
  inhalt.innerHTML = `<div class="card fb-hinweis">${msgHtml(text, 'warn')}
    <p>Du hast an einem Song von Helene Fischer mitgeschrieben und möchtest bei „Hinter den Zeilen“ dabei sein?
    Schreib uns einfach: <a href="mailto:${esc(mail)}">${esc(mail)}</a></p></div>`;
}

if (!configured) fehlerSeite('Die Seite ist noch nicht eingerichtet.');
else if (!token) fehlerSeite('Dieser Fragebogen ist nur über einen persönlichen Link erreichbar.');
else {
  const { data, error } = await supabase.rpc('fragebogen_laden', { p_token: token });
  const e = data?.[0];
  if (error || !e) fehlerSeite('Dieser Link ist ungültig oder abgelaufen. Schreib uns gern, dann schicken wir dir einen neuen.');
  else zeigen(e);
}

function feld(f, wert) {
  const id = 'f-' + f.id;
  const max = f.max || TEXT_MAX;
  const hinweis = f.hinweis ? `<span class="fb-hilfe" id="${id}-h">${esc(f.hinweis)}</span>` : '';
  const attr = `id="${id}" name="${f.id}" maxlength="${max}"${f.pflicht ? ' required' : ''}${f.hinweis ? ` aria-describedby="${id}-h"` : ''}`;
  return `<div class="fb-feld">
    <label for="${id}">${esc(f.frage)}${f.pflicht ? ' <span class="fb-pflicht" aria-hidden="true">*</span>' : ''}</label>
    ${hinweis}
    ${f.art === 'zeile'
      ? `<input type="text" ${attr} value="${esc(wert || '')}">`
      : `<textarea ${attr} rows="${f.klein ? 3 : 6}">${esc(wert || '')}</textarea>
         <span class="fb-zaehler meta" aria-hidden="true"></span>`}
  </div>`;
}

function zeigen(e) {
  let gespeichert = {};
  try { gespeichert = JSON.parse(localStorage.getItem(ENTWURF) || '{}'); } catch {}
  // Vorrang: Entwurf im Browser (falls neuer) → bereits gesendete Antworten
  const a = { ...(e.antworten || {}), ...gespeichert };
  if (!a.name && e.name) a.name = e.name;

  inhalt.innerHTML = `
    <p class="fb-gruss">Hallo ${esc(e.name)}, schön, dass du da bist! 🤍</p>
    ${e.eingereicht_am ? msgHtml(`Du hast den Fragebogen am ${new Date(e.eingereicht_am).toLocaleDateString('de-DE')} abgeschickt – danke! Du kannst deine Antworten hier noch ändern und erneut absenden.`, 'success') : ''}
    <div class="fb-info">
      <p>Beantworte nur die Fragen, auf die du Lust hast – nur Name und Song sind Pflicht. Je persönlicher, desto schöner für die Fans!</p>
      <p class="meta">${esc(HINWEIS_VERTRAULICH)} Deine Antworten sieht nur das Team der Fanwelt, bis wir gemeinsam den fertigen Beitrag veröffentlichen.
      Dein Entwurf wird automatisch in diesem Browser zwischengespeichert.</p>
    </div>
    <form class="form fb-form" novalidate>
      ${ABSCHNITTE.map((ab, i) => `<fieldset class="card fb-abschnitt">
        <legend><span class="fb-nr">${String(i + 1).padStart(2, '0')}</span> ${esc(ab.titel)}</legend>
        ${ab.fragen.map(f => feld(f, a[f.id])).join('')}
      </fieldset>`).join('')}
      <fieldset class="card fb-abschnitt">
        <legend><span class="fb-nr">${String(ABSCHNITTE.length + 1).padStart(2, '0')}</span> Foto &amp; Einverständnis</legend>
        ${EINVERSTAENDNIS.map(c => `<label class="fb-check"><input type="checkbox" name="${c.id}"${a[c.id] ? ' checked' : ''}${c.pflicht ? ' required' : ''}>
          <span>${esc(c.text)}${c.pflicht ? ' <span class="fb-pflicht" aria-hidden="true">*</span>' : ''}</span></label>`).join('')}
        ${feld(BILDNACHWEIS, a[BILDNACHWEIS.id])}
        <p class="meta">Fotos bitte per E-Mail an <a href="mailto:${esc(mail)}">${esc(mail)}</a> – am besten im Hochformat und in guter Auflösung.</p>
      </fieldset>
      <div class="msg" aria-live="polite"></div>
      <div class="actions"><button class="btn" type="submit">${e.eingereicht_am ? 'Änderungen absenden' : 'Fragebogen absenden'}</button></div>
      <p class="meta fb-pflicht-info"><span class="fb-pflicht">*</span> Pflichtfeld</p>
    </form>`;

  const form = inhalt.querySelector('form');
  const msg = form.querySelector('.msg');

  const daten = () => {
    const d = {};
    ALLE_FRAGEN.concat(BILDNACHWEIS).forEach(f => {
      const v = form.elements[f.id].value.trim();
      if (v) d[f.id] = v;
    });
    EINVERSTAENDNIS.forEach(c => { d[c.id] = form.elements[c.id].checked; });
    return d;
  };
  const zaehlen = t => {
    const z = t.parentElement.querySelector('.fb-zaehler');
    if (z) z.textContent = t.value.length > TEXT_MAX - 300 ? `${t.value.length} / ${TEXT_MAX}` : '';
  };
  form.querySelectorAll('textarea').forEach(zaehlen);
  let timer;
  form.addEventListener('input', ev => {
    if (ev.target.tagName === 'TEXTAREA') zaehlen(ev.target);
    clearTimeout(timer);
    timer = setTimeout(() => { try { localStorage.setItem(ENTWURF, JSON.stringify(daten())); } catch {} }, 600);
  });

  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const d = daten();
    const fehlt = [];
    if (!d.name) fehlt.push('deinen Namen');
    if (!d.songs) fehlt.push('deinen Song');
    if (!d.ok_veroeffentlichen) fehlt.push('das Einverständnis zur Veröffentlichung');
    if (fehlt.length) {
      msg.innerHTML = msgHtml('Bitte ergänze noch ' + fehlt.join(', ').replace(/, ([^,]*)$/, ' und $1') + '.', 'warn');
      (form.querySelector(!d.name ? '#f-name' : !d.songs ? '#f-songs' : '[name=ok_veroeffentlichen]'))?.focus();
      return;
    }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    msg.innerHTML = '';
    const { error } = await supabase.rpc('fragebogen_absenden', { p_token: token, p_antworten: d });
    btn.disabled = false;
    if (error) { msg.innerHTML = msgHtml(error.message || 'Das hat leider nicht geklappt. Bitte versuche es noch einmal.', 'error'); return; }
    try { localStorage.removeItem(ENTWURF); } catch {}
    inhalt.innerHTML = `<div class="card fb-danke">
      <p class="fb-danke-schrift">Danke von Herzen!</p>
      <p>Deine Antworten sind bei uns angekommen. Wir melden uns bei dir, bevor dein Beitrag in der Rubrik „Hinter den Zeilen“ erscheint.</p>
      <p>Falls du ein Foto schicken möchtest: <a href="mailto:${esc(mail)}">${esc(mail)}</a></p>
      <p class="meta">Du kannst deine Antworten über deinen Link jederzeit noch ändern, solange er gültig ist.</p>
      <div class="actions"><button class="btn btn-ghost" type="button" onclick="location.reload()">Antworten ansehen / ändern</button></div>
    </div>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}
