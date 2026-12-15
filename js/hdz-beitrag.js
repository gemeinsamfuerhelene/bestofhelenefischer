/**
 * „Hinter den Zeilen“ – gemeinsame Bausteine für Beitrag, Vorschau im Autorenbereich und Admin.
 */
import { esc, nl2p, safeUrl } from './app.js';
import { ABSCHNITTE } from './fragen.js';

const initialen = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

export function bildHtml(a, gross = false) {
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
export function interviewHtml(text) {
  return String(text || '').split(/\n(?=##\s)/).map(block => {
    const m = block.match(/^##\s*(.+)\n?([\s\S]*)$/);
    if (!m) return nl2p(block.trim());
    return `<section class="hdz-frage"><h2>${esc(m[1].trim())}</h2>${nl2p(m[2].trim())}</section>`;
  }).join('');
}

export function linksHtml(text) {
  const urls = String(text || '').split(/[\s,]+/).map(u => /^www\./i.test(u) ? 'https://' + u : u).map(safeUrl).filter(u => u && /^https:/.test(u));
  if (!urls.length) return '';
  return `<div class="hdz-links">${urls.map(u => {
    const host = new URL(u).hostname.replace(/^www\./, '');
    return `<a class="btn btn-small btn-ghost" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(host)} (öffnet in neuem Tab)">${esc(host)}</a>`;
  }).join('')}</div>`;
}

/** Der komplette Beitrag (Kopf + Interview) – gleiches Aussehen in Rubrik und Vorschau */
export function beitragHtml(a, { hinweis = '' } = {}) {
  const profil = a.konto_zeigen && a.user_id
    ? `<a class="btn btn-small btn-ghost hdz-profil" href="mitglied.html?id=${encodeURIComponent(a.user_id)}">✒️ Fanwelt-Profil ansehen</a>` : '';
  return `<article class="hdz-beitrag">
      <header class="hdz-beitrag-kopf">
        <figure>${bildHtml(a, true)}${a.bildnachweis ? `<figcaption class="meta">${esc(a.bildnachweis)}</figcaption>` : ''}</figure>
        <div>
          <p class="eyebrow">Hinter den Zeilen${hinweis}</p>
          <h1>${esc(a.name)}</h1>
          ${a.rolle ? `<p class="hdz-rolle">${esc(a.rolle)}</p>` : ''}
          ${a.songs ? `<p class="hdz-songs"><span class="meta">Song${/[,&]|\bund\b/.test(a.songs) ? 's' : ''} für Helene</span><br><strong>${esc(a.songs)}</strong></p>` : ''}
          ${a.einleitung ? `<div class="hdz-einleitung">${nl2p(a.einleitung)}</div>` : ''}
          ${linksHtml(a.links)}${profil}
        </div>
      </header>
      <div class="hdz-interview">${interviewHtml(a.interview)}</div>
    </article>`;
}

/** Aus den Fragebogen-Antworten wird das Interview (Frage als „## “-Zeile, darunter die Antwort) */
export function interviewText(a) {
  const ohne = new Set(['name', 'rolle', 'songs', 'links']);
  return ABSCHNITTE.flatMap(ab => ab.fragen)
    .filter(f => !ohne.has(f.id) && a[f.id])
    .map(f => `## ${f.frage}\n${a[f.id]}`).join('\n\n');
}
