/**
 * Rubrik „Hinter den Zeilen“ – Autorinnen und Autoren erzählen über ihre Songs.
 * Übersicht: hinter-den-zeilen.html · Einzelner Beitrag: hinter-den-zeilen.html?id=…
 * Nur für angemeldete Mitglieder.
 */
import { supabase, initLayout, configured, esc, nl2p, safeUrl, msgHtml, CONTACT_EMAIL, sammelEreignis, wennGelesen } from '../app.js';

await initLayout({ requireLogin: true });
const inhalt = document.getElementById('inhalt');
const mail = CONTACT_EMAIL || 'helene-fanwelt@web.de';
const id = new URLSearchParams(location.search).get('id');

const FEDER = '<path d="M20 4c-6 0-11 5-12 11l-3 5"/><path d="M8 15c3 0 6-1 8-4M11 11h5"/>';
const initialen = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

function bildHtml(a, gross = false) {
  const url = safeUrl(a.bild_url);
  return `<div class="hdz-bild${gross ? ' gross' : ''}">
    ${url ? `<img src="${esc(url)}" alt="${esc(a.name)}" loading="lazy" onerror="this.remove()">` : ''}
    <div class="hdz-platzhalter" aria-hidden="true">
      <svg class="news-welle" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M-10 108 C 70 118, 140 92, 210 100 S 330 118, 410 88"/></svg>
      <span class="hdz-initialen">${esc(initialen(a.name))}</span>
    </div>
  </div>`;
}

/** Interview: Zeilen mit „## “ am Anfang sind Fragen, alles andere die Antworten */
function interviewHtml(text) {
  return String(text || '').split(/\n(?=##\s)/).map(block => {
    const m = block.match(/^##\s*(.+)\n?([\s\S]*)$/);
    if (!m) return nl2p(block.trim());
    return `<section class="hdz-frage"><h2>${esc(m[1].trim())}</h2>${nl2p(m[2].trim())}</section>`;
  }).join('');
}

function linksHtml(text) {
  const urls = String(text || '').split(/[\s,]+/).map(u => /^www\./i.test(u) ? 'https://' + u : u).map(safeUrl).filter(u => u && /^https:/.test(u));
  if (!urls.length) return '';
  return `<div class="hdz-links">${urls.map(u => {
    const host = new URL(u).hostname.replace(/^www\./, '');
    return `<a class="btn btn-small btn-ghost" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(host)} (öffnet in neuem Tab)">${esc(host)}</a>`;
  }).join('')}</div>`;
}

const mitmachen = `<aside class="card hdz-mitmachen">
  <span class="hdz-feder" aria-hidden="true"><svg viewBox="0 0 24 24">${FEDER}</svg></span>
  <div><h2>Du hast an einem Helene-Song mitgeschrieben?</h2>
  <p>Dann erzähl uns, was hinter deinen Zeilen steckt! Schreib uns an <a href="mailto:${esc(mail)}">${esc(mail)}</a> – wir schicken dir unseren Fragebogen.</p></div>
</aside>`;

const kopf = `<header class="hdz-kopf">
  <p class="eyebrow">Neue Rubrik</p>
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
    <article class="hdz-beitrag">
      <header class="hdz-beitrag-kopf">
        <figure>${bildHtml(a, true)}${a.bildnachweis ? `<figcaption class="meta">${esc(a.bildnachweis)}</figcaption>` : ''}</figure>
        <div>
          <p class="eyebrow">Hinter den Zeilen${a.veroeffentlicht ? '' : ' · <span class="badge-off">Entwurf – nur für dich sichtbar</span>'}</p>
          <h1>${esc(a.name)}</h1>
          ${a.rolle ? `<p class="hdz-rolle">${esc(a.rolle)}</p>` : ''}
          ${a.songs ? `<p class="hdz-songs"><span class="meta">Song${/[,&]|\bund\b/.test(a.songs) ? 's' : ''} für Helene</span><br><strong>${esc(a.songs)}</strong></p>` : ''}
          ${a.einleitung ? `<div class="hdz-einleitung">${nl2p(a.einleitung)}</div>` : ''}
          ${linksHtml(a.links)}
        </div>
      </header>
      <div class="hdz-interview">${interviewHtml(a.interview)}</div>
    </article>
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
