/**
 * Rubrik „Hinter den Zeilen“ – Autorinnen und Autoren erzählen über ihre Songs.
 * Übersicht: hinter-den-zeilen.html · Einzelner Beitrag: hinter-den-zeilen.html?id=…
 * Nur für angemeldete Mitglieder.
 */
import { supabase, initLayout, configured, esc, msgHtml, CONTACT_EMAIL, sammelEreignis, wennGelesen } from '../app.js';
import { bildHtml, beitragHtml } from '../hdz-beitrag.js';

await initLayout({ requireLogin: true });
const inhalt = document.getElementById('inhalt');
const mail = CONTACT_EMAIL || 'helene-fanwelt@web.de';
const id = new URLSearchParams(location.search).get('id');

const FEDER = '<path d="M20 4c-6 0-11 5-12 11l-3 5"/><path d="M8 15c3 0 6-1 8-4M11 11h5"/>';

const mitmachen = `<aside class="card hdz-mitmachen">
  <span class="hdz-feder" aria-hidden="true"><svg viewBox="0 0 24 24">${FEDER}</svg></span>
  <div><h2>Du hast an einem Helene-Song mitgeschrieben?</h2>
  <p>Dann erzähl uns, was hinter deinen Zeilen steckt! Schreib uns an <a href="mailto:${esc(mail)}">${esc(mail)}</a> – wir schicken dir deinen persönlichen Autoren-Zugang.</p></div>
</aside>`;

const kopf = `<header class="hdz-kopf">
  <p class="eyebrow">Exklusiv für Mitglieder</p>
  <h1 class="fb-titel">Hinter den <span class="schrift">Zeilen</span></h1>
  <p class="hdz-intro">Wir Fans fragen uns oft, wie ein Song entsteht, wie sehr Helene ihn fühlt und wie großartig sie ihn auf die Bühne bringt.
  Aber wer fragt eigentlich einmal, <strong>was sich die Autorinnen und Autoren dabei gedacht haben?</strong>
  Hier erzählen sie es – ganz persönlich.</p>
</header>`;

if (!configured) inhalt.innerHTML = kopf + mitmachen;
else if (id) {
  const { data: a } = await supabase.from('autoren').select('*').eq('id', id).maybeSingle();
  if (!a) inhalt.innerHTML = msgHtml('Dieser Beitrag wurde nicht gefunden.', 'warn') + '<p><a href="hinter-den-zeilen.html">← Zurück zur Übersicht</a></p>';
  else {
    document.title = `${a.name} · Hinter den Zeilen · Helene Fischer Fanwelt`;
    inhalt.innerHTML = `<p><a class="hdz-zurueck" href="hinter-den-zeilen.html">← Alle Autorinnen &amp; Autoren</a></p>
    ${beitragHtml(a, { hinweis: a.veroeffentlicht ? '' : ' · <span class="badge-off">Entwurf – nur für dich sichtbar</span>' })}
    ${mitmachen}`;
    if (a.veroeffentlicht) wennGelesen(inhalt.querySelector('.hdz-interview > :last-child') || inhalt.querySelector('.hdz-beitrag'), () => sammelEreignis('artikel', a.id));
  }
} else {
  const { data, error } = await supabase.from('autoren').select('id,name,rolle,songs,bild_url,einleitung,veroeffentlicht')
    .order('created_at', { ascending: false });
  inhalt.innerHTML = kopf + (error ? msgHtml(error.message, 'error') : data?.length
    ? `<div class="cards hdz-liste">${data.map(a => `<article class="card hdz-karte">
        <a class="hdz-karte-link" href="hinter-den-zeilen.html?id=${a.id}">
          ${bildHtml(a)}
          <div class="card-body">
            ${a.rolle ? `<p class="eyebrow">${esc(a.rolle)}</p>` : ''}
            <h3>${esc(a.name)}${a.veroeffentlicht ? '' : ' <span class="badge-off">Entwurf</span>'}</h3>
            ${a.songs ? `<p class="hdz-songs-kurz"><span aria-hidden="true">♪</span> ${esc(a.songs)}</p>` : ''}
            <span class="news-weiter">Zum Interview <span aria-hidden="true">→</span></span>
          </div>
        </a></article>`).join('')}</div>`
    : `<div class="card hdz-leer"><p class="fb-danke-schrift">Bald geht's los …</p>
       <p>Die ersten Autorinnen und Autoren beantworten gerade unsere Fragen. Schau bald wieder vorbei!</p></div>`)
    + mitmachen;
}
